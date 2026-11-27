import { getItemDefinition, isSeedItem, ITEM_ID, TICK_MILLISECONDS, CHAT_BUBBLE_MILLISECONDS } from '@repo/consts';
import { ACTION_REJECT_MESSAGES } from '@repo/exception';
import {
  canReachTile,
  crackStageFor,
  InterpolationBuffer,
  isDamagingAt,
  isSolidAt,
  isTreeGrown,
  MovementPredictor,
  type PredictionWorld,
  type TileGrid,
} from '@repo/game-core';
import type { Drop, MoveResultMessage, PlayerPositionsMessage, ServerMessage, TreeState, WorldSnapshot } from '@repo/types';
import type { Ticker } from 'pixi.js';

import { soundManager } from '@/audio/sound-manager';
import { KeyboardInput } from '@/input/keyboard-input';
import type { GameConnection } from '@/net/game-connection';
import { loadGameTextures } from '@/render/textures';
import { WorldRenderer } from '@/render/world-renderer';
import { useAppStore } from '@/store/app-store';

import { DebugStats, type DebugSnapshot } from './debug-stats';

interface LocalDamage {
  hits: number;
  lastHitAt: number;
  restoreMilliseconds: number;
}

interface RemotePlayer {
  name: string;
}

const MAX_FRAME_DELTA_MILLISECONDS = 250;
const TREE_REFRESH_MILLISECONDS = 1000;

export class GameClient {
  private grid: TileGrid | null = null;
  private worldName: string | null = null;
  private readonly trees = new Map<number, TreeState>();
  private readonly drops = new Map<number, Drop>();
  private readonly remotePlayers = new Map<string, RemotePlayer>();
  private myPlayerId: string | null = null;
  private readonly predictor = new MovementPredictor(0, 0);
  private readonly interpolation = new InterpolationBuffer();
  private spawn = { x: 0, y: 0 };
  private serverTimeOffset = 0;
  private readonly damage = new Map<number, LocalDamage>();
  private renderer: WorldRenderer | null = null;
  private attachNumber = 0;
  private readonly keyboard: KeyboardInput;
  private accumulator = 0;
  private paused = false;
  private pointer: { x: number; y: number } | null = null;
  private facing = 1;
  private lastTreeRefreshAt = 0;
  readonly stats = new DebugStats();

  private readonly predictionWorld: PredictionWorld = {
    isSolid: (tileX, tileY) => (this.grid ? isSolidAt(this.grid, tileX, tileY) : true),
    isDamaging: (tileX, tileY) => (this.grid ? isDamagingAt(this.grid, tileX, tileY) : false),
    spawn: () => this.spawn,
  };

  constructor(private readonly connection: GameConnection) {
    this.keyboard = new KeyboardInput({
      selectSlot: slotIndex => useAppStore.getState().selectSlot(slotIndex),
      toggleInventory: () => {
        const state = useAppStore.getState();
        state.setInventoryOpen(!state.inventoryOpen);
      },
      openChat: () => useAppStore.getState().setChatOpen(true),
      openMenu: () => useAppStore.getState().setMenuOpen(true),
      toggleDebug: () => useAppStore.getState().toggleDebug(),
      isMenuOpen: () => useAppStore.getState().menuOpen,
    });
  }

  get hasWorld(): boolean {
    return this.grid !== null;
  }

  get playerPosition(): { x: number; y: number } {
    return { x: this.predictor.body.x, y: this.predictor.body.y };
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  private serverNow(): number {
    return Date.now() + this.serverTimeOffset;
  }

  private readonly treeGrown = (tree: TreeState): boolean => isTreeGrown(tree, this.serverNow());

  async attach(host: HTMLElement): Promise<void> {
    const attachNumber = ++this.attachNumber;
    this.keyboard.attach();
    const textures = await loadGameTextures();
    const renderer = new WorldRenderer();
    await renderer.init(host, textures);
    if (attachNumber !== this.attachNumber) {
      renderer.destroy();
      return;
    }
    this.renderer = renderer;
    this.rebuildRenderer();
    renderer.app.canvas.addEventListener('pointermove', this.handlePointerMove);
    renderer.app.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    renderer.app.canvas.addEventListener('pointerdown', this.handlePointerDown);
    renderer.app.canvas.addEventListener('contextmenu', this.preventContextMenu);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    renderer.app.ticker.add(this.frame);
  }

  detach(): void {
    this.attachNumber++;
    this.keyboard.detach();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.renderer) {
      this.renderer.app.ticker.remove(this.frame);
      this.renderer.destroy();
    }
    this.renderer = null;
  }

  unload(): void {
    this.grid = null;
    this.worldName = null;
    this.myPlayerId = null;
    this.trees.clear();
    this.drops.clear();
    this.remotePlayers.clear();
    this.damage.clear();
    this.interpolation.clear();
  }

  private rebuildRenderer(): void {
    const renderer = this.renderer;
    if (!renderer || !this.grid) return;
    renderer.loadWorld(this.grid, this.trees, this.drops.values(), this.treeGrown);
    if (this.myPlayerId) renderer.upsertCharacter(this.myPlayerId, useAppStore.getState().username, true);
    for (const [playerId, player] of this.remotePlayers) renderer.upsertCharacter(playerId, player.name, false);
  }

  loadWorld(snapshot: WorldSnapshot, myPlayerId: string): void {
    this.grid = {
      width: snapshot.width,
      height: snapshot.height,
      foreground: Uint16Array.from(snapshot.foreground),
      background: Uint16Array.from(snapshot.background),
    };
    this.worldName = snapshot.name;
    this.serverTimeOffset = snapshot.serverNow - Date.now();
    this.trees.clear();
    for (const [index, tree] of Object.entries(snapshot.trees)) this.trees.set(Number(index), tree);
    this.drops.clear();
    for (const drop of snapshot.drops) this.drops.set(drop.id, drop);
    this.remotePlayers.clear();
    this.interpolation.clear();
    this.damage.clear();
    this.myPlayerId = myPlayerId;
    this.spawn = { x: snapshot.spawnX, y: snapshot.spawnY };
    const me = snapshot.players.find(player => player.playerId === myPlayerId);
    this.predictor.reset(me?.x ?? snapshot.spawnX, me?.y ?? snapshot.spawnY, 0);
    for (const player of snapshot.players) {
      if (player.playerId === myPlayerId) continue;
      this.remotePlayers.set(player.playerId, { name: player.name });
      this.interpolation.push(0, player.playerId, player.x, player.y, performance.now());
    }
    this.accumulator = 0;
    this.paused = false;
    this.rebuildRenderer();
  }

  handleMessage(message: ServerMessage, receivedAt: number): void {
    switch (message.type) {
      case 'moveResult':
        this.handleMoveResult(message, receivedAt);
        return;
      case 'playerPositions':
        this.handlePlayerPositions(message, receivedAt);
        return;
      case 'pong':
        this.stats.roundTripMilliseconds = receivedAt - message.sentAt;
        this.stats.serverTickAverageMs = message.tickAverageMs;
        this.stats.serverTickMaxMs = message.tickMaxMs;
        return;
      case 'tileChanged':
        this.applyTile(message.tileX, message.tileY, message.foreground, message.background, true);
        return;
      case 'treePlanted':
        this.handleTreePlanted(message.tileX, message.tileY, message.itemId, message.plantedAt);
        return;
      case 'tileDamaged':
        this.handleTileDamaged(message.tileX, message.tileY, message.crackStage);
        return;
      case 'actionRejected':
        this.handleActionRejected(message.tileX, message.tileY, message.foreground, message.background, message.reason);
        return;
      case 'dropSpawned':
        this.drops.set(message.drop.id, message.drop);
        this.renderer?.addDrop(message.drop);
        return;
      case 'dropPickedUp':
        this.handleDropPickedUp(message.dropId, message.playerId);
        return;
      case 'playerJoined':
        if (message.player.playerId === this.myPlayerId) return;
        this.remotePlayers.set(message.player.playerId, { name: message.player.name });
        this.interpolation.push(this.interpolation.latestTick, message.player.playerId, message.player.x, message.player.y, receivedAt);
        this.renderer?.upsertCharacter(message.player.playerId, message.player.name, false);
        useAppStore.getState().addChatLine('system', `${message.player.name} 님이 들어왔습니다`);
        return;
      case 'playerLeft': {
        const player = this.remotePlayers.get(message.playerId);
        this.remotePlayers.delete(message.playerId);
        this.interpolation.remove(message.playerId);
        this.renderer?.removeCharacter(message.playerId);
        if (player) useAppStore.getState().addChatLine('system', `${player.name} 님이 나갔습니다`);
        return;
      }
      case 'chatReceived':
        this.renderer?.character(message.playerId)?.say(message.message, performance.now(), CHAT_BUBBLE_MILLISECONDS);
        useAppStore.getState().addChatLine('chat', message.message, message.playerName);
        soundManager.play('chat');
        return;
      default:
        return;
    }
  }

  private handleMoveResult(message: MoveResultMessage, receivedAt: number): void {
    if (!this.grid) return;
    const result = this.predictor.reconcile(message, this.predictionWorld);
    if (result.corrected) this.stats.recordCorrection(receivedAt, result.difference);
    this.stats.pendingInputs = this.predictor.pendingInputCount;
  }

  private handlePlayerPositions(message: PlayerPositionsMessage, receivedAt: number): void {
    for (const player of message.players) {
      if (player.playerId === this.myPlayerId) continue;
      this.interpolation.push(message.serverTick, player.playerId, player.x, player.y, receivedAt);
    }
  }

  private tileIndexOf(tileX: number, tileY: number): number | null {
    const grid = this.grid;
    if (!grid || tileX < 0 || tileY < 0 || tileX >= grid.width || tileY >= grid.height) return null;
    return tileY * grid.width + tileX;
  }

  private applyTile(tileX: number, tileY: number, foreground: number, background: number, fromServer: boolean): void {
    const grid = this.grid;
    const index = this.tileIndexOf(tileX, tileY);
    if (!grid || index === null) return;
    const before = (grid.foreground[index] ?? 0) + (grid.background[index] ?? 0);
    grid.foreground[index] = foreground;
    grid.background[index] = background;
    if (!isSeedItem(foreground)) this.trees.delete(index);
    this.damage.delete(index);
    this.renderer?.setCrack(index, null);
    this.renderer?.refreshTile(index);
    if (fromServer && before > foreground + background && this.isNearMe(tileX, tileY)) soundManager.play('break');
  }

  private isNearMe(tileX: number, tileY: number): boolean {
    return canReachTile(this.predictor.body, tileX, tileY);
  }

  private handleTreePlanted(tileX: number, tileY: number, itemId: number, plantedAt: number): void {
    const index = this.tileIndexOf(tileX, tileY);
    if (index === null || !this.grid) return;
    this.grid.foreground[index] = itemId;
    this.trees.set(index, { itemId, plantedAt });
    this.renderer?.refreshTile(index);
  }

  private handleTileDamaged(tileX: number, tileY: number, crackStage: number): void {
    const index = this.tileIndexOf(tileX, tileY);
    if (index === null || !this.grid) return;
    const targetId = (this.grid.foreground[index] ?? 0) || (this.grid.background[index] ?? 0);
    const definition = getItemDefinition(targetId);
    const existing = this.damage.get(index);
    this.damage.set(index, {
      hits: existing?.hits ?? 1,
      lastHitAt: performance.now(),
      restoreMilliseconds: (definition?.restoreSeconds ?? 0) * 1000,
    });
    this.renderer?.setCrack(index, crackStage);
  }

  private handleActionRejected(tileX: number, tileY: number, foreground: number, background: number, reason: keyof typeof ACTION_REJECT_MESSAGES | string): void {
    const index = this.tileIndexOf(tileX, tileY);
    if (index !== null && this.grid) {
      this.grid.foreground[index] = foreground;
      this.grid.background[index] = background;
      if (!isSeedItem(foreground)) this.trees.delete(index);
      this.damage.delete(index);
      this.renderer?.setCrack(index, null);
      this.renderer?.refreshTile(index);
    }
    const message = (ACTION_REJECT_MESSAGES as Record<string, string>)[reason] ?? '할 수 없는 행동입니다';
    useAppStore.getState().pushToast(message, 'danger');
    soundManager.play('placeFail');
  }

  private handleDropPickedUp(dropId: number, playerId: string): void {
    const drop = this.drops.get(dropId);
    this.drops.delete(dropId);
    this.renderer?.removeDrop(dropId, true);
    if (!drop || playerId !== this.myPlayerId) return;
    const store = useAppStore.getState();
    if (drop.itemId === ITEM_ID.gems) {
      soundManager.play('gem');
      store.pushToast(`젬 +${drop.count}`, 'gem');
    } else {
      soundManager.play('pickup');
      store.pushToast(`${getItemDefinition(drop.itemId)?.name ?? '아이템'} ${drop.count}개 획득`, 'info');
    }
  }

  requestRespawn(): void {
    if (!this.grid) return;
    this.connection.sendJson({ type: 'respawn' });
    this.predictor.respawnBeforeNextInput(this.predictionWorld);
  }

  dropSelectedItem(itemId: number, count: number): void {
    this.connection.sendJson({ type: 'dropItem', itemId, count, facing: this.facing });
  }

  debugSnapshot(): DebugSnapshot {
    return this.stats.snapshot(performance.now(), this.connection.traffic.sentMoveInputs, this.connection.traffic.receivedMoveResults);
  }

  inspect(): Record<string, unknown> {
    return {
      worldName: this.worldName,
      myPlayerId: this.myPlayerId,
      body: { ...this.predictor.body },
      remotePlayers: Array.from(this.remotePlayers.keys()),
      remotePositions: Object.fromEntries(
        Array.from(this.remotePlayers.keys(), playerId => [
          playerId,
          this.interpolation.sample(playerId, this.interpolation.renderTick(performance.now(), TICK_MILLISECONDS)),
        ])
      ),
      drops: this.drops.size,
      renderedDrops: this.renderer?.dropCount ?? 0,
      renderedCharacters: this.renderer?.characterCount ?? 0,
      lastInputNumber: this.predictor.lastInputNumber,
      lastAcknowledgedInputNumber: this.predictor.lastAcknowledgedInputNumber,
      paused: this.paused,
      hover: this.renderer?.lastHover ?? null,
    };
  }

  tileAt(tileX: number, tileY: number): { foreground: number; background: number; crackStage: number | null; grown: boolean } | null {
    const index = this.tileIndexOf(tileX, tileY);
    if (index === null || !this.grid) return null;
    const tree = this.trees.get(index);
    return {
      foreground: this.grid.foreground[index] ?? 0,
      background: this.grid.background[index] ?? 0,
      crackStage: this.renderer?.crackStageAt(index) ?? null,
      grown: tree ? this.treeGrown(tree) : false,
    };
  }

  private readonly handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      this.accumulator = 0;
      this.interpolation.clear();
    }
  };

  private readonly preventContextMenu = (event: Event) => event.preventDefault();

  private readonly handlePointerMove = (event: PointerEvent) => {
    const bounds = (event.target as HTMLElement).getBoundingClientRect();
    this.pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };

  private readonly handlePointerLeave = () => {
    this.pointer = null;
  };

  private readonly handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !this.renderer || !this.grid) return;
    const state = useAppStore.getState();
    if (state.menuOpen) return;
    const bounds = (event.target as HTMLElement).getBoundingClientRect();
    const { tileX, tileY } = this.renderer.screenToTile(event.clientX - bounds.left, event.clientY - bounds.top);
    const selectedItem = state.selectedSlot === 0 ? ITEM_ID.fist : (state.hotbar[state.selectedSlot - 1] ?? null);
    const owned = selectedItem !== null && (selectedItem === ITEM_ID.fist || (state.items[selectedItem] ?? 0) > 0);
    if (!owned || selectedItem === ITEM_ID.fist) {
      this.punch(tileX, tileY);
      return;
    }
    if (selectedItem === ITEM_ID.wrench) return;
    this.place(tileX, tileY, selectedItem);
  };

  private punch(tileX: number, tileY: number): void {
    const grid = this.grid;
    const index = this.tileIndexOf(tileX, tileY);
    if (!grid || index === null) return;
    const foregroundId = grid.foreground[index] ?? 0;
    const backgroundId = grid.background[index] ?? 0;
    const targetId = foregroundId || backgroundId;
    if (targetId === 0) return;
    const now = performance.now();
    this.renderer?.character(this.myPlayerId ?? '')?.punch(now, tileX * 32 + 16);
    this.facing = tileX * 32 + 16 >= this.predictor.body.x + 10 ? 1 : -1;
    this.connection.sendJson({ type: 'punchTile', tileX, tileY });
    if (isSeedItem(foregroundId)) {
      soundManager.play('punch');
      return;
    }
    const definition = getItemDefinition(targetId);
    const previous = this.damage.get(index);
    const restoreMilliseconds = (definition?.restoreSeconds ?? 0) * 1000;
    const hits = previous && now - previous.lastHitAt < restoreMilliseconds ? previous.hits + 1 : 1;
    this.damage.set(index, { hits, lastHitAt: now, restoreMilliseconds });
    if (definition?.breakable && hits >= definition.breakHits && this.isNearMe(tileX, tileY)) {
      if (foregroundId) grid.foreground[index] = 0;
      else grid.background[index] = 0;
      this.damage.delete(index);
      this.renderer?.setCrack(index, null);
      this.renderer?.refreshTile(index);
      soundManager.play('break');
      return;
    }
    const stage = definition?.breakable ? crackStageFor(hits, definition.breakHits) : 0;
    this.renderer?.setCrack(index, stage);
    soundManager.play('punchBlock');
  }

  private place(tileX: number, tileY: number, itemId: number): void {
    const grid = this.grid;
    const index = this.tileIndexOf(tileX, tileY);
    if (!grid || index === null) return;
    const definition = getItemDefinition(itemId);
    if (!definition) return;
    this.renderer?.character(this.myPlayerId ?? '')?.punch(performance.now(), tileX * 32 + 16);
    this.connection.sendJson({ type: 'placeTile', tileX, tileY, itemId });
    if (definition.kind === 'background') {
      if ((grid.background[index] ?? 0) === 0) grid.background[index] = itemId;
    } else if ((grid.foreground[index] ?? 0) === 0) {
      grid.foreground[index] = itemId;
      if (definition.kind === 'seed') this.trees.set(index, { itemId, plantedAt: this.serverNow() });
    }
    this.renderer?.refreshTile(index);
    soundManager.play('place');
  }

  private simulateTick(): void {
    if (!this.grid || this.paused) return;
    const state = useAppStore.getState();
    const input = this.keyboard.read(state.menuOpen);
    const wasOnGround = this.predictor.body.onGround;
    const result = this.predictor.applyInput(input, this.predictionWorld);
    this.connection.sendMoveInput(result.inputNumber, input.left, input.right, input.jump);
    if (wasOnGround && input.jump && this.predictor.body.velocityY < 0) soundManager.play('jump');
    if (this.predictor.body.velocityX > 1) this.facing = 1;
    else if (this.predictor.body.velocityX < -1) this.facing = -1;
    if (result.touchedDamagingTile) {
      this.connection.sendJson({ type: 'respawn' });
      this.predictor.respawnBeforeNextInput(this.predictionWorld);
      state.pushToast('용암에 닿아 문으로 돌아왔습니다', 'danger');
    }
  }

  private readonly frame = (ticker: Ticker) => {
    const renderer = this.renderer;
    if (!renderer) return;
    const delta = ticker.deltaMS;
    this.stats.recordFrame(delta);
    const now = performance.now();
    this.accumulator += Math.min(delta, MAX_FRAME_DELTA_MILLISECONDS);
    while (this.accumulator >= TICK_MILLISECONDS) {
      this.accumulator -= TICK_MILLISECONDS;
      this.simulateTick();
    }
    if (!this.grid || !this.myPlayerId) return;
    const alpha = this.accumulator / TICK_MILLISECONDS;
    const body = this.predictor.body;
    const previous = this.predictor.previous;
    const myX = previous.x + (body.x - previous.x) * alpha;
    const myY = previous.y + (body.y - previous.y) * alpha;
    renderer.setCamera(myX + 10, myY + 15);
    renderer.character(this.myPlayerId)?.update(myX, myY, now, delta);
    const renderTick = this.interpolation.renderTick(now, TICK_MILLISECONDS);
    for (const playerId of this.remotePlayers.keys()) {
      const position = this.interpolation.sample(playerId, renderTick);
      if (position) renderer.character(playerId)?.update(position.x, position.y, now, delta);
    }
    this.stats.interpolationBufferTicks = this.interpolation.bufferedTicks(renderTick);
    if (this.pointer) {
      const { tileX, tileY } = renderer.screenToTile(this.pointer.x, this.pointer.y);
      renderer.setHover({ tileX, tileY, inRange: canReachTile(body, tileX, tileY) });
    } else {
      renderer.setHover(null);
    }
    for (const [index, entry] of this.damage) {
      if (now - entry.lastHitAt >= entry.restoreMilliseconds) {
        this.damage.delete(index);
        renderer.setCrack(index, null);
      }
    }
    if (now - this.lastTreeRefreshAt > TREE_REFRESH_MILLISECONDS) {
      this.lastTreeRefreshAt = now;
      renderer.refreshTrees();
    }
  };
}
