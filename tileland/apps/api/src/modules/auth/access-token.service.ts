import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export interface AccessTokenPayload {
  sub: string;
  username: string;
}

function isAccessTokenPayload(value: unknown): value is AccessTokenPayload {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.sub === 'string' && typeof candidate.username === 'string';
}

@Injectable()
export class AccessTokenService {
  constructor(private readonly jwtService: JwtService) {}

  issue(payload: AccessTokenPayload): Promise<string> {
    return this.jwtService.signAsync(payload);
  }

  verify(token: string): AccessTokenPayload | null {
    try {
      const decoded: unknown = this.jwtService.verify(token);
      return isAccessTokenPayload(decoded) ? { sub: decoded.sub, username: decoded.username } : null;
    } catch {
      return null;
    }
  }
}
