import { BaseService } from './BaseService';
import { organizations, teams, users, Prisma } from '../generated/client';

export interface CreateOrganizationRequest {
    name: string;
    identifier?: string;
    address?: string;
    timezone?: string;
    metadata?: any;
}

export interface UpdateOrganizationRequest {
    name?: string;
    address?: string;
    timezone?: string;
    metadata?: any;
}

export interface OrganizationListQuery {
    search?: string;
    page?: number;
    limit?: number;
}

export class OrganizationService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all organizations
     */
    async get(query: OrganizationListQuery = {}): Promise<organizations[]> {
        const where: Prisma.organizationsWhereInput = {
            deleted_at: null
        };

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } },
                { identifier: { contains: query.search } }
            ];
        }

        const organizations = await this.db.organizations.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' },
            include: {
                teams: {
                    where: { deleted_at: null },
                    include: {
                        users_teams_user_idTousers: {
                            select: {
                                id: true,
                                first_name: true,
                                last_name: true,
                                email: true,
                                role: true
                            }
                        }
                    }
                },
                subscriptions: {
                    orderBy: { created_at: 'desc' },
                    take: 1
                }
            }
        });

        return organizations;
    }

    /**
     * Get organization by ID
     */
    async getById(id: bigint): Promise<organizations | null> {
        const organization = await this.db.organizations.findFirst({
            where: {
                id,
                deleted_at: null
            },
            include: {
                teams: {
                    where: { deleted_at: null },
                    include: {
                        users_teams_user_idTousers: {
                            select: {
                                id: true,
                                first_name: true,
                                last_name: true,
                                email: true,
                                role: true,
                                avatar: true,
                                phone: true
                            }
                        }
                    }
                },
                subscriptions: {
                    orderBy: { created_at: 'desc' },
                    take: 1
                }
            }
        });

        return organization;
    }

    /**
     * Get organization by UUID
     */
    async getByUuid(uuid: string): Promise<organizations | null> {
        const organization = await this.db.organizations.findFirst({
            where: {
                uuid,
                deleted_at: null
            },
            include: {
                teams: {
                    where: { deleted_at: null },
                    include: {
                        users_teams_user_idTousers: {
                            select: {
                                id: true,
                                first_name: true,
                                last_name: true,
                                email: true,
                                role: true,
                                avatar: true,
                                phone: true
                            }
                        }
                    }
                },
                subscriptions: {
                    orderBy: { created_at: 'desc' },
                    take: 1
                }
            }
        });

        return organization;
    }

    /**
     * Get organizations by user ID
     */
    async getByUserId(userId: bigint): Promise<organizations[]> {
        const organizations = await this.db.organizations.findMany({
            where: {
                deleted_at: null,
                teams: {
                    some: {
                        user_id: userId,
                        deleted_at: null
                    }
                }
            },
            include: {
                teams: {
                    where: {
                        user_id: userId,
                        deleted_at: null
                    }
                },
                subscriptions: {
                    orderBy: { created_at: 'desc' },
                    take: 1
                }
            }
        });

        return organizations;
    }

    /**
     * Create a new organization
     */
    async store(request: CreateOrganizationRequest, createdBy: bigint): Promise<organizations> {
        const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        const randomString = Math.random().toString(36).substring(2, 6);
        const identifier = request.identifier || `${timestamp}${createdBy}${randomString}`;

        const organization = await this.db.organizations.create({
            data: {
                uuid: this.generateUuid(),
                identifier,
                name: request.name,
                address: request.address,
                timezone: request.timezone,
                metadata: request.metadata ? JSON.stringify(request.metadata) : null,
                created_by: createdBy,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return organization;
    }

    /**
     * Update an existing organization
     */
    async update(request: UpdateOrganizationRequest, id: bigint): Promise<organizations> {
        const organization = await this.db.organizations.findFirst({
            where: { id, deleted_at: null }
        });

        if (!organization) {
            throw new Error('Organization not found');
        }

        const updatedOrganization = await this.db.organizations.update({
            where: { id },
            data: {
                name: request.name || organization.name,
                address: request.address || organization.address,
                timezone: request.timezone || organization.timezone,
                metadata: request.metadata ? JSON.stringify(request.metadata) : organization.metadata,
                updated_at: new Date()
            }
        });

        return updatedOrganization;
    }

    /**
     * Soft delete an organization
     */
    async destroy(id: bigint, deletedBy: bigint): Promise<void> {
        await this.transaction(async (tx) => {
            // Soft delete organization
            await tx.organizations.update({
                where: { id },
                data: {
                    deleted_at: new Date(),
                    deleted_by: deletedBy,
                    updated_at: new Date()
                }
            });

            // Soft delete all teams in the organization
            await tx.teams.updateMany({
                where: {
                    organization_id: id,
                    deleted_at: null
                },
                data: {
                    deleted_at: new Date(),
                    deleted_by: deletedBy,
                    updated_at: new Date()
                }
            });
        });
    }

    /**
     * Get organization statistics
     */
    async getStats(organizationId: bigint): Promise<any> {
        const [
            totalContacts,
            totalChats,
            totalTemplates,
            totalCampaigns,
            activeTeamMembers
        ] = await Promise.all([
            this.db.contacts.count({
                where: {
                    organization_id: Number(organizationId),
                    deleted_at: null
                }
            }),
            this.db.chats.count({
                where: {
                    organization_id: Number(organizationId),
                    deleted_at: null
                }
            }),
            this.db.templates.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.campaigns.count({
                where: {
                    organization_id: Number(organizationId),
                    deleted_at: null
                }
            }),
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    status: 'active',
                    deleted_at: null
                }
            })
        ]);

        return {
            totalContacts,
            totalChats,
            totalTemplates,
            totalCampaigns,
            activeTeamMembers
        };
    }
}