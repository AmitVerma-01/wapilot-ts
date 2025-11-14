import { BaseService } from './BaseService';
import { users } from '../generated/client';
import bcrypt from 'bcrypt';
import crypto from 'crypto';

export interface GenerateResetLinkRequest {
    email: string;
}

export interface ResetPasswordRequest {
    email: string;
    token: string;
    password: string;
}

export class PasswordResetService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Generate password reset link and send email
     */
    async generateResetLink(email: string): Promise<string> {
        const token = crypto.randomBytes(30).toString('hex');
        const resetLink = `${process.env.APP_URL}/password/reset?token=${token}&email=${encodeURIComponent(email)}`;

        await this.storeTokenInDatabase(email, token);
        await this.sendResetEmail(email, resetLink);

        return resetLink;
    }

    /**
     * Send password reset email
     */
    async sendResetEmail(email: string, resetLink: string): Promise<void> {
        const user = await this.db.users.findFirst({
            where: { email, deleted_at: null }
        });

        if (!user) {
            throw new Error('User not found');
        }

        // TODO: Implement email sending using EmailService
        // For now, just log the reset link
        console.log(`Password reset link for ${email}: ${resetLink}`);

        // Example implementation:
        // const emailService = new EmailService();
        // await emailService.createEmailFromTemplate(
        //     'Reset Password',
        //     email,
        //     { resetLink, firstName: user.first_name }
        // );
    }

    /**
     * Reset user password
     */
    async resetPassword(request: ResetPasswordRequest): Promise<users> {
        const { email, token, password } = request;

        // Verify the reset token
        const isValid = await this.verifyResetCode(email, token);
        if (!isValid) {
            throw new Error('Invalid or expired reset token');
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Update user password
        const updatedUser = await this.db.users.updateMany({
            where: { email, deleted_at: null },
            data: { password: hashedPassword }
        });

        if (updatedUser.count === 0) {
            throw new Error('User not found');
        }

        // Clear the reset token
        await this.clearResetCode(email);

        // Get the updated user
        const user = await this.db.users.findFirst({
            where: { email, deleted_at: null }
        });

        if (!user) {
            throw new Error('User not found');
        }

        // Send password reset notification email
        console.log(`Password reset notification sent to ${email}`);

        // Example implementation:
        // const emailService = new EmailService();
        // await emailService.createEmailFromTemplate(
        //     'Password Reset Notification',
        //     email,
        //     { firstName: user.first_name }
        // );

        return user;
    }

    /**
     * Verify reset code
     */
    async verifyResetCode(email: string, token: string): Promise<boolean> {
        const storedToken = await this.getStoredCode(email);

        if (!storedToken) {
            return false;
        }

        return await bcrypt.compare(token, storedToken);
    }

    /**
     * Get stored reset code from database
     */
    private async getStoredCode(email: string): Promise<string | null> {
        // Note: password_reset_tokens table is ignored in Prisma schema
        // You'll need to use raw query or create a proper model
        const result = await this.db.$queryRaw<Array<{ token: string }>>`
            SELECT token FROM password_reset_tokens WHERE email = ${email} LIMIT 1
        `;

        const firstResult = result[0];
        return firstResult ? firstResult.token : null;
    }

    /**
     * Store token in database
     */
    private async storeTokenInDatabase(email: string, token: string): Promise<void> {
        const hashedToken = await bcrypt.hash(token, 10);

        // Note: password_reset_tokens table is ignored in Prisma schema
        // You'll need to use raw query or create a proper model
        await this.db.$executeRaw`
            INSERT INTO password_reset_tokens (email, token, created_at)
            VALUES (${email}, ${hashedToken}, NOW())
            ON DUPLICATE KEY UPDATE token = ${hashedToken}, created_at = NOW()
        `;
    }

    /**
     * Clear reset code from database
     */
    private async clearResetCode(email: string): Promise<void> {
        // Note: password_reset_tokens table is ignored in Prisma schema
        // You'll need to use raw query or create a proper model
        await this.db.$executeRaw`
            DELETE FROM password_reset_tokens WHERE email = ${email}
        `;
    }
}
