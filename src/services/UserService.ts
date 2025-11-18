import { BaseService } from './BaseService';
import { users, organizations, teams, subscriptions, settings, Prisma } from '../generated/client';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { EmailService } from './EmailService';

export interface CreateUserRequest {
    first_name: string;
    last_name?: string;
    email: string;
    password: string;
    phone?: string;
    avatar?: string;
    role?: string;
    street?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
    organization_name?: string;
}

export interface UpdateUserRequest {
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
    avatar?: string;
    role?: string;
    street?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
}

export interface UserListQuery {
    search?: string;
    page?: number;
    limit?: number;
}

export class UserService extends BaseService {
    private role: string;

    constructor(role: string = 'user') {
        super();
        this.role = role;
    }

    /**
     * Get all users based on filters
     */
    async get(query: UserListQuery): Promise<users[]> {
        const where: Prisma.usersWhereInput = {
            deleted_at: null
        };

        // Filter by role
        if (this.role === 'user') {
            where.role = 'user';
        } else {
            where.role = { not: 'user' };
        }

        // Search filter
        if (query.search) {
            where.OR = [
                { first_name: { contains: query.search } },
                { last_name: { contains: query.search } },
                { email: { contains: query.search } },
                { phone: { contains: query.search } }
            ];
        }

        const users = await this.db.users.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return users;
    }

    /**
     * Get user by ID with related data
     */
    async getByUuid(id: bigint | null = null): Promise<any> {
        const roles = await this.db.roles.findMany({
            where: { deleted_at: null }
        });

        if (id === null) {
            return {
                user: null,
                ...(this.role === 'user' ? { organizations: null } : { roles })
            };
        }

        const user = await this.db.users.findFirst({
            where: {
                id,
                deleted_at: null,
                ...(this.role === 'user' ? { role: 'user' } : { role: { not: 'user' } })
            }
        });

        if (!user) {
            throw new Error('User not found');
        }

        if (this.role === 'user') {
            // Get user's organizations
            const userTeams = await this.db.teams.findMany({
                where: {
                    user_id: user.id,
                    deleted_at: null
                },
                include: {
                    organizations: true
                }
            });

            const organizations = userTeams.map(team => team.organizations);

            return { user, organizations };
        } else {
            return { user, roles };
        }
    }

    /**
     * Create a new user
     */
    async store(request: CreateUserRequest, createdBy?: bigint): Promise<users> {
        const newUser = await this.transaction(async (tx) => {
            // Check if email already exists
            const existingUser = await tx.users.findFirst({
                where: {
                    email: request.email,
                    deleted_at: null
                }
            });

            if (existingUser) {
                throw new Error('Email already exists');
            }

            // Determine role
            const role = this.role === 'user' ? 'user' : await this.getRoleNameFromUuid(request.role || '');

            // Hash password
            const hashedPassword = await bcrypt.hash(request.password, 10);

            // Format phone number if provided
            let formattedPhone = request.phone || null;
            // TODO: Implement phone formatting using a library like libphonenumber-js
            // Example: formattedPhone = parsePhoneNumber(request.phone).format('E.164');

            // Create address JSON
            const address = JSON.stringify({
                street: request.street || null,
                city: request.city || null,
                state: request.state || null,
                zip: request.zip || null,
                country: request.country || null
            });

            // Create user
            const newUser = await tx.users.create({
                data: {
                    first_name: request.first_name,
                    last_name: request.last_name || null,
                    email: request.email,
                    avatar: request.avatar || null,
                    role,
                    phone: formattedPhone,
                    address,
                    password: hashedPassword,
                    created_at: new Date(),
                    updated_at: new Date()
                }
            });

            // If user role and organization name provided, create organization
            if (this.role === 'user' && request.organization_name) {
                const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
                const randomString = crypto.randomUUID().slice(0, 4);
                const userId = newUser.id;
                const creator = createdBy || newUser.id;

                // Create Organization
                const newOrganization = await tx.organizations.create({
                    data: {
                        uuid: this.generateUuid(),
                        identifier: `${timestamp}${userId}${randomString}`,
                        name: request.organization_name,
                        created_by: creator,
                        created_at: new Date(),
                        updated_at: new Date()
                    }
                });

                // Create Team
                await tx.teams.create({
                    data: {
                        uuid: this.generateUuid(),
                        organization_id: newOrganization.id,
                        user_id: userId,
                        role: 'owner',
                        status: 'active',
                        created_by: creator,
                        created_at: new Date(),
                        updated_at: new Date()
                    }
                });

                // Get trial period setting
                const trialSetting = await tx.settings.findFirst({
                    where: { key: 'trial_period' }
                });

                const hasTrial = trialSetting && trialSetting.value && parseInt(trialSetting.value) > 0;
                const trialDays = hasTrial ? parseInt(trialSetting.value!) : 0;

                // Create Subscription
                const validUntil = hasTrial
                    ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000)
                    : new Date();

                await tx.subscriptions.create({
                    data: {
                        uuid: this.generateUuid(),
                        organization_id: newOrganization.id,
                        status: hasTrial ? 'trial' : 'active',
                        plan_id: null,
                        start_date: new Date(),
                        valid_until: validUntil,
                        created_at: new Date(),
                        updated_at: new Date()
                    }
                });
            }

            return newUser;
        });
        
        // Send registration email OUTSIDE transaction to avoid timeout
        try {
            console.log(`Sending registration email to ${newUser.email}`);
            const emailService = new EmailService();
            const templateService = new (await import('./EmailTemplateService.js')).EmailTemplateService();
            
            const fallbackTemplate = `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #333;">Welcome to Our Platform!</h2>
                    <p>Hello {{FIRST_NAME}},</p>
                    <p>Your account has been successfully created.</p>
                    <p>Email: <strong>{{EMAIL}}</strong></p>
                    <p>Organization: <strong>{{ORGANIZATION}}</strong></p>
                    <p>You can now log in and start using our services.</p>
                </div>
            `;
            
            const template = await templateService.loadTemplate('registration-welcome', fallbackTemplate);
            const message = templateService.replacePlaceholders(template, {
                FIRST_NAME: newUser.first_name,
                EMAIL: newUser.email,
                ORGANIZATION: request.organization_name || 'N/A',
                LOGIN_URL: process.env.APP_URL || 'http://localhost:3000'
            });
            
            const emailLog = await emailService.store({
                recipient: newUser.email,
                subject: 'Welcome to Our Platform',
                message
            });
            
            // Send the email immediately
            await emailService.sendEmail(emailLog);
            console.log(`✅ Registration email sent to ${newUser.email}`);
        } catch (emailError) {
            // Log email error but don't fail registration
            console.error('Failed to send registration email:', emailError);
        }
        
        return newUser;
    }

    /**
     * Update an existing user
     */
    async update(request: UpdateUserRequest, id: bigint): Promise<users> {
        // Get the user
        const user = await this.db.users.findFirst({
            where: { id, deleted_at: null }
        });

        if (!user) {
            throw new Error('User not found');
        }

        // Determine role
        let role = user.role;
        if (user.role !== 'user' && user.role !== 'admin' && request.role) {
            role = await this.getRoleNameFromUuid(request.role);
        }

        // Format phone number if provided
        let formattedPhone = user.phone;
        if (request.phone) {
            formattedPhone = request.phone;
            // TODO: Implement phone formatting
        }

        // Create address JSON
        const address = JSON.stringify({
            street: request.street || null,
            city: request.city || null,
            state: request.state || null,
            zip: request.zip || null,
            country: request.country || null
        });

        // Update user
        const updatedUser = await this.db.users.update({
            where: { id },
            data: {
                first_name: request.first_name ?? user.first_name,
                last_name: request.last_name ?? user.last_name,
                email: request.email ?? user.email,
                avatar: request.avatar ?? user.avatar,
                role,
                phone: formattedPhone,
                address,
                updated_at: new Date()
            }
        });

        return updatedUser;
    }

    /**
     * Delete a user (soft delete)
     */
    async destroy(id: bigint): Promise<void> {
        const user = await this.db.users.findFirst({
            where: { id, deleted_at: null }
        });

        if (!user) {
            return;
        }

        await this.transaction(async (tx) => {
            // Get user's team information
            const team = await tx.teams.findFirst({
                where: {
                    user_id: user.id,
                    deleted_at: null
                }
            });

            const organizationId = team?.organization_id;
            const isOwner = team?.role === 'owner';

            // Soft delete the user
            await tx.users.update({
                where: { id },
                data: {
                    deleted_at: new Date()
                }
            });

            // Handle organization ownership and cleanup
            if (organizationId) {
                // If user is owner, reassign ownership
                if (isOwner) {
                    const nextUser = await tx.users.findFirst({
                        where: {
                            id: { not: user.id },
                            deleted_at: null,
                            teams_teams_user_idTousers: {
                                some: {
                                    organization_id: organizationId,
                                    deleted_at: null
                                }
                            }
                        }
                    });

                    if (nextUser) {
                        const nextUserTeam = await tx.teams.findFirst({
                            where: {
                                user_id: nextUser.id,
                                organization_id: organizationId,
                                deleted_at: null
                            }
                        });

                        if (nextUserTeam) {
                            await tx.teams.update({
                                where: { id: nextUserTeam.id },
                                data: { role: 'owner' }
                            });
                        }
                    }
                }

                // Count remaining users in organization
                const userCount = await tx.users.count({
                    where: {
                        id: { not: user.id },
                        deleted_at: null,
                        teams_teams_user_idTousers: {
                            some: {
                                organization_id: organizationId,
                                deleted_at: null
                            }
                        }
                    }
                });

                // If no users left, soft delete the organization
                if (userCount === 0) {
                    await tx.organizations.update({
                        where: { id: organizationId },
                        data: { deleted_at: new Date() }
                    });
                }
            }
        });
    }

    /**
     * Get role name from UUID
     */
    private async getRoleNameFromUuid(uuid: string): Promise<string> {
        if (!uuid) {
            return 'user';
        }

        const role = await this.db.roles.findFirst({
            where: { uuid, deleted_at: null }
        });

        return role?.name || 'user';
    }
}
