import { Button, Modal } from '@repo/ui';
import { useState } from 'react';

import gameTitleUrl from '@original-assets/interface/large/game_title.rttex?url';
import { APP_VERSION } from '@/lib/config';
import { hasSeenRules } from '@/lib/storage';
import { useRttexUrl } from '@/lib/use-rttex-url';
import { useAppStore } from '@/store/app-store';

import { ControlsList } from './controls-list';
import { ParallaxBackground } from './parallax-background';
import { SettingsModal } from './settings-modal';

export function StartScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const [overlay, setOverlay] = useState<'none' | 'settings' | 'info'>('none');
  const titleUrl = useRttexUrl(gameTitleUrl);

  return (
    <div className="absolute inset-0" data-screen="start">
      <ParallaxBackground />
      <div className="start-content absolute inset-0 z-20">
        <div className="start-title">
          {titleUrl ? (
            <img
              src={titleUrl}
              alt="Tileland"
              className="start-logo"
              draggable={false}
            />
          ) : null}
        </div>
        <div className="start-actions">
          <Button
            data-testid="start-game"
            variant="primary"
            size="large"
            onClick={() => setScreen(hasSeenRules() ? 'accountSelect' : 'rules')}
          >
            Play Online
          </Button>
          <Button
            data-testid="open-settings"
            onClick={() => setOverlay('settings')}
          >
            Options
          </Button>
          <Button
            data-testid="open-info"
            onClick={() => setOverlay('info')}
          >
            About
          </Button>
          <Button data-testid="quit-game" onClick={() => window.close()}>
            Quit
          </Button>
        </div>
      </div>
      <span data-testid="version" className="absolute bottom-4 right-6 z-20 font-pixel text-small text-text text-drop">
        V5.62
      </span>
      <SettingsModal open={overlay === 'settings'} onClose={() => setOverlay('none')} />
      <Modal open={overlay === 'info'} onClose={() => setOverlay('none')} title="정보" className="w-[520px] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-32px)] overflow-y-auto">
        <p className="mb-4 text-body text-text-dim">
          Tileland {APP_VERSION}. 함께 땅을 파고 씨앗을 키우는 타일 샌드박스.
        </p>
        <ControlsList />
        <Button className="mt-6 self-end" onClick={() => setOverlay('none')}>
          닫기
        </Button>
      </Modal>
    </div>
  );
}
