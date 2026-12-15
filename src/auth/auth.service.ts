import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UserStatus } from '../generated/prisma/enums.js';
import { UsersService, type NewUser } from '../users/users.service.js';
import type {
  AuthResponseDto,
  LoginDto,
  RegisterDto,
  Tokens,
  TokensDto,
} from './dto/auth.dto.js';
import { RefreshTokenService } from './refresh-token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly refreshTokens: RefreshTokenService,
  ) {}

  /** สมัคร → login ให้เลย · email ซ้ำ → 409 */
  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const user = await this.users.create({
      ...(await this.prepareNewUser(dto)),
      lastLoginAt: new Date(), // สมัครแล้ว login ให้เลย
    });
    return { ...(await this.issueTokens(user.id)), user };
  }

  /**
   * hash รหัสผ่านแล้วคืนข้อมูลพร้อม insert (ยังไม่บันทึก)
   * แยกออกมาเพื่อให้ flow สมัคร + จอง hash ก่อนเปิด transaction
   * (hash ใช้เวลา ~0.3 วินาที ไม่ควรถือ transaction ค้างไว้ระหว่างนั้น)
   */
  async prepareNewUser(dto: RegisterDto): Promise<NewUser> {
    return {
      email: dto.email,
      passwordHash: await this.passwordHasher.hash(dto.password),
      fullName: dto.fullName,
      phone: dto.phone ?? null,
    };
  }

  /** email ไม่มี กับรหัสผิด ตอบเหมือนกันทุกอย่าง (ไม่บอกว่า email ไหนสมัครไว้) */
  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const found = await this.users.findCredentials(dto.email);
    // ตรวจ hash เสมอแม้ไม่เจอ user (เทียบกับ hash หลอก) → เวลาตอบเท่ากัน เดา email จากความเร็วไม่ได้
    const valid = await this.passwordHasher.verify(dto.password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('Invalid email or password');
    // เช็กหลังตรวจรหัสผ่าน → คนที่ไม่รู้รหัสจะไม่รู้ว่าบัญชีนี้ถูกระงับ
    if (found.status !== UserStatus.active) {
      throw new ForbiddenException('Account is inactive');
    }

    const rehashed = this.passwordHasher.needsRehash(found.passwordHash)
      ? await this.passwordHasher.hash(dto.password)
      : undefined;
    await this.users.recordLogin(found.user.id, rehashed);
    return { ...(await this.issueTokens(found.user.id)), user: found.user };
  }

  /** แลก refresh token เป็นคู่ใหม่ · user ถูกลบหรือถูกระงับ → 401 */
  async refresh(refreshToken: string): Promise<TokensDto> {
    const userId = await this.refreshTokens.verify(refreshToken);
    const user = await this.users.findActiveById(userId);
    if (!user) throw new UnauthorizedException('Invalid or expired refresh token');
    return this.issueTokens(user.id);
  }

  async issueTokens(userId: string): Promise<Tokens> {
    const { accessToken, expiresIn } = await this.tokens.issue(userId, { method: 'password' });
    return { accessToken, expiresIn, refreshToken: this.refreshTokens.sign(userId) };
  }
}
