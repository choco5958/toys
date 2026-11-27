export const BINARY_MESSAGE = {
  moveInput: 1,
  moveResult: 2,
  playerPositions: 3,
  ping: 4,
  pong: 5,
} as const;

export const INTERPOLATION_DELAY_TICKS = 2;
export const INPUT_QUEUE_CATCH_UP_THRESHOLD = 1;
export const PING_INTERVAL_MILLISECONDS = 1000;
export const CHAT_MESSAGE_MAX_LENGTH = 120;
export const CHAT_BUBBLE_MILLISECONDS = 4000;
export const RECONNECT_INITIAL_DELAY_MILLISECONDS = 500;
export const RECONNECT_DELAY_MULTIPLIER = 2;
export const RECONNECT_MAX_DELAY_MILLISECONDS = 5000;
export const WS_CLOSE_CODE = {
  replacedByNewLogin: 4001,
  unauthorized: 4401,
} as const;
