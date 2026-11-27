import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import {
  AllExceptionFilter,
  createLoggerConfig,
  CustomExceptionFilter,
  DatabaseModule,
  env,
  LoggingInterceptor,
  TransformInterceptor,
} from '@repo/server-shared';
import { WinstonModule } from 'nest-winston';

import { AuthModule } from './modules/auth/auth.module';
import { GameModule } from './modules/game/game.module';
import { WorldModule } from './modules/world/world.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    WorldModule,
    GameModule,
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60000, limit: 600 }],
    }),
    WinstonModule.forRootAsync({
      useFactory: () => createLoggerConfig(env.APP_ENV),
    }),
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionFilter },
    { provide: APP_FILTER, useClass: CustomExceptionFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule {}
