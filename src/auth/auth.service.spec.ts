import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/user.types.js';
import { AuthService } from './auth.service.js';
import { RefreshTokenService } from './refresh-token.service.js';

const user: AuthUser = {
  id: '6f0e2c1a-1111-4111-8111-111111111111',
  email: 'oil@example.com',
  fullName: 'Thanwarat',
  phone: null,
  role: 'customer',
};

describe('AuthService', () => {
  let auth: AuthService;
  let refreshTokens: RefreshTokenService;
  // ค่า cost ต่ำ เทสจะได้เร็ว (ค่าจริง ~0.3 วินาทีต่อ hash)
  const hasher = new PasswordHasher({ logN: 10 });
  const users = {
    findActiveById: vi.fn(),
    findCredentials: vi.fn(),
    create: vi.fn(),
    recordLogin: vi.fn(),
  };
  const tokens = { issue: vi.fn() };
  const config = {
    getOrThrow: () => 'test-refresh-secret-that-is-at-least-32-bytes-long',
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    tokens.issue.mockResolvedValue({ accessToken: 'access.jwt', expiresIn: 900 });
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        RefreshTokenService,
        { provide: UsersService, useValue: users },
        { provide: PasswordHasher, useValue: hasher },
        { provide: TokenService, useValue: tokens },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    auth = moduleRef.get(AuthService);
    refreshTokens = moduleRef.get(RefreshTokenService);
  });

  describe('register', () => {
    it('hashes the password, creates the user and signs them in', async () => {
      users.create.mockResolvedValue(user);

      const result = await auth.register({
        email: 'oil@example.com',
        password: 'secret123',
        fullName: 'Thanwarat',
      });

      const saved = users.create.mock.calls[0][0];
      expect(saved).toMatchObject({ email: 'oil@example.com', fullName: 'Thanwarat', phone: null });
      expect(saved.lastLoginAt).toBeInstanceOf(Date); // สมัคร = login ครั้งแรก
      expect(saved.passwordHash).not.toBe('secret123');
      expect(await hasher.verify('secret123', saved.passwordHash)).toBe(true);
      expect(result).toMatchObject({ accessToken: 'access.jwt', expiresIn: 900, user });
      expect(await refreshTokens.verify(result.refreshToken)).toBe(user.id);
    });

    it('passes the 409 for a taken email through', async () => {
      users.create.mockRejectedValue(new ConflictException('Email is already registered'));

      await expect(
        auth.register({ email: 'oil@example.com', password: 'secret123', fullName: 'X' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('signs in with the right password', async () => {
      users.findCredentials.mockResolvedValue({ user, passwordHash: await hasher.hash('secret123'), status: 'active' });

      const result = await auth.login({ email: 'oil@example.com', password: 'secret123' });

      expect(result.user).toEqual(user);
      expect(tokens.issue).toHaveBeenCalledWith(user.id, { method: 'password' });
      // hash ปัจจุบันไม่ต้อง rehash → บันทึกแค่เวลา login
      expect(users.recordLogin).toHaveBeenCalledWith(user.id, undefined);
    });

    it('saves a rehashed password in the same update as the login time', async () => {
      users.findCredentials.mockResolvedValue({ user, passwordHash: await hasher.hash('secret123'), status: 'active' });
      vi.spyOn(hasher, 'needsRehash').mockReturnValueOnce(true);

      await auth.login({ email: 'oil@example.com', password: 'secret123' });

      expect(users.recordLogin).toHaveBeenCalledTimes(1);
      const [id, newHash] = users.recordLogin.mock.calls[0];
      expect(id).toBe(user.id);
      expect(await hasher.verify('secret123', newHash)).toBe(true);
    });

    it('answers a wrong password and an unknown email the same way', async () => {
      users.findCredentials.mockResolvedValueOnce({ user, passwordHash: await hasher.hash('secret123'), status: 'active' });
      const wrongPassword = auth.login({ email: 'oil@example.com', password: 'nope' }).catch((e) => e);

      users.findCredentials.mockResolvedValueOnce(null);
      const unknownEmail = auth.login({ email: 'who@example.com', password: 'secret123' }).catch((e) => e);

      const [a, b] = await Promise.all([wrongPassword, unknownEmail]);
      expect(a).toBeInstanceOf(UnauthorizedException);
      expect(b).toBeInstanceOf(UnauthorizedException);
      expect(a.getResponse()).toEqual(b.getResponse());
      expect(tokens.issue).not.toHaveBeenCalled();
      expect(users.recordLogin).not.toHaveBeenCalled();
    });

    it('rejects an inactive account with 403 only after the password matches', async () => {
      const passwordHash = await hasher.hash('secret123');
      users.findCredentials.mockResolvedValue({ user, passwordHash, status: 'inactive' });

      await expect(
        auth.login({ email: 'oil@example.com', password: 'secret123' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      // รหัสผิด → ยังได้ 401 เหมือนเดิม ไม่บอกว่าบัญชีถูกระงับ
      await expect(
        auth.login({ email: 'oil@example.com', password: 'nope' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(tokens.issue).not.toHaveBeenCalled();
      expect(users.recordLogin).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('trades a refresh token for a new pair', async () => {
      users.findActiveById.mockResolvedValue(user);

      const result = await auth.refresh(refreshTokens.sign(user.id));

      expect(result.accessToken).toBe('access.jwt');
      expect(users.recordLogin).not.toHaveBeenCalled(); // refresh ไม่นับเป็น login
      expect(await refreshTokens.verify(result.refreshToken)).toBe(user.id);
    });

    it('rejects a token for a deleted or inactive user', async () => {
      users.findActiveById.mockResolvedValue(null);

      await expect(auth.refresh(refreshTokens.sign(user.id))).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a garbage token', async () => {
      await expect(auth.refresh('a.b.c')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });
});
