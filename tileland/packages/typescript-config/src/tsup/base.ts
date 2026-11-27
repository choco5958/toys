import type { Options } from 'tsup';

export const baseConfig: Partial<Options> = {
  dts: true,
  clean: true,
  sourcemap: true,
  treeshake: true,
  splitting: false,
};
