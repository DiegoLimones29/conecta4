import { Injectable, UnauthorizedException } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import type { JwtPayload, UserPublic } from '../common/types';

@Injectable()
export class AuthJwtService {
  private getSecret(): string {
    return process.env.JWT_SECRET ?? 'conecta4-secret-key-local';
  }

  signUser(user: UserPublic): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
    };
    return jwt.sign(payload, this.getSecret(), { expiresIn: '24h' });
  }

  verifyToken(token: string): JwtPayload {
    try {
      const decoded = jwt.verify(token, this.getSecret());
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'number'
      ) {
        throw new UnauthorizedException('Token inválido');
      }
      return {
        sub: decoded.sub,
        email: String(decoded.email ?? ''),
        name: String(decoded.name ?? ''),
      };
    } catch {
      throw new UnauthorizedException('Sesión expirada o token inválido');
    }
  }
}
