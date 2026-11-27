import { ApiProperty } from '@nestjs/swagger';

export class AuthTokenDto {
  @ApiProperty({ description: 'WebSocket 핸드셰이크에 쓰는 JWT' })
  accessToken: string;

  @ApiProperty({ description: '로그인한 아이디' })
  username: string;
}
