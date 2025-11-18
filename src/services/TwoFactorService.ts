import { BaseService } from './BaseService.js';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';

export class TwoFactorService extends BaseService {
  /**
   * Generate a new 2FA secret for a user
   */
  async generateSecret(
    userEmail: string,
    appName: string = 'WAPilot'
  ): Promise<{
    secret: string;
    qrCode: string;
    otpauthUrl: string;
  }> {
    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `${appName} (${userEmail})`,
      length: 32,
    });

    // Generate QR code
    const qrCode = await QRCode.toDataURL(secret.otpauth_url!);

    return {
      secret: secret.base32,
      qrCode,
      otpauthUrl: secret.otpauth_url!,
    };
  }

  /**
   * Verify a 2FA code
   */
  verifyCode(secret: string, code: string): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: code,
      window: 2, // Allow 2 time steps before/after for clock skew
    });
  }

  /**
   * Enable 2FA for a user
   */
  async enable2FA(userId: bigint, secret: string): Promise<void> {
    await this.db.users.update({
      where: { id: userId },
      data: {
        tfa: 1,
        tfa_secret: secret,
        updated_at: new Date(),
      },
    });
  }

  /**
   * Disable 2FA for a user
   */
  async disable2FA(userId: bigint): Promise<void> {
    await this.db.users.update({
      where: { id: userId },
      data: {
        tfa: 0,
        tfa_secret: null,
        updated_at: new Date(),
      },
    });
  }

  /**
   * Check if user has 2FA enabled
   */
  async is2FAEnabled(userId: bigint): Promise<boolean> {
    const user = await this.db.users.findUnique({
      where: { id: userId },
      select: { tfa: true },
    });

    return user?.tfa === 1;
  }
}
