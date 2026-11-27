import { cn } from '@repo/ui';

import tilesPage1Url from '@/assets/sprites/tiles_page1.png?url';
import { spriteKeyForItem } from '@/render/item-sprite';

export function ItemIcon({ itemId, className }: { itemId: number; className?: string }) {
  const key = spriteKeyForItem(itemId);
  if (!key) return null;
  return (
    <span
      data-item-id={itemId}
      className={cn('pixelated inline-block h-8 w-8 shrink-0 bg-no-repeat', className)}
      style={{
        backgroundImage: `url(${tilesPage1Url})`,
        backgroundPosition: `-${key.cx * 32}px -${key.cy * 32}px`,
        backgroundSize: '1024px 1024px',
      }}
    />
  );
}
