import { getItemDefinition, ITEM_ID } from '@repo/consts';
import { Hotbar, IconButton, ItemSlot, ProfileCard } from '@repo/ui';
import type { DragEvent } from 'react';

import faceUrl from '@/assets/sprites/face_icon.png?url';
import { useAppStore } from '@/store/app-store';

import { ChatIcon, GemIcon, LogIcon, MenuIcon } from '../icons';
import { ItemIcon } from '../item-icon';

export const DRAG_ITEM_TYPE = 'application/x-webrowtopia-item';

export function slotCount(itemId: number | null, items: Record<number, number>): number | undefined {
  if (itemId === null) return undefined;
  if (getItemDefinition(itemId)?.kind === 'tool') return undefined;
  return items[itemId] ?? 0;
}

export function ProfileArea() {
  const username = useAppStore(state => state.username);
  const gems = useAppStore(state => state.gems);
  return (
    <ProfileCard
      className="absolute left-[0.7%] top-[1.4%] z-20 min-w-[22vw]"
      face={<img src={faceUrl} alt="" className="pixelated h-12 w-12" />}
      name={username}
      gems={gems}
      gemIcon={<GemIcon size={16} />}
    />
  );
}

export function SideButtons() {
  const unreadChat = useAppStore(state => state.unreadChat);
  const logOpen = useAppStore(state => state.logOpen);
  const setLogOpen = useAppStore(state => state.setLogOpen);
  const setChatOpen = useAppStore(state => state.setChatOpen);
  const setMenuOpen = useAppStore(state => state.setMenuOpen);
  return (
    <div className="absolute right-[1%] top-[2.2%] z-20 flex flex-col gap-[3.2vh]" data-testid="side-buttons">
      <IconButton data-testid="hud-log" label="로그" icon={<LogIcon />} badge={unreadChat} onClick={() => setLogOpen(!logOpen)} />
      <IconButton data-testid="hud-chat" label="채팅" icon={<ChatIcon />} onClick={() => setChatOpen(true)} />
      <IconButton data-testid="hud-menu" label="메뉴" icon={<MenuIcon />} onClick={() => setMenuOpen(true)} />
    </div>
  );
}

export function QuickSlots({ raised }: { raised: boolean }) {
  const hotbar = useAppStore(state => state.hotbar);
  const items = useAppStore(state => state.items);
  const selectedSlot = useAppStore(state => state.selectedSlot);
  const selectSlot = useAppStore(state => state.selectSlot);
  const setHotbarSlot = useAppStore(state => state.setHotbarSlot);
  const inventoryOpen = useAppStore(state => state.inventoryOpen);
  const setInventoryOpen = useAppStore(state => state.setInventoryOpen);
  const slots: (number | null)[] = [ITEM_ID.fist, ...hotbar];

  const handleDrop = (slotIndex: number) => (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const itemId = Number(event.dataTransfer.getData(DRAG_ITEM_TYPE) || event.dataTransfer.getData('text/plain'));
    if (!Number.isInteger(itemId) || itemId === ITEM_ID.fist || slotIndex === 0) return;
    setHotbarSlot(slotIndex, itemId);
  };

  return (
    <Hotbar
      className="absolute left-1/2 z-20 -translate-x-1/2 transition-[bottom] duration-[120ms] ease-out"
      onHandleClick={() => setInventoryOpen(!inventoryOpen)}
      handleLabel="인벤토리 열기"
      style={{ bottom: raised ? 'calc(37vh + 12px)' : '1.5vh' }}
    >
      {slots.map((itemId, slotIndex) => {
        const count = slotCount(itemId, items);
        const empty = itemId === null || (count !== undefined && count <= 0);
        const visibleItem = empty ? null : itemId;
        return (
          <ItemSlot
            key={slotIndex}
            data-testid={`hotbar-slot-${slotIndex + 1}`}
            data-item-id={visibleItem === null ? '' : String(visibleItem)}
            selected={selectedSlot === slotIndex}
            icon={visibleItem === null ? null : <ItemIcon itemId={visibleItem} />}
            count={empty ? undefined : count}
            onClick={() => selectSlot(slotIndex)}
            onDragOver={event => {
              if (slotIndex > 0) event.preventDefault();
            }}
            onDrop={handleDrop(slotIndex)}
          />
        );
      })}
    </Hotbar>
  );
}
