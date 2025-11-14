import { BaseService } from './BaseService';
import { templates, Prisma } from '../generated/client';

export interface CreateTemplateRequest {
    organization_id: bigint;
    meta_id: string;
    name: string;
    category: string;
    language: string;
    metadata: any;
    status?: string;
}

export interface UpdateTemplateRequest {
    meta_id?: string;
    name?: string;
    category?: string;
    language?: string;
    metadata?: any;
    status?: string;
}

export interface TemplateListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_id?: bigint;
    category?: string;
    language?: string;
    status?: string;
}

export class TemplateService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all templates based on filters
     */
    async get(query: TemplateListQuery): Promise<templates[]> {
        const where: Prisma.templatesWhereInput = {
            deleted_at: null
        };

        if (query.organization_id) {
            where.organization_id = query.organization_id;
        }

        if (query.category) {
            where.category = query.category;
        }

        if (query.language) {
            where.language = query.language;
        }

        if (query.status) {
            where.status = query.status;
        }

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } },
                { meta_id: { contains: query.search } },
                { category: { contains: query.search } }
            ];
        }

        const templates = await this.db.templates.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' },
            include: {
                users: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true
                    }
                },
                organizations: {
                    select: {
                        id: true,
                        name: true,
                        uuid: true
                    }
                }
            }
        });

        return templates;
    }

    /**
     * Get template by ID
     */
    async getById(id: bigint): Promise<templates | null> {
        const template = await this.db.templates.findFirst({
            where: {
                id,
                deleted_at: null
            },
            include: {
                users: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true
                    }
                },
                organizations: {
                    select: {
                        id: true,
                        name: true,
                        uuid: true
                    }
                }
            }
        });

        return template;
    }

    /**
     * Get template by UUID
     */
    async getByUuid(uuid: string): Promise<templates | null> {
        const template = await this.db.templates.findFirst({
            where: {
                uuid,
                deleted_at: null
            },
            include: {
                users: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true
                    }
                },
                organizations: {
                    select: {
                        id: true,
                        name: true,
                        uuid: true
                    }
                }
            }
        });

        return template;
    }

    /**
     * Get template by meta_id
     */
    async getByMetaId(metaId: string, organizationId: bigint): Promise<templates | null> {
        const template = await this.db.templates.findFirst({
            where: {
                meta_id: metaId,
                organization_id: organizationId,
                deleted_at: null
            }
        });

        return template;
    }

    /**
     * Create a new template
     */
    async store(request: CreateTemplateRequest, createdBy: bigint): Promise<templates> {
        const template = await this.db.templates.create({
            data: {
                uuid: this.generateUuid(),
                organization_id: request.organization_id,
                meta_id: request.meta_id,
                name: request.name,
                category: request.category,
                language: request.language,
                metadata: JSON.stringify(request.metadata),
                status: request.status || 'PENDING',
                created_by: createdBy,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return template;
    }

    /**
     * Update an existing template
     */
    async update(request: UpdateTemplateRequest, id: bigint): Promise<templates> {
        const template = await this.db.templates.findFirst({
            where: { id, deleted_at: null }
        });

        if (!template) {
            throw new Error('Template not found');
        }

        const updatedTemplate = await this.db.templates.update({
            where: { id },
            data: {
                meta_id: request.meta_id ?? template.meta_id,
                name: request.name ?? template.name,
                category: request.category ?? template.category,
                language: request.language ?? template.language,
                metadata: request.metadata ? JSON.stringify(request.metadata) : template.metadata,
                status: request.status ?? template.status,
                updated_at: new Date()
            }
        });

        return updatedTemplate;
    }

    /**
     * Soft delete a template
     */
    async destroy(id: bigint): Promise<void> {
        await this.db.templates.update({
            where: { id },
            data: {
                deleted_at: new Date(),
                updated_at: new Date()
            }
        });
    }

    /**
     * Get templates by organization
     */
    async getByOrganization(organizationId: bigint, status?: string): Promise<templates[]> {
        const where: Prisma.templatesWhereInput = {
            organization_id: organizationId,
            deleted_at: null
        };

        if (status) {
            where.status = status;
        }

        const templates = await this.db.templates.findMany({
            where,
            orderBy: { created_at: 'desc' }
        });

        return templates;
    }

    /**
     * Get approved templates for organization
     */
    async getApprovedTemplates(organizationId: bigint): Promise<templates[]> {
        const templates = await this.db.templates.findMany({
            where: {
                organization_id: organizationId,
                status: 'APPROVED',
                deleted_at: null
            },
            orderBy: { created_at: 'desc' }
        });

        return templates;
    }

    /**
     * Update template status
     */
    async updateStatus(id: bigint, status: string): Promise<templates> {
        const updatedTemplate = await this.db.templates.update({
            where: { id },
            data: {
                status,
                updated_at: new Date()
            }
        });

        return updatedTemplate;
    }

    /**
     * Get template categories for organization
     */
    async getCategories(organizationId: bigint): Promise<string[]> {
        const result = await this.db.templates.findMany({
            where: {
                organization_id: organizationId,
                deleted_at: null
            },
            select: {
                category: true
            },
            distinct: ['category']
        });

        return result.map(item => item.category);
    }

    /**
     * Get template languages for organization
     */
    async getLanguages(organizationId: bigint): Promise<string[]> {
        const result = await this.db.templates.findMany({
            where: {
                organization_id: organizationId,
                deleted_at: null
            },
            select: {
                language: true
            },
            distinct: ['language']
        });

        return result.map(item => item.language);
    }

    /**
     * Search templates
     */
    async search(searchText: string, organizationId: bigint, limit: number = 10): Promise<templates[]> {
        const templates = await this.db.templates.findMany({
            where: {
                organization_id: organizationId,
                deleted_at: null,
                OR: [
                    { name: { contains: searchText } },
                    { category: { contains: searchText } },
                    { meta_id: { contains: searchText } }
                ]
            },
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return templates;
    }

    /**
     * Get template statistics for organization
     */
    async getStats(organizationId: bigint): Promise<any> {
        const [
            totalTemplates,
            approvedTemplates,
            pendingTemplates,
            rejectedTemplates
        ] = await Promise.all([
            this.db.templates.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.templates.count({
                where: {
                    organization_id: organizationId,
                    status: 'APPROVED',
                    deleted_at: null
                }
            }),
            this.db.templates.count({
                where: {
                    organization_id: organizationId,
                    status: 'PENDING',
                    deleted_at: null
                }
            }),
            this.db.templates.count({
                where: {
                    organization_id: organizationId,
                    status: 'REJECTED',
                    deleted_at: null
                }
            })
        ]);

        return {
            totalTemplates,
            approvedTemplates,
            pendingTemplates,
            rejectedTemplates
        };
    }
}