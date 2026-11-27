import { TICK_MILLISECONDS } from '@repo/consts';
import { TickTimingWindow, type PickupEvent, type PickupPermission, type WorldSimulation } from '@repo/game-core';
import { encodeMoveResult, PlayerPositionsEncoder, type PlayerPositionSource } from '@repo/protocol';
import type { JsonServerMessage } from '@repo/types';
import { encodeJsonMessage } from '@repo/protocol';
import { performance } from 'perf_hooks';

import type { PlayerSession } from './player-session';

const MAX_CATCH_UP_MILLISECONDS = 250;
const LOOP_INTERVAL_MILLISECONDS = 1;

export interface TickListener {
  onPickups(world: LoadedWorld, events: PickupEvent[]): void;
}

export class LoadedWorld {
  readonly sessions = new Map<string, PlayerSession>();
  readonly tickTiming = new TickTimingWindow(60);
  private readonly positionsEncoder = new PlayerPositionsEncoder();
  private loopTimer: NodeJS.Timeout | null = null;
  private lastLoopAt = 0;
  private accumulator = 0;
  private readonly pendingPickups: PickupEvent[] = [];
  private readonly positionSources: PlayerPositionSource[] = [];

  constructor(
    readonly simulation: WorldSimulation,
    private readonly canPickUp: PickupPermission,
    private readonly listener: TickListener
  ) {}

  get isRunning(): boolean {
    return this.loopTimer !== null;
  }

  start(): void {
    if (this.loopTimer) return;
    this.lastLoopAt = performance.now();
    this.accumulator = 0;
    this.loopTimer = setInterval(() => this.loop(), LOOP_INTERVAL_MILLISECONDS);
  }

  stop(): void {
    if (!this.loopTimer) return;
    clearInterval(this.loopTimer);
    this.loopTimer = null;
  }

  broadcast(message: JsonServerMessage, except?: PlayerSession): void {
    const encoded = encodeJsonMessage(message);
    for (const session of this.sessions.values()) {
      if (session === except || session.closed) continue;
      if (session.socket.readyState === session.socket.OPEN) session.socket.send(encoded);
    }
  }

  private loop(): void {
    const now = performance.now();
    this.accumulator += now - this.lastLoopAt;
    this.lastLoopAt = now;
    if (this.accumulator > MAX_CATCH_UP_MILLISECONDS) this.accumulator = MAX_CATCH_UP_MILLISECONDS;
    while (this.accumulator >= TICK_MILLISECONDS) {
      this.accumulator -= TICK_MILLISECONDS;
      this.runTick();
    }
    if (this.pendingPickups.length > 0) {
      const events = this.pendingPickups.splice(0, this.pendingPickups.length);
      setImmediate(() => this.listener.onPickups(this, events));
    }
  }

  private runTick(): void {
    const startedAt = performance.now();
    const pickups = this.simulation.tick(this.canPickUp);
    for (const event of pickups) this.pendingPickups.push(event);

    for (const session of this.sessions.values()) {
      const player = session.player;
      if (!player?.processedThisTick) continue;
      session.sendBinary(
        encodeMoveResult({
          inputNumber: player.lastProcessedInputNumber,
          x: player.body.x,
          y: player.body.y,
          velocityX: player.body.velocityX,
          velocityY: player.body.velocityY,
          onGround: player.body.onGround,
        })
      );
    }

    const sources = this.positionSources;
    let count = 0;
    for (const player of this.simulation.players.values()) {
      let source = sources[count];
      if (!source) {
        source = { numericId: 0, x: 0, y: 0 };
        sources.push(source);
      }
      source.numericId = player.numericId;
      source.x = player.body.x;
      source.y = player.body.y;
      count++;
    }
    sources.length = count;
    const positions = Buffer.from(this.positionsEncoder.encode(this.simulation.serverTick, sources, count));
    for (const session of this.sessions.values()) session.sendBinary(positions);

    this.tickTiming.push(performance.now() - startedAt);
  }
}
