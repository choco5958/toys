import type { ActionRejectReason } from '@repo/exception';

import type { Drop, InventoryEntry, PlayerInfo, WorldSnapshot } from './world.type';

export interface MoveInputMessage {
  type: 'moveInput';
  inputNumber: number;
  left: boolean;
  right: boolean;
  jump: boolean;
}

export type ClientMessage =
  | { type: 'joinWorld'; worldName: string }
  | { type: 'leaveWorld' }
  | MoveInputMessage
  | { type: 'punchTile'; tileX: number; tileY: number }
  | { type: 'placeTile'; tileX: number; tileY: number; itemId: number }
  | { type: 'dropItem'; itemId: number; count: number; facing: number }
  | { type: 'sendChat'; message: string }
  | { type: 'respawn' }
  | { type: 'ping'; sentAt: number };

export type BinaryClientMessage = Extract<ClientMessage, { type: 'moveInput' | 'ping' }>;
export type JsonClientMessage = Exclude<ClientMessage, BinaryClientMessage>;

export interface MoveResultMessage {
  type: 'moveResult';
  inputNumber: number;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  onGround: boolean;
}

export interface PlayerPositionsMessage {
  type: 'playerPositions';
  serverTick: number;
  players: { playerId: string; x: number; y: number }[];
}

export interface PongMessage {
  type: 'pong';
  sentAt: number;
  tickAverageMs: number;
  tickMaxMs: number;
}

export type ServerMessage =
  | { type: 'sessionReady'; userId: string; username: string; gems: number; items: InventoryEntry[] }
  | { type: 'worldData'; world: WorldSnapshot; myPlayerId: string }
  | { type: 'joinRejected'; worldName: string; reason: string }
  | MoveResultMessage
  | PlayerPositionsMessage
  | { type: 'tileChanged'; tileX: number; tileY: number; foreground: number; background: number }
  | { type: 'treePlanted'; tileX: number; tileY: number; itemId: number; plantedAt: number }
  | { type: 'tileDamaged'; tileX: number; tileY: number; crackStage: number }
  | {
      type: 'actionRejected';
      tileX: number;
      tileY: number;
      foreground: number;
      background: number;
      reason: ActionRejectReason;
    }
  | { type: 'dropSpawned'; drop: Drop }
  | { type: 'dropPickedUp'; dropId: number; playerId: string }
  | { type: 'playerJoined'; player: PlayerInfo }
  | { type: 'playerLeft'; playerId: string }
  | { type: 'inventoryChanged'; items: InventoryEntry[]; gems: number }
  | { type: 'chatReceived'; playerId: string; playerName: string; message: string }
  | { type: 'sessionReplaced' }
  | PongMessage;

export type BinaryServerMessage = Extract<ServerMessage, { type: 'moveResult' | 'playerPositions' | 'pong' }>;
export type JsonServerMessage = Exclude<ServerMessage, BinaryServerMessage>;
