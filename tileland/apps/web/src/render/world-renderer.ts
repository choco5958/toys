import { DROP_SIZE, isSeedItem, TILE } from '@repo/consts';
import type { TileGrid } from '@repo/game-core';
import type { Drop, TreeState } from '@repo/types';
import { AnimatedSprite, Application, Container, Graphics, Sprite, TilingSprite } from 'pixi.js';

import { CharacterView } from './character-view';
import { spriteKeyForItem, spriteKeyForTile } from './item-sprite';
import { type GameTextures, tileTexture } from './textures';

const SKY_COLOR = 0x6fc3ee;
const CHUNK_TILES = 16;
const CHUNK_PIXELS = CHUNK_TILES * TILE;
const HOVER_COLOR = 0xfff8e7;
const HOVER_OUT_OF_RANGE_COLOR = 0xff5d62;

export interface HoverState {
  tileX: number;
  tileY: number;
  inRange: boolean;
}

export class WorldRenderer {
  readonly app = new Application();
  private textures!: GameTextures;
  private sky!: TilingSprite;
  private clouds!: TilingSprite;
  private hills!: TilingSprite;
  private hillsBack!: TilingSprite;
  private hillsMiddle!: TilingSprite;
  private sun!: Sprite;
  private cameraScale = 1;
  private readonly world = new Container();
  private readonly backgroundLayer = new Container();
  private readonly foregroundLayer = new Container();
  private readonly crackLayer = new Container();
  private readonly dropLayer = new Container();
  private readonly characterLayer = new Container();
  private readonly effectLayer = new Container();
  private readonly overlayLayer = new Container();
  private readonly hover = new Graphics();
  private backgroundSprites: Sprite[] = [];
  private foregroundSprites: Sprite[] = [];
  private backgroundChunks: Container[] = [];
  private foregroundChunks: Container[] = [];
  private readonly dirtyChunks = new Set<Container>();
  private chunkColumns = 0;
  private readonly cracks = new Map<number, Sprite>();
  private readonly drops = new Map<number, Sprite>();
  private readonly characters = new Map<string, CharacterView>();
  private grid: TileGrid | null = null;
  private trees: Map<number, TreeState> | null = null;
  private isTreeGrown: (tree: TreeState) => boolean = () => false;
  private cameraX = 0;
  private cameraY = 0;
  private initialized = false;
  lastHover: HoverState | null = null;

  async init(host: HTMLElement, textures: GameTextures): Promise<void> {
    this.textures = textures;
    await this.app.init({
      resizeTo: host,
      background: SKY_COLOR,
      antialias: false,
      roundPixels: true,
      autoDensity: true,
      resolution: 1,
      preference: 'webgl',
    });
    this.app.canvas.style.imageRendering = 'pixelated';
    this.app.canvas.dataset.component = 'GameCanvas';
    host.appendChild(this.app.canvas);
    this.sky = new TilingSprite({
      texture: textures.sky,
      width: this.app.screen.width,
      height: this.app.screen.height,
    });
    this.clouds = new TilingSprite({
      texture: textures.clouds,
      width: this.app.screen.width,
      height: this.app.screen.height,
    });
    this.hills = new TilingSprite({
      texture: textures.hills,
      width: this.app.screen.width,
      height: this.app.screen.height,
    });
    this.hillsBack = new TilingSprite({
      texture: textures.hillsBack,
      width: this.app.screen.width,
      height: this.app.screen.height,
    });
    this.hillsMiddle = new TilingSprite({
      texture: textures.hillsMiddle,
      width: this.app.screen.width,
      height: this.app.screen.height,
    });
    this.sun = new Sprite(textures.sun);
    this.world.addChild(
      this.backgroundLayer,
      this.foregroundLayer,
      this.crackLayer,
      this.dropLayer,
      this.characterLayer,
      this.effectLayer,
      this.hover
    );
    this.app.stage.addChild(
      this.sky,
      this.sun,
      this.hillsBack,
      this.hillsMiddle,
      this.clouds,
      this.hills,
      this.world,
      this.overlayLayer
    );
    this.initialized = true;
  }

  get isReady(): boolean {
    return this.initialized;
  }

  loadWorld(
    grid: TileGrid,
    trees: Map<number, TreeState>,
    drops: Iterable<Drop>,
    isTreeGrown: (tree: TreeState) => boolean
  ): void {
    this.grid = grid;
    this.trees = trees;
    this.isTreeGrown = isTreeGrown;
    this.backgroundLayer.removeChildren().forEach(child => child.destroy());
    this.foregroundLayer.removeChildren().forEach(child => child.destroy());
    this.crackLayer.removeChildren().forEach(child => child.destroy());
    this.cracks.clear();
    for (const sprite of this.drops.values()) sprite.destroy();
    this.drops.clear();
    for (const character of this.characters.values()) character.destroy();
    this.characters.clear();
    this.dirtyChunks.clear();
    const cells = grid.width * grid.height;
    this.chunkColumns = Math.ceil(grid.width / CHUNK_TILES);
    const chunkRows = Math.ceil(grid.height / CHUNK_TILES);
    this.backgroundChunks = [];
    this.foregroundChunks = [];
    for (let chunkY = 0; chunkY < chunkRows; chunkY++) {
      for (let chunkX = 0; chunkX < this.chunkColumns; chunkX++) {
        for (const [layer, chunks] of [
          [this.backgroundLayer, this.backgroundChunks],
          [this.foregroundLayer, this.foregroundChunks],
        ] as const) {
          const chunk = new Container();
          chunk.position.set(chunkX * CHUNK_PIXELS, chunkY * CHUNK_PIXELS);
          chunks.push(chunk);
          layer.addChild(chunk);
        }
      }
    }
    this.backgroundSprites = new Array<Sprite>(cells);
    this.foregroundSprites = new Array<Sprite>(cells);
    for (let index = 0; index < cells; index++) {
      const tileX = index % grid.width;
      const tileY = Math.floor(index / grid.width);
      const chunkIndex = this.chunkIndexOf(tileX, tileY);
      const localX = (tileX % CHUNK_TILES) * TILE;
      const localY = (tileY % CHUNK_TILES) * TILE;
      const background = new Sprite();
      background.position.set(localX, localY);
      background.tint = 0x9a8fa8;
      const foreground = new Sprite();
      foreground.position.set(localX, localY);
      this.backgroundSprites[index] = background;
      this.foregroundSprites[index] = foreground;
      this.backgroundChunks[chunkIndex]?.addChild(background);
      this.foregroundChunks[chunkIndex]?.addChild(foreground);
      this.refreshTile(index);
    }
    for (const chunk of [...this.backgroundChunks, ...this.foregroundChunks])
      chunk.cacheAsTexture({ antialias: false, resolution: 1 });
    this.dirtyChunks.clear();
    for (const drop of drops) this.addDrop(drop);
  }

  private chunkIndexOf(tileX: number, tileY: number): number {
    return Math.floor(tileY / CHUNK_TILES) * this.chunkColumns + Math.floor(tileX / CHUNK_TILES);
  }

  refreshTile(index: number): void {
    const grid = this.grid;
    if (!grid) return;
    const background = this.backgroundSprites[index];
    const foreground = this.foregroundSprites[index];
    if (!background || !foreground) return;
    const before = `${background.visible ? background.texture.uid : -1}:${foreground.visible ? foreground.texture.uid : -1}`;
    const backgroundId = grid.background[index] ?? 0;
    const foregroundId = grid.foreground[index] ?? 0;
    const backgroundKey = backgroundId ? spriteKeyForTile(backgroundId, false) : null;
    background.visible = backgroundKey !== null;
    if (backgroundKey) background.texture = tileTexture(this.textures, backgroundKey);
    let grown = false;
    if (isSeedItem(foregroundId)) {
      const tree = this.trees?.get(index);
      grown = tree ? this.isTreeGrown(tree) : false;
    }
    const foregroundKey = foregroundId ? spriteKeyForTile(foregroundId, grown) : null;
    foreground.visible = foregroundKey !== null;
    if (foregroundKey) foreground.texture = tileTexture(this.textures, foregroundKey);
    foreground.label = grown ? 'grown' : '';
    const after = `${background.visible ? background.texture.uid : -1}:${foreground.visible ? foreground.texture.uid : -1}`;
    if (before === after) return;
    const chunkIndex = this.chunkIndexOf(index % grid.width, Math.floor(index / grid.width));
    const backgroundChunk = this.backgroundChunks[chunkIndex];
    const foregroundChunk = this.foregroundChunks[chunkIndex];
    if (backgroundChunk) this.dirtyChunks.add(backgroundChunk);
    if (foregroundChunk) this.dirtyChunks.add(foregroundChunk);
  }

  private flushDirtyChunks(): void {
    if (this.dirtyChunks.size === 0) return;
    for (const chunk of this.dirtyChunks) chunk.updateCacheTexture();
    this.dirtyChunks.clear();
  }

  private cullChunks(viewWidth: number, viewHeight: number): void {
    const firstColumn = Math.floor(this.cameraX / CHUNK_PIXELS);
    const lastColumn = Math.floor((this.cameraX + viewWidth - 1) / CHUNK_PIXELS);
    const firstRow = Math.floor(this.cameraY / CHUNK_PIXELS);
    const lastRow = Math.floor((this.cameraY + viewHeight - 1) / CHUNK_PIXELS);
    for (let index = 0; index < this.backgroundChunks.length; index++) {
      const column = index % this.chunkColumns;
      const row = Math.floor(index / this.chunkColumns);
      const visible = column >= firstColumn && column <= lastColumn && row >= firstRow && row <= lastRow;
      const backgroundChunk = this.backgroundChunks[index];
      const foregroundChunk = this.foregroundChunks[index];
      if (backgroundChunk) backgroundChunk.visible = visible;
      if (foregroundChunk) foregroundChunk.visible = visible;
    }
  }

  refreshTrees(): void {
    if (!this.trees) return;
    for (const index of this.trees.keys()) this.refreshTile(index);
  }

  setCrack(index: number, stage: number | null): void {
    const existing = this.cracks.get(index);
    if (stage === null) {
      existing?.destroy();
      this.cracks.delete(index);
      return;
    }
    const texture = this.textures.crack[Math.max(0, Math.min(3, stage))];
    if (!texture || !this.grid) return;
    if (existing) {
      existing.texture = texture;
      return;
    }
    const sprite = new Sprite(texture);
    sprite.position.set((index % this.grid.width) * TILE, Math.floor(index / this.grid.width) * TILE);
    this.cracks.set(index, sprite);
    this.crackLayer.addChild(sprite);
  }

  crackStageAt(index: number): number | null {
    const sprite = this.cracks.get(index);
    if (!sprite) return null;
    return this.textures.crack.indexOf(sprite.texture);
  }

  addDrop(drop: Drop): void {
    if (this.drops.has(drop.id)) return;
    const key = spriteKeyForItem(drop.itemId);
    if (!key) return;
    const sprite = new Sprite(tileTexture(this.textures, key));
    sprite.scale.set(DROP_SIZE / TILE);
    sprite.anchor.set(0.5);
    sprite.position.set(Math.round(drop.x), Math.round(drop.y));
    this.drops.set(drop.id, sprite);
    this.dropLayer.addChild(sprite);
  }

  removeDrop(dropId: number, withEffect: boolean): void {
    const sprite = this.drops.get(dropId);
    if (!sprite) return;
    if (withEffect) {
      const effect = new AnimatedSprite(this.textures.pickup);
      effect.anchor.set(0.5);
      effect.position.copyFrom(sprite.position);
      effect.animationSpeed = 0.4;
      effect.loop = false;
      effect.onComplete = () => effect.destroy();
      this.effectLayer.addChild(effect);
      effect.play();
    }
    sprite.destroy();
    this.drops.delete(dropId);
  }

  get dropCount(): number {
    return this.drops.size;
  }

  upsertCharacter(playerId: string, name: string, isMe: boolean): CharacterView {
    const existing = this.characters.get(playerId);
    if (existing) return existing;
    const view = new CharacterView(this.textures.character, name, isMe);
    this.characters.set(playerId, view);
    if (isMe) this.characterLayer.addChild(view.root);
    else this.characterLayer.addChildAt(view.root, 0);
    this.overlayLayer.addChild(view.overlay);
    return view;
  }

  character(playerId: string): CharacterView | undefined {
    return this.characters.get(playerId);
  }

  removeCharacter(playerId: string): void {
    this.characters.get(playerId)?.destroy();
    this.characters.delete(playerId);
  }

  get characterCount(): number {
    return this.characters.size;
  }

  setCamera(focusX: number, focusY: number): void {
    const grid = this.grid;
    if (!grid) return;
    const screenWidth = this.app.screen.width;
    const screenHeight = this.app.screen.height;
    this.cameraScale = Math.max(1, screenWidth / 512);
    const viewWidth = screenWidth / this.cameraScale;
    const viewHeight = screenHeight / this.cameraScale;
    const worldWidth = grid.width * TILE;
    const worldHeight = grid.height * TILE;
    const targetX =
      worldWidth <= viewWidth
        ? (worldWidth - viewWidth) / 2
        : Math.min(Math.max(focusX - viewWidth / 2, 0), worldWidth - viewWidth);
    const targetY =
      worldHeight <= viewHeight
        ? (worldHeight - viewHeight) / 2
        : Math.min(Math.max(focusY - viewHeight / 2, 0), worldHeight - viewHeight);
    this.cameraX = Math.round(targetX);
    this.cameraY = Math.round(targetY);
    this.world.scale.set(this.cameraScale);
    this.world.position.set(-this.cameraX * this.cameraScale, -this.cameraY * this.cameraScale);
    this.cullChunks(viewWidth, viewHeight);
    this.flushDirtyChunks();
    this.overlayLayer.scale.set(this.cameraScale);
    this.overlayLayer.position.set(-this.cameraX * this.cameraScale, -this.cameraY * this.cameraScale);
    this.sky.width = screenWidth;
    this.sky.height = screenHeight;
    this.sky.tileScale.y = screenHeight / this.textures.sky.height;
    this.sun.width = screenWidth * 0.2;
    this.sun.height = screenWidth * 0.2;
    this.sun.position.set(screenWidth * 0.7, screenHeight * 0.1);
    for (const [layer, heightRatio] of [
      [this.hillsBack, 0.74],
      [this.hillsMiddle, 0.57],
      [this.hills, 0.28],
    ] as const) {
      layer.width = screenWidth;
      layer.height = screenHeight * heightRatio;
      layer.y = screenHeight - layer.height;
      layer.tileScale.set(screenWidth / layer.texture.width, layer.height / layer.texture.height);
      layer.tilePosition.x = Math.round(-this.cameraX * 0.15);
    }
    this.clouds.width = screenWidth;
    this.clouds.height = (this.textures.clouds.height * screenWidth) / 2048;
    this.clouds.alpha = 0.35;
    this.clouds.y = screenHeight * 0.12;
    this.clouds.tileScale.set(screenWidth / 2048);
    this.clouds.tilePosition.x = Math.round(-this.cameraX * 0.15 - performance.now() * 0.004);
  }

  screenToTile(screenX: number, screenY: number): { tileX: number; tileY: number } {
    return {
      tileX: Math.floor((screenX / this.cameraScale + this.cameraX) / TILE),
      tileY: Math.floor((screenY / this.cameraScale + this.cameraY) / TILE),
    };
  }

  setHover(state: HoverState | null): void {
    this.lastHover = state;
    this.hover.clear();
    if (!state) return;
    this.hover
      .rect(state.tileX * TILE + 1, state.tileY * TILE + 1, TILE - 2, TILE - 2)
      .stroke({ color: state.inRange ? HOVER_COLOR : HOVER_OUT_OF_RANGE_COLOR, width: 2, alignment: 0.5 });
  }

  destroy(): void {
    if (!this.initialized) return;
    for (const character of this.characters.values()) character.destroy();
    this.characters.clear();
    this.app.destroy({ removeView: true }, { children: true });
    this.initialized = false;
  }
}
