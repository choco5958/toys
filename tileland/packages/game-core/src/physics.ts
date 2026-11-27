import {
  ACCEL_X,
  DECEL_X,
  GRAVITY,
  JUMP_CUT_GRAVITY,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  MAX_SPEED_X,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TILE,
} from '@repo/consts';
import { approach, clamp } from '@repo/utils';

export interface PhysicsBody {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  onGround: boolean;
}

export interface MovementInput {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export type TileQuery = (tileX: number, tileY: number) => boolean;

const EDGE_EPSILON = 1e-7;

export function createBody(x: number, y: number): PhysicsBody {
  return { x, y, velocityX: 0, velocityY: 0, onGround: false };
}

export function copyBody(source: PhysicsBody, target: PhysicsBody): PhysicsBody {
  target.x = source.x;
  target.y = source.y;
  target.velocityX = source.velocityX;
  target.velocityY = source.velocityY;
  target.onGround = source.onGround;
  return target;
}

export function stepBody(body: PhysicsBody, input: MovementInput, dt: number, isSolid: TileQuery): void {
  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (direction !== 0) {
    if (direction > 0 ? body.velocityX < MAX_SPEED_X : body.velocityX > -MAX_SPEED_X) {
      body.velocityX += direction * ACCEL_X * dt;
      body.velocityX = clamp(body.velocityX, -MAX_SPEED_X, MAX_SPEED_X);
    }
  } else {
    body.velocityX = approach(body.velocityX, 0, DECEL_X * dt);
  }

  if (input.jump && body.onGround) {
    body.velocityY = JUMP_VELOCITY;
    body.onGround = false;
  }

  let gravity = GRAVITY;
  if (body.velocityY < 0 && !input.jump) gravity += JUMP_CUT_GRAVITY;
  body.velocityY += gravity * dt;
  if (body.velocityY > MAX_FALL_SPEED) body.velocityY = MAX_FALL_SPEED;

  moveAndCollide(body, dt, isSolid);
}

function moveHorizontally(body: PhysicsBody, distance: number, isSolid: TileQuery): void {
  if (distance === 0) return;
  body.x += distance;
  const topRow = Math.floor(body.y / TILE);
  const bottomRow = Math.floor((body.y + PLAYER_HEIGHT - EDGE_EPSILON) / TILE);
  if (distance > 0) {
    const column = Math.floor((body.x + PLAYER_WIDTH - EDGE_EPSILON) / TILE);
    for (let row = topRow; row <= bottomRow; row++) {
      if (isSolid(column, row)) {
        body.x = column * TILE - PLAYER_WIDTH;
        body.velocityX = 0;
        return;
      }
    }
  } else {
    const column = Math.floor(body.x / TILE);
    for (let row = topRow; row <= bottomRow; row++) {
      if (isSolid(column, row)) {
        body.x = (column + 1) * TILE;
        body.velocityX = 0;
        return;
      }
    }
  }
}

function moveVertically(body: PhysicsBody, distance: number, isSolid: TileQuery): void {
  body.onGround = false;
  if (distance === 0) return;
  body.y += distance;
  const leftColumn = Math.floor(body.x / TILE);
  const rightColumn = Math.floor((body.x + PLAYER_WIDTH - EDGE_EPSILON) / TILE);
  if (distance > 0) {
    const row = Math.floor((body.y + PLAYER_HEIGHT - EDGE_EPSILON) / TILE);
    for (let column = leftColumn; column <= rightColumn; column++) {
      if (isSolid(column, row)) {
        body.y = row * TILE - PLAYER_HEIGHT;
        body.velocityY = 0;
        body.onGround = true;
        return;
      }
    }
  } else {
    const row = Math.floor(body.y / TILE);
    for (let column = leftColumn; column <= rightColumn; column++) {
      if (isSolid(column, row)) {
        body.y = (row + 1) * TILE;
        body.velocityY = 0;
        return;
      }
    }
  }
}

function moveAndCollide(body: PhysicsBody, dt: number, isSolid: TileQuery): void {
  moveHorizontally(body, body.velocityX * dt, isSolid);
  moveVertically(body, body.velocityY * dt, isSolid);
}

export function bodyTouchesTile(body: PhysicsBody, query: TileQuery): boolean {
  const leftColumn = Math.floor((body.x - 1) / TILE);
  const rightColumn = Math.floor((body.x + PLAYER_WIDTH + 1 - EDGE_EPSILON) / TILE);
  const topRow = Math.floor((body.y - 1) / TILE);
  const bottomRow = Math.floor((body.y + PLAYER_HEIGHT + 1 - EDGE_EPSILON) / TILE);
  for (let row = topRow; row <= bottomRow; row++) {
    for (let column = leftColumn; column <= rightColumn; column++) {
      if (query(column, row)) return true;
    }
  }
  return false;
}

export function bodyOverlapsRect(body: PhysicsBody, left: number, top: number, width: number, height: number): boolean {
  return body.x < left + width && body.x + PLAYER_WIDTH > left && body.y < top + height && body.y + PLAYER_HEIGHT > top;
}

export function bodiesEqual(first: PhysicsBody, second: PhysicsBody, tolerance: number): boolean {
  return (
    Math.abs(first.x - second.x) <= tolerance &&
    Math.abs(first.y - second.y) <= tolerance &&
    Math.abs(first.velocityX - second.velocityX) <= tolerance &&
    Math.abs(first.velocityY - second.velocityY) <= tolerance &&
    first.onGround === second.onGround
  );
}

export function spawnPositionForDoor(doorTileX: number, doorTileY: number): { x: number; y: number } {
  return {
    x: doorTileX * TILE + (TILE - PLAYER_WIDTH) / 2,
    y: doorTileY * TILE + (TILE - PLAYER_HEIGHT),
  };
}
