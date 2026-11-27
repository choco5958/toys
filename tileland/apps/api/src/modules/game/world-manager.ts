import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { WORLD_AUTOSAVE_MILLISECONDS } from '@repo/consts';
import { generateWorld, type PickupPermission, WorldSimulation } from '@repo/game-core';
import { encodeMoveResult, PlayerPositionsEncoder, type PlayerPositionSource } from '@repo/protocol';

import { LoadWorldUseCase } from '../world/use-case/load-world.use-case';
import { SaveWorldUseCase } from '../world/use-case/save-world.use-case';
import { LoadedWorld, type TickListener } from './loaded-world';

@Injectable()
export class WorldManager implements OnModuleDestroy {
  private readonly logger = new Logger(WorldManager.name);
  private readonly worlds = new Map<string, LoadedWorld>();
  private readonly loading = new Map<string, Promise<LoadedWorld>>();
  private readonly saving = new Map<string, Promise<void>>();
  private readonly autosaveTimer: NodeJS.Timeout;

  constructor(
    private readonly loadWorldUseCase: LoadWorldUseCase,
    private readonly saveWorldUseCase: SaveWorldUseCase
  ) {
    this.autosaveTimer = setInterval(() => this.autosave(), WORLD_AUTOSAVE_MILLISECONDS);
    this.warmUpHotPaths();
  }

  private warmUpHotPaths(): void {
    const generated = generateWorld(1);
    const simulation = new WorldSimulation({ ...generated, name: 'WARMUP', trees: {}, drops: [] }, Math.random);
    const players = [simulation.addPlayer('a', 'a'), simulation.addPlayer('b', 'b'), simulation.addPlayer('c', 'c')];
    const encoder = new PlayerPositionsEncoder();
    const sources: PlayerPositionSource[] = players.map(player => ({ numericId: player.numericId, x: 0, y: 0 }));
    let inputNumber = 0;
    for (let tick = 0; tick < 600; tick++) {
      for (const player of players) {
        inputNumber++;
        const phase = Math.floor(tick / 40) % 4;
        simulation.queueInput(player.playerId, inputNumber, { left: phase === 1, right: phase === 0 || phase === 3, jump: phase >= 2 });
      }
      simulation.tick(() => true);
      players.forEach((player, index) => {
        const source = sources[index];
        if (source) {
          source.x = player.body.x;
          source.y = player.body.y;
        }
        encodeMoveResult({ inputNumber: player.lastProcessedInputNumber, ...player.body });
      });
      Buffer.from(encoder.encode(simulation.serverTick, sources, sources.length));
    }
  }

  get loadedWorldNames(): string[] {
    return Array.from(this.worlds.keys());
  }

  async acquire(name: string, canPickUp: PickupPermission, listener: TickListener): Promise<LoadedWorld> {
    const loaded = this.worlds.get(name);
    if (loaded) return loaded;
    const inFlight = this.loading.get(name);
    if (inFlight) return inFlight;
    const promise = this.load(name, canPickUp, listener);
    this.loading.set(name, promise);
    try {
      return await promise;
    } finally {
      this.loading.delete(name);
    }
  }

  private async load(name: string, canPickUp: PickupPermission, listener: TickListener): Promise<LoadedWorld> {
    await (this.saving.get(name) ?? Promise.resolve());
    const state = await this.loadWorldUseCase.execute(name);
    const simulation = new WorldSimulation(state, Math.random);
    const world = new LoadedWorld(simulation, canPickUp, listener);
    this.worlds.set(name, world);
    world.start();
    this.logger.log(`월드 로드: ${name}, 틱 루프 시작`);
    return world;
  }

  releaseIfEmpty(world: LoadedWorld): void {
    if (world.sessions.size > 0) return;
    if (this.worlds.get(world.simulation.name) !== world) return;
    world.stop();
    this.worlds.delete(world.simulation.name);
    this.logger.log(`월드 언로드: ${world.simulation.name}, 틱 루프 정지`);
    this.save(world);
  }

  private save(world: LoadedWorld): void {
    const name = world.simulation.name;
    const previous = this.saving.get(name) ?? Promise.resolve();
    const next = previous
      .then(() => this.saveWorldUseCase.execute(world.simulation))
      .catch((error: unknown) => this.logger.error(`월드 저장 실패 ${name}: ${String(error)}`));
    this.saving.set(name, next);
    void next.then(() => {
      if (this.saving.get(name) === next) this.saving.delete(name);
    });
  }

  private autosave(): void {
    for (const world of this.worlds.values()) this.save(world);
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.autosaveTimer);
    for (const world of this.worlds.values()) {
      world.stop();
      this.save(world);
    }
    await Promise.all(this.saving.values());
  }
}
