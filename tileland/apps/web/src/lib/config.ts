export const APP_VERSION = 'v0.1';

function defaultApiUrl(): string {
  return `${window.location.protocol}//${window.location.hostname}:8000`;
}

export const API_URL = import.meta.env.VITE_API_URL ?? defaultApiUrl();
export const WS_URL = import.meta.env.VITE_WS_URL ?? `ws://${window.location.hostname}:8000/game`;

function readLag(): number {
  const value = Number(new URLSearchParams(window.location.search).get('lag') ?? '0');
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export const SIMULATED_LAG_MILLISECONDS = readLag();
