import { BaseService } from './BaseService';
import { campaigns, campaign_logs, Prisma } from '../generated/client';

export interface CreateCampaignRequest {
    organization_id: number;
    name: string;
    template_id: number;
    contact_group_id: number;
    metadata: any;
    scheduled_at?: Date;
}

export interface UpdateCampaignRequest {
    name?: string;
    template_id?: number;
    contact_group_id?: number;
    metadata?: any;
    status?: string;
    scheduled_at?: Date;
}

export interface CampaignListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_id?: number;
    status?: string;
}

export class CampaignService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all campaigns based on filters
     */
    async get(query: CampaignListQuery): Promise<campaigns[]> {
        const where: Prisma.campaignsWhereInput = {
            deleted_at: null
        };

        if (query.organization_id) {
            where.organization_id = query.organization_id;
        }

        if (query.status) {
            where.status = query.status;
        }

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } }
            ];
        }

        const campaigns = await this.db.campaigns.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return campaigns;
    }

    /**
     * Get campaign by ID
     */
    async getById(id: bigint): Promise<campaigns | null> {
        const campaign = await this.db.campaigns.findFirst({
            where: {
                id,
                deleted_at: null
            }
        });

        return campaign;
    }

    /**
     * Get campaign by UUID
     */
    async getByUuid(uuid: string): Promise<campaigns | null> {
        const campaign = await this.db.campaigns.findFirst({
            where: {
                uuid,
                deleted_at: null
            }
        });

        return campaign;
    }

    /**
     * Create a new campaign
     */
    async store(request: CreateCampaignRequest, createdBy: number): Promise<campaigns> {
        const campaign = await this.db.campaigns.create({
            data: {
                uuid: this.generateUuid(),
                organization_id: request.organization_id,
                name: request.name,
                template_id: request.template_id,
                contact_group_id: request.contact_group_id,
                metadata: JSON.stringify(request.metadata),
                status: 'pending',
                scheduled_at: request.scheduled_at,
                created_by: createdBy,
                created_at: new Date()
            }
        });

        return campaign;
    }

    /**
     * Update an existing campaign
     */
    async update(request: UpdateCampaignRequest, id: bigint): Promise<campaigns> {
        const campaign = await this.db.campaigns.findFirst({
            where: { id, deleted_at: null }
        });

        if (!campaign) {
            throw new Error('Campaign not found');
        }

        const updatedCampaign = await this.db.campaigns.update({
            where: { id },
            data: {
                name: request.name ?? campaign.name,
                template_id: request.template_id ?? campaign.template_id,
                contact_group_id: request.contact_group_id ?? campaign.contact_group_id,
                metadata: request.metadata ? JSON.stringify(request.metadata) : campaign.metadata,
                status: request.status ?? campaign.status,
                scheduled_at: request.scheduled_at ?? campaign.scheduled_at
            }
        });

        return updatedCampaign;
    }

    /**
     * Soft delete a campaign
     */
    async destroy(id: bigint, deletedBy: number): Promise<void> {
        await this.db.campaigns.update({
            where: { id },
            data: {
                deleted_at: new Date(),
                deleted_by: deletedBy
            }
        });
    }

    /**
     * Update campaign status
     */
    async updateStatus(id: bigint, status: string): Promise<campaigns> {
        const updatedCampaign = await this.db.campaigns.update({
            where: { id },
            data: {
                status
            }
        });

        return updatedCampaign;
    }

    /**
     * Get campaigns by organization
     */
    async getByOrganization(organizationId: number, status?: string): Promise<campaigns[]> {
        const where: Prisma.campaignsWhereInput = {
            organization_id: organizationId,
            deleted_at: null
        };

        if (status) {
            where.status = status;
        }

        const campaigns = await this.db.campaigns.findMany({
            where,
            orderBy: { created_at: 'desc' }
        });

        return campaigns;
    }

    /**
     * Get scheduled campaigns
     */
    async getScheduledCampaigns(): Promise<campaigns[]> {
        const campaigns = await this.db.campaigns.findMany({
            where: {
                status: 'pending',
                scheduled_at: {
                    lte: new Date()
                },
                deleted_at: null
            },
            orderBy: { scheduled_at: 'asc' }
        });

        return campaigns;
    }

    /**
     * Create campaign log entry
     */
    async createLog(campaignId: number, contactId: number, chatId?: number, metadata?: any, status: 'pending' | 'success' | 'failed' | 'ongoing' = 'pending'): Promise<campaign_logs> {
        const log = await this.db.campaign_logs.create({
            data: {
                campaign_id: campaignId,
                contact_id: contactId,
                chat_id: chatId,
                metadata: metadata ? JSON.stringify(metadata) : null,
                status,
                retry_count: 0,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return log;
    }

    /**
     * Update campaign log
     */
    async updateLog(logId: bigint, status: 'pending' | 'success' | 'failed' | 'ongoing', chatId?: number, metadata?: any): Promise<campaign_logs> {
        const updatedLog = await this.db.campaign_logs.update({
            where: { id: logId },
            data: {
                status,
                chat_id: chatId,
                metadata: metadata ? JSON.stringify(metadata) : undefined,
                updated_at: new Date()
            }
        });

        return updatedLog;
    }

    /**
     * Get campaign logs
     */
    async getLogs(campaignId: number): Promise<campaign_logs[]> {
        const logs = await this.db.campaign_logs.findMany({
            where: {
                campaign_id: campaignId
            },
            orderBy: { created_at: 'desc' }
        });

        return logs;
    }

    /**
     * Get campaign statistics
     */
    async getCampaignStats(campaignId: number): Promise<any> {
        const [
            totalLogs,
            successLogs,
            failedLogs,
            pendingLogs
        ] = await Promise.all([
            this.db.campaign_logs.count({
                where: { campaign_id: campaignId }
            }),
            this.db.campaign_logs.count({
                where: { campaign_id: campaignId, status: 'success' }
            }),
            this.db.campaign_logs.count({
                where: { campaign_id: campaignId, status: 'failed' }
            }),
            this.db.campaign_logs.count({
                where: { campaign_id: campaignId, status: 'pending' }
            })
        ]);

        return {
            totalLogs,
            successLogs,
            failedLogs,
            pendingLogs,
            successRate: totalLogs > 0 ? (successLogs / totalLogs) * 100 : 0
        };
    }

    /**
     * Get organization campaign statistics
     */
    async getOrganizationStats(organizationId: number): Promise<any> {
        const [
            totalCampaigns,
            activeCampaigns,
            completedCampaigns,
            pendingCampaigns,
            scheduledCampaigns
        ] = await Promise.all([
            this.db.campaigns.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.campaigns.count({
                where: {
                    organization_id: organizationId,
                    status: 'active',
                    deleted_at: null
                }
            }),
            this.db.campaigns.count({
                where: {
                    organization_id: organizationId,
                    status: 'completed',
                    deleted_at: null
                }
            }),
            this.db.campaigns.count({
                where: {
                    organization_id: organizationId,
                    status: 'pending',
                    deleted_at: null
                }
            }),
            this.db.campaigns.count({
                where: {
                    organization_id: organizationId,
                    status: 'pending',
                    scheduled_at: {
                        gt: new Date()
                    },
                    deleted_at: null
                }
            })
        ]);

        return {
            totalCampaigns,
            activeCampaigns,
            completedCampaigns,
            pendingCampaigns,
            scheduledCampaigns
        };
    }
}