import { Injectable } from '@nestjs/common';
import { AUTH_EXCEPTION_CODES, AUTH_EXCEPTION_MESSAGES } from '@repo/exception';
import { CustomException, PrismaService } from '@repo/server-shared';
import { hash } from 'argon2';

import { AccessTokenService } from '../access-token.service';
import { AuthCredentialsDto } from '../dto/auth-credentials.dto';
import { AuthTokenDto } from '../dto/auth-token.dto';

@Injectable()
export class SignUpUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessTokenService: AccessTokenService
  ) {}

  async execute(credentials: AuthCredentialsDto): Promise<AuthTokenDto> {
    const existing = await this.prisma.user.findUnique({ where: { username: credentials.username } });
    if (existing) {
      throw new CustomException({
        message: AUTH_EXCEPTION_MESSAGES[AUTH_EXCEPTION_CODES.USERNAME_TAKEN],
        errorCode: AUTH_EXCEPTION_CODES.USERNAME_TAKEN,
        statusCode: 409,
      });
    }
    const passwordHash = await hash(credentials.password);
    const user = await this.prisma.user.create({ data: { username: credentials.username, passwordHash } });
    const accessToken = await this.accessTokenService.issue({ sub: user.id, username: user.username });
    return { accessToken, username: user.username };
  }
}
