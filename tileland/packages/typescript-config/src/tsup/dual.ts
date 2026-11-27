import type { Options } from 'tsup';
import { baseConfig } from './base';

export const dualPreset: Partial<Options> = {
  ...baseConfig,
  format: ['cjs', 'esm'],
};

export function defineDualConfig(options: Partial<Options> = {}): Options {
  return {
    entry: ['src/index.ts'],
    ...dualPreset,
    ...options,
  } as Options;
}
