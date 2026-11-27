import { getItemDefinition, ITEM_ID, type ItemKind } from '@repo/consts';
import { Button, cn, InventoryDrawer, ItemSlot, TextField } from '@repo/ui';
import { useMemo, useState } from 'react';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

import { SearchIcon } from '../icons';
import { ItemIcon } from '../item-icon';
import { DRAG_ITEM_TYPE, slotCount } from './hud';

type Tab = 'all' | 'block' | 'seed';

const TABS: { tab: Tab; label: string; iconItem: number }[] = [
  { tab: 'all', label: '전체', iconItem: ITEM_ID.fist },
  { tab: 'block', label: '블록', iconItem: ITEM_ID.dirt },
  { tab: 'seed', label: '씨앗', iconItem: ITEM_ID.dirtSeed },
];

function matchesTab(kind: ItemKind, tab: Tab): boolean {
  if (tab === 'all') return true;
  if (tab === 'block') return kind === 'block' || kind === 'background';
  return kind === 'seed';
}

export function InventoryPanel({ open }: { open: boolean }) {
  const items = useAppStore(state => state.items);
  const pushToast = useAppStore(state => state.pushToast);
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const entries = useMemo(() => {
    const owned = Object.keys(items)
      .map(Number)
      .filter(itemId => (items[itemId] ?? 0) > 0)
      .sort((first, second) => first - second);
    const all = [ITEM_ID.fist, ITEM_ID.wrench, ...owned];
    const normalizedQuery = query.trim();
    return all.filter(itemId => {
      const definition = getItemDefinition(itemId);
      if (!definition) return false;
      if (!matchesTab(definition.kind, tab) && !(tab === 'all')) return false;
      if (tab !== 'all' && definition.kind === 'tool') return false;
      return normalizedQuery.length === 0 || definition.name.includes(normalizedQuery);
    });
  }, [items, tab, query]);

  const selectedDefinition = selected !== null ? getItemDefinition(selected) : undefined;
  const canDrop = selectedDefinition?.droppable === true && (items[selected ?? -1] ?? 0) > 0;
  const cells = Math.max(27, Math.ceil(entries.length / 9) * 9);

  const dropSelected = () => {
    if (selected === null || !canDrop) {
      pushToast('버릴 수 없는 아이템입니다', 'danger');
      return;
    }
    sessionController.gameClient.dropSelectedItem(selected, 1);
  };

  return (
    <div
      data-testid="inventory"
      data-open={open ? 'true' : 'false'}
      className={cn(
        'absolute bottom-0 left-[3%] right-[6.2%] z-30 h-[34vh] pb-[0.8vh] transition-transform duration-[120ms] ease-out',
        open ? 'translate-y-0' : 'pointer-events-none translate-y-[110%]'
      )}
    >
      <InventoryDrawer
        className="h-full"
        tabs={TABS.map(entry => (
          <button
            key={entry.tab}
            type="button"
            data-testid={`inventory-tab-${entry.tab}`}
            data-active={tab === entry.tab ? 'true' : 'false'}
            title={entry.label}
            onClick={() => setTab(entry.tab)}
            className={cn(
              'flex h-16 w-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[var(--radius)] border-[3px] border-solid text-small text-text',
              tab === entry.tab ? 'border-primary bg-secondary' : 'border-border-dim bg-panel'
            )}
          >
            <ItemIcon itemId={entry.iconItem} />
            {entry.label}
          </button>
        ))}
        search={
          <label className="flex items-center gap-2">
            <SearchIcon />
            <TextField
              data-testid="inventory-search"
              placeholder="Enter Item Name"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
        }
        grid={
          <div className="grid w-max grid-cols-[repeat(9,var(--slot-size))] gap-2 p-1">
            {Array.from({ length: cells }, (_, cellIndex) => {
              const itemId = entries[cellIndex];
              if (itemId === undefined)
                return <ItemSlot key={`empty-${cellIndex}`} disabled className="cursor-default opacity-60" />;
              return (
                <ItemSlot
                  key={itemId}
                  data-testid={`inventory-item-${itemId}`}
                  data-item-id={itemId}
                  draggable
                  onDragStart={event => {
                    event.dataTransfer.setData(DRAG_ITEM_TYPE, String(itemId));
                    event.dataTransfer.setData('text/plain', String(itemId));
                  }}
                  selected={selected === itemId}
                  icon={<ItemIcon itemId={itemId} />}
                  count={slotCount(itemId, items)}
                  title={getItemDefinition(itemId)?.name}
                  onClick={() => {
                    setSelected(itemId);
                    setShowInfo(false);
                  }}
                />
              );
            })}
          </div>
        }
        actions={
          <>
            <Button data-testid="inventory-drop" variant="danger" disabled={!canDrop} onClick={dropSelected}>
              DROP
            </Button>
            <Button data-testid="inventory-info" disabled={selected === null} onClick={() => setShowInfo(!showInfo)}>
              INFO
            </Button>
            {showInfo && selectedDefinition ? (
              <div data-testid="inventory-info-text" className="flex min-h-0 flex-col gap-1 overflow-y-auto text-small">
                <strong className="text-body text-accent">{selectedDefinition.name}</strong>
                <span className="text-text">{selectedDefinition.description}</span>
              </div>
            ) : null}
          </>
        }
      />
    </div>
  );
}
