import type { LogLine, ToastItem } from '@repo/ui';
import { create } from 'zustand';

import { readHotbar, readRecentWorlds, writeHotbar } from '@/lib/storage';

export type Screen = 'start' | 'rules' | 'accountSelect' | 'login' | 'connecting' | 'news' | 'worldSelect' | 'game';

export interface ReconnectState {
  attempt: number;
  delayMilliseconds: number;
}

interface AppState {
  screen: Screen;
  username: string;
  token: string | null;
  connectionLines: LogLine[];
  connectionFailed: boolean;
  chatLines: LogLine[];
  unreadChat: number;
  gems: number;
  items: Record<number, number>;
  hotbar: (number | null)[];
  selectedSlot: number;
  inventoryOpen: boolean;
  menuOpen: boolean;
  settingsOpen: boolean;
  logOpen: boolean;
  chatOpen: boolean;
  debugVisible: boolean;
  toasts: ToastItem[];
  currentWorld: string | null;
  joinError: string | null;
  joining: boolean;
  reconnect: ReconnectState | null;
  recentWorlds: string[];
}

interface AppActions {
  setScreen: (screen: Screen) => void;
  setSession: (username: string, token: string) => void;
  clearSession: () => void;
  addConnectionLine: (kind: LogLine['kind'], text: string) => void;
  resetConnectionLines: () => void;
  setConnectionFailed: (failed: boolean) => void;
  addChatLine: (kind: LogLine['kind'], text: string, name?: string) => void;
  setInventory: (gems: number, items: { itemId: number; count: number }[], replace: boolean) => void;
  setHotbarSlot: (slotIndex: number, itemId: number | null) => void;
  selectSlot: (slotIndex: number) => void;
  setInventoryOpen: (open: boolean) => void;
  setMenuOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setLogOpen: (open: boolean) => void;
  setChatOpen: (open: boolean) => void;
  toggleDebug: () => void;
  pushToast: (text: string, tone?: ToastItem['tone']) => void;
  setCurrentWorld: (name: string | null) => void;
  setJoinState: (joining: boolean, error: string | null) => void;
  setReconnect: (state: ReconnectState | null) => void;
  setRecentWorlds: (names: string[]) => void;
}

let nextLineId = 1;
let nextToastId = 1;
const MAX_CHAT_LINES = 120;
const TOAST_MILLISECONDS = 2000;

export const useAppStore = create<AppState & AppActions>()((set, get) => ({
  screen: 'start',
  username: '',
  token: null,
  connectionLines: [],
  connectionFailed: false,
  chatLines: [],
  unreadChat: 0,
  gems: 0,
  items: {},
  hotbar: [null, null, null],
  selectedSlot: 0,
  inventoryOpen: false,
  menuOpen: false,
  settingsOpen: false,
  logOpen: false,
  chatOpen: false,
  debugVisible: false,
  toasts: [],
  currentWorld: null,
  joinError: null,
  joining: false,
  reconnect: null,
  recentWorlds: readRecentWorlds(),

  setScreen: screen => set({ screen }),
  setSession: (username, token) => set({ username, token, hotbar: readHotbar(username), selectedSlot: 0 }),
  clearSession: () =>
    set({
      username: '',
      token: null,
      gems: 0,
      items: {},
      chatLines: [],
      unreadChat: 0,
      currentWorld: null,
      inventoryOpen: false,
      menuOpen: false,
      settingsOpen: false,
      logOpen: false,
      chatOpen: false,
      reconnect: null,
      joining: false,
      joinError: null,
    }),
  addConnectionLine: (kind, text) =>
    set(state => ({ connectionLines: [...state.connectionLines, { id: nextLineId++, kind, text }] })),
  resetConnectionLines: () => set({ connectionLines: [], connectionFailed: false }),
  setConnectionFailed: failed => set({ connectionFailed: failed }),
  addChatLine: (kind, text, name) =>
    set(state => ({
      chatLines: [...state.chatLines, { id: nextLineId++, kind, text, name }].slice(-MAX_CHAT_LINES),
      unreadChat: state.logOpen ? 0 : state.unreadChat + 1,
    })),
  setInventory: (gems, items, replace) =>
    set(state => {
      const merged = new Map<number, number>(
        replace ? [] : Object.entries(state.items).map(([key, value]) => [Number(key), value])
      );
      for (const entry of items) merged.set(entry.itemId, entry.count);
      const next: Record<number, number> = {};
      for (const [itemId, count] of merged) if (count > 0) next[itemId] = count;
      return { gems, items: next };
    }),
  setHotbarSlot: (slotIndex, itemId) => {
    if (slotIndex < 1 || slotIndex > 3) return;
    const hotbar = get().hotbar.map(existing => (existing === itemId && itemId !== null ? null : existing));
    hotbar[slotIndex - 1] = itemId;
    set({ hotbar });
    writeHotbar(get().username, hotbar);
  },
  selectSlot: slotIndex => set({ selectedSlot: Math.max(0, Math.min(3, slotIndex)) }),
  setInventoryOpen: open => set({ inventoryOpen: open }),
  setMenuOpen: open => set({ menuOpen: open }),
  setSettingsOpen: open => set({ settingsOpen: open }),
  setLogOpen: open =>
    set(state => ({ logOpen: open, chatOpen: open ? state.chatOpen : false, unreadChat: open ? 0 : state.unreadChat })),
  setChatOpen: open =>
    set(state => ({ chatOpen: open, logOpen: open ? true : state.logOpen, unreadChat: open ? 0 : state.unreadChat })),
  toggleDebug: () => set(state => ({ debugVisible: !state.debugVisible })),
  pushToast: (text, tone = 'info') => {
    const id = nextToastId++;
    set(state => ({ toasts: [...state.toasts.slice(-3), { id, text, tone }] }));
    window.setTimeout(
      () => set(state => ({ toasts: state.toasts.filter(toast => toast.id !== id) })),
      TOAST_MILLISECONDS
    );
  },
  setCurrentWorld: name => set({ currentWorld: name }),
  setJoinState: (joining, error) => set({ joining, joinError: error }),
  setReconnect: reconnect => set({ reconnect }),
  setRecentWorlds: names => set({ recentWorlds: names }),
}));
