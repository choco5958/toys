import { ApiProperty } from '@nestjs/swagger';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH, USERNAME_PATTERN } from '@repo/consts';
import { IsString, Length, Matches } from 'class-validator';

export class AuthCredentialsDto {
  @ApiProperty({ description: '아이디 (영문, 숫자, 밑줄 3~16자)', example: 'qa_a' })
  @IsString()
  @Length(USERNAME_MIN_LENGTH, USERNAME_MAX_LENGTH)
  @Matches(USERNAME_PATTERN)
  username: string;

  @ApiProperty({ description: '비밀번호 (4~64자)', example: 'password1' })
  @IsString()
  @Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH)
  password: string;
}
