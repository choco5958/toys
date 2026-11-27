import { Button, LogConsole } from '@repo/ui';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

import { ParallaxBackground } from './parallax-background';

export function ConnectingScreen() {
  const lines = useAppStore(state => state.connectionLines);
  return (
    <div className="absolute inset-0" data-screen="connecting">
      <ParallaxBackground dimmed />
      <div className="absolute inset-0 z-50">
        <LogConsole
          systemLabel="[S]"
          lines={lines}
          className="absolute left-[4.4%] right-[9.6%] top-0 h-[45.2vh] rounded-none border-x-[5px] border-b-[5px] border-t-0"
        />
        <Button
          data-testid="connecting-cancel"
          className="absolute bottom-[5.5vh] left-[7.8%] h-[13vh] min-h-16 w-[28.8vw] min-w-48 text-[max(32px,6vh)]"
          onClick={() => sessionController.logout()}
        >
          Cancel
        </Button>
        <button className="connection-handle" aria-label="Connection log">
          ☰
        </button>
      </div>
    </div>
  );
}
