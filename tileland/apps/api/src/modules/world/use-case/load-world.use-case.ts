import { Injectable, Logger } from '@nestjs/common';
import { encodeTiles, generateWorld, seedForWorldName, decodeTiles, type WorldState } from '@repo/game-core';
import { PrismaService } from '@repo/server-shared';

import { parseDrops, parseTrees } from '../world-record';

@Injectable()
export class LoadWorldUseCase {
  private readonly logger = new Logger(LoadWorldUseCase.name);

  constructor(private readonly prisma: PrismaService) {}

  async execute(name: string): Promise<WorldState> {
    const record = await this.prisma.world.findUnique({ where: { name } });
    if (record) {
      const tiles = decodeTiles(new Uint8Array(record.tiles), record.width, record.height);
      return {
        name,
        seed: record.seed,
        width: record.width,
        height: record.height,
        foreground: tiles.foreground,
        background: tiles.background,
        trees: parseTrees(record.trees),
        drops: parseDrops(record.drops),
      };
    }
    const seed = seedForWorldName(name);
    const generated = generateWorld(seed);
    await this.prisma.world.create({
      data: {
        name,
        seed,
        width: generated.width,
        height: generated.height,
        tiles: Buffer.from(encodeTiles(generated)),
        trees: {},
        drops: [],
      },
    });
    this.logger.log(`월드 생성: ${name} (seed ${seed})`);
    return {
      name,
      seed,
      width: generated.width,
      height: generated.height,
      foreground: generated.foreground,
      background: generated.background,
      trees: {},
      drops: [],
    };
  }
}
