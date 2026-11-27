import { getItemDefinition, isSeedItem, type SpriteKey } from '@repo/consts';

export const TREE_SAPLING_ROW = 4;
export const TREE_GROWN_ROW = 5;

export function spriteKeyForItem(itemId: number): SpriteKey | null {
  return getItemDefinition(itemId)?.sprite ?? null;
}

export function spriteKeyForTile(itemId: number, grown: boolean): SpriteKey | null {
  const definition = getItemDefinition(itemId);
  if (!definition) return null;
  if (isSeedItem(itemId)) {
    const block = getItemDefinition(itemId - 1);
    if (!block) return null;
    return { page: block.sprite.page, cx: block.sprite.cx, cy: grown ? TREE_GROWN_ROW : TREE_SAPLING_ROW };
  }
  return definition.sprite;
}
