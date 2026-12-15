import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtSigner, JwtVerifier } from '@nestjs/authentication';

export const REFRESH_TOKEN_TTL = '7d';
// ใส่ type + audience ของตัวเอง และใช้ secret คนละตัวกับ access token
// → เอา refresh token ไปใช้แทน access token ไม่ได้ และกลับกันก็ไม่ได้
const TYPE = 'refresh+jwt';
const AUDIENCE = 'car-rental-refresh';

/**
 * Refresh token แบบไม่เก็บใน DB (stateless) — ตัดสินใจไว้เพราะเวลาจำกัด
 * ข้อจำกัด: ยกเลิก token ที่ออกไปแล้วไม่ได้ ใช้ได้จนหมดอายุ (7 วัน)
 */
@Injectable()
export class RefreshTokenService {
  private readonly signer: JwtSigner;
  private readonly verifier: JwtVerifier;

  constructor(config: ConfigService) {
    const key = config.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.signer = new JwtSigner({ key, ttl: REFRESH_TOKEN_TTL, type: TYPE, audience: AUDIENCE });
    this.verifier = new JwtVerifier({ key, type: TYPE, audience: AUDIENCE, algorithms: ['HS256'] });
  }

  sign(userId: string): string {
    return this.signer.sign({ sub: userId });
  }

  /** คืน userId · token ผิด / หมดอายุ / เป็น access token → 401 */
  async verify(token: string): Promise<string> {
    try {
      const { sub } = await this.verifier.verify(token);
      if (!sub) throw new Error('missing sub');
      return sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }
}
