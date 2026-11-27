import { Injectable, Logger } from '@nestjs/common';
import type { InventoryEntry } from '@repo/types';

import { LoadedInventory, LoadInventoryUseCase } from '../world/use-case/load-inventory.use-case';
import { SaveInventoryUseCase } from '../world/use-case/save-inventory.use-case';

@Injectable()
export class InventoryLedger {
  private readonly logger = new Logger(InventoryLedger.name);
  private readonly pendingByUser = new Map<string, Promise<void>>();

  constructor(
    private readonly loadInventoryUseCase: LoadInventoryUseCase,
    private readonly saveInventoryUseCase: SaveInventoryUseCase
  ) {}

  async load(userId: string): Promise<LoadedInventory> {
    await (this.pendingByUser.get(userId) ?? Promise.resolve());
    return this.loadInventoryUseCase.execute(userId);
  }

  persist(userId: string, items: InventoryEntry[], gems: number | null): void {
    const previous = this.pendingByUser.get(userId) ?? Promise.resolve();
    const next = previous
      .then(() => this.saveInventoryUseCase.execute({ userId, items, gems }))
      .catch((error: unknown) => {
        this.logger.error(`인벤토리 저장 실패: ${String(error)}`);
      });
    this.pendingByUser.set(userId, next);
    void next.then(() => {
      if (this.pendingByUser.get(userId) === next) this.pendingByUser.delete(userId);
    });
  }
}
