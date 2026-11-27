import { Injectable } from '@nestjs/common';
import { AUTH_EXCEPTION_CODES, AUTH_EXCEPTION_MESSAGES } from '@repo/exception';
import { CustomException, PrismaService } from '@repo/server-shared';
import { verify } from 'argon2';

import { AccessTokenService } from '../access-token.service';
import { AuthCredentialsDto } from '../dto/auth-credentials.dto';
import { AuthTokenDto } from '../dto/auth-token.dto';

@Injectable()
export class SignInUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessTokenService: AccessTokenService
  ) {}

  async execute(credentials: AuthCredentialsDto): Promise<AuthTokenDto> {
    const user = await this.prisma.user.findUnique({ where: { username: credentials.username } });
    const passwordMatches = user ? await verify(user.passwordHash, credentials.password) : false;
    if (!user || !passwordMatches) {
      throw new CustomException({
        message: AUTH_EXCEPTION_MESSAGES[AUTH_EXCEPTION_CODES.INVALID_CREDENTIALS],
        errorCode: AUTH_EXCEPTION_CODES.INVALID_CREDENTIALS,
        statusCode: 401,
      });
    }
    const accessToken = await this.accessTokenService.issue({ sub: user.id, username: user.username });
    return { accessToken, username: user.username };
  }
}
