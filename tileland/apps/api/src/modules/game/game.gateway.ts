import { Logger } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway } from '@nestjs/websockets';
import { decodeBinaryClientMessage, decodeJsonClientMessage } from '@repo/protocol';
import type { JsonClientMessage } from '@repo/types';
import type { IncomingMessage } from 'http';
import type WebSocket from 'ws';

import { HandshakeAuthenticator } from '../auth/handshake-authenticator';
import { GameService } from './game.service';
import type { PlayerSession } from './player-session';

@WebSocketGateway({ path: '/game' })
export class GameGateway implements OnGatewayConnection {
  private readonly logger = new Logger(GameGateway.name);

  constructor(
    private readonly gameService: GameService,
    private readonly authenticator: HandshakeAuthenticator
  ) {}

  handleConnection(socket: WebSocket, request: IncomingMessage): void {
    const payload = this.authenticator.payloadOf(request);
    if (!payload) {
      socket.close(4401, 'unauthorized');
      return;
    }
    request.socket.setNoDelay(true);
    let session: PlayerSession | null = null;
    const pending: { data: WebSocket.RawData; isBinary: boolean }[] = [];

    socket.on('message', (data, isBinary) => {
      if (!session?.ready) {
        pending.push({ data, isBinary });
        return;
      }
      this.route(session, data, isBinary);
    });
    socket.on('close', () => {
      if (session) {
        this.gameService.disconnect(session);
        this.gameService.logConnection(session.username, false);
      }
    });

    this.gameService.connect(socket, payload.sub, payload.username).then(created => {
      session = created;
      this.gameService.logConnection(created.username, true);
      if (socket.readyState !== socket.OPEN) {
        this.gameService.disconnect(created);
        return;
      }
      for (const message of pending.splice(0, pending.length)) this.route(created, message.data, message.isBinary);
    }).catch((error: unknown) => {
      this.logger.error(`세션 준비 실패: ${String(error)}`);
      socket.close(1011, 'session failed');
    });
  }

  private route(session: PlayerSession, data: WebSocket.RawData, isBinary: boolean): void {
    if (session.closed) return;
    if (isBinary) {
      const buffer = Array.isArray(data) ? Buffer.concat(data) : data instanceof ArrayBuffer ? Buffer.from(data) : data;
      const message = decodeBinaryClientMessage(buffer);
      if (!message) return;
      if (message.type === 'moveInput') {
        this.gameService.queueMoveInput(session, message.inputNumber, message.left, message.right, message.jump);
      } else {
        this.gameService.answerPing(session, message.sentAt);
      }
      return;
    }
    const message = decodeJsonClientMessage(data.toString());
    if (message) this.routeJson(session, message);
  }

  private routeJson(session: PlayerSession, message: JsonClientMessage): void {
    switch (message.type) {
      case 'joinWorld':
        this.gameService.joinWorld(session, message.worldName).catch((error: unknown) => {
          this.logger.error(`월드 입장 실패: ${String(error)}`);
          session.sendJson({ type: 'joinRejected', worldName: String(message.worldName), reason: '월드를 불러오지 못했습니다' });
        });
        return;
      case 'leaveWorld':
        this.gameService.leaveWorld(session);
        return;
      case 'punchTile':
        this.gameService.punchTile(session, message.tileX, message.tileY);
        return;
      case 'placeTile':
        this.gameService.placeTile(session, message.tileX, message.tileY, message.itemId);
        return;
      case 'dropItem':
        this.gameService.dropItem(session, message.itemId, message.count, message.facing);
        return;
      case 'sendChat':
        this.gameService.sendChat(session, message.message);
        return;
      case 'respawn':
        this.gameService.respawn(session);
        return;
    }
  }
}
