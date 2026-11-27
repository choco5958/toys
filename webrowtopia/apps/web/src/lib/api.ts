import { AUTH_EXCEPTION_CODES, AUTH_EXCEPTION_MESSAGES, type AuthExceptionCode } from '@repo/exception';
import type { ApiEnvelope, AuthTokenResponse, ExceptionResponse } from '@repo/types';

import { API_URL } from './config';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly errorCode: string,
    readonly statusCode: number
  ) {
    super(message);
  }
}

function isAuthExceptionCode(code: string): code is AuthExceptionCode {
  return Object.values(AUTH_EXCEPTION_CODES).some(known => known === code);
}

async function postCredentials(path: string, username: string, password: string): Promise<AuthTokenResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다', 'NETWORK', 0);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ExceptionResponse | null;
    const code = body?.errorCode ?? 'UNKNOWN';
    const message = isAuthExceptionCode(code) ? AUTH_EXCEPTION_MESSAGES[code] : '요청을 처리하지 못했습니다';
    throw new ApiError(message, code, response.status);
  }
  const envelope = (await response.json()) as ApiEnvelope<AuthTokenResponse>;
  return envelope.data;
}

export function signUp(username: string, password: string): Promise<AuthTokenResponse> {
  return postCredentials('/v1/auth/sign-up', username, password);
}

export function signIn(username: string, password: string): Promise<AuthTokenResponse> {
  return postCredentials('/v1/auth/sign-in', username, password);
}
