export const AUTH_EXCEPTION_CODES = {
  USERNAME_TAKEN: 'AUTH-0001',
  INVALID_CREDENTIALS: 'AUTH-0002',
  INVALID_INPUT: 'AUTH-0003',
  TOKEN_INVALID: 'AUTH-0004',
} as const;

export type AuthExceptionCode = (typeof AUTH_EXCEPTION_CODES)[keyof typeof AUTH_EXCEPTION_CODES];

export const AUTH_EXCEPTION_MESSAGES: Record<AuthExceptionCode, string> = {
  [AUTH_EXCEPTION_CODES.USERNAME_TAKEN]: '이미 사용 중인 아이디입니다',
  [AUTH_EXCEPTION_CODES.INVALID_CREDENTIALS]: '아이디 또는 비밀번호가 올바르지 않습니다',
  [AUTH_EXCEPTION_CODES.INVALID_INPUT]: '아이디와 비밀번호 형식을 확인해 주세요',
  [AUTH_EXCEPTION_CODES.TOKEN_INVALID]: '로그인이 만료되었습니다. 다시 로그인해 주세요',
};

export const WORLD_EXCEPTION_CODES = {
  INVALID_WORLD_NAME: 'WORLD-0001',
  NOT_IN_WORLD: 'WORLD-0002',
} as const;

export type WorldExceptionCode = (typeof WORLD_EXCEPTION_CODES)[keyof typeof WORLD_EXCEPTION_CODES];

export const WORLD_EXCEPTION_MESSAGES: Record<WorldExceptionCode, string> = {
  [WORLD_EXCEPTION_CODES.INVALID_WORLD_NAME]: '월드 이름은 영문과 숫자로 1~24자만 쓸 수 있습니다',
  [WORLD_EXCEPTION_CODES.NOT_IN_WORLD]: '월드에 들어가 있지 않습니다',
};

export const ACTION_REJECT_REASONS = {
  OUT_OF_RANGE: 'ACTION-0001',
  UNBREAKABLE: 'ACTION-0002',
  NOTHING_TO_PUNCH: 'ACTION-0003',
  TREE_NOT_GROWN: 'ACTION-0004',
  TILE_OCCUPIED: 'ACTION-0005',
  PLAYER_IN_THE_WAY: 'ACTION-0006',
  ITEM_NOT_OWNED: 'ACTION-0007',
  ITEM_NOT_PLACEABLE: 'ACTION-0008',
  SEED_NEEDS_GROUND: 'ACTION-0009',
  OUT_OF_WORLD: 'ACTION-0010',
  ITEM_NOT_DROPPABLE: 'ACTION-0011',
} as const;

export type ActionRejectReason = (typeof ACTION_REJECT_REASONS)[keyof typeof ACTION_REJECT_REASONS];

export const ACTION_REJECT_MESSAGES: Record<ActionRejectReason, string> = {
  [ACTION_REJECT_REASONS.OUT_OF_RANGE]: '너무 멀어서 닿지 않습니다',
  [ACTION_REJECT_REASONS.UNBREAKABLE]: '부술 수 없는 블록입니다',
  [ACTION_REJECT_REASONS.NOTHING_TO_PUNCH]: '때릴 것이 없습니다',
  [ACTION_REJECT_REASONS.TREE_NOT_GROWN]: '나무가 아직 다 자라지 않았습니다',
  [ACTION_REJECT_REASONS.TILE_OCCUPIED]: '이미 블록이 있는 칸입니다',
  [ACTION_REJECT_REASONS.PLAYER_IN_THE_WAY]: '누군가 서 있는 칸에는 놓을 수 없습니다',
  [ACTION_REJECT_REASONS.ITEM_NOT_OWNED]: '갖고 있지 않은 아이템입니다',
  [ACTION_REJECT_REASONS.ITEM_NOT_PLACEABLE]: '놓을 수 없는 아이템입니다',
  [ACTION_REJECT_REASONS.SEED_NEEDS_GROUND]: '씨앗은 블록 바로 위에만 심을 수 있습니다',
  [ACTION_REJECT_REASONS.OUT_OF_WORLD]: '월드 밖입니다',
  [ACTION_REJECT_REASONS.ITEM_NOT_DROPPABLE]: '버릴 수 없는 아이템입니다',
};

export const EXCEPTION_CODES = {
  ...AUTH_EXCEPTION_CODES,
  ...WORLD_EXCEPTION_CODES,
} as const;

export type ExceptionCode = (typeof EXCEPTION_CODES)[keyof typeof EXCEPTION_CODES];
