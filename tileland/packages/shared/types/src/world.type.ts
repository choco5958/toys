export interface Drop {
  id: number;
  itemId: number;
  count: number;
  x: number;
  y: number;
}

export interface TreeState {
  itemId: number;
  plantedAt: number;
}

export interface PlayerInfo {
  playerId: string;
  name: string;
  x: number;
  y: number;
}

export interface WorldSnapshot {
  name: string;
  width: number;
  height: number;
  foreground: number[];
  background: number[];
  trees: Record<number, TreeState>;
  drops: Drop[];
  players: PlayerInfo[];
  spawnX: number;
  spawnY: number;
  serverNow: number;
}

export interface InventoryEntry {
  itemId: number;
  count: number;
}
