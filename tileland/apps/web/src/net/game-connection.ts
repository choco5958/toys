import { decodeBinaryServerMessage, decodeJsonServerMessage, encodeJsonMessage, encodeMoveInput, encodePing } from '@repo/protocol';
import type { JsonClientMessage, ServerMessage } from '@repo/types';

import { SIMULATED_LAG_MILLISECONDS, WS_URL } from '@/lib/config';

export interface ConnectionListener {
  onOpen: () => void;
  onMessage: (message: ServerMessage, receivedAt: number) => void;
  onClose: (event: { code: number; wasOpen: boolean; byUser: boolean }) => void;
}

export interface ConnectionTraffic {
  sentMoveInputs: number;
  receivedMoveResults: number;
}

export class GameConnection {
  private socket: WebSocket | null = null;
  private closedByUser = false;
  private wasOpen = false;
  readonly traffic: ConnectionTraffic = { sentMoveInputs: 0, receivedMoveResults: 0 };

  constructor(private readonly listener: ConnectionListener) {}

  get isOpen(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  open(token: string): void {
    this.closedByUser = false;
    this.wasOpen = false;
    const socket = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.wasOpen = true;
      this.listener.onOpen();
    };
    socket.onmessage = event => {
      if (this.socket !== socket) return;
      const data: unknown = event.data;
      this.deliver(() => this.handleData(data));
    };
    socket.onclose = event => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.listener.onClose({ code: event.code, wasOpen: this.wasOpen, byUser: this.closedByUser });
    };
  }

  close(): void {
    this.closedByUser = true;
    const socket = this.socket;
    this.socket = null;
    if (socket && socket.readyState <= WebSocket.OPEN) socket.close(1000, 'bye');
  }

  private deliver(action: () => void): void {
    if (SIMULATED_LAG_MILLISECONDS > 0) window.setTimeout(action, SIMULATED_LAG_MILLISECONDS);
    else action();
  }

  private handleData(data: unknown): void {
    const receivedAt = performance.now();
    if (data instanceof ArrayBuffer) {
      const message = decodeBinaryServerMessage(data);
      if (!message) return;
      if (message.type === 'moveResult') this.traffic.receivedMoveResults++;
      this.listener.onMessage(message, receivedAt);
      return;
    }
    if (typeof data === 'string') {
      const message = decodeJsonServerMessage(data);
      if (message) this.listener.onMessage(message, receivedAt);
    }
  }

  private send(payload: string | ArrayBuffer): void {
    const socket = this.socket;
    if (!socket) return;
    const transmit = () => {
      if (socket.readyState === WebSocket.OPEN) socket.send(payload);
    };
    if (SIMULATED_LAG_MILLISECONDS > 0) window.setTimeout(transmit, SIMULATED_LAG_MILLISECONDS);
    else transmit();
  }

  sendJson(message: JsonClientMessage): void {
    this.send(encodeJsonMessage(message));
  }

  sendMoveInput(inputNumber: number, left: boolean, right: boolean, jump: boolean): void {
    this.traffic.sentMoveInputs++;
    this.send(encodeMoveInput({ inputNumber, left, right, jump }));
  }

  sendPing(): void {
    this.send(encodePing(performance.now()));
  }
}
