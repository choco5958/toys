import { Button, Panel } from '@repo/ui';

import { markRulesSeen } from '@/lib/storage';
import { useAppStore } from '@/store/app-store';

import { ParallaxBackground } from './parallax-background';

export function RulesScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const confirm = () => {
    markRulesSeen();
    setScreen('accountSelect');
  };
  return (
    <div className="absolute inset-0" data-screen="rules">
      <ParallaxBackground dimmed />
      <Panel className="rules-window">
        <h1>Help &amp; Rules</h1>
        <div className="rules-copy">
          <p>
            <em>Small, Big, and Huge Locks</em> may be deleted after long periods of inactivity if a world is not
            visited regularly. <em>Item function and pricing</em> are subject to change at anytime and without warning
            as we are constantly trying to balance different aspects of the game.
          </p>
          <p>
            Protect your worlds and the items by using Doors, Locks, and Blocks wisely;{' '}
            <em>never share your login credentials with anyone,</em> and be aware of{' '}
            <em>fake system messages and phishing websites.</em>
          </p>
          <p>
            <em>Inappropriate behavior</em> (profanity, sexist or sexual content, abusive behavior, bullying); any form
            of <em>betting or gambling</em> (Casino, Drop game, Dice game, etc.);{' '}
            <em>buying, selling, or trading Growtopia accounts, items, or worlds for real money; purchase fraud;</em>{' '}
            and usage of <em>third party software, including, but not limited to,</em> client-side manipulation,
            auto-clickers, speed hacks, clock manipulation, bots, macroing, and auto-farming, will be sanctioned and may
            result in a permanent suspension.
          </p>
          <p>Respect other players and help keep Growtopia a safe and friendly place for everyone.</p>
          <Button data-testid="rules-confirm" variant="primary" onClick={confirm}>
            Continue
          </Button>
        </div>
      </Panel>
    </div>
  );
}
