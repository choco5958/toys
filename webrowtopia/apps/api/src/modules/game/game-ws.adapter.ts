import { INestApplicationContext } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import type { IncomingMessage } from 'http';
import type { ServerOptions } from 'ws';

import { HandshakeAuthenticator } from '../auth/handshake-authenticator';

const UNAUTHORIZED_STATUS = 401;

export class GameWsAdapter extends WsAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly authenticator: HandshakeAuthenticator
  ) {
    super(app, { messageParser: () => undefined });
  }

  create(port: number, options: ServerOptions & { path?: string } = {}): ReturnType<WsAdapter['create']> {
    return super.create(port, {
      ...options,
      perMessageDeflate: false,
      verifyClient: (info: { req: IncomingMessage }, callback: (result: boolean, code?: number) => void) => {
        const accepted = this.authenticator.authenticate(info.req);
        callback(accepted, accepted ? undefined : UNAUTHORIZED_STATUS);
      },
    });
  }
}
