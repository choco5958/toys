import seedrandom from 'seedrandom';

export type RandomSource = () => number;

export function createSeededRandom(seed: number | string): RandomSource {
  const generator = seedrandom(String(seed));
  return () => generator.quick();
}

export function hashStringToSeed(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function randomIntegerBetween(random: RandomSource, minimum: number, maximum: number): number {
  return minimum + Math.floor(random() * (maximum - minimum + 1));
}
