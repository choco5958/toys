import type { WorldState } from '@repo/game-core';
import type { Drop, TreeState } from '@repo/types';

function isTreeState(value: unknown): value is TreeState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.itemId === 'number' && typeof candidate.plantedAt === 'number';
}

function isDrop(value: unknown): value is Drop {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return ['id', 'itemId', 'count', 'x', 'y'].every(key => typeof candidate[key] === 'number');
}

export function parseTrees(value: unknown): WorldState['trees'] {
  const trees: WorldState['trees'] = {};
  if (typeof value !== 'object' || value === null) return trees;
  for (const [key, tree] of Object.entries(value)) {
    if (isTreeState(tree)) trees[Number(key)] = { itemId: tree.itemId, plantedAt: tree.plantedAt };
  }
  return trees;
}

export function parseDrops(value: unknown): Drop[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isDrop);
}
