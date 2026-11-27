import type { JsonClientMessage, JsonServerMessage } from '@repo/types';

export function encodeJsonMessage(message: JsonClientMessage | JsonServerMessage): string {
  return JSON.stringify(message);
}

function isObjectWithType(value: unknown): value is { type: string } {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

export function decodeJsonClientMessage(text: string): JsonClientMessage | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return isObjectWithType(parsed) ? (parsed as JsonClientMessage) : null;
  } catch {
    return null;
  }
}

export function decodeJsonServerMessage(text: string): JsonServerMessage | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return isObjectWithType(parsed) ? (parsed as JsonServerMessage) : null;
  } catch {
    return null;
  }
}
