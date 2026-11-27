import {
  PING_INTERVAL_MILLISECONDS,
  RECONNECT_DELAY_MULTIPLIER,
  RECONNECT_INITIAL_DELAY_MILLISECONDS,
  RECONNECT_MAX_DELAY_MILLISECONDS,
} from '@repo/consts';
import { isValidWorldName, normalizeWorldName } from '@repo/game-core';
import type { ServerMessage } from '@repo/types';

import { soundManager } from '@/audio/sound-manager';
import { GameClient } from '@/game/game-client';
import { rememberRecentWorld } from '@/lib/storage';
import { loadGameTextures } from '@/render/textures';
import { useAppStore } from '@/store/app-store';

import { GameConnection } from './game-connection';

type Phase = 'idle' | 'connecting' | 'ready' | 'reconnecting';

const FONT_FACES = ['500 16px Pretendard', '800 16px Pretendard', '400 12px Galmuri11'];

class SessionController {
  readonly connection: GameConnection;
  readonly gameClient: GameClient;
  private phase: Phase = 'idle';
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private wantedWorld: string | null = null;
  private replaced = false;

  constructor() {
    this.connection = new GameConnection({
      onOpen: () => this.handleOpen(),
      onMessage: (message, receivedAt) => this.handleMessage(message, receivedAt),
      onClose: event => this.handleClose(event),
    });
    this.gameClient = new GameClient(this.connection);
  }

  begin(username: string, token: string): void {
    const store = useAppStore.getState();
    store.setSession(username, token);
    store.resetConnectionLines();
    store.setScreen('connecting');
    this.phase = 'connecting';
    this.replaced = false;
    this.reconnectAttempt = 0;
    store.addConnectionLine('system', '서버에 연결하는 중...');
    this.connection.open(token);
  }

  private handleOpen(): void {
    if (this.phase === 'connecting') {
      useAppStore.getState().addConnectionLine('system', '연결됨. 로그인하는 중...');
    }
    this.startPing();
  }

  private startPing(): void {
    this.stopPing();
    this.connection.sendPing();
    this.pingTimer = window.setInterval(() => this.connection.sendPing(), PING_INTERVAL_MILLISECONDS);
  }

  private stopPing(): void {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private handleMessage(message: ServerMessage, receivedAt: number): void {
    const store = useAppStore.getState();
    switch (message.type) {
      case 'sessionReady':
        store.setInventory(message.gems, message.items, true);
        if (this.phase === 'reconnecting') {
          this.finishReconnect();
        } else if (this.phase === 'connecting') {
          store.addConnectionLine('system', `${message.username} 님으로 로그인했습니다`);
          store.addConnectionLine('system', '아이템 정보를 불러오는 중...');
          void this.loadGameData();
        }
        return;
      case 'worldData':
        this.gameClient.loadWorld(message.world, message.myPlayerId);
        this.wantedWorld = message.world.name;
        store.setCurrentWorld(message.world.name);
        store.setRecentWorlds(rememberRecentWorld(message.world.name));
        store.setJoinState(false, null);
        store.setMenuOpen(false);
        store.setScreen('game');
        soundManager.play('door');
        return;
      case 'joinRejected':
        store.setJoinState(false, message.reason);
        if (store.screen === 'game') store.setScreen('worldSelect');
        return;
      case 'inventoryChanged':
        store.setInventory(message.gems, message.items, false);
        return;
      case 'sessionReplaced':
        this.replaced = true;
        return;
      default:
        this.gameClient.handleMessage(message, receivedAt);
    }
  }

  private async loadGameData(): Promise<void> {
    try {
      await Promise.all([loadGameTextures(), ...FONT_FACES.map(face => document.fonts.load(face))]);
    } catch {
      this.failConnecting('게임 데이터를 불러오지 못했습니다');
      return;
    }
    if (this.phase !== 'connecting') return;
    this.phase = 'ready';
    useAppStore.getState().setScreen('news');
  }

  private failConnecting(reason: string): void {
    const store = useAppStore.getState();
    store.addConnectionLine('error', reason);
    store.setConnectionFailed(true);
    this.phase = 'idle';
    this.stopPing();
    this.connection.close();
  }

  private handleClose(event: { code: number; wasOpen: boolean; byUser: boolean }): void {
    this.stopPing();
    if (event.byUser) return;
    const store = useAppStore.getState();
    if (this.replaced) {
      this.finishLogout();
      store.pushToast('다른 곳에서 같은 계정으로 접속해 연결이 끊겼습니다', 'danger');
      return;
    }
    if (this.phase === 'connecting') {
      this.failConnecting(event.wasOpen ? '서버가 연결을 끊었습니다' : '서버에 연결할 수 없습니다. 서버가 꺼져 있거나 로그인이 만료되었습니다');
      return;
    }
    if (this.phase === 'ready' || this.phase === 'reconnecting') {
      this.phase = 'reconnecting';
      this.gameClient.setPaused(true);
      if (this.reconnectAttempt === 0) store.addChatLine('error', '서버와 연결이 끊겼습니다. 다시 연결하는 중...');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    const store = useAppStore.getState();
    this.reconnectAttempt++;
    const delay = Math.min(
      RECONNECT_INITIAL_DELAY_MILLISECONDS * RECONNECT_DELAY_MULTIPLIER ** (this.reconnectAttempt - 1),
      RECONNECT_MAX_DELAY_MILLISECONDS
    );
    store.setReconnect({ attempt: this.reconnectAttempt, delayMilliseconds: delay });
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      const token = useAppStore.getState().token;
      if (!token || this.phase !== 'reconnecting') return;
      this.connection.open(token);
    }, delay);
  }

  private finishReconnect(): void {
    const store = useAppStore.getState();
    this.phase = 'ready';
    this.reconnectAttempt = 0;
    store.setReconnect(null);
    store.addChatLine('system', '다시 연결되었습니다');
    if (this.wantedWorld) {
      store.setJoinState(true, null);
      this.connection.sendJson({ type: 'joinWorld', worldName: this.wantedWorld });
    } else {
      this.gameClient.setPaused(false);
    }
  }

  joinWorld(rawName: string): void {
    const store = useAppStore.getState();
    const name = normalizeWorldName(rawName);
    if (!isValidWorldName(name)) {
      store.setJoinState(false, '월드 이름은 영문과 숫자로 1~24자만 쓸 수 있습니다');
      return;
    }
    store.setJoinState(true, null);
    this.connection.sendJson({ type: 'joinWorld', worldName: name });
  }

  leaveWorld(): void {
    const store = useAppStore.getState();
    this.connection.sendJson({ type: 'leaveWorld' });
    this.wantedWorld = null;
    this.gameClient.unload();
    store.setCurrentWorld(null);
    store.setMenuOpen(false);
    store.setInventoryOpen(false);
    store.setChatOpen(false);
    store.setLogOpen(false);
    store.setScreen('worldSelect');
  }

  logout(): void {
    this.connection.close();
    this.finishLogout();
  }

  private finishLogout(): void {
    this.phase = 'idle';
    this.stopPing();
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.reconnectAttempt = 0;
    this.wantedWorld = null;
    this.gameClient.unload();
    const store = useAppStore.getState();
    store.clearSession();
    store.resetConnectionLines();
    store.setScreen('start');
  }

  sendChat(message: string): boolean {
    const trimmed = message.trim();
    if (trimmed.length === 0) return false;
    this.connection.sendJson({ type: 'sendChat', message: trimmed });
    return true;
  }
}

export const sessionController = new SessionController();
