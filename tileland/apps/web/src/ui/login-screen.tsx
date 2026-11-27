import { Button, Panel, TextField } from '@repo/ui';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import { ApiError, signIn, signUp } from '@/lib/api';
import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

import { ConnectingScreen } from './connecting-screen';

type Mode = 'signIn' | 'signUp';

export function LoginScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const [mode, setMode] = useState<Mode>('signIn');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    usernameRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.code === 'Escape') setScreen('start');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [setScreen]);

  const mutation = useMutation({
    mutationFn: (variables: { mode: Mode; username: string; password: string }) =>
      variables.mode === 'signIn'
        ? signIn(variables.username, variables.password)
        : signUp(variables.username, variables.password),
    onSuccess: result => sessionController.begin(result.username, result.accessToken),
    onError: (failure: unknown) =>
      setError(failure instanceof ApiError ? failure.message : '요청을 처리하지 못했습니다'),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    if (username.trim().length === 0 || password.length === 0) {
      setError('아이디와 비밀번호를 모두 입력해 주세요');
      return;
    }
    setError(null);
    mutation.mutate({ mode, username: username.trim(), password });
  };

  const title = mode === 'signIn' ? 'Log in with your Grow ID' : 'Create your Grow ID';

  return (
    <div className="absolute inset-0" data-screen="login">
      <ConnectingScreen />
      <div className="account-scrim absolute inset-0 z-40" />
      <div className="absolute inset-0 z-50 flex flex-col items-center">
        <Panel
          data-component="Modal"
          role="dialog"
          className="mt-[4vh] w-[58vw] min-w-[420px] animate-window-in px-8 py-6"
        >
          <form onSubmit={submit} className="mx-auto flex w-[62%] min-w-[340px] flex-col items-stretch gap-4">
            <h1 data-testid="login-title" className="text-center text-title text-text text-drop">
              {title}
            </h1>
            <TextField
              ref={usernameRef}
              data-testid="login-username"
              placeholder="Your Growtopia Name *"
              autoComplete="username"
              value={username}
              onChange={event => setUsername(event.target.value)}
            />
            <TextField
              data-testid="login-password"
              type="password"
              placeholder="Your Growtopia Password *"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
            <button
              type="button"
              className="forgot-password"
              disabled
              title="Password recovery is not available on this server"
            >
              Forgot Password
            </button>
            <p data-testid="login-error" className="min-h-6 text-center text-body text-danger">
              {error ?? ''}
            </p>
            <Button
              data-testid="login-submit"
              type="submit"
              variant="primary"
              size="medium"
              disabled={mutation.isPending}
            >
              {mode === 'signIn' ? 'Log in' : 'Create account'}
            </Button>
            <button
              type="button"
              data-testid="login-toggle-mode"
              className="cursor-pointer self-center text-body text-accent underline-offset-4 hover:underline"
              onClick={() => {
                setMode(mode === 'signIn' ? 'signUp' : 'signIn');
                setError(null);
              }}
            >
              {mode === 'signIn' ? 'Create an account' : 'Log in'}
            </button>
          </form>
        </Panel>
        <Button
          data-testid="login-cancel"
          className="mt-auto mb-[8vh] h-[10vh] min-h-14 w-[17vw] min-w-40"
          onClick={() => setScreen('start')}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
