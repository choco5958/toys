import { BINARY_MESSAGE } from '@repo/consts';
import type {
  BinaryClientMessage,
  BinaryServerMessage,
  MoveInputMessage,
  MoveResultMessage,
  PlayerPositionsMessage,
  PongMessage,
} from '@repo/types';

const MOVE_INPUT_BYTES = 6;
const MOVE_RESULT_BYTES = 38;
const PING_BYTES = 9;
const PONG_BYTES = 17;
const PLAYER_POSITIONS_HEADER_BYTES = 7;
const PLAYER_POSITION_ENTRY_BYTES = 12;

const FLAG_LEFT = 1;
const FLAG_RIGHT = 2;
const FLAG_JUMP = 4;

export function encodeMoveInput(message: Omit<MoveInputMessage, 'type'>): ArrayBuffer {
  const buffer = new ArrayBuffer(MOVE_INPUT_BYTES);
  const view = new DataView(buffer);
  view.setUint8(0, BINARY_MESSAGE.moveInput);
  view.setUint32(1, message.inputNumber);
  view.setUint8(5, (message.left ? FLAG_LEFT : 0) | (message.right ? FLAG_RIGHT : 0) | (message.jump ? FLAG_JUMP : 0));
  return buffer;
}

export function encodePing(sentAt: number): ArrayBuffer {
  const buffer = new ArrayBuffer(PING_BYTES);
  const view = new DataView(buffer);
  view.setUint8(0, BINARY_MESSAGE.ping);
  view.setFloat64(1, sentAt);
  return buffer;
}

export function encodeMoveResult(message: Omit<MoveResultMessage, 'type'>): ArrayBuffer {
  const buffer = new ArrayBuffer(MOVE_RESULT_BYTES);
  const view = new DataView(buffer);
  view.setUint8(0, BINARY_MESSAGE.moveResult);
  view.setUint32(1, message.inputNumber);
  view.setFloat64(5, message.x);
  view.setFloat64(13, message.y);
  view.setFloat64(21, message.velocityX);
  view.setFloat64(29, message.velocityY);
  view.setUint8(37, message.onGround ? 1 : 0);
  return buffer;
}

export function encodePong(message: Omit<PongMessage, 'type'>): ArrayBuffer {
  const buffer = new ArrayBuffer(PONG_BYTES);
  const view = new DataView(buffer);
  view.setUint8(0, BINARY_MESSAGE.pong);
  view.setFloat64(1, message.sentAt);
  view.setFloat32(9, message.tickAverageMs);
  view.setFloat32(13, message.tickMaxMs);
  return buffer;
}

export interface PlayerPositionSource {
  numericId: number;
  x: number;
  y: number;
}

export class PlayerPositionsEncoder {
  private buffer = new ArrayBuffer(PLAYER_POSITIONS_HEADER_BYTES + PLAYER_POSITION_ENTRY_BYTES * 8);

  encode(serverTick: number, players: Iterable<PlayerPositionSource>, playerCount: number): Uint8Array {
    const required = PLAYER_POSITIONS_HEADER_BYTES + PLAYER_POSITION_ENTRY_BYTES * playerCount;
    if (this.buffer.byteLength < required) {
      this.buffer = new ArrayBuffer(required * 2);
    }
    const view = new DataView(this.buffer);
    view.setUint8(0, BINARY_MESSAGE.playerPositions);
    view.setUint32(1, serverTick);
    view.setUint16(5, playerCount);
    let offset = PLAYER_POSITIONS_HEADER_BYTES;
    for (const player of players) {
      view.setUint32(offset, player.numericId);
      view.setFloat32(offset + 4, player.x);
      view.setFloat32(offset + 8, player.y);
      offset += PLAYER_POSITION_ENTRY_BYTES;
    }
    return new Uint8Array(this.buffer, 0, required);
  }
}

function toDataView(data: ArrayBuffer | ArrayBufferView): DataView {
  if (data instanceof ArrayBuffer) return new DataView(data);
  return new DataView(data.buffer, data.byteOffset, data.byteLength);
}

export function decodeBinaryClientMessage(data: ArrayBuffer | ArrayBufferView): BinaryClientMessage | null {
  const view = toDataView(data);
  if (view.byteLength < 1) return null;
  const messageNumber = view.getUint8(0);
  if (messageNumber === BINARY_MESSAGE.moveInput && view.byteLength >= MOVE_INPUT_BYTES) {
    const flags = view.getUint8(5);
    return {
      type: 'moveInput',
      inputNumber: view.getUint32(1),
      left: (flags & FLAG_LEFT) !== 0,
      right: (flags & FLAG_RIGHT) !== 0,
      jump: (flags & FLAG_JUMP) !== 0,
    };
  }
  if (messageNumber === BINARY_MESSAGE.ping && view.byteLength >= PING_BYTES) {
    return { type: 'ping', sentAt: view.getFloat64(1) };
  }
  return null;
}

export function decodeBinaryServerMessage(data: ArrayBuffer | ArrayBufferView): BinaryServerMessage | null {
  const view = toDataView(data);
  if (view.byteLength < 1) return null;
  const messageNumber = view.getUint8(0);
  if (messageNumber === BINARY_MESSAGE.moveResult && view.byteLength >= MOVE_RESULT_BYTES) {
    return {
      type: 'moveResult',
      inputNumber: view.getUint32(1),
      x: view.getFloat64(5),
      y: view.getFloat64(13),
      velocityX: view.getFloat64(21),
      velocityY: view.getFloat64(29),
      onGround: view.getUint8(37) === 1,
    };
  }
  if (messageNumber === BINARY_MESSAGE.playerPositions && view.byteLength >= PLAYER_POSITIONS_HEADER_BYTES) {
    const count = view.getUint16(5);
    const players: PlayerPositionsMessage['players'] = [];
    let offset = PLAYER_POSITIONS_HEADER_BYTES;
    for (let index = 0; index < count && offset + PLAYER_POSITION_ENTRY_BYTES <= view.byteLength; index++) {
      players.push({
        playerId: String(view.getUint32(offset)),
        x: view.getFloat32(offset + 4),
        y: view.getFloat32(offset + 8),
      });
      offset += PLAYER_POSITION_ENTRY_BYTES;
    }
    return { type: 'playerPositions', serverTick: view.getUint32(1), players };
  }
  if (messageNumber === BINARY_MESSAGE.pong && view.byteLength >= PONG_BYTES) {
    return {
      type: 'pong',
      sentAt: view.getFloat64(1),
      tickAverageMs: view.getFloat32(9),
      tickMaxMs: view.getFloat32(13),
    };
  }
  return null;
}
