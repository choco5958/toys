import { Injectable } from '@nestjs/common';
import { encodeTiles, type WorldSimulation } from '@repo/game-core';
import { PrismaService } from '@repo/server-shared';

@Injectable()
export class SaveWorldUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(world: WorldSimulation): Promise<void> {
    const tiles = Buffer.from(encodeTiles(world));
    const trees: Record<string, { itemId: number; plantedAt: number }> = {};
    for (const [index, tree] of world.trees) trees[String(index)] = { itemId: tree.itemId, plantedAt: tree.plantedAt };
    const drops = Array.from(world.drops.values(), drop => ({
      id: drop.id,
      itemId: drop.itemId,
      count: drop.count,
      x: drop.x,
      y: drop.y,
    }));
    await this.prisma.world.upsert({
      where: { name: world.name },
      create: { name: world.name, seed: world.seed, width: world.width, height: world.height, tiles, trees, drops },
      update: { tiles, trees, drops },
    });
  }
}
