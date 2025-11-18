import { BaseService } from './BaseService';
import { email_logs, email_templates, Prisma } from '../generated/client';

export interface CreateEmailLogRequest {
    user_id?: number;
    recipient: string;
    subject: string;
    message: string;
    metadata?: any;
}

export interface UpdateEmailTemplateRequest {
    subject?: string;
    body?: Buffer;
}

export interface EmailListQuery {
    search?: string;
    page?: number;
    limit?: number;
    status?: 'queued' | 'sent' | 'failed';
    user_id?: number;
}

export interface EmailTemplateListQuery {
    search?: string;
    page?: number;
    limit?: number;
}

export class EmailService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all email logs based on filters
     */
    async get(query: EmailListQuery): Promise<email_logs[]> {
        const where: Prisma.email_logsWhereInput = {};

        if (query.user_id) {
            where.user_id = query.user_id;
        }

        if (query.status) {
            where.status = query.status;
        }

        if (query.search) {
            where.OR = [
                { recipient: { contains: query.search } },
                { subject: { contains: query.search } },
                { message: { contains: query.search } }
            ];
        }

        const emails = await this.db.email_logs.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return emails;
    }

    /**
     * Get all email templates based on filters
     */
    async getTemplates(query: EmailTemplateListQuery): Promise<email_templates[]> {
        const where: Prisma.email_templatesWhereInput = {};

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } },
                { subject: { contains: query.search } }
            ];
        }

        const templates = await this.db.email_templates.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { updated_at: 'desc' }
        });

        return templates;
    }

    /**
     * Get email log by ID
     */
    async getById(id: bigint): Promise<email_logs | null> {
        const email = await this.db.email_logs.findFirst({
            where: { id }
        });

        return email;
    }

    /**
     * Get email log by UUID
     */
    async getByUuid(uuid: string): Promise<email_logs | null> {
        const email = await this.db.email_logs.findFirst({
            where: { uuid }
        });

        return email;
    }

    /**
     * Get email template by ID
     */
    async getTemplateById(id: bigint): Promise<email_templates | null> {
        const template = await this.db.email_templates.findFirst({
            where: { id }
        });

        return template;
    }

    /**
     * Create a new email log entry
     */
    async store(request: CreateEmailLogRequest): Promise<email_logs> {
        const emailLog = await this.db.email_logs.create({
            data: {
                uuid: this.generateUuid(),
                user_id: request.user_id,
                recipient: request.recipient,
                subject: request.subject,
                message: request.message,
                status: 'queued',
                attempts: 0,
                metadata: request.metadata ? JSON.stringify(request.metadata) : null,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return emailLog;
    }

    /**
     * Update email template
     */
    async updateTemplate(request: UpdateEmailTemplateRequest, id: bigint, updatedBy: bigint): Promise<email_templates> {
        const template = await this.db.email_templates.findFirst({
            where: { id }
        });

        if (!template) {
            throw new Error('Email template not found');
        }

        const updatedTemplate = await this.db.email_templates.update({
            where: { id },
            data: {
                subject: request.subject ?? template.subject,
                body: request.body ?? template.body,
                updated_at: new Date(),
                updated_by: updatedBy
            }
        });

        return updatedTemplate;
    }

    /**
     * Update email log status
     */
    async updateEmailStatus(
        id: bigint,
        status: 'queued' | 'sent' | 'failed',
        metadata?: any
    ): Promise<email_logs> {
        const emailLog = await this.db.email_logs.findFirst({
            where: { id }
        });

        if (!emailLog) {
            throw new Error('Email log not found');
        }

        const updatedEmailLog = await this.db.email_logs.update({
            where: { id },
            data: {
                status,
                attempts: status === 'failed' ? emailLog.attempts + 1 : emailLog.attempts,
                metadata: metadata ? JSON.stringify(metadata) : emailLog.metadata,
                updated_at: new Date()
            }
        });

        return updatedEmailLog;
    }

    /**
     * Get pending emails for processing
     */
    async getPendingEmails(limit: number = 10): Promise<email_logs[]> {
        const emails = await this.db.email_logs.findMany({
            where: {
                status: 'queued',
                attempts: { lt: 3 } // Max 3 attempts
            },
            take: limit,
            orderBy: { created_at: 'asc' }
        });

        return emails;
    }

    /**
     * Get failed emails for retry
     */
    async getFailedEmails(limit: number = 10): Promise<email_logs[]> {
        const emails = await this.db.email_logs.findMany({
            where: {
                status: 'failed',
                attempts: { lt: 3 }
            },
            take: limit,
            orderBy: { created_at: 'asc' }
        });

        return emails;
    }

    /**
     * Send email using EmailProviderService
     */
    async sendEmail(emailLog: email_logs): Promise<boolean> {
        try {
            const { EmailProviderService } = await import('./EmailProviderService.js');
            const emailProvider = new EmailProviderService();

            const result = await emailProvider.send({
                to: emailLog.recipient,
                subject: emailLog.subject,
                html: emailLog.message,
            });

            if (result.success) {
                // Update status to sent
                await this.updateEmailStatus(emailLog.id, 'sent', { 
                    messageId: result.messageId,
                    sentAt: new Date().toISOString()
                });
                return true;
            } else {
                // Update status to failed
                await this.updateEmailStatus(emailLog.id, 'failed', { 
                    error: result.error 
                });
                return false;
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('Error sending email:', errorMessage);

            // Update status to failed
            await this.updateEmailStatus(emailLog.id, 'failed', { 
                error: errorMessage 
            });

            return false;
        }
    }

    /**
     * Process email queue
     */
    async processEmailQueue(batchSize: number = 10): Promise<void> {
        const pendingEmails = await this.getPendingEmails(batchSize);

        for (const email of pendingEmails) {
            await this.sendEmail(email);
        }
    }

    /**
     * Retry failed emails
     */
    async retryFailedEmails(batchSize: number = 5): Promise<void> {
        const failedEmails = await this.getFailedEmails(batchSize);

        for (const email of failedEmails) {
            await this.sendEmail(email);
        }
    }

    /**
     * Get email statistics
     */
    async getStats(userId?: number): Promise<any> {
        const where: Prisma.email_logsWhereInput = {};
        if (userId) {
            where.user_id = userId;
        }

        const [
            totalEmails,
            sentEmails,
            failedEmails,
            queuedEmails,
            todayEmails
        ] = await Promise.all([
            this.db.email_logs.count({ where }),
            this.db.email_logs.count({
                where: { ...where, status: 'sent' }
            }),
            this.db.email_logs.count({
                where: { ...where, status: 'failed' }
            }),
            this.db.email_logs.count({
                where: { ...where, status: 'queued' }
            }),
            this.db.email_logs.count({
                where: {
                    ...where,
                    created_at: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                }
            })
        ]);

        const successRate = totalEmails > 0 ? (sentEmails / totalEmails) * 100 : 0;

        return {
            totalEmails,
            sentEmails,
            failedEmails,
            queuedEmails,
            todayEmails,
            successRate: Math.round(successRate * 100) / 100
        };
    }

    /**
     * Clean up old email logs
     */
    async cleanupOldLogs(daysOld: number = 90): Promise<number> {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysOld);

        const result = await this.db.email_logs.deleteMany({
            where: {
                created_at: {
                    lt: cutoffDate
                },
                status: 'sent' // Only delete sent emails
            }
        });

        return result.count;
    }

    /**
     * Get email template by name
     */
    async getTemplateByName(name: string): Promise<email_templates | null> {
        const template = await this.db.email_templates.findFirst({
            where: { name }
        });

        return template;
    }

    /**
     * Create email from template
     */
    async createEmailFromTemplate(
        templateName: string,
        recipient: string,
        variables: Record<string, string> = {},
        userId?: number
    ): Promise<email_logs> {
        const template = await this.getTemplateByName(templateName);

        if (!template) {
            throw new Error(`Email template '${templateName}' not found`);
        }

        // Replace variables in subject and body
        let subject = template.subject;
        let body = template.body.toString();

        Object.entries(variables).forEach(([key, value]) => {
            const placeholder = `{{${key}}}`;
            subject = subject.replace(new RegExp(placeholder, 'g'), value);
            body = body.replace(new RegExp(placeholder, 'g'), value);
        });

        return await this.store({
            user_id: userId,
            recipient,
            subject,
            message: body,
            metadata: { template: templateName, variables }
        });
    }
}