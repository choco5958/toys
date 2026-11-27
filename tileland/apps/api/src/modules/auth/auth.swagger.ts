import { applyDecorators } from '@nestjs/common';
import { ApiBadRequestResponse, ApiConflictResponse, ApiOperation, ApiResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';

import { AuthTokenDto } from './dto/auth-token.dto';

export function signUp(summary: string) {
  return applyDecorators(
    ApiOperation({ summary }),
    ApiResponse({ status: 201, type: AuthTokenDto }),
    ApiBadRequestResponse({ description: '아이디/비밀번호 형식 오류 (AUTH-0003)' }),
    ApiConflictResponse({ description: '이미 있는 아이디 (AUTH-0001)' })
  );
}

export function signIn(summary: string) {
  return applyDecorators(
    ApiOperation({ summary }),
    ApiResponse({ status: 200, type: AuthTokenDto }),
    ApiBadRequestResponse({ description: '아이디/비밀번호 형식 오류 (AUTH-0003)' }),
    ApiUnauthorizedResponse({ description: '아이디 또는 비밀번호 불일치 (AUTH-0002)' })
  );
}
