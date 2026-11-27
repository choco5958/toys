import { ToastStack } from '@repo/ui';

import { Providers } from '@/app/providers';
import { useAppStore } from '@/store/app-store';
import { AccountSelectScreen } from '@/ui/account-select-screen';
import { ConnectingScreen } from '@/ui/connecting-screen';
import { DebugOverlay } from '@/ui/game/debug-overlay';
import { GameScreen } from '@/ui/game/game-screen';
import { ReconnectBanner } from '@/ui/game/reconnect-banner';
import { LoginScreen } from '@/ui/login-screen';
import { NewsScreen } from '@/ui/news-screen';
import { RulesScreen } from '@/ui/rules-screen';
import { StartScreen } from '@/ui/start-screen';
import { WorldSelectScreen } from '@/ui/world-select-screen';

function CurrentScreen() {
  const screen = useAppStore(state => state.screen);
  switch (screen) {
    case 'start':
      return <StartScreen />;
    case 'rules':
      return <RulesScreen />;
    case 'accountSelect':
      return <AccountSelectScreen />;
    case 'login':
      return <LoginScreen />;
    case 'connecting':
      return <ConnectingScreen />;
    case 'news':
      return <NewsScreen />;
    case 'worldSelect':
      return <WorldSelectScreen />;
    case 'game':
      return <GameScreen />;
  }
}

function Toasts() {
  const toasts = useAppStore(state => state.toasts);
  return <ToastStack toasts={toasts} />;
}

export default function App() {
  return (
    <Providers>
      <div className="relative h-full w-full overflow-hidden font-ui">
        <CurrentScreen />
        <ReconnectBanner />
        <Toasts />
        <DebugOverlay />
      </div>
    </Providers>
  );
}
