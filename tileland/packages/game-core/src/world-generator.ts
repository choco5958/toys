import {
  ITEM_ID,
  WORLD_BEDROCK_FIRST_ROW,
  WORLD_DIRT_FIRST_ROW,
  WORLD_DIRT_LAST_ROW,
  WORLD_HEIGHT,
  WORLD_LAVA_CHANCE,
  WORLD_LAVA_FIRST_ROW,
  WORLD_ROCK_CHANCE,
  WORLD_SPAWN_ROW,
  WORLD_WIDTH,
} from '@repo/consts';
import { createSeededRandom, hashStringToSeed } from '@repo/utils';

export interface GeneratedWorld {
  width: number;
  height: number;
  seed: number;
  foreground: Uint16Array;
  background: Uint16Array;
  doorTileX: number;
  doorTileY: number;
}

export function seedForWorldName(name: string): number {
  return hashStringToSeed(name) & 0x7fffffff;
}

export function generateWorld(seed: number): GeneratedWorld {
  const width = WORLD_WIDTH;
  const height = WORLD_HEIGHT;
  const random = createSeededRandom(seed);
  const foreground = new Uint16Array(width * height);
  const background = new Uint16Array(width * height);
  const doorTileX = 2 + Math.floor(random() * (width - 4));
  const doorTileY = WORLD_SPAWN_ROW;

  for (let row = WORLD_DIRT_FIRST_ROW; row <= WORLD_DIRT_LAST_ROW; row++) {
    for (let column = 0; column < width; column++) {
      const index = row * width + column;
      background[index] = ITEM_ID.caveBackground;
      const roll = random();
      if (row >= WORLD_LAVA_FIRST_ROW && roll < WORLD_LAVA_CHANCE) {
        foreground[index] = ITEM_ID.lava;
      } else if (row > WORLD_DIRT_FIRST_ROW + 1 && roll >= 1 - WORLD_ROCK_CHANCE) {
        foreground[index] = ITEM_ID.rock;
      } else {
        foreground[index] = ITEM_ID.dirt;
      }
    }
  }

  for (let row = WORLD_BEDROCK_FIRST_ROW; row < height; row++) {
    for (let column = 0; column < width; column++) {
      foreground[row * width + column] = ITEM_ID.bedrock;
    }
  }

  foreground[doorTileY * width + doorTileX] = ITEM_ID.mainDoor;
  foreground[(doorTileY + 1) * width + doorTileX] = ITEM_ID.bedrock;

  return { width, height, seed, foreground, background, doorTileX, doorTileY };
}

export function findMainDoor(foreground: Uint16Array, width: number): { doorTileX: number; doorTileY: number } {
  const index = foreground.indexOf(ITEM_ID.mainDoor);
  if (index < 0) return { doorTileX: Math.floor(width / 2), doorTileY: WORLD_SPAWN_ROW };
  return { doorTileX: index % width, doorTileY: Math.floor(index / width) };
}
