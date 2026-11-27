import { Rectangle, Texture } from 'pixi.js';

import cloudsUrl from '@original-assets/game/cloud.rttex?url';
import hillsBackUrl from '@original-assets/game/hills3.rttex?url';
import hillsMiddleUrl from '@original-assets/game/hills2.rttex?url';
import sunUrl from '@original-assets/game/sun.rttex?url';
import hillsUrl from '@original-assets/game/hills1.rttex?url';
import skyUrl from '@original-assets/game/b_skybg.rttex?url';
import crackUrl from '@original-assets/game/crack.rttex?url';
import pickupUrl from '@original-assets/game/pickup_box.rttex?url';
import armUrl from '@original-assets/game/player_arm.rttex?url';
import bodyUrl from '@original-assets/game/player_body_only.rttex?url';
import eyesUrl from '@original-assets/game/player_eyes.rttex?url';
import faceUrl from '@original-assets/game/player_face.rttex?url';
import feetUrl from '@original-assets/game/player_feet.rttex?url';
import hairUrl from '@original-assets/game/player_hair.rttex?url';
import headUrl from '@original-assets/game/player_head.rttex?url';
import pantsUrl from '@original-assets/game/player_pants.rttex?url';
import shirtUrl from '@original-assets/game/player_shirt.rttex?url';
import tilesPage1Url from '@original-assets/game/tiles_page1.rttex?url';

import { loadRttexImageBitmap } from '@/lib/rttex';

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
  hillsBack: Texture;
  hillsMiddle: Texture;
  sun: Texture;
}

let loaded: GameTextures | null = null;
let loading: Promise<GameTextures> | null = null;
const tileCache = new Map<string, Texture>();

async function loadNearest(url: string): Promise<Texture> {
  const texture = Texture.from(await loadRttexImageBitmap(url));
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
  const [
    tiles,
    crack,
    pickup,
    body,
    head,
    feet,
    eyes,
    face,
    hair,
    shirt,
    pants,
    arm,
    sky,
    clouds,
    hills,
    hillsBack,
    hillsMiddle,
    sun,
  ] = await Promise.all([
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
    loadNearest(hillsBackUrl),
    loadNearest(hillsMiddleUrl),
    loadNearest(sunUrl),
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
    hillsBack,
    hillsMiddle,
    sun: new Texture({ source: sun.source, frame: new Rectangle(0, 0, 161, 159) }),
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
