import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import * as Swagger from './auth.swagger';
import { AuthCredentialsDto } from './dto/auth-credentials.dto';
import { AuthTokenDto } from './dto/auth-token.dto';
import { SignInUseCase } from './use-case/sign-in.use-case';
import { SignUpUseCase } from './use-case/sign-up.use-case';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly signUpUseCase: SignUpUseCase,
    private readonly signInUseCase: SignInUseCase
  ) {}

  @Swagger.signUp('회원가입')
  @Post('sign-up')
  signUp(@Body() credentials: AuthCredentialsDto): Promise<AuthTokenDto> {
    return this.signUpUseCase.execute(credentials);
  }

  @Swagger.signIn('로그인')
  @Post('sign-in')
  @HttpCode(200)
  signIn(@Body() credentials: AuthCredentialsDto): Promise<AuthTokenDto> {
    return this.signInUseCase.execute(credentials);
  }
}
