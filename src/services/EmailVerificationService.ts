import { BaseService } from './BaseService.js';
import { EmailService } from './EmailService.js';
import { EmailTemplateService } from './EmailTemplateService.js';
import crypto from 'crypto';

export interface VerificationCode {
  code: string;
  email: string;
  userId: bigint;
  expiresAt: Date;
  attempts: number;
}

export class EmailVerificationService extends BaseService {
  private emailService: EmailService;
  private templateService: EmailTemplateService;
  // Store verification codes temporarily (in production, use Redis or database)
  private codes: Map<string, VerificationCode> = new Map();

  constructor() {
    super();
    this.emailService = new EmailService();
    this.templateService = new EmailTemplateService();
  }

  /**
   * Generate a 6-digit verification code
   */
  private generateCode(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Generate a unique verification token (for URL-based verification)
   */
  private generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Send email verification code
   */
  async sendVerificationCode(userId: bigint, email: string): Promise<boolean> {
    try {
      // Generate code
      const code = this.generateCode();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      // Store code with email as key
      const key = email.toLowerCase();
      this.codes.set(key, {
        code,
        email,
        userId,
        expiresAt,
        attempts: 0,
      });

      // Load template with fallback
      const fallbackTemplate = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Email Verification</h2>
          <p>Hello,</p>
          <p>Thank you for registering! Please verify your email address by entering the code below:</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0; border-radius: 5px;">
            <h1 style="color: #4CAF50; font-size: 36px; margin: 0; letter-spacing: 5px;">{{CODE}}</h1>
          </div>
          
          <p><strong>This code will expire in 30 minutes.</strong></p>
          
          <p style="color: #666; font-size: 14px;">
            If you did not create an account, please ignore this email.
          </p>
          
          <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
          
          <p style="color: #999; font-size: 12px;">
            This is an automated message, please do not reply to this email.
          </p>
        </div>
      `;

      const template = await this.templateService.loadTemplate(
        'email-verification',
        fallbackTemplate
      );
      const message = this.templateService.replacePlaceholders(template, {
        CODE: code,
        EMAIL: email,
      });

      // Send email
      const subject = 'Verify Your Email Address';
      const emailLog = await this.emailService.store({
        recipient: email,
        subject,
        message,
      });

      // Send the email immediately
      await this.emailService.sendEmail(emailLog);

      console.log(`✅ Email verification code sent to ${email}: ${code}`);
      return true;
    } catch (error) {
      console.error('Failed to send verification code:', error);
      return false;
    }
  }

  /**
   * Send email verification link (alternative method)
   */
  async sendVerificationLink(
    userId: bigint,
    email: string,
    baseUrl: string
  ): Promise<string | null> {
    try {
      const token = this.generateToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      // Store token
      const key = `token_${token}`;
      this.codes.set(key, {
        code: token,
        email,
        userId,
        expiresAt,
        attempts: 0,
      });

      const verificationUrl = `${baseUrl}/api/auth/verify-email?token=${token}`;

      // Load template
      const fallbackTemplate = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Email Verification</h2>
          <p>Hello,</p>
          <p>Thank you for registering! Please verify your email address by clicking the button below:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{VERIFICATION_URL}}" style="background-color: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Verify Email Address
            </a>
          </div>
          
          <p style="color: #666; font-size: 14px;">
            Or copy and paste this link into your browser:
          </p>
          <p style="background-color: #f5f5f5; padding: 10px; word-break: break-all; font-size: 12px;">
            {{VERIFICATION_URL}}
          </p>
          
          <p><strong>This link will expire in 24 hours.</strong></p>
        </div>
      `;

      const template = await this.templateService.loadTemplate(
        'email-verification-link',
        fallbackTemplate
      );
      const message = this.templateService.replacePlaceholders(template, {
        VERIFICATION_URL: verificationUrl,
        EMAIL: email,
      });

      const emailLog = await this.emailService.store({
        recipient: email,
        subject: 'Verify Your Email Address',
        message,
      });

      // Send the email immediately
      await this.emailService.sendEmail(emailLog);

      console.log(`✅ Email verification link sent to ${email}`);
      return token;
    } catch (error) {
      console.error('Failed to send verification link:', error);
      return null;
    }
  }

  /**
   * Verify email with code
   */
  verifyCode(email: string, code: string): { valid: boolean; message: string; userId?: bigint } {
    const key = email.toLowerCase();
    const storedCode = this.codes.get(key);

    console.log(`🔍 Verifying email code for ${email}:`, {
      providedCode: code,
      storedCode: storedCode?.code,
      hasStoredCode: !!storedCode,
    });

    if (!storedCode) {
      return { valid: false, message: 'No verification code found. Please request a new code.' };
    }

    // Check expiration
    if (new Date() > storedCode.expiresAt) {
      this.codes.delete(key);
      return { valid: false, message: 'Verification code has expired. Please request a new code.' };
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
    return { valid: true, message: 'Email verified successfully.', userId: storedCode.userId };
  }

  /**
   * Verify email with token (for link-based verification)
   */
  verifyToken(token: string): { valid: boolean; message: string; userId?: bigint; email?: string } {
    const key = `token_${token}`;
    const storedToken = this.codes.get(key);

    if (!storedToken) {
      return { valid: false, message: 'Invalid or expired verification link.' };
    }

    // Check expiration
    if (new Date() > storedToken.expiresAt) {
      this.codes.delete(key);
      return { valid: false, message: 'Verification link has expired.' };
    }

    // Token is valid - remove it
    this.codes.delete(key);
    return {
      valid: true,
      message: 'Email verified successfully.',
      userId: storedToken.userId,
      email: storedToken.email,
    };
  }

  /**
   * Resend verification code
   */
  async resendCode(email: string): Promise<boolean> {
    const key = email.toLowerCase();
    const existing = this.codes.get(key);

    if (!existing) {
      return false;
    }

    // Delete old code
    this.codes.delete(key);

    // Send new code
    return await this.sendVerificationCode(existing.userId, email);
  }

  /**
   * Clear verification code
   */
  clearCode(email: string): void {
    this.codes.delete(email.toLowerCase());
  }

  /**
   * Check if code exists and is valid
   */
  hasValidCode(email: string): boolean {
    const key = email.toLowerCase();
    const storedCode = this.codes.get(key);

    if (!storedCode) return false;
    if (new Date() > storedCode.expiresAt) {
      this.codes.delete(key);
      return false;
    }

    return true;
  }
}
