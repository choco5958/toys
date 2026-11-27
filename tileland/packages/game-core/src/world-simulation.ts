import {
  DROP_SIZE,
  GEM_DROP_AMOUNTS,
  getItemDefinition,
  INPUT_QUEUE_CATCH_UP_THRESHOLD,
  isSeedItem,
  isSolidTile,
  ITEM_ID,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TICK_SECONDS,
  TILE,
} from '@repo/consts';
import { ACTION_REJECT_REASONS, type ActionRejectReason } from '@repo/exception';
import type { Drop, PlayerInfo, TreeState, WorldSnapshot } from '@repo/types';
import { type RandomSource, randomIntegerBetween } from '@repo/utils';

import { bodyOverlapsRect, createBody, type MovementInput, type PhysicsBody, spawnPositionForDoor, stepBody } from './physics';
import { canReachTile } from './reach';
import { isInsideGrid, isSolidAt, type TileGrid } from './tile-grid';
import { findMainDoor } from './world-generator';

interface QueuedInput {
  inputNumber: number;
  input: MovementInput;
}

type QueueEntry = { kind: 'input'; value: QueuedInput } | { kind: 'respawn' };

export interface WorldPlayer {
  playerId: string;
  numericId: number;
  userId: string;
  name: string;
  body: PhysicsBody;
  queue: QueueEntry[];
  lastProcessedInputNumber: number;
  processedThisTick: boolean;
}

interface TileDamage {
  hits: number;
  lastHitAt: number;
}

export type PunchOutcome =
  | { kind: 'rejected'; reason: ActionRejectReason }
  | { kind: 'damaged'; crackStage: number }
  | { kind: 'broken'; drops: Drop[] }
  | { kind: 'harvested'; drops: Drop[] };

export type PlaceOutcome =
  | { kind: 'rejected'; reason: ActionRejectReason }
  | { kind: 'placed'; layer: 'foreground' | 'background'; tree: TreeState | null };

export interface PickupEvent {
  player: WorldPlayer;
  drop: Drop;
}

export interface WorldState {
  name: string;
  seed: number;
  width: number;
  height: number;
  foreground: Uint16Array;
  background: Uint16Array;
  trees: Record<number, TreeState>;
  drops: Drop[];
}

export type PickupPermission = (player: WorldPlayer, drop: Drop) => boolean;

export class WorldSimulation implements TileGrid {
  readonly name: string;
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly foreground: Uint16Array;
  readonly background: Uint16Array;
  readonly trees = new Map<number, TreeState>();
  readonly drops = new Map<number, Drop>();
  readonly players = new Map<string, WorldPlayer>();
  serverTick = 0;
  private readonly tileDamage = new Map<number, TileDamage>();
  private readonly pickupEvents: PickupEvent[] = [];
  private readonly random: RandomSource;
  private nextDropId = 1;
  private nextNumericPlayerId = 1;
  private doorTileX: number;
  private doorTileY: number;
  private readonly isSolid = (tileX: number, tileY: number): boolean => isSolidAt(this, tileX, tileY);

  constructor(state: WorldState, random: RandomSource) {
    this.name = state.name;
    this.seed = state.seed;
    this.width = state.width;
    this.height = state.height;
    this.foreground = state.foreground;
    this.background = state.background;
    this.random = random;
    for (const [key, tree] of Object.entries(state.trees)) this.trees.set(Number(key), tree);
    for (const drop of state.drops) {
      this.drops.set(drop.id, drop);
      this.nextDropId = Math.max(this.nextDropId, drop.id + 1);
    }
    const door = findMainDoor(this.foreground, this.width);
    this.doorTileX = door.doorTileX;
    this.doorTileY = door.doorTileY;
  }

  get spawnPosition(): { x: number; y: number } {
    return spawnPositionForDoor(this.doorTileX, this.doorTileY);
  }

  addPlayer(userId: string, name: string): WorldPlayer {
    const numericId = this.nextNumericPlayerId++;
    const spawn = this.spawnPosition;
    const player: WorldPlayer = {
      playerId: String(numericId),
      numericId,
      userId,
      name,
      body: createBody(spawn.x, spawn.y),
      queue: [],
      lastProcessedInputNumber: 0,
      processedThisTick: false,
    };
    this.players.set(player.playerId, player);
    return player;
  }

  removePlayer(playerId: string): void {
    this.players.delete(playerId);
  }

  queueInput(playerId: string, inputNumber: number, input: MovementInput): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.queue.push({ kind: 'input', value: { inputNumber, input } });
  }

  queueRespawn(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.queue.push({ kind: 'respawn' });
  }

  respawnPlayer(player: WorldPlayer): void {
    const spawn = this.spawnPosition;
    player.body.x = spawn.x;
    player.body.y = spawn.y;
    player.body.velocityX = 0;
    player.body.velocityY = 0;
    player.body.onGround = false;
  }

  tick(canPickUp: PickupPermission): PickupEvent[] {
    this.serverTick++;
    this.pickupEvents.length = 0;
    for (const player of this.players.values()) {
      player.processedThisTick = false;
      const inputsToProcess = player.queue.length > INPUT_QUEUE_CATCH_UP_THRESHOLD ? 2 : 1;
      let processed = 0;
      while (processed < inputsToProcess && player.queue.length > 0) {
        const entry = player.queue[0];
        if (!entry) break;
        if (entry.kind === 'respawn') {
          if (player.queue.length < 2) break;
          player.queue.shift();
          this.respawnPlayer(player);
          continue;
        }
        player.queue.shift();
        stepBody(player.body, entry.value.input, TICK_SECONDS, this.isSolid);
        player.lastProcessedInputNumber = entry.value.inputNumber;
        player.processedThisTick = true;
        processed++;
      }
      this.collectDrops(player, canPickUp);
    }
    return this.pickupEvents;
  }

  private collectDrops(player: WorldPlayer, canPickUp: PickupPermission): void {
    if (this.drops.size === 0) return;
    const half = DROP_SIZE / 2;
    for (const drop of this.drops.values()) {
      if (!bodyOverlapsRect(player.body, drop.x - half, drop.y - half, DROP_SIZE, DROP_SIZE)) continue;
      if (!canPickUp(player, drop)) continue;
      this.drops.delete(drop.id);
      this.pickupEvents.push({ player, drop });
    }
  }

  punch(playerId: string, tileX: number, tileY: number, now: number): PunchOutcome {
    const player = this.players.get(playerId);
    if (!player || !isInsideGrid(this, tileX, tileY)) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.OUT_OF_WORLD };
    if (!canReachTile(player.body, tileX, tileY)) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.OUT_OF_RANGE };
    const index = tileY * this.width + tileX;
    const foregroundId = this.foreground[index] ?? 0;
    const backgroundId = this.background[index] ?? 0;
    const targetId = foregroundId !== ITEM_ID.blank ? foregroundId : backgroundId;
    if (targetId === ITEM_ID.blank) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.NOTHING_TO_PUNCH };

    if (isSeedItem(foregroundId)) return this.punchTree(index, tileX, tileY, foregroundId, now);

    const definition = getItemDefinition(targetId);
    if (!definition?.breakable) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.UNBREAKABLE };

    const damage = this.tileDamage.get(index) ?? { hits: 0, lastHitAt: 0 };
    if (damage.hits > 0 && now - damage.lastHitAt >= definition.restoreSeconds * 1000) damage.hits = 0;
    damage.hits++;
    damage.lastHitAt = now;

    if (damage.hits < definition.breakHits) {
      this.tileDamage.set(index, damage);
      return { kind: 'damaged', crackStage: crackStageFor(damage.hits, definition.breakHits) };
    }

    this.tileDamage.delete(index);
    if (foregroundId !== ITEM_ID.blank) this.foreground[index] = ITEM_ID.blank;
    else this.background[index] = ITEM_ID.blank;
    return { kind: 'broken', drops: this.rollBlockDrops(targetId, tileX, tileY) };
  }

  private punchTree(index: number, tileX: number, tileY: number, seedId: number, now: number): PunchOutcome {
    const tree = this.trees.get(index);
    const definition = getItemDefinition(seedId);
    if (!tree || !definition) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.NOTHING_TO_PUNCH };
    if (!isTreeGrown(tree, now)) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.TREE_NOT_GROWN };
    this.trees.delete(index);
    this.foreground[index] = ITEM_ID.blank;
    const harvest = definition.treeHarvest;
    const drops: Drop[] = [];
    if (!harvest) return { kind: 'harvested', drops };
    const blockId = seedId - 1;
    const blockCount = randomIntegerBetween(this.random, harvest.blockMinimum, harvest.blockMaximum);
    drops.push(this.spawnDropInTile(blockId, blockCount, tileX, tileY));
    if (this.random() < harvest.seedChance) drops.push(this.spawnDropInTile(seedId, 1, tileX, tileY));
    const gems = randomIntegerBetween(this.random, 0, harvest.gemsMaximum);
    if (gems > 0) drops.push(this.spawnDropInTile(ITEM_ID.gems, gems, tileX, tileY));
    return { kind: 'harvested', drops };
  }

  private rollBlockDrops(blockId: number, tileX: number, tileY: number): Drop[] {
    const definition = getItemDefinition(blockId);
    const table = definition?.blockDrops;
    if (!table) return [];
    const roll = this.random();
    if (roll < table.block) return [this.spawnDropInTile(blockId, 1, tileX, tileY)];
    if (roll < table.block + table.seed) {
      const seedId = blockId + 1;
      const dropId = getItemDefinition(seedId) ? seedId : blockId;
      return [this.spawnDropInTile(dropId, 1, tileX, tileY)];
    }
    if (roll < table.block + table.seed + table.gems) {
      const amount = GEM_DROP_AMOUNTS[Math.floor(this.random() * GEM_DROP_AMOUNTS.length)] ?? 1;
      return [this.spawnDropInTile(ITEM_ID.gems, amount, tileX, tileY)];
    }
    return [];
  }

  spawnDropInTile(itemId: number, count: number, tileX: number, tileY: number): Drop {
    const margin = DROP_SIZE / 2;
    const x = tileX * TILE + margin + this.random() * (TILE - DROP_SIZE);
    const y = tileY * TILE + margin + this.random() * (TILE - DROP_SIZE);
    return this.spawnDropAt(itemId, count, Math.round(x), Math.round(y));
  }

  spawnDropAt(itemId: number, count: number, x: number, y: number): Drop {
    const drop: Drop = { id: this.nextDropId++, itemId, count, x, y };
    this.drops.set(drop.id, drop);
    return drop;
  }

  spawnDropInFrontOf(player: WorldPlayer, facing: number, itemId: number, count: number): Drop {
    const direction = facing < 0 ? -1 : 1;
    const centerX = player.body.x + PLAYER_WIDTH / 2;
    const x = Math.round(centerX + direction * (PLAYER_WIDTH / 2 + DROP_SIZE + 8));
    const y = Math.round(player.body.y + PLAYER_HEIGHT - DROP_SIZE / 2);
    return this.spawnDropAt(itemId, count, x, y);
  }

  place(playerId: string, tileX: number, tileY: number, itemId: number, ownsItem: boolean, now: number): PlaceOutcome {
    const player = this.players.get(playerId);
    if (!player || !isInsideGrid(this, tileX, tileY)) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.OUT_OF_WORLD };
    if (!canReachTile(player.body, tileX, tileY)) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.OUT_OF_RANGE };
    if (!ownsItem) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.ITEM_NOT_OWNED };
    const definition = getItemDefinition(itemId);
    if (!definition || !['block', 'background', 'seed'].includes(definition.kind)) {
      return { kind: 'rejected', reason: ACTION_REJECT_REASONS.ITEM_NOT_PLACEABLE };
    }
    const index = tileY * this.width + tileX;

    if (definition.kind === 'background') {
      if ((this.background[index] ?? 0) !== ITEM_ID.blank) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.TILE_OCCUPIED };
      this.background[index] = itemId;
      return { kind: 'placed', layer: 'background', tree: null };
    }

    if ((this.foreground[index] ?? 0) !== ITEM_ID.blank) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.TILE_OCCUPIED };

    if (definition.kind === 'seed') {
      const below = tileY + 1 < this.height ? (this.foreground[index + this.width] ?? 0) : ITEM_ID.bedrock;
      if (!isSolidTile(below) || isSeedItem(below)) return { kind: 'rejected', reason: ACTION_REJECT_REASONS.SEED_NEEDS_GROUND };
      const tree: TreeState = { itemId, plantedAt: now };
      this.foreground[index] = itemId;
      this.trees.set(index, tree);
      return { kind: 'placed', layer: 'foreground', tree };
    }

    if (definition.solid && this.anyPlayerOverlapsTile(tileX, tileY)) {
      return { kind: 'rejected', reason: ACTION_REJECT_REASONS.PLAYER_IN_THE_WAY };
    }
    this.foreground[index] = itemId;
    this.tileDamage.delete(index);
    return { kind: 'placed', layer: 'foreground', tree: null };
  }

  private anyPlayerOverlapsTile(tileX: number, tileY: number): boolean {
    for (const player of this.players.values()) {
      if (bodyOverlapsRect(player.body, tileX * TILE, tileY * TILE, TILE, TILE)) return true;
    }
    return false;
  }

  playerInfo(player: WorldPlayer): PlayerInfo {
    return { playerId: player.playerId, name: player.name, x: player.body.x, y: player.body.y };
  }

  snapshot(now: number): WorldSnapshot {
    const trees: Record<number, TreeState> = {};
    for (const [index, tree] of this.trees) trees[index] = tree;
    const spawn = this.spawnPosition;
    return {
      name: this.name,
      width: this.width,
      height: this.height,
      foreground: Array.from(this.foreground),
      background: Array.from(this.background),
      trees,
      drops: Array.from(this.drops.values()),
      players: Array.from(this.players.values(), player => this.playerInfo(player)),
      spawnX: spawn.x,
      spawnY: spawn.y,
      serverNow: now,
    };
  }

  treesRecord(): Record<number, TreeState> {
    const trees: Record<number, TreeState> = {};
    for (const [index, tree] of this.trees) trees[index] = tree;
    return trees;
  }
}

export function crackStageFor(hits: number, breakHits: number): number {
  return Math.min(3, Math.floor((hits * 4) / Math.max(1, breakHits)));
}

export function isTreeGrown(tree: TreeState, now: number): boolean {
  const definition = getItemDefinition(tree.itemId);
  if (!definition) return false;
  return now - tree.plantedAt >= definition.growSeconds * 1000;
}
