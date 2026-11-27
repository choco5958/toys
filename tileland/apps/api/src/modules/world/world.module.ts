import { Module } from '@nestjs/common';

import { LoadInventoryUseCase } from './use-case/load-inventory.use-case';
import { LoadWorldUseCase } from './use-case/load-world.use-case';
import { SaveInventoryUseCase } from './use-case/save-inventory.use-case';
import { SaveWorldUseCase } from './use-case/save-world.use-case';

@Module({
  providers: [LoadWorldUseCase, SaveWorldUseCase, LoadInventoryUseCase, SaveInventoryUseCase],
  exports: [LoadWorldUseCase, SaveWorldUseCase, LoadInventoryUseCase, SaveInventoryUseCase],
})
export class WorldModule {}
