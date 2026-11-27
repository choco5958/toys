import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { WorldModule } from '../world/world.module';
import { GameGateway } from './game.gateway';
import { GameService } from './game.service';
import { InventoryLedger } from './inventory-ledger';
import { WorldManager } from './world-manager';

@Module({
  imports: [AuthModule, WorldModule],
  providers: [GameGateway, GameService, WorldManager, InventoryLedger],
})
export class GameModule {}
