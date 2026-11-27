import { RECENT_WORLDS_MAX } from '@repo/consts';

const RULES_SEEN_KEY = 'webrowtopia.rulesSeen';
const RECENT_WORLDS_KEY = 'webrowtopia.recentWorlds';
const AUDIO_SETTINGS_KEY = 'webrowtopia.audio';
const HOTBAR_KEY_PREFIX = 'webrowtopia.hotbar.';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function hasSeenRules(): boolean {
  return window.localStorage.getItem(RULES_SEEN_KEY) === 'true';
}

export function markRulesSeen(): void {
  window.localStorage.setItem(RULES_SEEN_KEY, 'true');
}

export function readRecentWorlds(): string[] {
  const value = readJson<unknown>(RECENT_WORLDS_KEY, []);
  return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string').slice(0, RECENT_WORLDS_MAX) : [];
}

export function rememberRecentWorld(name: string): string[] {
  const next = [name, ...readRecentWorlds().filter(existing => existing !== name)].slice(0, RECENT_WORLDS_MAX);
  writeJson(RECENT_WORLDS_KEY, next);
  return next;
}

export interface AudioSettings {
  effectsVolume: number;
  musicVolume: number;
}

export function readAudioSettings(): AudioSettings {
  const value = readJson<Partial<AudioSettings>>(AUDIO_SETTINGS_KEY, {});
  return {
    effectsVolume: typeof value.effectsVolume === 'number' ? value.effectsVolume : 0.7,
    musicVolume: typeof value.musicVolume === 'number' ? value.musicVolume : 0.4,
  };
}

export function writeAudioSettings(settings: AudioSettings): void {
  writeJson(AUDIO_SETTINGS_KEY, settings);
}

export function readHotbar(username: string): (number | null)[] {
  const value = readJson<unknown>(HOTBAR_KEY_PREFIX + username, null);
  if (!Array.isArray(value) || value.length !== 3) return [null, null, null];
  return value.map(item => (typeof item === 'number' ? item : null));
}

export function writeHotbar(username: string, slots: (number | null)[]): void {
  writeJson(HOTBAR_KEY_PREFIX + username, slots);
}
