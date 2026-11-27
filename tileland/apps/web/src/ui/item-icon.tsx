import { isSeedItem } from '@repo/consts';
import seedUrl from '@original-assets/game/seed.rttex?url';
import { cn } from '@repo/ui';

import tilesPage1Url from '@original-assets/game/tiles_page1.rttex?url';
import { useRttexUrl } from '@/lib/use-rttex-url';
import { spriteKeyForItem } from '@/render/item-sprite';

export function ItemIcon({ itemId, className }: { itemId: number; className?: string }) {
  const seed = isSeedItem(itemId);
  const textureUrl = useRttexUrl(seed ? seedUrl : tilesPage1Url);
  const key = seed ? { page: 0, cx: 0, cy: 0 } : spriteKeyForItem(itemId);
  if (!key) return null;
  return (
    <span
      data-item-id={itemId}
      className={cn('pixelated inline-block h-8 w-8 shrink-0 bg-no-repeat', className)}
      style={{
        backgroundImage: textureUrl ? `url(${textureUrl})` : undefined,
        width: 'var(--item-icon-size, 32px)',
        height: 'var(--item-icon-size, 32px)',
        backgroundPosition: `calc(-${key.cx} * var(--item-icon-size, 32px)) calc(-${key.cy} * var(--item-icon-size, 32px))`,
        backgroundSize: seed
          ? 'calc(16 * var(--item-icon-size, 32px)) calc(2 * var(--item-icon-size, 32px))'
          : 'calc(32 * var(--item-icon-size, 32px)) calc(32 * var(--item-icon-size, 32px))',
      }}
    />
  );
}
