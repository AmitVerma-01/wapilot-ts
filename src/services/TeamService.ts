import { BaseService } from './BaseService';
import { teams, users, organizations, Prisma } from '../generated/client';

export interface CreateTeamRequest {
    organization_id: bigint;
    user_id: bigint;
    role?: 'owner' | 'manager' | 'agent';
    status?: 'active' | 'suspended';
}

export interface UpdateTeamRequest {
    role?: 'owner' | 'manager' | 'agent';
    status?: 'active' | 'suspended';
}

export interface TeamListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_id?: bigint;
    role?: 'owner' | 'manager' | 'agent';
    status?: 'active' | 'suspended';
}

export class TeamService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all team members based on filters
     */
    async get(query: TeamListQuery): Promise<teams[]> {
        const where: Prisma.teamsWhereInput = {
            deleted_at: null
        };

        if (query.organization_id) {
            where.organization_id = query.organization_id;
        }

        if (query.role) {
            where.role = query.role;
        }

        if (query.status) {
            where.status = query.status;
        }

        if (query.search) {
            where.users_teams_user_idTousers = {
                OR: [
                    { first_name: { contains: query.search } },
                    { last_name: { contains: query.search } },
                    { email: { contains: query.search } }
                ]
            };
        }

        const teams = await this.db.teams.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' },
            include: {
                users_teams_user_idTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        avatar: true,
                        phone: true,
                        role: true,
                        status: true
                    }
                },
                organizations: {
                    select: {
                        id: true,
                        name: true,
                        uuid: true
                    }
                },
                users_teams_created_byTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true
                    }
                }
            }
        });

        return teams;
    }

    /**
     * Get team member by ID
     */
    async getById(id: bigint): Promise<teams | null> {
        const team = await this.db.teams.findFirst({
            where: {
                id,
                deleted_at: null
            },
            include: {
                users_teams_user_idTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        avatar: true,
                        phone: true,
                        role: true,
                        status: true
                    }
                },
                organizations: {
                    select: {
                        id: true,
                        name: true,
                        uuid: true
                    }
                },
                users_teams_created_byTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true
                    }
                }
            }
        });

        return team;
    }

    /**
     * Get team member by UUID
     */
    async getByUuid(uuid: string): Promise<teams | null> {
        const team = await this.db.teams.findFirst({
            where: {
                uuid,
                deleted_at: null
            },
            include: {
                users_teams_user_idTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        avatar: true,
                        phone: true,
                        role: true,
                        status: true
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

        return team;
    }

    /**
     * Get team members by organization
     */
    async getByOrganization(organizationId: bigint): Promise<teams[]> {
        const teams = await this.db.teams.findMany({
            where: {
                organization_id: organizationId,
                deleted_at: null
            },
            orderBy: { created_at: 'desc' },
            include: {
                users_teams_user_idTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        avatar: true,
                        phone: true,
                        role: true,
                        status: true
                    }
                }
            }
        });

        return teams;
    }

    /**
     * Get team member by user and organization
     */
    async getByUserAndOrganization(userId: bigint, organizationId: bigint): Promise<teams | null> {
        const team = await this.db.teams.findFirst({
            where: {
                user_id: userId,
                organization_id: organizationId,
                deleted_at: null
            },
            include: {
                users_teams_user_idTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        avatar: true,
                        phone: true,
                        role: true,
                        status: true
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

        return team;
    }

    /**
     * Add a new team member
     */
    async store(request: CreateTeamRequest, createdBy: bigint): Promise<teams> {
        // Check if user is already in the organization
        const existingTeam = await this.getByUserAndOrganization(request.user_id, request.organization_id);
        if (existingTeam) {
            throw new Error('User is already a member of this organization');
        }

        const team = await this.db.teams.create({
            data: {
                uuid: this.generateUuid(),
                organization_id: request.organization_id,
                user_id: request.user_id,
                role: request.role || 'agent',
                status: request.status || 'active',
                created_by: createdBy,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return team;
    }

    /**
     * Update an existing team member
     */
    async update(request: UpdateTeamRequest, id: bigint): Promise<teams> {
        const team = await this.db.teams.findFirst({
            where: { id, deleted_at: null }
        });

        if (!team) {
            throw new Error('Team member not found');
        }

        const updatedTeam = await this.db.teams.update({
            where: { id },
            data: {
                role: request.role ?? team.role,
                status: request.status ?? team.status,
                updated_at: new Date()
            }
        });

        return updatedTeam;
    }

    /**
     * Remove a team member (soft delete)
     */
    async destroy(id: bigint, deletedBy: bigint): Promise<void> {
        const team = await this.db.teams.findFirst({
            where: { id, deleted_at: null }
        });

        if (!team) {
            throw new Error('Team member not found');
        }

        // Check if this is the only owner
        if (team.role === 'owner') {
            const ownerCount = await this.db.teams.count({
                where: {
                    organization_id: team.organization_id,
                    role: 'owner',
                    deleted_at: null
                }
            });

            if (ownerCount <= 1) {
                throw new Error('Cannot remove the last owner of the organization');
            }
        }

        await this.db.teams.update({
            where: { id },
            data: {
                deleted_at: new Date(),
                deleted_by: deletedBy,
                updated_at: new Date()
            }
        });
    }

    /**
     * Update team member role
     */
    async updateRole(id: bigint, role: 'owner' | 'manager' | 'agent'): Promise<teams> {
        const team = await this.db.teams.findFirst({
            where: { id, deleted_at: null }
        });

        if (!team) {
            throw new Error('Team member not found');
        }

        // If changing from owner, ensure there's another owner
        if (team.role === 'owner' && role !== 'owner') {
            const ownerCount = await this.db.teams.count({
                where: {
                    organization_id: team.organization_id,
                    role: 'owner',
                    deleted_at: null
                }
            });

            if (ownerCount <= 1) {
                throw new Error('Cannot change role of the last owner');
            }
        }

        const updatedTeam = await this.db.teams.update({
            where: { id },
            data: {
                role,
                updated_at: new Date()
            }
        });

        return updatedTeam;
    }

    /**
     * Update team member status
     */
    async updateStatus(id: bigint, status: 'active' | 'suspended'): Promise<teams> {
        const updatedTeam = await this.db.teams.update({
            where: { id },
            data: {
                status,
                updated_at: new Date()
            }
        });

        return updatedTeam;
    }

    /**
     * Get organization owners
     */
    async getOwners(organizationId: bigint): Promise<teams[]> {
        const owners = await this.db.teams.findMany({
            where: {
                organization_id: organizationId,
                role: 'owner',
                deleted_at: null
            },
            include: {
                users_teams_user_idTousers: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        avatar: true,
                        phone: true
                    }
                }
            }
        });

        return owners;
    }

    /**
     * Check if user has permission in organization
     */
    async hasPermission(userId: bigint, organizationId: bigint, requiredRole?: 'owner' | 'manager' | 'agent'): Promise<boolean> {
        const team = await this.getByUserAndOrganization(userId, organizationId);

        if (!team || team.status !== 'active') {
            return false;
        }

        if (!requiredRole) {
            return true;
        }

        // Role hierarchy: owner > manager > agent
        const roleHierarchy = { owner: 3, manager: 2, agent: 1 };
        const userRoleLevel = roleHierarchy[team.role];
        const requiredRoleLevel = roleHierarchy[requiredRole];

        return userRoleLevel >= requiredRoleLevel;
    }

    /**
     * Get team statistics for organization
     */
    async getStats(organizationId: bigint): Promise<any> {
        const [
            totalMembers,
            activeMembers,
            suspendedMembers,
            owners,
            managers,
            agents
        ] = await Promise.all([
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    deleted_at: null
                }
            }),
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    status: 'active',
                    deleted_at: null
                }
            }),
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    status: 'suspended',
                    deleted_at: null
                }
            }),
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    role: 'owner',
                    deleted_at: null
                }
            }),
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    role: 'manager',
                    deleted_at: null
                }
            }),
            this.db.teams.count({
                where: {
                    organization_id: organizationId,
                    role: 'agent',
                    deleted_at: null
                }
            })
        ]);

        return {
            totalMembers,
            activeMembers,
            suspendedMembers,
            owners,
            managers,
            agents
        };
    }
}