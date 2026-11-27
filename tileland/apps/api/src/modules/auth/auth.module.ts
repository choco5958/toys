import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '@repo/server-shared';

import { AccessTokenService } from './access-token.service';
import { AuthController } from './auth.controller';
import { HandshakeAuthenticator } from './handshake-authenticator';
import { SignInUseCase } from './use-case/sign-in.use-case';
import { SignUpUseCase } from './use-case/sign-up.use-case';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: env.JWT_SECRET,
        signOptions: { expiresIn: env.JWT_EXPIRES_IN_SECONDS },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AccessTokenService, HandshakeAuthenticator, SignUpUseCase, SignInUseCase],
  exports: [AccessTokenService, HandshakeAuthenticator],
})
export class AuthModule {}
