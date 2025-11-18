import nodemailer from 'nodemailer';
import { BaseService } from './BaseService.js';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class EmailProviderService extends BaseService {
  private transporter: nodemailer.Transporter | null = null;
  private mailer: string;

  constructor() {
    super();
    this.mailer = process.env.MAIL_MAILER || 'console';
    this.initializeTransporter();
  }

  /**
   * Initialize email transporter based on configuration
   */
  private initializeTransporter(): void {
    if (this.mailer === 'console') {
      // Console mode - just log emails (for testing)
      return;
    }

    if (this.mailer === 'resend') {
      // Resend configuration using SMTP
      this.transporter = nodemailer.createTransport({
        host: 'smtp.resend.com',
        port: 465,
        secure: true, // Use SSL
        auth: {
          user: 'resend',
          pass: process.env.RESEND_API_KEY,
        },
      });
    } else if (this.mailer === 'smtp') {
      // SMTP configuration
      this.transporter = nodemailer.createTransport({
        host: process.env.MAIL_HOST,
        port: parseInt(process.env.MAIL_PORT || '587'),
        secure: process.env.MAIL_ENCRYPTION === 'ssl', // true for 465, false for other ports
        auth: {
          user: process.env.MAIL_USERNAME,
          pass: process.env.MAIL_PASSWORD,
        },
      });
    } else if (this.mailer === 'sendgrid') {
      // SendGrid configuration
      this.transporter = nodemailer.createTransport({
        host: 'smtp.sendgrid.net',
        port: 587,
        auth: {
          user: 'apikey',
          pass: process.env.SENDGRID_API_KEY,
        },
      });
    } else if (this.mailer === 'mailgun') {
      // Mailgun configuration
      const domain = process.env.MAILGUN_DOMAIN;
      this.transporter = nodemailer.createTransport({
        host: `smtp.mailgun.org`,
        port: 587,
        auth: {
          user: `postmaster@${domain}`,
          pass: process.env.MAILGUN_API_KEY,
        },
      });
    }
  }

  /**
   * Send email using configured provider
   */
  async send(options: EmailOptions): Promise<EmailResult> {
    try {
      const from = options.from || process.env.MAIL_FROM_ADDRESS || 'noreply@example.com';
      const fromName = process.env.MAIL_FROM_NAME || 'Your App';
      const fromAddress = `"${fromName}" <${from}>`;

      if (this.mailer === 'console') {
        // Console mode - just log the email
        console.log('\n' + '='.repeat(80));
        console.log('📧 EMAIL (Console Mode)');
        console.log('='.repeat(80));
        console.log(`From: ${fromAddress}`);
        console.log(`To: ${options.to}`);
        console.log(`Subject: ${options.subject}`);
        console.log('-'.repeat(80));
        console.log('HTML Content:');
        console.log(options.html.substring(0, 500) + '...');
        console.log('='.repeat(80) + '\n');

        return {
          success: true,
          messageId: `console-${Date.now()}`,
        };
      }

      if (!this.transporter) {
        throw new Error('Email transporter not initialized');
      }

      // Send email via transporter
      const info = await this.transporter.sendMail({
        from: fromAddress,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || this.htmlToText(options.html),
      });

      console.log(`✅ Email sent to ${options.to}: ${info.messageId}`);

      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ Email sending failed:', errorMessage);

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Verify email configuration
   */
  async verify(): Promise<boolean> {
    if (this.mailer === 'console') {
      console.log('✅ Email service in console mode (no verification needed)');
      return true;
    }

    if (!this.transporter) {
      console.error('❌ Email transporter not initialized');
      return false;
    }

    try {
      await this.transporter.verify();
      console.log('✅ Email service verified successfully');
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ Email service verification failed:', errorMessage);
      return false;
    }
  }

  /**
   * Convert HTML to plain text (basic implementation)
   */
  private htmlToText(html: string): string {
    return html
      .replace(/<style[^>]*>.*<\/style>/gm, '')
      .replace(/<script[^>]*>.*<\/script>/gm, '')
      .replace(/<[^>]+>/gm, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Send test email
   */
  async sendTestEmail(to: string): Promise<EmailResult> {
    return await this.send({
      to,
      subject: 'Test Email from Your App',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">Test Email</h2>
          <p>This is a test email to verify your email configuration is working correctly.</p>
          <p>If you received this email, your email service is configured properly!</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">
            Sent at: ${new Date().toISOString()}
          </p>
        </div>
      `,
    });
  }

  /**
   * Get current mailer configuration
   */
  getConfig(): { mailer: string; configured: boolean } {
    return {
      mailer: this.mailer,
      configured: this.mailer === 'console' || this.transporter !== null,
    };
  }
}
