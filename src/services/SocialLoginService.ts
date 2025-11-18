import { BaseService } from './BaseService';
import { users } from '../generated/client';

export interface SocialLoginConfig {
    client_id: string;
    client_secret: string;
    redirect_uri: string;
}

export interface GoogleLoginConfig extends SocialLoginConfig {
    scope?: string[];
}

export interface FacebookLoginConfig extends SocialLoginConfig {
    scope?: string[];
    fields?: string[];
}

export interface SocialUserProfile {
    id: string;
    email: string;
    name: string;
    first_name?: string;
    last_name?: string;
    avatar?: string;
    provider: 'google' | 'facebook';
}

export interface SocialLoginResult {
    user: users;
    isNewUser: boolean;
    token: string;
}

export class SocialLoginService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get Google OAuth configuration
     */
    async getGoogleConfig(): Promise<GoogleLoginConfig> {
        const baseUrl = process.env.APP_URL || 'http://localhost:3000';
        
        // Check environment variables first
        if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
            return {
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET,
                redirect_uri: `${baseUrl}/api/auth/auth/google/callback`,
                scope: ['profile', 'email']
            };
        }

        // Fallback to database configuration
        const setting = await this.db.settings.findFirst({
            where: { key: 'google_login' }
        });

        if (!setting?.value) {
            throw new Error('Google login configuration not found');
        }

        const metadata = JSON.parse(setting.value);

        return {
            client_id: metadata.client_id || '',
            client_secret: metadata.client_secret || '',
            redirect_uri: `${baseUrl}/api/auth/auth/google/callback`,
            scope: metadata.scope || ['profile', 'email']
        };
    }

    /**
     * Get Facebook OAuth configuration
     */
    async getFacebookConfig(): Promise<FacebookLoginConfig> {
        const baseUrl = process.env.APP_URL || 'http://localhost:3000';
        
        // Check environment variables first
        if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
            return {
                client_id: process.env.FACEBOOK_APP_ID,
                client_secret: process.env.FACEBOOK_APP_SECRET,
                redirect_uri: `${baseUrl}/api/auth/auth/facebook/callback`,
                scope: ['email', 'public_profile']
            };
        }

        // Fallback to database configuration
        const setting = await this.db.settings.findFirst({
            where: { key: 'facebook_login' }
        });

        if (!setting?.value) {
            throw new Error('Facebook login configuration not found');
        }

        const metadata = JSON.parse(setting.value);

        return {
            client_id: metadata.client_id || metadata.app_id || '',
            client_secret: metadata.client_secret || metadata.app_secret || '',
            redirect_uri: `${baseUrl}/api/auth/auth/facebook/callback`,
            scope: metadata.scope || ['email', 'public_profile']
        };
    }

    /**
     * Generate Google OAuth URL
     */
    async getGoogleAuthUrl(): Promise<string> {
        const config = await this.getGoogleConfig();

        const params = new URLSearchParams({
            client_id: config.client_id,
            redirect_uri: config.redirect_uri,
            response_type: 'code',
            scope: config.scope?.join(' ') || 'profile email',
            access_type: 'offline',
            prompt: 'consent'
        });

        return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }

    /**
     * Generate Facebook OAuth URL
     */
    async getFacebookAuthUrl(): Promise<string> {
        const config = await this.getFacebookConfig();

        const params = new URLSearchParams({
            client_id: config.client_id,
            redirect_uri: config.redirect_uri,
            response_type: 'code',
            scope: config.scope?.join(',') || 'email,public_profile'
        });

        return `https://www.facebook.com/v12.0/dialog/oauth?${params.toString()}`;
    }

    /**
     * Exchange Google authorization code for access token
     */
    async getGoogleAccessToken(code: string): Promise<string> {
        const config = await this.getGoogleConfig();

        const response = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                code,
                client_id: config.client_id,
                client_secret: config.client_secret,
                redirect_uri: config.redirect_uri,
                grant_type: 'authorization_code'
            })
        });

        if (!response.ok) {
            throw new Error('Failed to get Google access token');
        }

        const data : any= await response.json();
        return data.access_token;
    }

    /**
     * Exchange Facebook authorization code for access token
     */
    async getFacebookAccessToken(code: string): Promise<string> {
        const config = await this.getFacebookConfig();

        const params = new URLSearchParams({
            code,
            client_id: config.client_id,
            client_secret: config.client_secret,
            redirect_uri: config.redirect_uri
        });

        const response = await fetch(`https://graph.facebook.com/v12.0/oauth/access_token?${params.toString()}`);

        if (!response.ok) {
            throw new Error('Failed to get Facebook access token');
        }

        const data : any = await response.json();
        return data.access_token;
    }

    /**
     * Get Google user profile
     */
    async getGoogleUserProfile(accessToken: string): Promise<SocialUserProfile> {
        const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });

        if (!response.ok) {
            throw new Error('Failed to get Google user profile');
        }

        const data :any = await response.json();

        return {
            id: data.id,
            email: data.email,
            name: data.name,
            first_name: data.given_name,
            last_name: data.family_name,
            avatar: data.picture,
            provider: 'google'
        };
    }

    /**
     * Get Facebook user profile
     */
    async getFacebookUserProfile(accessToken: string): Promise<SocialUserProfile> {
        const config = await this.getFacebookConfig();
        const fields = config.fields?.join(',') || 'id,name,email,picture';

        const response = await fetch(`https://graph.facebook.com/me?fields=${fields}&access_token=${accessToken}`);

        if (!response.ok) {
            throw new Error('Failed to get Facebook user profile');
        }

        const data :any = await response.json();

        // Parse name into first and last name
        const nameParts = data.name?.split(' ') || [];
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        return {
            id: data.id,
            email: data.email,
            name: data.name,
            first_name: firstName,
            last_name: lastName,
            avatar: data.picture?.data?.url,
            provider: 'facebook'
        };
    }

    /**
     * Handle Google login callback
     */
    async handleGoogleCallback(code: string): Promise<SocialLoginResult> {
        const accessToken = await this.getGoogleAccessToken(code);
        const profile = await this.getGoogleUserProfile(accessToken);
        return await this.handleSocialLogin(profile);
    }

    /**
     * Handle Facebook login callback
     */
    async handleFacebookCallback(code: string): Promise<SocialLoginResult> {
        const accessToken = await this.getFacebookAccessToken(code);
        const profile = await this.getFacebookUserProfile(accessToken);
        return await this.handleSocialLogin(profile);
    }

    /**
     * Handle social login (create or login user)
     */
    private async handleSocialLogin(profile: SocialUserProfile): Promise<SocialLoginResult> {
        return await this.transaction(async (tx) => {
            // Check if user exists by email
            let user = await tx.users.findFirst({
                where: {
                    email: profile.email,
                    deleted_at: null
                }
            });

            let isNewUser = false;

            if (!user) {
                // Check if user exists by social ID (Facebook)
                if (profile.provider === 'facebook') {
                    user = await tx.users.findFirst({
                        where: {
                            facebook_id: profile.id,
                            deleted_at: null
                        }
                    });
                }

                // Create new user if doesn't exist
                if (!user) {
                    isNewUser = true;

                    // Generate organization identifier
                    const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
                    const randomString = Math.random().toString(36).substring(2, 6);
                    const identifier = `${timestamp}${randomString}`;

                    // Create organization
                    const organization = await tx.organizations.create({
                        data: {
                            uuid: this.generateUuid(),
                            identifier,
                            name: `${profile.first_name || profile.name}'s Organization`,
                            created_by: BigInt(0), // Will be updated after user creation
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    });

                    // Create user
                    user = await tx.users.create({
                        data: {
                            first_name: profile.first_name || profile.name,
                            last_name: profile.last_name || '',
                            email: profile.email,
                            avatar: profile.avatar,
                            facebook_id: profile.provider === 'facebook' ? profile.id : null,
                            role: 'user',
                            status: 1,
                            email_verified_at: new Date(), // Auto-verify social login emails
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    });

                    // Update organization with correct creator
                    await tx.organizations.update({
                        where: { id: organization.id },
                        data: { created_by: user.id }
                    });

                    // Create team
                    await tx.teams.create({
                        data: {
                            uuid: this.generateUuid(),
                            organization_id: organization.id,
                            user_id: user.id,
                            role: 'owner',
                            status: 'active',
                            created_by: user.id,
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    });

                    // Get trial period setting
                    const trialSetting : any= await tx.settings.findFirst({
                        where: { key: 'trial_period' }
                    });

                    const hasTrial = trialSetting?.value && parseInt(trialSetting.value) > 0;
                    const trialDays = hasTrial ? parseInt(trialSetting.value) : 0;

                    // Create subscription
                    await tx.subscriptions.create({
                        data: {
                            uuid: this.generateUuid(),
                            organization_id: organization.id,
                            status: hasTrial ? 'trial' : 'active',
                            plan_id: null,
                            start_date: new Date(),
                            valid_until: hasTrial
                                ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000)
                                : new Date(),
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    });
                }
            } else {
                // Update existing user's social ID if not set
                if (profile.provider === 'facebook' && !user.facebook_id) {
                    await tx.users.update({
                        where: { id: user.id },
                        data: {
                            facebook_id: profile.id,
                            updated_at: new Date()
                        }
                    });
                }

                // Update avatar if not set
                if (!user.avatar && profile.avatar) {
                    await tx.users.update({
                        where: { id: user.id },
                        data: {
                            avatar: profile.avatar,
                            updated_at: new Date()
                        }
                    });
                }
            }

            // Generate JWT token
            const jwt = require('jsonwebtoken');
            const token = jwt.sign(
                {
                    userId: user.id,
                    email: user.email,
                    role: user.role
                },
                process.env.JWT_SECRET || 'default-secret',
                { expiresIn: '24h' }
            );

            return {
                user,
                isNewUser,
                token
            };
        });
    }

    /**
     * Link social account to existing user
     */
    async linkSocialAccount(userId: bigint, provider: 'google' | 'facebook', socialId: string): Promise<users> {
        const user = await this.db.users.findFirst({
            where: { id: userId, deleted_at: null }
        });

        if (!user) {
            throw new Error('User not found');
        }

        const updateData: any = {
            updated_at: new Date()
        };

        if (provider === 'facebook') {
            updateData.facebook_id = socialId;
        }

        const updatedUser = await this.db.users.update({
            where: { id: userId },
            data: updateData
        });

        return updatedUser;
    }

    /**
     * Unlink social account from user
     */
    async unlinkSocialAccount(userId: bigint, provider: 'google' | 'facebook'): Promise<users> {
        const user = await this.db.users.findFirst({
            where: { id: userId, deleted_at: null }
        });

        if (!user) {
            throw new Error('User not found');
        }

        const updateData: any = {
            updated_at: new Date()
        };

        if (provider === 'facebook') {
            updateData.facebook_id = null;
        }

        const updatedUser = await this.db.users.update({
            where: { id: userId },
            data: updateData
        });

        return updatedUser;
    }

    /**
     * Check if social login is enabled
     */
    async isSocialLoginEnabled(provider: 'google' | 'facebook'): Promise<boolean> {
        try {
            const settingKey = provider === 'google' ? 'google_login' : 'facebook_login';
            const setting = await this.db.settings.findFirst({
                where: { key: settingKey }
            });

            if (!setting?.value) {
                return false;
            }

            const metadata = JSON.parse(setting.value);
            return !!(metadata.client_id && metadata.client_secret);
        } catch (error) {
            console.error(`Error checking ${provider} login status:`, error);
            return false;
        }
    }

    /**
     * Get all enabled social login providers
     */
    async getEnabledProviders(): Promise<string[]> {
        const providers: string[] = [];

        if (await this.isSocialLoginEnabled('google')) {
            providers.push('google');
        }

        if (await this.isSocialLoginEnabled('facebook')) {
            providers.push('facebook');
        }

        return providers;
    }

    /**
     * Update social login configuration
     */
    async updateSocialLoginConfig(
        provider: 'google' | 'facebook',
        config: { client_id: string; client_secret: string; scope?: string[] }
    ): Promise<void> {
        const settingKey = provider === 'google' ? 'google_login' : 'facebook_login';

        await this.db.settings.upsert({
            where: { key: settingKey },
            update: { value: JSON.stringify(config) },
            create: { key: settingKey, value: JSON.stringify(config) }
        });
    }

    /**
     * Get social login statistics
     */
    async getStats(): Promise<any> {
        const [
            totalSocialUsers,
            facebookUsers,
            googleUsers,
            todaySocialLogins
        ] = await Promise.all([
            this.db.users.count({
                where: {
                    OR: [
                        { facebook_id: { not: null } }
                    ],
                    deleted_at: null
                }
            }),
            this.db.users.count({
                where: {
                    facebook_id: { not: null },
                    deleted_at: null
                }
            }),
            // Note: Google users would need a google_id field in the schema
            // For now, we'll count users without facebook_id as potential Google users
            this.db.users.count({
                where: {
                    facebook_id: null,
                    email_verified_at: { not: null },
                    deleted_at: null
                }
            }),
            this.db.users.count({
                where: {
                    OR: [
                        { facebook_id: { not: null } }
                    ],
                    deleted_at: null,
                    created_at: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                }
            })
        ]);

        return {
            totalSocialUsers,
            facebookUsers,
            googleUsers,
            todaySocialLogins
        };
    }
}