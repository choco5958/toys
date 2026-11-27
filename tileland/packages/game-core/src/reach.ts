import { PLAYER_HEIGHT, PLAYER_WIDTH, REACH_TILES, TILE } from '@repo/consts';

import type { PhysicsBody } from './physics';

export function bodyCenterTile(body: PhysicsBody): { tileX: number; tileY: number } {
  return {
    tileX: Math.floor((body.x + PLAYER_WIDTH / 2) / TILE),
    tileY: Math.floor((body.y + PLAYER_HEIGHT / 2) / TILE),
  };
}

export function canReachTile(body: PhysicsBody, tileX: number, tileY: number): boolean {
  const center = bodyCenterTile(body);
  return Math.abs(center.tileX - tileX) <= REACH_TILES && Math.abs(center.tileY - tileY) <= REACH_TILES;
}
