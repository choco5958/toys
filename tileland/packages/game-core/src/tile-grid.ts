import { getItemDefinition, isSolidTile, ITEM_ID, TILE } from '@repo/consts';

export interface TileGrid {
  width: number;
  height: number;
  foreground: Uint16Array;
  background: Uint16Array;
}

export function tileIndex(grid: TileGrid, tileX: number, tileY: number): number {
  return tileY * grid.width + tileX;
}

export function isInsideGrid(grid: TileGrid, tileX: number, tileY: number): boolean {
  return tileX >= 0 && tileY >= 0 && tileX < grid.width && tileY < grid.height;
}

export function isSolidAt(grid: TileGrid, tileX: number, tileY: number): boolean {
  if (tileX < 0 || tileX >= grid.width || tileY >= grid.height) return true;
  if (tileY < 0) return false;
  return isSolidTile(grid.foreground[tileY * grid.width + tileX] ?? ITEM_ID.blank);
}

export function isDamagingAt(grid: TileGrid, tileX: number, tileY: number): boolean {
  if (!isInsideGrid(grid, tileX, tileY)) return false;
  const itemId = grid.foreground[tileY * grid.width + tileX] ?? ITEM_ID.blank;
  if (itemId === ITEM_ID.blank) return false;
  return getItemDefinition(itemId)?.damaging ?? false;
}

export function pixelToTile(pixel: number): number {
  return Math.floor(pixel / TILE);
}

export function encodeTiles(grid: TileGrid): Uint8Array {
  const cells = grid.width * grid.height;
  const bytes = new Uint8Array(cells * 4);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < cells; index++) {
    view.setUint16(index * 2, grid.foreground[index] ?? 0, true);
    view.setUint16(cells * 2 + index * 2, grid.background[index] ?? 0, true);
  }
  return bytes;
}

export function decodeTiles(bytes: Uint8Array, width: number, height: number): { foreground: Uint16Array; background: Uint16Array } {
  const cells = width * height;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const foreground = new Uint16Array(cells);
  const background = new Uint16Array(cells);
  for (let index = 0; index < cells; index++) {
    foreground[index] = view.getUint16(index * 2, true);
    background[index] = view.getUint16(cells * 2 + index * 2, true);
  }
  return { foreground, background };
}
