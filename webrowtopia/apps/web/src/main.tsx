import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { soundManager } from './audio/sound-manager';
import { sessionController } from './net/session-controller';
import { useAppStore } from './store/app-store';
import './index.css';

const FONT_FACES = ['500 16px Pretendard', '700 16px Pretendard', '800 16px Pretendard', '400 12px Galmuri11'];

async function start(): Promise<void> {
  await Promise.all(FONT_FACES.map(face => document.fonts.load(face))).catch(() => undefined);
  soundManager.unlockOnFirstGesture();
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __webrowtopia: {
        store: useAppStore,
        session: sessionController,
        sounds: soundManager,
        inspect: () => sessionController.gameClient.inspect(),
        tileAt: (tileX: number, tileY: number) => sessionController.gameClient.tileAt(tileX, tileY),
      },
    });
  }
  const rootElement = document.getElementById('root');
  if (!rootElement) throw new Error('Root element not found');
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void start();
