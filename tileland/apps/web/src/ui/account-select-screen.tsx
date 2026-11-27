import { Button, Panel } from '@repo/ui';

import { useAppStore } from '@/store/app-store';

import { ConnectingScreen } from './connecting-screen';

export function AccountSelectScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  return (
    <div className="absolute inset-0" data-screen="accountSelect">
      <ConnectingScreen />
      <div className="account-scrim absolute inset-0" />
      <Panel className="account-window">
        <h1>Select an account to continue</h1>
        <div className="account-providers">
          <Button disabled title="This server supports Growtopia Login" className="provider-button">
            <span>●</span> Continue with Apple
          </Button>
          <Button disabled title="This server supports Growtopia Login" className="provider-button">
            <span className="google-mark">G</span> Continue with Google
          </Button>
          <div className="legacy-divider">Legacy users only</div>
          <Button data-testid="account-legacy-login" onClick={() => setScreen('login')} className="provider-button">
            <span className="legacy-mark">G</span> Growtopia Login
          </Button>
        </div>
      </Panel>
      <Button className="account-cancel" onClick={() => setScreen('start')}>
        Cancel
      </Button>
    </div>
  );
}
