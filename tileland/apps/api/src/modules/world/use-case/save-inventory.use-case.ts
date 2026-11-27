import { Injectable } from '@nestjs/common';
import { PrismaService } from '@repo/server-shared';
import type { InventoryEntry } from '@repo/types';

export interface InventoryChange {
  userId: string;
  items: InventoryEntry[];
  gems: number | null;
}

@Injectable()
export class SaveInventoryUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(change: InventoryChange): Promise<void> {
    await this.prisma.$transaction(async transaction => {
      for (const entry of change.items) {
        if (entry.count <= 0) {
          await transaction.inventory.deleteMany({ where: { userId: change.userId, itemId: entry.itemId } });
        } else {
          await transaction.inventory.upsert({
            where: { userId_itemId: { userId: change.userId, itemId: entry.itemId } },
            create: { userId: change.userId, itemId: entry.itemId, count: entry.count },
            update: { count: entry.count },
          });
        }
      }
      if (change.gems !== null) {
        await transaction.user.update({ where: { id: change.userId }, data: { gems: change.gems } });
      }
    });
  }
}
