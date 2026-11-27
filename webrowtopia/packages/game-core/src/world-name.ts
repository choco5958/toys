import { WORLD_NAME_PATTERN } from '@repo/consts';

export function normalizeWorldName(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidWorldName(name: string): boolean {
  return WORLD_NAME_PATTERN.test(name);
}
