import { Injectable } from '@nestjs/common';
import type { IncomingMessage } from 'http';

import { AccessTokenPayload, AccessTokenService } from './access-token.service';

@Injectable()
export class HandshakeAuthenticator {
  private readonly authenticated = new WeakMap<IncomingMessage, AccessTokenPayload>();

  constructor(private readonly accessTokenService: AccessTokenService) {}

  authenticate(request: IncomingMessage): boolean {
    const url = new URL(request.url ?? '/', 'ws://localhost');
    const token = url.searchParams.get('token');
    if (!token) return false;
    const payload = this.accessTokenService.verify(token);
    if (!payload) return false;
    this.authenticated.set(request, payload);
    return true;
  }

  payloadOf(request: IncomingMessage): AccessTokenPayload | undefined {
    return this.authenticated.get(request);
  }
}
