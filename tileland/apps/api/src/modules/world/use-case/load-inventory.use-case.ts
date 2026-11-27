import { Injectable } from '@nestjs/common';
import { PrismaService } from '@repo/server-shared';

export interface LoadedInventory {
  gems: number;
  items: Map<number, number>;
}

@Injectable()
export class LoadInventoryUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string): Promise<LoadedInventory> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { inventory: true } });
    const items = new Map<number, number>();
    for (const entry of user.inventory) {
      if (entry.count > 0) items.set(entry.itemId, entry.count);
    }
    return { gems: user.gems, items };
  }
}
