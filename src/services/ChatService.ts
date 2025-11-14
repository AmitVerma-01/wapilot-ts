import { BaseService } from './BaseService';
import { chats, contacts, chat_media, Prisma } from '../generated/client';

export interface CreateChatRequest {
    organization_id: number;
    contact_id: number;
    user_id?: bigint;
    type?: 'inbound' | 'outbound';
    metadata: any;
    media_id?: number;
    wam_id?: string;
    status?: string;
}

export interface UpdateChatRequest {
    metadata?: any;
    status?: string;
    is_read?: boolean;
}

export interface ChatListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_id?: number;
    contact_id?: number;
    user_id?: bigint;
    type?: 'inbound' | 'outbound';
    is_read?: boolean;
    status?: string;
}

export class ChatService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all chats based on filters
     */
    async get(query: ChatListQuery): Promise<chats[]> {
        const where: Prisma.chatsWhereInput = {
            deleted_at: null
        };

        if (query.organization_id) {
            where.organization_id = query.organization_id;
        }

        if (query.contact_id) {
            where.contact_id = query.contact_id;
        }

        if (query.user_id) {
            where.user_id = query.user_id;
        }

        if (query.type) {
            where.type = query.type;
        }

        if (query.is_read !== undefined) {
            where.is_read = query.is_read;
        }

        if (query.status) {
            where.status = query.status;
        }

        if (query.search) {
            // Search in metadata (assuming it contains message content)
            where.metadata = {
                contains: query.search
            };
        }

        const chats = await this.db.chats.findMany({
            where,
            take: query.limit || 50,
            skip: ((query.page || 1) - 1) * (query.limit || 50),
            orderBy: { created_at: 'desc' }
        });

        return chats;
    }

    /**
     * Get chat by ID
     */
    async getById(id: bigint): Promise<chats | null> {
        const chat = await this.db.chats.findFirst({
            where: {
                id,
                deleted_at: null
            }
        });

        return chat;
    }

    /**
     * Get chat by UUID
     */
    async getByUuid(uuid: string): Promise<chats | null> {
        const chat = await this.db.chats.findFirst({
            where: {
                uuid,
                deleted_at: null
            }
        });

        return chat;
    }

    /**
     * Get chats by contact
     */
    async getByContact(contactId: number, organizationId: number, limit: number = 50): Promise<chats[]> {
        const chats = await this.db.chats.findMany({
            where: {
                contact_id: contactId,
                organization_id: organizationId,
                deleted_at: null
            },
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return chats;
    }

    /**
     * Get chat conversation between contact and organization
     */
    async getConversation(contactId: number, organizationId: number, page: number = 1, limit: number = 50): Promise<chats[]> {
        const chats = await this.db.chats.findMany({
            where: {
                contact_id: contactId,
                organization_id: organizationId,
                deleted_at: null
            },
            take: limit,
            skip: (page - 1) * limit,
            orderBy: { created_at: 'asc' }
        });

        return chats;
    }

    /**
     * Create a new chat message
     */
    async store(request: CreateChatRequest): Promise<chats> {
        const chat = await this.db.chats.create({
            data: {
                uuid: this.generateUuid(),
                organization_id: request.organization_id,
                contact_id: request.contact_id,
                user_id: request.user_id,
                type: request.type,
                metadata: JSON.stringify(request.metadata),
                media_id: request.media_id,
                wam_id: request.wam_id,
                status: request.status,
                is_read: false,
                created_at: new Date()
            }
        });

        // Update contact's latest chat timestamp
        await this.db.contacts.update({
            where: { id: BigInt(request.contact_id) },
            data: {
                latest_chat_created_at: new Date(),
                updated_at: new Date()
            }
        });

        return chat;
    }

    /**
     * Update an existing chat
     */
    async update(request: UpdateChatRequest, id: bigint): Promise<chats> {
        const chat = await this.db.chats.findFirst({
            where: { id, deleted_at: null }
        });

        if (!chat) {
            throw new Error('Chat not found');
        }

        const updatedChat = await this.db.chats.update({
            where: { id },
            data: {
                metadata: request.metadata ? JSON.stringify(request.metadata) : chat.metadata,
                status: request.status ?? chat.status,
                is_read: request.is_read ?? chat.is_read
            }
        });

        return updatedChat;
    }

    /**
     * Mark chat as read
     */
    async markAsRead(id: bigint): Promise<chats> {
        const updatedChat = await this.db.chats.update({
            where: { id },
            data: {
                is_read: true
            }
        });

        return updatedChat;
    }

    /**
     * Mark all chats as read for a contact
     */
    async markAllAsReadForContact(contactId: number, organizationId: number): Promise<void> {
        await this.db.chats.updateMany({
            where: {
                contact_id: contactId,
                organization_id: organizationId,
                is_read: false,
                deleted_at: null
            },
            data: {
                is_read: true
            }
        });
    }

    /**
     * Soft delete a chat
     */
    async destroy(id: bigint, deletedBy?: number): Promise<void> {
        await this.db.chats.update({
            where: { id },
            data: {
                deleted_at: new Date(),
                deleted_by: deletedBy
            }
        });
    }

    /**
     * Get unread chat count for organization
     */
    async getUnreadCount(organizationId: number): Promise<number> {
        const count = await this.db.chats.count({
            where: {
                organization_id: organizationId,
                is_read: false,
                deleted_at: null
            }
        });

        return count;
    }

    /**
     * Get unread chat count for contact
     */
    async getUnreadCountForContact(contactId: number, organizationId: number): Promise<number> {
        const count = await this.db.chats.count({
            where: {
                contact_id: contactId,
                organization_id: organizationId,
                is_read: false,
                deleted_at: null
            }
        });

        return count;
    }

    /**
     * Get recent chats for organization
     */
    async getRecentChats(organizationId: number, limit: number = 10): Promise<any[]> {
        const recentChats = await this.db.chats.findMany({
            where: {
                organization_id: organizationId,
                deleted_at: null
            },
            take: limit,
            orderBy: { created_at: 'desc' },
            distinct: ['contact_id'],
            select: {
                id: true,
                uuid: true,
                contact_id: true,
                type: true,
                metadata: true,
                is_read: true,
                created_at: true
            }
        });

        // Get contact details for each chat
        const contactIds = recentChats.map(chat => BigInt(chat.contact_id));
        const contacts = await this.db.contacts.findMany({
            where: {
                id: { in: contactIds },
                deleted_at: null
            },
            select: {
                id: true,
                uuid: true,
                first_name: true,
                last_name: true,
                phone: true,
                avatar: true
            }
        });

        // Combine chat and contact data
        const result = recentChats.map(chat => {
            const contact = contacts.find(c => c.id === BigInt(chat.contact_id));
            return {
                ...chat,
                contact
            };
        });

        return result;
    }

    /**
     * Get chat statistics for organization
     */
    async getStats(organizationId: number): Promise<any> {
        const [
            totalChats,
            unreadChats,
            inboundChats,
            outboundChats,
            todayChats
        ] = await Promise.all([
            this.db.chats.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.chats.count({
                where: {
                    organization_id: organizationId,
                    is_read: false,
                    deleted_at: null
                }
            }),
            this.db.chats.count({
                where: {
                    organization_id: organizationId,
                    type: 'inbound',
                    deleted_at: null
                }
            }),
            this.db.chats.count({
                where: {
                    organization_id: organizationId,
                    type: 'outbound',
                    deleted_at: null
                }
            }),
            this.db.chats.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null,
                    created_at: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                }
            })
        ]);

        return {
            totalChats,
            unreadChats,
            inboundChats,
            outboundChats,
            todayChats
        };
    }
}