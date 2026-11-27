import type { Options } from 'tsup';
import { baseConfig } from './base';

export const cjsPreset: Partial<Options> = {
  ...baseConfig,
  format: ['cjs'],
};

export function defineCjsConfig(options: Partial<Options> = {}): Options {
  return {
    entry: ['src/index.ts'],
    ...cjsPreset,
    ...options,
  } as Options;
}
