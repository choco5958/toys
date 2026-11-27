export const ITEM_ID = {
  blank: 0,
  dirt: 2,
  dirtSeed: 3,
  lava: 4,
  lavaSeed: 5,
  mainDoor: 6,
  bedrock: 8,
  rock: 10,
  rockSeed: 11,
  door: 12,
  doorSeed: 13,
  caveBackground: 14,
  caveBackgroundSeed: 15,
  grass: 16,
  grassSeed: 17,
  fist: 18,
  sign: 20,
  signSeed: 21,
  wrench: 32,
  gems: 112,
} as const;

export type ItemKind = 'tool' | 'block' | 'background' | 'seed' | 'currency' | 'special';

export interface SpriteKey {
  page: number;
  cx: number;
  cy: number;
}

export interface BlockDropTable {
  block: number;
  seed: number;
  gems: number;
  nothing: number;
}

export interface TreeHarvestTable {
  blockMinimum: number;
  blockMaximum: number;
  seedChance: number;
  gemsMaximum: number;
}

export interface ItemDefinition {
  id: number;
  name: string;
  description: string;
  kind: ItemKind;
  rarity: number;
  breakHits: number;
  restoreSeconds: number;
  breakable: boolean;
  solid: boolean;
  damaging: boolean;
  droppable: boolean;
  growSeconds: number;
  sprite: SpriteKey;
  blockDrops: BlockDropTable | null;
  treeHarvest: TreeHarvestTable | null;
}

export const DEFAULT_BLOCK_DROPS: BlockDropTable = { block: 0.2, seed: 0.3, gems: 0.5, nothing: 0 };
export const DEFAULT_TREE_HARVEST: TreeHarvestTable = { blockMinimum: 2, blockMaximum: 5, seedChance: 0.25, gemsMaximum: 2 };

export function growSecondsForRarity(rarity: number): number {
  return rarity * rarity * rarity + 30 * rarity;
}

interface BlockSpec {
  id: number;
  name: string;
  description: string;
  kind: ItemKind;
  rarity: number;
  breakHits: number;
  restoreSeconds: number;
  breakable: boolean;
  solid: boolean;
  damaging?: boolean;
  droppable?: boolean;
  cx: number;
  cy: number;
  seedName?: string;
}

const NO_GROW = 0;

function defineBlock(spec: BlockSpec): ItemDefinition {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    kind: spec.kind,
    rarity: spec.rarity,
    breakHits: spec.breakHits,
    restoreSeconds: spec.restoreSeconds,
    breakable: spec.breakable,
    solid: spec.solid,
    damaging: spec.damaging ?? false,
    droppable: spec.droppable ?? spec.breakable,
    growSeconds: NO_GROW,
    sprite: { page: 1, cx: spec.cx, cy: spec.cy },
    blockDrops: spec.breakable ? DEFAULT_BLOCK_DROPS : null,
    treeHarvest: null,
  };
}

function defineSeed(block: ItemDefinition, seedName: string): ItemDefinition {
  return {
    id: block.id + 1,
    name: seedName,
    description: `심으면 자라서 ${block.name}을(를) 열매로 맺는 나무가 된다.`,
    kind: 'seed',
    rarity: block.rarity,
    breakHits: 1,
    restoreSeconds: 0,
    breakable: true,
    solid: false,
    damaging: false,
    droppable: true,
    growSeconds: growSecondsForRarity(block.rarity),
    sprite: { page: 1, cx: block.sprite.cx, cy: 2 },
    blockDrops: null,
    treeHarvest: DEFAULT_TREE_HARVEST,
  };
}

const blockSpecs: BlockSpec[] = [
  { id: ITEM_ID.dirt, name: '흙', description: '어디서나 볼 수 있는 부드러운 흙. 주먹 세 번이면 부서진다.', kind: 'block', rarity: 1, breakHits: 3, restoreSeconds: 8, breakable: true, solid: true, cx: 0, cy: 0, seedName: '흙 씨앗' },
  { id: ITEM_ID.lava, name: '용암', description: '뜨겁게 끓는 바위. 닿으면 문으로 되돌아간다.', kind: 'block', rarity: 6, breakHits: 4, restoreSeconds: 8, breakable: true, solid: true, damaging: true, cx: 1, cy: 0, seedName: '용암 씨앗' },
  { id: ITEM_ID.mainDoor, name: '시작의 문', description: '월드의 입구. 부술 수 없다.', kind: 'special', rarity: 999, breakHits: 0, restoreSeconds: 0, breakable: false, solid: false, cx: 2, cy: 0 },
  { id: ITEM_ID.bedrock, name: '기반암', description: '월드의 바닥을 받치는 단단한 암반. 부술 수 없다.', kind: 'special', rarity: 999, breakHits: 0, restoreSeconds: 0, breakable: false, solid: true, cx: 3, cy: 0 },
  { id: ITEM_ID.rock, name: '돌', description: '단단한 회색 돌. 주먹 열 번은 때려야 한다.', kind: 'block', rarity: 1, breakHits: 10, restoreSeconds: 5, breakable: true, solid: true, cx: 4, cy: 0, seedName: '돌 씨앗' },
  { id: ITEM_ID.door, name: '나무 문', description: '드나들 수 있는 문.', kind: 'block', rarity: 2, breakHits: 5, restoreSeconds: 8, breakable: true, solid: false, cx: 5, cy: 0, seedName: '나무 문 씨앗' },
  { id: ITEM_ID.caveBackground, name: '동굴 벽', description: '흙 뒤에 깔린 어두운 동굴 벽.', kind: 'background', rarity: 1, breakHits: 3, restoreSeconds: 4, breakable: true, solid: false, cx: 6, cy: 0, seedName: '동굴 벽 씨앗' },
  { id: ITEM_ID.grass, name: '풀', description: '바람에 흔들리는 풀. 통과할 수 있다.', kind: 'block', rarity: 1, breakHits: 2, restoreSeconds: 1, breakable: true, solid: false, cx: 7, cy: 0, seedName: '풀 씨앗' },
  { id: ITEM_ID.sign, name: '표지판', description: '글을 적어 둘 수 있는 나무 표지판.', kind: 'block', rarity: 2, breakHits: 5, restoreSeconds: 8, breakable: true, solid: false, cx: 8, cy: 0, seedName: '표지판 씨앗' },
];

function buildItemDefinitions(): Map<number, ItemDefinition> {
  const definitions = new Map<number, ItemDefinition>();
  for (const spec of blockSpecs) {
    const block = defineBlock(spec);
    definitions.set(block.id, block);
    if (spec.seedName) {
      const seed = defineSeed(block, spec.seedName);
      definitions.set(seed.id, seed);
    }
  }
  definitions.set(ITEM_ID.fist, {
    id: ITEM_ID.fist,
    name: '주먹',
    description: '블록을 부수고 나무를 수확한다. 버릴 수 없다.',
    kind: 'tool',
    rarity: 999,
    breakHits: 0,
    restoreSeconds: 0,
    breakable: false,
    solid: false,
    damaging: false,
    droppable: false,
    growSeconds: NO_GROW,
    sprite: { page: 1, cx: 0, cy: 3 },
    blockDrops: null,
    treeHarvest: null,
  });
  definitions.set(ITEM_ID.wrench, {
    id: ITEM_ID.wrench,
    name: '렌치',
    description: '블록을 손보는 도구. 지금은 들고 다니기만 한다. 버릴 수 없다.',
    kind: 'tool',
    rarity: 999,
    breakHits: 0,
    restoreSeconds: 0,
    breakable: false,
    solid: false,
    damaging: false,
    droppable: false,
    growSeconds: NO_GROW,
    sprite: { page: 1, cx: 1, cy: 3 },
    blockDrops: null,
    treeHarvest: null,
  });
  definitions.set(ITEM_ID.gems, {
    id: ITEM_ID.gems,
    name: '젬',
    description: '반짝이는 화폐. 인벤토리가 아니라 잔액으로 쌓인다.',
    kind: 'currency',
    rarity: 1,
    breakHits: 0,
    restoreSeconds: 0,
    breakable: false,
    solid: false,
    damaging: false,
    droppable: false,
    growSeconds: NO_GROW,
    sprite: { page: 1, cx: 2, cy: 3 },
    blockDrops: null,
    treeHarvest: null,
  });
  return definitions;
}

export const ITEM_DEFINITIONS: ReadonlyMap<number, ItemDefinition> = buildItemDefinitions();

export const FIXED_INVENTORY_ITEMS: readonly number[] = [ITEM_ID.fist, ITEM_ID.wrench];

export const ITEM_MAX_STACK = 200;

export function getItemDefinition(itemId: number): ItemDefinition | undefined {
  return ITEM_DEFINITIONS.get(itemId);
}

export function isSeedItem(itemId: number): boolean {
  return ITEM_DEFINITIONS.get(itemId)?.kind === 'seed';
}

export function isSolidTile(itemId: number): boolean {
  if (itemId === ITEM_ID.blank) return false;
  return ITEM_DEFINITIONS.get(itemId)?.solid ?? false;
}

export function blockIdOfSeed(seedId: number): number {
  return seedId - 1;
}

export const GEM_DROP_AMOUNTS = [1, 1, 1, 1, 5] as const;
