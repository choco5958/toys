import { Button, Panel } from '@repo/ui';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

export function ReconnectBanner() {
  const reconnect = useAppStore(state => state.reconnect);
  if (!reconnect) return null;
  return (
    <Panel
      data-testid="reconnect-banner"
      className="fixed left-1/2 top-[14vh] z-50 flex -translate-x-1/2 items-center gap-4 border-danger px-5 py-3"
    >
      <span className="text-body text-text">
        서버와 연결이 끊겼습니다. 다시 연결하는 중... ({reconnect.attempt}번째 시도,{' '}
        {(reconnect.delayMilliseconds / 1000).toFixed(1)}초 간격)
      </span>
      <Button data-testid="reconnect-cancel" onClick={() => sessionController.logout()}>
        취소
      </Button>
    </Panel>
  );
}
