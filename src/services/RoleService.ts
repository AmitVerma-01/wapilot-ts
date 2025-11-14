import { BaseService } from './BaseService';
import { roles, role_permissions, modules, users, Prisma } from '../generated/client';

export interface CreateRoleRequest {
    name: string;
    permissions: Record<string, Record<string, boolean>>;
}

export interface UpdateRoleRequest {
    name?: string;
    permissions?: Record<string, Record<string, boolean>>;
}

export interface RoleListQuery {
    search?: string;
    page?: number;
    limit?: number;
}

export interface RoleWithPermissions {
    role: roles | null;
    modules: modules[];
    permissions: role_permissions[];
}

export class RoleService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all roles based on filters
     */
    async get(query: RoleListQuery): Promise<roles[]> {
        const where: Prisma.rolesWhereInput = {
            deleted_at: null
        };

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } }
            ];
        }

        const roles = await this.db.roles.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' },
            include: {
                role_permissions: true
            }
        });

        return roles;
    }

    /**
     * Get role by UUID with modules and permissions
     */
    async getByUuid(uuid?: string): Promise<RoleWithPermissions> {
        let role: roles | null = null;
        let permissions: role_permissions[] = [];

        if (uuid) {
            role = await this.db.roles.findFirst({
                where: {
                    uuid,
                    deleted_at: null
                }
            });

            if (role) {
                permissions = await this.db.role_permissions.findMany({
                    where: { role_id: role.id }
                });
            }
        }

        const modules = await this.db.modules.findMany({
            orderBy: { name: 'asc' }
        });

        return {
            role,
            modules,
            permissions
        };
    }

    /**
     * Get role by ID
     */
    async getById(id: bigint): Promise<roles | null> {
        const role = await this.db.roles.findFirst({
            where: {
                id,
                deleted_at: null
            },
            include: {
                role_permissions: true
            }
        });

        return role;
    }

    /**
     * Create a new role
     */
    async store(request: CreateRoleRequest): Promise<roles> {
        return await this.transaction(async (tx) => {
            // Create the role
            const newRole = await tx.roles.create({
                data: {
                    uuid: this.generateUuid(),
                    name: request.name,
                    created_at: new Date(),
                    updated_at: new Date()
                }
            });

            // Create permissions
            await this.createPermissions(tx, newRole.id, request.permissions);

            return newRole;
        });
    }

    /**
     * Update an existing role
     */
    async update(request: UpdateRoleRequest, uuid: string): Promise<roles> {
        return await this.transaction(async (tx) => {
            const role = await tx.roles.findFirst({
                where: {
                    uuid,
                    deleted_at: null
                }
            });

            if (!role) {
                throw new Error('Role not found');
            }

            // Update role
            const updatedRole = await tx.roles.update({
                where: { id: role.id },
                data: {
                    name: request.name ?? role.name,
                    updated_at: new Date()
                }
            });

            // Update permissions if provided
            if (request.permissions) {
                // Delete existing permissions
                await tx.role_permissions.deleteMany({
                    where: { role_id: role.id }
                });

                // Create new permissions
                await this.createPermissions(tx, role.id, request.permissions);
            }

            return updatedRole;
        });
    }

    /**
     * Delete a role and reassign users
     */
    async destroy(uuid: string, newRoleUuid: string): Promise<void> {
        await this.transaction(async (tx) => {
            const role = await tx.roles.findFirst({
                where: {
                    uuid,
                    deleted_at: null
                }
            });

            if (!role) {
                throw new Error('Role not found');
            }

            const newRole = await tx.roles.findFirst({
                where: {
                    uuid: newRoleUuid,
                    deleted_at: null
                }
            });

            if (!newRole) {
                throw new Error('New role not found');
            }

            // Update users with this role to the new role
            await tx.users.updateMany({
                where: { role: role.name },
                data: {
                    role: newRole.name,
                    updated_at: new Date()
                }
            });

            // Soft delete the role
            await tx.roles.update({
                where: { id: role.id },
                data: {
                    deleted_at: new Date(),
                    updated_at: new Date()
                }
            });

            // Delete role permissions
            await tx.role_permissions.deleteMany({
                where: { role_id: role.id }
            });
        });
    }

    /**
     * Create permissions for a role
     */
    private async createPermissions(
        tx: any,
        roleId: bigint,
        permissions: Record<string, Record<string, boolean>>
    ): Promise<void> {
        for (const [module, actions] of Object.entries(permissions)) {
            for (const [action, value] of Object.entries(actions)) {
                if (value) {
                    await tx.role_permissions.create({
                        data: {
                            role_id: roleId,
                            module,
                            action
                        }
                    });
                }
            }
        }
    }

    /**
     * Get all modules
     */
    async getModules(): Promise<modules[]> {
        const modules = await this.db.modules.findMany({
            orderBy: { name: 'asc' }
        });

        return modules;
    }

    /**
     * Check if role has permission
     */
    async hasPermission(roleId: bigint, module: string, action: string): Promise<boolean> {
        const permission = await this.db.role_permissions.findFirst({
            where: {
                role_id: roleId,
                module,
                action
            }
        });

        return !!permission;
    }

    /**
     * Check if user has permission by role name
     */
    async userHasPermission(roleName: string, module: string, action: string): Promise<boolean> {
        const role = await this.db.roles.findFirst({
            where: {
                name: roleName,
                deleted_at: null
            }
        });

        if (!role) {
            return false;
        }

        return await this.hasPermission(role.id, module, action);
    }

    /**
     * Get role permissions
     */
    async getRolePermissions(roleId: bigint): Promise<role_permissions[]> {
        const permissions = await this.db.role_permissions.findMany({
            where: { role_id: roleId }
        });

        return permissions;
    }

    /**
     * Get role permissions by name
     */
    async getRolePermissionsByName(roleName: string): Promise<role_permissions[]> {
        const role = await this.db.roles.findFirst({
            where: {
                name: roleName,
                deleted_at: null
            }
        });

        if (!role) {
            return [];
        }

        return await this.getRolePermissions(role.id);
    }

    /**
     * Get users count by role
     */
    async getUsersCountByRole(roleId: bigint): Promise<number> {
        const role = await this.db.roles.findFirst({
            where: { id: roleId }
        });

        if (!role) {
            return 0;
        }

        const count = await this.db.users.count({
            where: {
                role: role.name,
                deleted_at: null
            }
        });

        return count;
    }

    /**
     * Get role statistics
     */
    async getStats(): Promise<any> {
        const [
            totalRoles,
            activeRoles,
            totalPermissions,
            rolesWithUsers
        ] = await Promise.all([
            this.db.roles.count({
                where: { deleted_at: null }
            }),
            this.db.roles.count({
                where: { deleted_at: null }
            }),
            this.db.role_permissions.count(),
            this.db.roles.findMany({
                where: { deleted_at: null },
                select: { id: true, name: true }
            }).then(async (roles) => {
                let count = 0;
                for (const role of roles) {
                    const userCount = await this.db.users.count({
                        where: {
                            role: role.name,
                            deleted_at: null
                        }
                    });
                    if (userCount > 0) count++;
                }
                return count;
            })
        ]);

        return {
            totalRoles,
            activeRoles,
            totalPermissions,
            rolesWithUsers
        };
    }

    /**
     * Clone role with permissions
     */
    async cloneRole(sourceUuid: string, newName: string): Promise<roles> {
        const sourceRole = await this.db.roles.findFirst({
            where: {
                uuid: sourceUuid,
                deleted_at: null
            },
            include: {
                role_permissions: true
            }
        });

        if (!sourceRole) {
            throw new Error('Source role not found');
        }

        // Convert permissions to the expected format
        const permissions: Record<string, Record<string, boolean>> = {};
        sourceRole.role_permissions.forEach(permission => {
            if (!permissions[permission.module]) {
                permissions[permission.module] = {};
            }
            permissions[permission.module][permission.action] = true;
        });

        return await this.store({
            name: newName,
            permissions
        });
    }

    /**
     * Get available actions for a module
     */
    async getModuleActions(moduleName: string): Promise<string[]> {
        const module = await this.db.modules.findFirst({
            where: { name: moduleName }
        });

        if (!module || !module.actions) {
            return [];
        }

        // Assuming actions are stored as comma-separated string
        return module.actions.split(',').map(action => action.trim());
    }
}