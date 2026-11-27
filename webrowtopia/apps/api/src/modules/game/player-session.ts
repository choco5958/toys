import type { LoadedWorld } from './loaded-world';
import type { WorldPlayer } from '@repo/game-core';
import type { JsonServerMessage } from '@repo/types';
import { encodeJsonMessage } from '@repo/protocol';
import type WebSocket from 'ws';

export class PlayerSession {
  ready = false;
  closed = false;
  gems = 0;
  readonly items = new Map<number, number>();
  world: LoadedWorld | null = null;
  player: WorldPlayer | null = null;
  joinRequestNumber = 0;

  constructor(
    readonly socket: WebSocket,
    readonly userId: string,
    readonly username: string
  ) {}

  sendJson(message: JsonServerMessage): void {
    if (this.closed || this.socket.readyState !== this.socket.OPEN) return;
    this.socket.send(encodeJsonMessage(message));
  }

  sendBinary(data: ArrayBuffer | Uint8Array | Buffer): void {
    if (this.closed || this.socket.readyState !== this.socket.OPEN) return;
    this.socket.send(data, { binary: true });
  }

  countOf(itemId: number): number {
    return this.items.get(itemId) ?? 0;
  }
}
