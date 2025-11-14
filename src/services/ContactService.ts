import { BaseService } from './BaseService';
import { contacts, contact_groups, Prisma } from '../generated/client';

export interface CreateContactRequest {
    organization_id: number;
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string;
    avatar?: string;
    address?: string;
    metadata?: any;
    contact_group_id?: number;
    is_favorite?: boolean;
    ai_assistance_enabled?: boolean;
}

export interface UpdateContactRequest {
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string;
    avatar?: string;
    address?: string;
    metadata?: any;
    contact_group_id?: number;
    is_favorite?: boolean;
    ai_assistance_enabled?: boolean;
}

export interface ContactListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_id?: number;
    contact_group_id?: number;
    is_favorite?: boolean;
}

export class ContactService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all contacts based on filters
     */
    async get(query: ContactListQuery): Promise<contacts[]> {
        const where: Prisma.contactsWhereInput = {
            deleted_at: null
        };

        if (query.organization_id) {
            where.organization_id = query.organization_id;
        }

        if (query.contact_group_id) {
            where.contact_group_id = query.contact_group_id;
        }

        if (query.is_favorite !== undefined) {
            where.is_favorite = query.is_favorite ? 1 : 0;
        }

        if (query.search) {
            where.OR = [
                { first_name: { contains: query.search } },
                { last_name: { contains: query.search } },
                { phone: { contains: query.search } },
                { email: { contains: query.search } }
            ];
        }

        const contacts = await this.db.contacts.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { latest_chat_created_at: 'desc' },
            include: {
                contact_contact_group: {
                    include: {
                        contact_groups: true
                    }
                }
            }
        });

        return contacts;
    }

    /**
     * Get contact by ID
     */
    async getById(id: bigint): Promise<contacts | null> {
        const contact = await this.db.contacts.findFirst({
            where: {
                id,
                deleted_at: null
            },
            include: {
                contact_contact_group: {
                    include: {
                        contact_groups: true
                    }
                }
            }
        });

        return contact;
    }

    /**
     * Get contact by UUID
     */
    async getByUuid(uuid: string): Promise<contacts | null> {
        const contact = await this.db.contacts.findFirst({
            where: {
                uuid,
                deleted_at: null
            },
            include: {
                contact_contact_group: {
                    include: {
                        contact_groups: true
                    }
                }
            }
        });

        return contact;
    }

    /**
     * Get contact by phone number
     */
    async getByPhone(phone: string, organizationId: number): Promise<contacts | null> {
        const contact = await this.db.contacts.findFirst({
            where: {
                phone,
                organization_id: organizationId,
                deleted_at: null
            }
        });

        return contact;
    }

    /**
     * Create a new contact
     */
    async store(request: CreateContactRequest, createdBy: number): Promise<contacts> {
        const contact = await this.db.contacts.create({
            data: {
                uuid: this.generateUuid(),
                organization_id: request.organization_id,
                first_name: request.first_name,
                last_name: request.last_name,
                phone: request.phone,
                email: request.email,
                avatar: request.avatar,
                address: request.address,
                metadata: request.metadata ? JSON.stringify(request.metadata) : null,
                contact_group_id: request.contact_group_id,
                is_favorite: request.is_favorite ? 1 : 0,
                ai_assistance_enabled: request.ai_assistance_enabled || false,
                created_by: createdBy,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return contact;
    }

    /**
     * Update an existing contact
     */
    async update(request: UpdateContactRequest, id: bigint): Promise<contacts> {
        const contact = await this.db.contacts.findFirst({
            where: { id, deleted_at: null }
        });

        if (!contact) {
            throw new Error('Contact not found');
        }

        const updatedContact = await this.db.contacts.update({
            where: { id },
            data: {
                first_name: request.first_name ?? contact.first_name,
                last_name: request.last_name ?? contact.last_name,
                phone: request.phone ?? contact.phone,
                email: request.email ?? contact.email,
                avatar: request.avatar ?? contact.avatar,
                address: request.address ?? contact.address,
                metadata: request.metadata ? JSON.stringify(request.metadata) : contact.metadata,
                contact_group_id: request.contact_group_id ?? contact.contact_group_id,
                is_favorite: request.is_favorite !== undefined ? (request.is_favorite ? 1 : 0) : contact.is_favorite,
                ai_assistance_enabled: request.ai_assistance_enabled ?? contact.ai_assistance_enabled,
                updated_at: new Date()
            }
        });

        return updatedContact;
    }

    /**
     * Soft delete a contact
     */
    async destroy(id: bigint): Promise<void> {
        await this.db.contacts.update({
            where: { id },
            data: {
                deleted_at: new Date(),
                updated_at: new Date()
            }
        });
    }

    /**
     * Update latest chat timestamp
     */
    async updateLatestChatTime(contactId: bigint): Promise<void> {
        await this.db.contacts.update({
            where: { id: contactId },
            data: {
                latest_chat_created_at: new Date(),
                updated_at: new Date()
            }
        });
    }

    /**
     * Toggle favorite status
     */
    async toggleFavorite(id: bigint): Promise<contacts> {
        const contact = await this.db.contacts.findFirst({
            where: { id, deleted_at: null }
        });

        if (!contact) {
            throw new Error('Contact not found');
        }

        const updatedContact = await this.db.contacts.update({
            where: { id },
            data: {
                is_favorite: contact.is_favorite === 1 ? 0 : 1,
                updated_at: new Date()
            }
        });

        return updatedContact;
    }

    /**
     * Search contacts by text
     */
    async search(searchText: string, organizationId: number, limit: number = 10): Promise<contacts[]> {
        const contacts = await this.db.contacts.findMany({
            where: {
                organization_id: organizationId,
                deleted_at: null,
                OR: [
                    { first_name: { contains: searchText } },
                    { last_name: { contains: searchText } },
                    { phone: { contains: searchText } },
                    { email: { contains: searchText } }
                ]
            },
            take: limit,
            orderBy: { latest_chat_created_at: 'desc' }
        });

        return contacts;
    }

    /**
     * Get contact statistics for organization
     */
    async getStats(organizationId: number): Promise<any> {
        const [
            totalContacts,
            favoriteContacts,
            contactsWithAI,
            recentContacts
        ] = await Promise.all([
            this.db.contacts.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.contacts.count({
                where: {
                    organization_id: organizationId,
                    is_favorite: 1,
                    deleted_at: null
                }
            }),
            this.db.contacts.count({
                where: {
                    organization_id: organizationId,
                    ai_assistance_enabled: true,
                    deleted_at: null
                }
            }),
            this.db.contacts.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null,
                    created_at: {
                        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
                    }
                }
            })
        ]);

        return {
            totalContacts,
            favoriteContacts,
            contactsWithAI,
            recentContacts
        };
    }
}