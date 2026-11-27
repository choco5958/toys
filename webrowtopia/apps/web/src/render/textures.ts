import { Assets, Rectangle, Texture } from 'pixi.js';

import cloudsUrl from '@/assets/backgrounds/bg_clouds.png?url';
import hillsUrl from '@/assets/backgrounds/bg_hills.png?url';
import skyUrl from '@/assets/backgrounds/bg_sky.png?url';
import crackUrl from '@/assets/sprites/crack.png?url';
import pickupUrl from '@/assets/sprites/pickup_box.png?url';
import armUrl from '@/assets/sprites/player_arm.png?url';
import bodyUrl from '@/assets/sprites/player_body_only.png?url';
import eyesUrl from '@/assets/sprites/player_eyes.png?url';
import faceUrl from '@/assets/sprites/player_face.png?url';
import feetUrl from '@/assets/sprites/player_feet.png?url';
import hairUrl from '@/assets/sprites/player_hair.png?url';
import headUrl from '@/assets/sprites/player_head.png?url';
import pantsUrl from '@/assets/sprites/player_pants.png?url';
import shirtUrl from '@/assets/sprites/player_shirt.png?url';
import tilesPage1Url from '@/assets/sprites/tiles_page1.png?url';

import type { SpriteKey } from '@repo/consts';

const CELL = 32;

export interface CharacterTextures {
  body: Texture[];
  head: Texture[];
  feet: Texture[];
  eyes: Texture[];
  face: Texture[];
  hair: Texture[];
  shirt: Texture[];
  pants: Texture[];
  arm: Texture;
}

export interface GameTextures {
  tilePages: Map<number, Texture>;
  crack: Texture[];
  pickup: Texture[];
  character: CharacterTextures;
  sky: Texture;
  clouds: Texture;
  hills: Texture;
}

let loaded: GameTextures | null = null;
let loading: Promise<GameTextures> | null = null;
const tileCache = new Map<string, Texture>();

async function loadNearest(url: string): Promise<Texture> {
  const texture = await Assets.load<Texture>(url);
  texture.source.scaleMode = 'nearest';
  return texture;
}

function sliceStrip(base: Texture, columns: number, rows: number): Texture[] {
  const frames: Texture[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      frames.push(new Texture({ source: base.source, frame: new Rectangle(column * CELL, row * CELL, CELL, CELL) }));
    }
  }
  return frames;
}

async function loadAll(): Promise<GameTextures> {
  const [tiles, crack, pickup, body, head, feet, eyes, face, hair, shirt, pants, arm, sky, clouds, hills] = await Promise.all([
    loadNearest(tilesPage1Url),
    loadNearest(crackUrl),
    loadNearest(pickupUrl),
    loadNearest(bodyUrl),
    loadNearest(headUrl),
    loadNearest(feetUrl),
    loadNearest(eyesUrl),
    loadNearest(faceUrl),
    loadNearest(hairUrl),
    loadNearest(shirtUrl),
    loadNearest(pantsUrl),
    loadNearest(armUrl),
    loadNearest(skyUrl),
    loadNearest(cloudsUrl),
    loadNearest(hillsUrl),
  ]);
  return {
    tilePages: new Map([[1, tiles]]),
    crack: sliceStrip(crack, 4, 1),
    pickup: sliceStrip(pickup, 8, 1),
    character: {
      body: sliceStrip(body, 4, 2),
      head: sliceStrip(head, 4, 2),
      feet: sliceStrip(feet, 8, 8),
      eyes: sliceStrip(eyes, 8, 8),
      face: sliceStrip(face, 8, 8),
      hair: sliceStrip(hair, 8, 8),
      shirt: sliceStrip(shirt, 8, 8),
      pants: sliceStrip(pants, 8, 8),
      arm,
    },
    sky,
    clouds,
    hills,
  };
}

export function loadGameTextures(): Promise<GameTextures> {
  if (loaded) return Promise.resolve(loaded);
  loading ??= loadAll().then(result => {
    loaded = result;
    return result;
  });
  return loading;
}

export function tileTexture(textures: GameTextures, key: SpriteKey): Texture {
  const cacheKey = `${key.page}:${key.cx}:${key.cy}`;
  const cached = tileCache.get(cacheKey);
  if (cached) return cached;
  const page = textures.tilePages.get(key.page) ?? textures.tilePages.get(1);
  if (!page) return Texture.EMPTY;
  const texture = new Texture({ source: page.source, frame: new Rectangle(key.cx * CELL, key.cy * CELL, CELL, CELL) });
  tileCache.set(cacheKey, texture);
  return texture;
}
