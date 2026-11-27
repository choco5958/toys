import { Button, Panel } from '@repo/ui';

import { markRulesSeen } from '@/lib/storage';
import { useAppStore } from '@/store/app-store';

import { ControlsList } from './controls-list';
import { ParallaxBackground } from './parallax-background';

export function RulesScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const confirm = () => {
    markRulesSeen();
    setScreen('login');
  };
  return (
    <div className="absolute inset-0" data-screen="rules">
      <ParallaxBackground dimmed />
      <div className="absolute inset-0 z-40 bg-scrim" />
      <div className="absolute inset-0 z-50 flex items-center justify-center">
        <Panel data-component="Modal" className="flex h-[86vh] w-[80vw] animate-window-in flex-col px-[3vw] py-[4vh]">
          <h1 className="text-title text-text text-drop">처음 오셨나요?</h1>
          <p className="mt-6 text-body text-text">
            이곳은 모두가 같은 땅을 나눠 쓰는 <span className="text-accent">타일 샌드박스</span>입니다. 블록을 부수면 아이템과{' '}
            <span className="text-accent">젬</span>이 떨어지고, 씨앗을 심으면 나무가 자랍니다. 다른 사람이 만든 것은 소중히 다뤄 주세요.
          </p>
          <div className="mt-6">
            <ControlsList />
          </div>
          <div className="mt-auto flex justify-end">
            <Button data-testid="rules-confirm" variant="primary" size="large" onClick={confirm}>
              확인
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
