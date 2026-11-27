import { Button, Modal } from '@repo/ui';
import { useState } from 'react';

import logoUrl from '@/assets/sprites/logo.png?url';
import { APP_VERSION } from '@/lib/config';
import { hasSeenRules } from '@/lib/storage';
import { useAppStore } from '@/store/app-store';

import { ControlsList } from './controls-list';
import { ParallaxBackground } from './parallax-background';
import { SettingsModal } from './settings-modal';

export function StartScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const [overlay, setOverlay] = useState<'none' | 'settings' | 'info'>('none');

  return (
    <div className="absolute inset-0" data-screen="start">
      <ParallaxBackground />
      <div className="absolute inset-0 z-20 flex flex-col items-center">
        <div className="flex h-[50vh] w-full items-center justify-center pt-[3vh]">
          <img src={logoUrl} alt="Webrowtopia" className="pixelated h-auto max-h-[42vh] w-[min(78vw,1400px)] object-contain" draggable={false} />
        </div>
        <div className="mt-[3vh] flex w-full flex-col items-center gap-[1.5vh]">
          <Button
            data-testid="start-game"
            variant="primary"
            size="large"
            className="h-[11vh] min-h-16 w-[36vw] min-w-72 text-[max(28px,4.5vh)]"
            onClick={() => setScreen(hasSeenRules() ? 'login' : 'rules')}
          >
            게임 시작
          </Button>
          <Button data-testid="open-settings" className="h-[9vh] min-h-12 w-[22vw] min-w-48 text-[max(20px,3.5vh)]" onClick={() => setOverlay('settings')}>
            설정
          </Button>
          <Button data-testid="open-info" className="h-[9vh] min-h-12 w-[22vw] min-w-48 text-[max(20px,3.5vh)]" onClick={() => setOverlay('info')}>
            정보
          </Button>
        </div>
      </div>
      <span data-testid="version" className="absolute bottom-4 right-6 z-20 font-pixel text-small text-text text-drop">
        {APP_VERSION}
      </span>
      <SettingsModal open={overlay === 'settings'} onClose={() => setOverlay('none')} />
      <Modal open={overlay === 'info'} onClose={() => setOverlay('none')} title="정보" className="w-[520px]">
        <p className="mb-4 text-body text-text-dim">Webrowtopia {APP_VERSION}. 함께 땅을 파고 씨앗을 키우는 타일 샌드박스.</p>
        <ControlsList />
        <Button className="mt-6 self-end" onClick={() => setOverlay('none')}>
          닫기
        </Button>
      </Modal>
    </div>
  );
}
