import { RECOMMENDED_WORLDS, WORLD_NAME_MAX_LENGTH } from '@repo/consts';
import { Button, Chip, TextField } from '@repo/ui';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

import homeUrl from '@original-assets/interface/large/home_button.rttex?url';
import { useRttexUrl } from '@/lib/use-rttex-url';

import { ParallaxBackground } from './parallax-background';

function WorldSection({
  title,
  names,
  tone,
  onPick,
  testId,
}: {
  title: string;
  names: readonly string[];
  tone: 'primary' | 'secondary';
  onPick: (name: string) => void;
  testId: string;
}) {
  if (names.length === 0) return null;
  return (
    <section className="flex flex-col gap-[1.2vh]" data-testid={testId}>
      <h2 className="text-[max(18px,2vh)] font-bold text-text text-drop">{title}</h2>
      <div className="flex flex-wrap gap-[1.2vw]">
        {names.map(name => (
          <Chip
            key={name}
            tone={tone}
            onClick={() => onPick(name)}
            className="h-[4.5vh] min-h-10 px-[0.8vw] text-[max(20px,2.6vh)]"
          >
            {name}
          </Chip>
        ))}
      </div>
    </section>
  );
}

export function WorldSelectScreen() {
  const homeImage = useRttexUrl(homeUrl);
  const recentWorlds = useAppStore(state => state.recentWorlds);
  const joinError = useAppStore(state => state.joinError);
  const joining = useAppStore(state => state.joining);
  const setJoinState = useAppStore(state => state.setJoinState);
  const [worldName, setWorldName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    setJoinState(false, null);
  }, [setJoinState]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (joining) return;
    sessionController.joinWorld(worldName);
  };

  const pick = (name: string) => {
    setWorldName(name);
    setJoinState(false, null);
    inputRef.current?.focus();
  };

  return (
    <div className="absolute inset-0" data-screen="worldSelect">
      <ParallaxBackground dimmed />
      <form className="absolute inset-0 z-20 flex flex-col px-[7%]" onSubmit={submit}>
        <p className="mt-[15.5vh] text-center text-button text-text text-drop">
          Hit Enter or click &apos;Create World&apos; to make this world!
        </p>
        <div className="mt-[2.2vh] flex items-center gap-[1.5vw]">
          <span className="shrink-0 text-[max(28px,3.1vh)] font-extrabold text-text text-drop">World Name:</span>
          <TextField
            ref={inputRef}
            data-testid="world-name"
            className="h-[7.5vh] min-h-14 flex-1 text-[max(28px,3.1vh)] uppercase"
            maxLength={WORLD_NAME_MAX_LENGTH + 8}
            value={worldName}
            onChange={event => {
              setWorldName(event.target.value.toUpperCase());
              setJoinState(false, null);
            }}
          />
        </div>
        <p data-testid="world-error" className="mt-2 min-h-6 pl-[11rem] text-body text-danger">
          {joinError ?? ''}
        </p>
        <div className="mt-[3vh] flex flex-col gap-[5vh]">
          <WorldSection
            testId="recommended-worlds"
            title="Top Worlds:"
            names={RECOMMENDED_WORLDS}
            tone="primary"
            onPick={pick}
          />
          <WorldSection
            testId="recent-worlds"
            title="Recently Visited Worlds:"
            names={recentWorlds}
            tone="secondary"
            onPick={pick}
          />
        </div>
        <div className="mb-[5vh] mt-auto flex items-end justify-between">
          <Button
            data-testid="world-back"
            className="h-[13.5vh] min-h-16 w-[21vw] min-w-40 text-[max(32px,5vh)]"
            onClick={() => sessionController.logout()}
          >
            Back
          </Button>
          <Button className="world-home" aria-label="Home world" onClick={() => pick('START')}>
            <img src={homeImage} alt="" />
          </Button>
          <Button
            data-testid="world-enter"
            type="submit"
            variant="primary"
            size="large"
            disabled={joining}
            className="h-[13.5vh] min-h-16 w-[41.5vw] min-w-72 text-[max(36px,5.5vh)]"
          >
            {joining ? 'Connecting...' : 'Enter World'}
          </Button>
        </div>
      </form>
    </div>
  );
}
