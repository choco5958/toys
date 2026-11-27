import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { APP_ENV } from '@repo/consts';
import { AUTH_EXCEPTION_CODES, AUTH_EXCEPTION_MESSAGES } from '@repo/exception';
import { CustomException, env, initEnv } from '@repo/server-shared';
import helmet from 'helmet';

import { AppModule } from './app.module';
import { HandshakeAuthenticator } from './modules/auth/handshake-authenticator';
import { GameWsAdapter } from './modules/game/game-ws.adapter';

function setupSwagger(app: INestApplication) {
  if (env.APP_ENV === APP_ENV.PRODUCTION) {
    return;
  }
  const config = new DocumentBuilder()
    .setTitle('Webrowtopia API')
    .setDescription('회원가입과 로그인 HTTP API. 게임 진행은 WebSocket /game 으로 한다.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, { jsonDocumentUrl: 'api/json' });
}

async function bootstrap() {
  initEnv();

  const app = await NestFactory.create(AppModule);

  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      exceptionFactory: () =>
        new CustomException({
          message: AUTH_EXCEPTION_MESSAGES[AUTH_EXCEPTION_CODES.INVALID_INPUT],
          errorCode: AUTH_EXCEPTION_CODES.INVALID_INPUT,
          statusCode: 400,
        }),
    })
  );
  app.enableCors({ origin: [/^https?:\/\/localhost(:[0-9]{1,5})?$/, /^https?:\/\/127\.0\.0\.1(:[0-9]{1,5})?$/] });
  app.use(helmet());
  app.useWebSocketAdapter(new GameWsAdapter(app, app.get(HandshakeAuthenticator)));

  setupSwagger(app);

  await app.listen(env.API_PORT);
}
void bootstrap();
