import { BaseService } from './BaseService';
import { auto_replies, chats, contacts, organizations, settings, Prisma } from '../generated/client';
import { WhatsAppService } from './WhatsAppService';

export interface CreateAutoReplyRequest {
    organization_id: number;
    name: string;
    trigger: string;
    match_criteria: 'exact match' | 'contains';
    response_type: 'text' | 'image' | 'audio' | 'template';
    response?: string;
    response_file?: {
        name: string;
        location: string;
        url: string;
    };
}

export interface UpdateAutoReplyRequest {
    name?: string;
    trigger?: string;
    match_criteria?: 'exact match' | 'contains';
    response_type?: 'text' | 'image' | 'audio' | 'template';
    response?: string;
    response_file?: {
        name: string;
        location: string;
        url: string;
    };
}

export interface AutoReplyListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_id?: number;
}

export class AutoReplyService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all auto replies based on filters
     */
    async get(query: AutoReplyListQuery): Promise<auto_replies[]> {
        const where: Prisma.auto_repliesWhereInput = {
            deleted_at: null
        };

        if (query.organization_id) {
            where.organization_id = query.organization_id;
        }

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } },
                { trigger: { contains: query.search } }
            ];
        }

        const autoReplies = await this.db.auto_replies.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return autoReplies;
    }

    /**
     * Get auto reply by UUID
     */
    async getByUuid(uuid: string): Promise<auto_replies | null> {
        const autoReply = await this.db.auto_replies.findFirst({
            where: {
                uuid,
                deleted_at: null
            }
        });

        return autoReply;
    }

    /**
     * Create or update auto reply
     */
    async store(request: CreateAutoReplyRequest, createdBy: number, uuid?: string): Promise<auto_replies> {
        const metadata: any = {
            type: request.response_type
        };

        if (request.response_type === 'image' || request.response_type === 'audio') {
            if (request.response_file) {
                metadata.data = {
                    file: {
                        name: request.response_file.name,
                        location: request.response_file.location,
                        url: request.response_file.url
                    }
                };
            }
        } else if (request.response_type === 'text') {
            metadata.data = {
                text: request.response
            };
        } else if (request.response_type === 'template') {
            metadata.data = {
                template: request.response
            };
        }

        if (uuid) {
            // Update existing auto reply
            const updatedAutoReply = await this.db.auto_replies.update({
                where: { uuid },
                data: {
                    name: request.name,
                    trigger: request.trigger,
                    match_criteria: request.match_criteria,
                    metadata: JSON.stringify(metadata),
                    updated_at: new Date()
                }
            });

            // TODO: Trigger webhook event
            // await this.triggerWebhookEvent('autoreply.updated', updatedAutoReply);

            return updatedAutoReply;
        } else {
            // Create new auto reply
            const newAutoReply = await this.db.auto_replies.create({
                data: {
                    uuid: this.generateUuid(),
                    organization_id: request.organization_id,
                    name: request.name,
                    trigger: request.trigger,
                    match_criteria: request.match_criteria,
                    metadata: JSON.stringify(metadata),
                    created_by: createdBy,
                    created_at: new Date(),
                    updated_at: new Date()
                }
            });

            // TODO: Trigger webhook event
            // await this.triggerWebhookEvent('autoreply.created', newAutoReply);

            return newAutoReply;
        }
    }

    /**
     * Soft delete auto reply
     */
    async destroy(uuid: string, deletedBy: number): Promise<void> {
        await this.db.auto_replies.update({
            where: { uuid },
            data: {
                deleted_by: deletedBy,
                deleted_at: new Date()
            }
        });

        // TODO: Trigger webhook event
        // await this.triggerWebhookEvent('autoreply.deleted', { uuid, deleted_at: new Date() });
    }

    /**
     * Check and process auto reply for incoming chat
     */
    async checkAutoReply(chat: chats, isNewContact: boolean): Promise<boolean> {
        return await this.replySequence(chat.organization_id, chat, isNewContact);
    }

    /**
     * Process reply sequence based on organization configuration
     */
    private async replySequence(organizationId: number, chat: chats, isNewContact: boolean): Promise<boolean> {
        const organization = await this.db.organizations.findFirst({
            where: { id: BigInt(organizationId) }
        });

        if (!organization) {
            return false;
        }

        const metadataArray = organization.metadata ? JSON.parse(organization.metadata) : {};

        // TODO: Check for active flows (requires FlowBuilder module)
        const activeFlow = false;

        let responseSequence: string[];
        if (activeFlow) {
            responseSequence = ['Automated Flows'];
        } else {
            responseSequence = metadataArray?.automation?.response_sequence ||
                ['Basic Replies', 'Automated Flows', 'AI Reply Assistant'];
        }

        // Define sequence functions
        const sequenceFunctions: Record<string, () => Promise<boolean>> = {
            'Basic Replies': () => this.handleBasicReplies(chat),
            'Automated Flows': () => this.handleAutomatedFlows(organizationId, chat, isNewContact),
            'AI Reply Assistant': () => this.handleAIReplyAssistant(chat)
        };

        // Execute sequence
        for (const sequenceItem of responseSequence) {
            if (sequenceFunctions[sequenceItem]) {
                const response = await sequenceFunctions[sequenceItem]();
                if (response) {
                    return true; // Response sent, exit sequence
                }
            }
        }

        return false;
    }

    /**
     * Handle basic auto replies
     */
    private async handleBasicReplies(chat: chats): Promise<boolean> {
        const text = this.extractTextFromChat(chat);
        const receivedMessage = ` ${text}`;

        // Get auto replies for organization
        const autoReplies = await this.db.auto_replies.findMany({
            where: {
                organization_id: chat.organization_id,
                deleted_at: null
            }
        });

        for (const autoReply of autoReplies) {
            const triggerValues = this.getTriggerValues(autoReply.trigger);

            for (const trigger of triggerValues) {
                if (this.checkMatch(receivedMessage, trigger, autoReply.match_criteria)) {
                    await this.sendReply(chat, autoReply);
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Handle AI reply assistant (placeholder for AI module)
     */
    private async handleAIReplyAssistant(chat: chats): Promise<boolean> {
        // TODO: Implement AI response service integration
        // This would require the IntelliReply module
        return false;
    }

    /**
     * Handle automated flows (placeholder for FlowBuilder module)
     */
    private async handleAutomatedFlows(organizationId: number, chat: chats, isNewContact: boolean): Promise<boolean> {
        // TODO: Implement FlowBuilder service integration
        // This would require the FlowBuilder module
        return false;
    }

    /**
     * Extract text content from chat metadata
     */
    private extractTextFromChat(chat: chats): string {
        try {
            const metadata = JSON.parse(chat.metadata);

            if (metadata.type === 'text') {
                return metadata.text?.body || '';
            } else if (metadata.type === 'button') {
                return metadata.button?.payload || '';
            } else if (metadata.type === 'interactive') {
                if (metadata.interactive?.type === 'button_reply') {
                    return metadata.interactive.button_reply?.title || '';
                } else if (metadata.interactive?.type === 'list_reply') {
                    return metadata.interactive.list_reply?.title || '';
                }
            }
        } catch (error) {
            console.error('Error extracting text from chat:', error);
        }

        return '';
    }

    /**
     * Get trigger values as array
     */
    private getTriggerValues(trigger: string): string[] {
        return trigger.includes(',') ? trigger.split(',').map(t => t.trim()) : [trigger];
    }

    /**
     * Check if message matches trigger based on criteria
     */
    private checkMatch(receivedMessage: string, trigger: string, criteria: string): boolean {
        const normalizedTrigger = trigger.trim();

        if (criteria === 'exact match') {
            // Check for Arabic characters (Unicode range for Arabic: \u0600-\u06FF)
            const hasArabic = /[\u0600-\u06FF]/.test(receivedMessage + normalizedTrigger);

            if (hasArabic) {
                return receivedMessage === ` ${normalizedTrigger}`;
            } else {
                return receivedMessage.toLowerCase() === ` ${normalizedTrigger.toLowerCase()}`;
            }
        } else if (criteria === 'contains') {
            const triggerWords = normalizedTrigger.split(' ');
            const hasArabic = /[\u0600-\u06FF]/.test(receivedMessage + normalizedTrigger);

            if (hasArabic) {
                // For Arabic text, use simple string matching
                return triggerWords.some(word => receivedMessage.includes(word));
            } else {
                // For non-Arabic text, use word boundary matching
                const pattern = new RegExp(`\\b(${triggerWords.map(word =>
                    word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                ).join('|')})\\b`, 'i');
                return pattern.test(receivedMessage.toLowerCase());
            }
        }

        return false;
    }

    /**
     * Send auto reply message
     */
    private async sendReply(chat: chats, autoReply: auto_replies): Promise<void> {
        try {
            const contact = await this.db.contacts.findFirst({
                where: { id: BigInt(chat.contact_id) }
            });

            if (!contact) {
                throw new Error('Contact not found');
            }

            const metadata = JSON.parse(autoReply.metadata);
            const replyType = metadata.type;
            const whatsappService = await this.initializeWhatsappService(chat.organization_id);

            if (replyType === 'text') {
                const message = await this.replacePlaceholders(
                    chat.organization_id,
                    contact.uuid,
                    metadata.data.text
                );
                await whatsappService.sendMessage(contact.uuid, message);
            } else if (replyType === 'audio' || replyType === 'image') {
                const location = metadata.data.file.location.startsWith('public\\') ? 'local' : 'amazon';
                await whatsappService.sendMedia(
                    contact.uuid,
                    replyType,
                    metadata.data.file.name,
                    metadata.data.file.location,
                    metadata.data.file.url,
                    location
                );
            }
        } catch (error) {
            console.error('Error sending auto reply:', error);
        }
    }

    /**
     * Initialize WhatsApp service for organization
     */
    private async initializeWhatsappService(organizationId: number): Promise<WhatsAppService> {
        const organization = await this.db.organizations.findFirst({
            where: { id: BigInt(organizationId) }
        });

        if (!organization) {
            throw new Error('Organization not found');
        }

        const config = organization.metadata ? JSON.parse(organization.metadata) : {};
        const whatsappConfig = config.whatsapp || {};

        // TODO: Initialize WhatsApp service with proper configuration
        // This would need to be integrated with your WhatsAppService
        throw new Error('WhatsApp service initialization not implemented');
    }

    /**
     * Replace placeholders in message with contact data
     */
    private async replacePlaceholders(organizationId: number, contactUuid: string, message: string): Promise<string> {
        try {
            const organization = await this.db.organizations.findFirst({
                where: { id: BigInt(organizationId) }
            });

            const contact = await this.db.contacts.findFirst({
                where: { uuid: contactUuid }
            });

            if (!organization || !contact) {
                return message;
            }

            const address = contact.address ? JSON.parse(contact.address) : {};
            const metadata = contact.metadata ? JSON.parse(contact.metadata) : {};

            const fullAddress = [
                address.street,
                address.city,
                address.state,
                address.zip,
                address.country
            ].filter(Boolean).join(', ');

            const data: Record<string, string> = {
                first_name: contact.first_name || '',
                last_name: contact.last_name || '',
                full_name: `${contact.first_name || ''} ${contact.last_name || ''}`.trim(),
                email: contact.email || '',
                phone: contact.phone || '',
                organization_name: organization.name || '',
                full_address: fullAddress,
                street: address.street || '',
                city: address.city || '',
                state: address.state || '',
                zip_code: address.zip || '',
                country: address.country || ''
            };

            // Transform metadata keys to lowercase with underscores
            const transformedMetadata: Record<string, string> = {};
            if (metadata) {
                Object.entries(metadata).forEach(([key, value]) => {
                    const transformedKey = key.toLowerCase().replace(/\s+/g, '_');
                    transformedMetadata[transformedKey] = String(value);
                });
            }

            const mergedData = { ...data, ...transformedMetadata };

            // Handle URL-encoded placeholders first
            message = message.replace(/\{url:(\w+)\}/g, (match, key) => {
                return mergedData[key] ? encodeURIComponent(mergedData[key]) : match;
            });

            // Handle regular placeholders
            message = message.replace(/\{(\w+)\}/g, (match, key) => {
                return mergedData[key] || match;
            });

            return message;
        } catch (error) {
            console.error('Error replacing placeholders:', error);
            return message;
        }
    }

    /**
     * Get auto reply statistics for organization
     */
    async getStats(organizationId: number): Promise<any> {
        const [
            totalAutoReplies,
            activeAutoReplies,
            textReplies,
            mediaReplies
        ] = await Promise.all([
            this.db.auto_replies.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.auto_replies.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.auto_replies.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null,
                    metadata: {
                        contains: '"type":"text"'
                    }
                }
            }),
            this.db.auto_replies.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null,
                    OR: [
                        { metadata: { contains: '"type":"image"' } },
                        { metadata: { contains: '"type":"audio"' } }
                    ]
                }
            })
        ]);

        return {
            totalAutoReplies,
            activeAutoReplies,
            textReplies,
            mediaReplies
        };
    }
}