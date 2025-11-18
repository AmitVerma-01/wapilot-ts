import { BaseService } from './BaseService.js';
import { EmailService } from './EmailService.js';
import { EmailTemplateService } from './EmailTemplateService.js';
import crypto from 'crypto';

export interface TwoFactorCode {
  code: string;
  expiresAt: Date;
  attempts: number;
}

export class TwoFactorEmailService extends BaseService {
  private emailService: EmailService;
  private templateService: EmailTemplateService;
  // Store codes temporarily (in production, use Redis or database)
  private codes: Map<string, TwoFactorCode> = new Map();

  constructor() {
    super();
    this.emailService = new EmailService();
    this.templateService = new EmailTemplateService();
  }

  /**
   * Generate a 6-digit code
   */
  private generateCode(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Send 2FA code via email
   */
  async sendCode(userId: bigint, email: string): Promise<boolean> {
    try {
      // Generate code
      const code = this.generateCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Store code
      const key = `${userId}`;
      this.codes.set(key, {
        code,
        expiresAt,
        attempts: 0,
      });

      // Load template with fallback
      const fallbackTemplate = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Two-Factor Authentication</h2>
          <p>Hello,</p>
          <p>Someone is trying to log in to your account. If this was you, please use the code below to complete your login:</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0; border-radius: 5px;">
            <h1 style="color: #4CAF50; font-size: 36px; margin: 0; letter-spacing: 5px;">{{CODE}}</h1>
          </div>
          
          <p><strong>This code will expire in 10 minutes.</strong></p>
          
          <p style="color: #666; font-size: 14px;">
            If you did not attempt to log in, please ignore this email and consider changing your password.
          </p>
          
          <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
          
          <p style="color: #999; font-size: 12px;">
            This is an automated message, please do not reply to this email.
          </p>
        </div>
      `;

      const template = await this.templateService.loadTemplate('2fa-code', fallbackTemplate);
      const message = this.templateService.replacePlaceholders(template, {
        CODE: code,
      });

      // Send email
      const subject = 'Your Two-Factor Authentication Code';
      const emailLog = await this.emailService.store({
        recipient: email,
        subject,
        message,
      });

      // Send the email immediately
      await this.emailService.sendEmail(emailLog);

      console.log(`✅ 2FA code sent to ${email}: ${code}`); // For testing
      return true;
    } catch (error) {
      console.error('Failed to send 2FA code:', error);
      return false;
    }
  }

  /**
   * Verify 2FA code
   */
  verifyCode(userId: bigint, code: string): { valid: boolean; message: string } {
    const key = `${userId}`;
    const storedCode = this.codes.get(key);

    console.log(`🔍 Verifying code for user ${userId}:`, {
      providedCode: code,
      storedCode: storedCode?.code,
      hasStoredCode: !!storedCode,
      allKeys: Array.from(this.codes.keys()),
    });

    if (!storedCode) {
      return { valid: false, message: 'No code found. Please request a new code.' };
    }

    // Check expiration
    if (new Date() > storedCode.expiresAt) {
      this.codes.delete(key);
      return { valid: false, message: 'Code has expired. Please request a new code.' };
    }

    // Check attempts
    if (storedCode.attempts >= 5) {
      this.codes.delete(key);
      return { valid: false, message: 'Too many failed attempts. Please request a new code.' };
    }

    // Verify code
    if (storedCode.code !== code) {
      storedCode.attempts++;
      return {
        valid: false,
        message: `Invalid code. ${5 - storedCode.attempts} attempts remaining.`,
      };
    }

    // Code is valid - remove it
    this.codes.delete(key);
    return { valid: true, message: 'Code verified successfully.' };
  }

  /**
   * Resend code
   */
  async resendCode(userId: bigint, email: string): Promise<boolean> {
    // Delete old code
    this.codes.delete(`${userId}`);

    // Send new code
    return await this.sendCode(userId, email);
  }

  /**
   * Clear code (e.g., on logout)
   */
  clearCode(userId: bigint): void {
    this.codes.delete(`${userId}`);
  }

  /**
   * Check if code exists and is valid
   */
  hasValidCode(userId: bigint): boolean {
    const key = `${userId}`;
    const storedCode = this.codes.get(key);

    if (!storedCode) return false;
    if (new Date() > storedCode.expiresAt) {
      this.codes.delete(key);
      return false;
    }

    return true;
  }
}
