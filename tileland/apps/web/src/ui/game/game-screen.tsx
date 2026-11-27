import { useEffect, useRef } from 'react';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

import { GameMenu } from './game-menu';
import { ProfileArea, QuickSlots, SideButtons } from './hud';
import { InventoryPanel } from './inventory-panel';
import { LogPanel } from './log-panel';

export function GameScreen() {
  const hostRef = useRef<HTMLDivElement>(null);
  const inventoryOpen = useAppStore(state => state.inventoryOpen);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    void sessionController.gameClient.attach(host);
    return () => sessionController.gameClient.detach();
  }, []);

  return (
    <div className="absolute inset-0" data-screen="game">
      <div ref={hostRef} className="absolute inset-0 z-0 overflow-hidden" data-testid="game-canvas-host" />
      <ProfileArea />
      <SideButtons />
      <LogPanel />
      <QuickSlots raised={inventoryOpen} />
      <InventoryPanel open={inventoryOpen} />
      <GameMenu />
    </div>
  );
}
