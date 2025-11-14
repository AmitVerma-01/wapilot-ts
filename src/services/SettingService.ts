import { BaseService } from './BaseService';
import { settings, Prisma } from '../generated/client';

export interface UpdateSettingsRequest {
    [key: string]: any;
}

export interface MailConfig {
    driver: 'smtp' | 'ses' | 'mailgun';
    host?: string;
    port?: number;
    username?: string;
    password?: string;
    from_address: string;
    from_name: string;
    // SES specific
    ses_key?: string;
    ses_secret?: string;
    ses_region?: string;
    // Mailgun specific
    mg_domain?: string;
    mg_secret?: string;
}

export interface AWSConfig {
    access_key: string;
    secret_key: string;
    default_region: string;
    bucket: string;
}

export interface TrialLimits {
    contacts?: number;
    messages?: number;
    templates?: number;
    campaigns?: number;
}

export class SettingService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all settings
     */
    async getSettings(): Promise<settings[]> {
        const settings = await this.db.settings.findMany({
            orderBy: { key: 'asc' }
        });

        return settings;
    }

    /**
     * Get setting by key
     */
    async getSetting(key: string): Promise<settings | null> {
        const setting = await this.db.settings.findFirst({
            where: { key }
        });

        return setting;
    }

    /**
     * Get setting value by key
     */
    async getSettingValue(key: string): Promise<string | null> {
        const setting = await this.getSetting(key);
        return setting?.value || null;
    }

    /**
     * Update or create a setting
     */
    async updateSetting(key: string, value: string): Promise<settings> {
        const setting = await this.db.settings.upsert({
            where: { key },
            update: { value },
            create: { key, value }
        });

        return setting;
    }

    /**
     * Update multiple settings
     */
    async updateSettings(request: UpdateSettingsRequest): Promise<boolean> {
        try {
            await this.transaction(async (tx) => {
                for (const [key, value] of Object.entries(request)) {
                    if (key === 'socials') {
                        await this.updateSocials(value, tx);
                    } else if (key === 'mail_config') {
                        await this.updateMailConfig(value as MailConfig, tx);
                    } else if (key === 'aws') {
                        await this.updateAWSConfig(value as AWSConfig, tx);
                    } else if (key === 'trial_limits') {
                        await this.updateTrialLimits(value as TrialLimits, tx);
                    } else if (key === 'logo' || key === 'favicon') {
                        if (value) {
                            await tx.settings.upsert({
                                where: { key },
                                update: { value: value as string },
                                create: { key, value: value as string }
                            });
                        }
                    } else if (key === 'is_tax_inclusive') {
                        await tx.settings.upsert({
                            where: { key },
                            update: { value: value as string },
                            create: { key, value: value as string }
                        });
                        // TODO: Update Stripe product prices if needed
                    } else {
                        // Handle regular settings
                        if (key !== 'app_environment') { // Skip app_environment for now
                            await tx.settings.upsert({
                                where: { key },
                                update: { value: value as string },
                                create: { key, value: value as string }
                            });
                        }
                    }
                }
            });

            return true;
        } catch (error) {
            console.error('Error updating settings:', error);
            return false;
        }
    }

    /**
     * Update social media settings
     */
    private async updateSocials(socials: any, tx: any): Promise<void> {
        await tx.settings.upsert({
            where: { key: 'socials' },
            update: { value: JSON.stringify(socials) },
            create: { key: 'socials', value: JSON.stringify(socials) }
        });
    }

    /**
     * Update mail configuration
     */
    private async updateMailConfig(mailConfig: MailConfig, tx: any): Promise<void> {
        // Store in database
        await tx.settings.upsert({
            where: { key: 'mail_config' },
            update: { value: JSON.stringify(mailConfig) },
            create: { key: 'mail_config', value: JSON.stringify(mailConfig) }
        });

        // TODO: Update environment variables if needed
        // This would require a separate environment management service
    }

    /**
     * Update AWS configuration
     */
    private async updateAWSConfig(awsConfig: AWSConfig, tx: any): Promise<void> {
        // Store in database
        await tx.settings.upsert({
            where: { key: 'aws' },
            update: { value: JSON.stringify(awsConfig) },
            create: { key: 'aws', value: JSON.stringify(awsConfig) }
        });

        // TODO: Update environment variables if needed
    }

    /**
     * Update trial limits
     */
    private async updateTrialLimits(trialLimits: TrialLimits, tx: any): Promise<void> {
        await tx.settings.upsert({
            where: { key: 'trial_limits' },
            update: { value: JSON.stringify(trialLimits) },
            create: { key: 'trial_limits', value: JSON.stringify(trialLimits) }
        });
    }

    /**
     * Delete a setting
     */
    async deleteSetting(key: string): Promise<void> {
        await this.db.settings.delete({
            where: { key }
        });
    }

    /**
     * Get settings as key-value object
     */
    async getSettingsObject(): Promise<Record<string, string>> {
        const settings = await this.getSettings();
        const settingsObject: Record<string, string> = {};

        settings.forEach(setting => {
            if (setting.value) {
                settingsObject[setting.key] = setting.value;
            }
        });

        return settingsObject;
    }

    /**
     * Get parsed JSON setting
     */
    async getJSONSetting(key: string): Promise<any> {
        const setting = await this.getSetting(key);
        if (!setting?.value) {
            return null;
        }

        try {
            return JSON.parse(setting.value);
        } catch (error) {
            console.error(`Error parsing JSON setting ${key}:`, error);
            return null;
        }
    }

    /**
     * Get mail configuration
     */
    async getMailConfig(): Promise<MailConfig | null> {
        return await this.getJSONSetting('mail_config');
    }

    /**
     * Get AWS configuration
     */
    async getAWSConfig(): Promise<AWSConfig | null> {
        return await this.getJSONSetting('aws');
    }

    /**
     * Get trial limits
     */
    async getTrialLimits(): Promise<TrialLimits | null> {
        return await this.getJSONSetting('trial_limits');
    }

    /**
     * Get social media settings
     */
    async getSocials(): Promise<any> {
        return await this.getJSONSetting('socials');
    }

    /**
     * Check if tax is inclusive
     */
    async isTaxInclusive(): Promise<boolean> {
        const value = await this.getSettingValue('is_tax_inclusive');
        return value === 'true' || value === '1';
    }

    /**
     * Get trial period in days
     */
    async getTrialPeriod(): Promise<number> {
        const value = await this.getSettingValue('trial_period');
        return value ? parseInt(value) : 0;
    }

    /**
     * Get app name
     */
    async getAppName(): Promise<string> {
        const value = await this.getSettingValue('app_name');
        return value || 'WAPilot';
    }

    /**
     * Get app logo URL
     */
    async getAppLogo(): Promise<string | null> {
        return await this.getSettingValue('logo');
    }

    /**
     * Get app favicon URL
     */
    async getAppFavicon(): Promise<string | null> {
        return await this.getSettingValue('favicon');
    }
}