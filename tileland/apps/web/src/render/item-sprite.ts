import { getItemDefinition, isSeedItem, ITEM_ID, type SpriteKey } from '@repo/consts';

export const TREE_SAPLING_ROW = 4;
export const TREE_GROWN_ROW = 5;

const ORIGINAL_SPRITES: Record<number, SpriteKey> = {
  [ITEM_ID.dirt]: { page: 1, cx: 8, cy: 20 },
  [ITEM_ID.lava]: { page: 1, cx: 4, cy: 6 },
  [ITEM_ID.mainDoor]: { page: 1, cx: 17, cy: 1 },
  [ITEM_ID.bedrock]: { page: 1, cx: 0, cy: 26 },
  [ITEM_ID.rock]: { page: 1, cx: 0, cy: 3 },
  [ITEM_ID.door]: { page: 1, cx: 16, cy: 0 },
  [ITEM_ID.caveBackground]: { page: 1, cx: 8, cy: 12 },
  [ITEM_ID.grass]: { page: 1, cx: 0, cy: 6 },
  [ITEM_ID.fist]: { page: 1, cx: 11, cy: 1 },
  [ITEM_ID.sign]: { page: 1, cx: 21, cy: 0 },
  [ITEM_ID.wrench]: { page: 1, cx: 31, cy: 1 },
  [ITEM_ID.gems]: { page: 1, cx: 24, cy: 1 },
};

export function spriteKeyForItem(itemId: number): SpriteKey | null {
  return ORIGINAL_SPRITES[itemId] ?? getItemDefinition(itemId)?.sprite ?? null;
}

export function spriteKeyForTile(itemId: number, grown: boolean): SpriteKey | null {
  const definition = getItemDefinition(itemId);
  if (!definition) return null;
  if (isSeedItem(itemId)) {
    const block = getItemDefinition(itemId - 1);
    if (!block) return null;
    return { page: block.sprite.page, cx: block.sprite.cx, cy: grown ? TREE_GROWN_ROW : TREE_SAPLING_ROW };
  }
  return spriteKeyForItem(itemId);
}
