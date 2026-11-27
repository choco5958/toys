import { UiSoundContext, type UiSoundName } from '@repo/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { soundManager } from '@/audio/sound-manager';
import { queryClient } from '@/lib/query-client';

const playUiSound = (name: UiSoundName) => soundManager.play(name);

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <UiSoundContext.Provider value={playUiSound}>{children}</UiSoundContext.Provider>
    </QueryClientProvider>
  );
}
