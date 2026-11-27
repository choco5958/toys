import { Injectable, Logger } from '@nestjs/common';
import {
  CHAT_MESSAGE_MAX_LENGTH,
  getItemDefinition,
  ITEM_ID,
  ITEM_MAX_STACK,
  WS_CLOSE_CODE,
} from '@repo/consts';
import { ACTION_REJECT_REASONS, type ActionRejectReason, WORLD_EXCEPTION_CODES, WORLD_EXCEPTION_MESSAGES } from '@repo/exception';
import { isValidWorldName, normalizeWorldName, type PickupEvent, type PickupPermission } from '@repo/game-core';
import { encodePong } from '@repo/protocol';
import type { Drop, InventoryEntry } from '@repo/types';
import type WebSocket from 'ws';

import { InventoryLedger } from './inventory-ledger';
import type { LoadedWorld, TickListener } from './loaded-world';
import { PlayerSession } from './player-session';
import { WorldManager } from './world-manager';

@Injectable()
export class GameService implements TickListener {
  private readonly logger = new Logger(GameService.name);
  private readonly sessionsByUser = new Map<string, PlayerSession>();

  constructor(
    private readonly worldManager: WorldManager,
    private readonly inventoryLedger: InventoryLedger
  ) {}

  private readonly canPickUp: PickupPermission = (player, drop) => {
    if (drop.itemId === ITEM_ID.gems) return true;
    const session = this.sessionsByUser.get(player.userId);
    if (!session) return false;
    return session.countOf(drop.itemId) + drop.count <= ITEM_MAX_STACK;
  };

  async connect(socket: WebSocket, userId: string, username: string): Promise<PlayerSession> {
    const previous = this.sessionsByUser.get(userId);
    if (previous) {
      previous.sendJson({ type: 'sessionReplaced' });
      this.disconnect(previous);
      previous.socket.close(WS_CLOSE_CODE.replacedByNewLogin, 'replaced');
    }
    const session = new PlayerSession(socket, userId, username);
    this.sessionsByUser.set(userId, session);
    const inventory = await this.inventoryLedger.load(userId);
    session.gems = inventory.gems;
    for (const [itemId, count] of inventory.items) session.items.set(itemId, count);
    session.ready = true;
    session.sendJson({
      type: 'sessionReady',
      userId,
      username,
      gems: session.gems,
      items: Array.from(session.items, ([itemId, count]) => ({ itemId, count })),
    });
    return session;
  }

  disconnect(session: PlayerSession): void {
    if (session.closed) return;
    this.leaveWorld(session);
    session.closed = true;
    if (this.sessionsByUser.get(session.userId) === session) this.sessionsByUser.delete(session.userId);
  }

  async joinWorld(session: PlayerSession, rawName: string): Promise<void> {
    const worldName = normalizeWorldName(typeof rawName === 'string' ? rawName : '');
    if (!isValidWorldName(worldName)) {
      session.sendJson({
        type: 'joinRejected',
        worldName,
        reason: WORLD_EXCEPTION_MESSAGES[WORLD_EXCEPTION_CODES.INVALID_WORLD_NAME],
      });
      return;
    }
    this.leaveWorld(session);
    const requestNumber = ++session.joinRequestNumber;
    const world = await this.worldManager.acquire(worldName, this.canPickUp, this);
    if (session.closed || requestNumber !== session.joinRequestNumber || session.world) {
      this.worldManager.releaseIfEmpty(world);
      return;
    }
    const player = world.simulation.addPlayer(session.userId, session.username);
    session.world = world;
    session.player = player;
    world.sessions.set(player.playerId, session);
    session.sendJson({ type: 'worldData', world: world.simulation.snapshot(Date.now()), myPlayerId: player.playerId });
    world.broadcast({ type: 'playerJoined', player: world.simulation.playerInfo(player) }, session);
  }

  leaveWorld(session: PlayerSession): void {
    session.joinRequestNumber++;
    const world = session.world;
    const player = session.player;
    session.world = null;
    session.player = null;
    if (!world || !player) return;
    world.simulation.removePlayer(player.playerId);
    world.sessions.delete(player.playerId);
    world.broadcast({ type: 'playerLeft', playerId: player.playerId });
    this.worldManager.releaseIfEmpty(world);
  }

  queueMoveInput(session: PlayerSession, inputNumber: number, left: boolean, right: boolean, jump: boolean): void {
    if (!session.world || !session.player) return;
    session.world.simulation.queueInput(session.player.playerId, inputNumber, { left, right, jump });
  }

  respawn(session: PlayerSession): void {
    if (!session.world || !session.player) return;
    session.world.simulation.queueRespawn(session.player.playerId);
  }

  answerPing(session: PlayerSession, sentAt: number): void {
    const timing = session.world?.tickTiming;
    session.sendBinary(
      encodePong({ sentAt, tickAverageMs: timing?.average() ?? 0, tickMaxMs: timing?.maximum() ?? 0 })
    );
  }

  private rejectAction(session: PlayerSession, world: LoadedWorld, tileX: number, tileY: number, reason: ActionRejectReason): void {
    const inside = tileX >= 0 && tileY >= 0 && tileX < world.simulation.width && tileY < world.simulation.height;
    const index = tileY * world.simulation.width + tileX;
    session.sendJson({
      type: 'actionRejected',
      tileX,
      tileY,
      foreground: inside ? (world.simulation.foreground[index] ?? 0) : 0,
      background: inside ? (world.simulation.background[index] ?? 0) : 0,
      reason,
    });
  }

  private broadcastTile(world: LoadedWorld, tileX: number, tileY: number): void {
    const index = tileY * world.simulation.width + tileX;
    world.broadcast({
      type: 'tileChanged',
      tileX,
      tileY,
      foreground: world.simulation.foreground[index] ?? 0,
      background: world.simulation.background[index] ?? 0,
    });
  }

  private broadcastDrops(world: LoadedWorld, drops: Drop[]): void {
    for (const drop of drops) world.broadcast({ type: 'dropSpawned', drop });
  }

  punchTile(session: PlayerSession, tileX: number, tileY: number): void {
    const world = session.world;
    const player = session.player;
    if (!world || !player || !Number.isInteger(tileX) || !Number.isInteger(tileY)) return;
    const outcome = world.simulation.punch(player.playerId, tileX, tileY, Date.now());
    switch (outcome.kind) {
      case 'rejected':
        this.rejectAction(session, world, tileX, tileY, outcome.reason);
        return;
      case 'damaged':
        world.broadcast({ type: 'tileDamaged', tileX, tileY, crackStage: outcome.crackStage });
        return;
      case 'broken':
      case 'harvested':
        this.broadcastTile(world, tileX, tileY);
        this.broadcastDrops(world, outcome.drops);
        return;
    }
  }

  placeTile(session: PlayerSession, tileX: number, tileY: number, itemId: number): void {
    const world = session.world;
    const player = session.player;
    if (!world || !player || !Number.isInteger(tileX) || !Number.isInteger(tileY)) return;
    const owns = Number.isInteger(itemId) && session.countOf(itemId) > 0;
    const outcome = world.simulation.place(player.playerId, tileX, tileY, itemId, owns, Date.now());
    if (outcome.kind === 'rejected') {
      this.rejectAction(session, world, tileX, tileY, outcome.reason);
      return;
    }
    this.changeItems(session, [{ itemId, count: session.countOf(itemId) - 1 }], null);
    this.broadcastTile(world, tileX, tileY);
    if (outcome.tree) {
      world.broadcast({ type: 'treePlanted', tileX, tileY, itemId: outcome.tree.itemId, plantedAt: outcome.tree.plantedAt });
    }
  }

  dropItem(session: PlayerSession, itemId: number, count: number, facing: number): void {
    const world = session.world;
    const player = session.player;
    if (!world || !player) return;
    const definition = getItemDefinition(itemId);
    const amount = Math.floor(count);
    if (!definition?.droppable || !Number.isFinite(amount) || amount <= 0 || session.countOf(itemId) < amount) {
      this.rejectAction(session, world, -1, -1, ACTION_REJECT_REASONS.ITEM_NOT_DROPPABLE);
      return;
    }
    this.changeItems(session, [{ itemId, count: session.countOf(itemId) - amount }], null);
    const drop = world.simulation.spawnDropInFrontOf(player, facing, itemId, amount);
    world.broadcast({ type: 'dropSpawned', drop });
  }

  sendChat(session: PlayerSession, message: string): void {
    const world = session.world;
    const player = session.player;
    if (!world || !player || typeof message !== 'string') return;
    const trimmed = message.trim().slice(0, CHAT_MESSAGE_MAX_LENGTH);
    if (trimmed.length === 0) return;
    world.broadcast({ type: 'chatReceived', playerId: player.playerId, playerName: session.username, message: trimmed });
  }

  onPickups(world: LoadedWorld, events: PickupEvent[]): void {
    for (const event of events) {
      world.broadcast({ type: 'dropPickedUp', dropId: event.drop.id, playerId: event.player.playerId });
      const session = world.sessions.get(event.player.playerId) ?? this.sessionsByUser.get(event.player.userId);
      if (!session) continue;
      if (event.drop.itemId === ITEM_ID.gems) {
        this.changeItems(session, [], session.gems + event.drop.count);
      } else {
        this.changeItems(session, [{ itemId: event.drop.itemId, count: session.countOf(event.drop.itemId) + event.drop.count }], null);
      }
    }
  }

  private changeItems(session: PlayerSession, items: InventoryEntry[], gems: number | null): void {
    for (const entry of items) {
      if (entry.count <= 0) session.items.delete(entry.itemId);
      else session.items.set(entry.itemId, entry.count);
    }
    if (gems !== null) session.gems = gems;
    session.sendJson({ type: 'inventoryChanged', items, gems: session.gems });
    this.inventoryLedger.persist(session.userId, items, gems);
  }

  describeState(): { sessions: number; worlds: string[] } {
    return { sessions: this.sessionsByUser.size, worlds: this.worldManager.loadedWorldNames };
  }

  logConnection(username: string, connected: boolean): void {
    this.logger.log(`${username} ${connected ? '접속' : '접속 종료'}`);
  }
}
