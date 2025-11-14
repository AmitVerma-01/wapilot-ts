import axios, { AxiosResponse } from 'axios';
import {
    WhatsAppConfig,
    WhatsAppResponse,
    Contact,
    Chat,
    Template,
    ChatMedia,
    Campaign,
    Organization,
    Setting,
    MessageRequest,
    ButtonConfig,
    HeaderConfig,
    TemplateRequest,
    BusinessProfileRequest,
    MediaUploadResponse,
    FileUpload
} from '../types/whatsapp.js';

// TODO: Import these from your database/ORM layer
// These would be your Prisma models or database service
interface DatabaseService {
    contact: {
        findFirst(where: any): Promise<Contact | null>;
    };
    chat: {
        create(data: any): Promise<Chat>;
        findFirst(where: any): Promise<Chat | null>;
    };
    template: {
        findFirst(where: any): Promise<Template | null>;
        create(data: any): Promise<Template>;
        update(where: any, data: any): Promise<Template>;
    };
    chatMedia: {
        create(data: any): Promise<ChatMedia>;
    };
    campaign: {
        findFirst(where: any): Promise<Campaign | null>;
    };
    organization: {
        findFirst(where: any): Promise<Organization | null>;
        update(where: any, data: any): Promise<Organization>;
    };
    setting: {
        findFirst(where: any): Promise<Setting | null>;
    };
    chatLog: {
        create(data: any): Promise<any>;
        findFirst(where: any): Promise<any>;
    };
}

// TODO: Import these from your event/webhook system
interface EventService {
    emit(event: string, data: any, organizationId: string): void;
}

interface WebhookService {
    triggerWebhookEvent(event: string, data: any, organizationId: string): void;
}

// TODO: Import this from your cache service
interface CacheService {
    clearChatCache(organizationId: string): void;
}

// TODO: Import this from your storage service
interface StorageService {
    store(file: any, path: string): Promise<string>;
    url(path: string): string;
}

export class WhatsAppService {
    private accessToken: string;
    private apiVersion: string;
    private appId: string;
    private phoneNumberId: string;
    private organizationId: string;
    private wabaId: string;

    // TODO: Inject these dependencies through constructor or DI container
    constructor(
        config: WhatsAppConfig,
        private db: DatabaseService,
        private eventService: EventService,
        private webhookService: WebhookService,
        private cacheService: CacheService,
        private storageService: StorageService
    ) {
        this.accessToken = config.accessToken;
        this.apiVersion = config.apiVersion;
        this.appId = config.appId;
        this.phoneNumberId = config.phoneNumberId;
        this.wabaId = config.wabaId;
        this.organizationId = config.organizationId;

        // TODO: Configure broadcasting/pusher settings
        this.configureBroadcasting();
    }

    private async configureBroadcasting(): Promise<void> {
        // TODO: Implement pusher configuration
        // This would replace the Laravel Config::set functionality
        const pusherSettings = await Promise.all([
            this.db.setting.findFirst({ where: { key: 'pusher_app_key' } }),
            this.db.setting.findFirst({ where: { key: 'pusher_app_secret' } }),
            this.db.setting.findFirst({ where: { key: 'pusher_app_id' } }),
            this.db.setting.findFirst({ where: { key: 'pusher_app_cluster' } })
        ]);

        // Configure your broadcasting service here
    }

    /**
     * Send a text message via WhatsApp API
     */
    async sendMessage(
        contactUuid: string,
        messageContent: string,
        userId?: string,
        type: string = 'text',
        buttons: ButtonConfig[] = [],
        header: HeaderConfig[] = [],
        footer?: string,
        buttonLabel?: string
    ): Promise<WhatsAppResponse> {
        const contact = await this.db.contact.findFirst({ where: { uuid: contactUuid } });
        if (!contact) {
            return { success: false, data: null, message: 'Contact not found' };
        }

        const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
        const headers = this.setHeaders();

        const requestData: MessageRequest = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: contact.phone,
            type: 'text'
        };

        if (type === 'text') {
            requestData.text = {
                preview_url: true,
                body: this.clean(messageContent)
            };
        } else if (type.startsWith('interactive')) {
            requestData.type = 'interactive';
            requestData.interactive = {
                type: type.replace('interactive ', ''),
                action: this.buildInteractiveAction(type, buttons, buttonLabel),
                body: { text: this.clean(messageContent) }
            };

            if (header && header.length > 0) {
                requestData.interactive.header = header;
            }

            if (footer) {
                requestData.interactive.footer = { text: this.clean(footer) };
            }
        }

        const responseObject = await this.sendHttpRequest('POST', url, requestData, headers);

        if (responseObject.success) {
            const response = {
                text: { body: this.clean(messageContent) },
                type: 'text'
            };

            const chat = await this.db.chat.create({
                organization_id: contact.organization_id,
                wam_id: responseObject.data.messages[0].id,
                contact_id: contact.id,
                type: 'outbound',
                user_id: userId,
                metadata: JSON.stringify(response),
                status: 'delivered'
            });

            const chatLog = await this.db.chatLog.create({
                contact_id: contact.id,
                entity_type: 'chat',
                entity_id: chat.id,
                created_at: new Date()
            });

            // Emit event
            this.eventService.emit('NewChatEvent', [{ type: 'chat', value: chatLog }], contact.organization_id);

            // Clear cache
            this.cacheService.clearChatCache(contact.organization_id);
        }

        // Trigger webhook
        this.webhookService.triggerWebhookEvent('message.sent', { data: responseObject }, contact.organization_id);

        return responseObject;
    }

    /**
     * Send a template message via WhatsApp API
     */
    async sendTemplateMessage(
        contactUuid: string,
        templateContent: any,
        userId?: string,
        campaignId?: string,
        mediaId?: string
    ): Promise<WhatsAppResponse> {
        const contact = await this.db.contact.findFirst({ where: { uuid: contactUuid } });
        if (!contact) {
            return { success: false, data: null, message: 'Contact not found' };
        }

        const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
        const headers = this.setHeaders();

        const requestData: MessageRequest = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: contact.phone,
            type: 'template',
            template: templateContent
        };

        const responseObject = await this.sendHttpRequest('POST', url, requestData, headers);

        if (responseObject.success) {
            let metadata: string;
            let resolvedMediaId: string | undefined = mediaId;

            if (campaignId) {
                const campaign = await this.db.campaign.findFirst({ where: { id: campaignId } });
                if (campaign) {
                    const templateMetadata = JSON.parse(campaign.metadata);
                    metadata = this.buildCampaignTemplateChatMessage(templateMetadata, contactUuid);
                    resolvedMediaId = this.getMediaIdFromCampaign(campaignId);
                }
            } else {
                metadata = await this.buildTemplateChatMessage(templateContent, contact);
            }

            const chat = await this.db.chat.create({
                organization_id: contact.organization_id,
                wam_id: responseObject.data.messages[0].id,
                contact_id: contact.id,
                type: 'outbound',
                user_id: userId,
                metadata: metadata!,
                media_id: resolvedMediaId,
                status: responseObject.data.messages[0].message_status || 'sent',
                created_at: new Date()
            });

            const chatLog = await this.db.chatLog.create({
                contact_id: contact.id,
                entity_type: 'chat',
                entity_id: chat.id,
                created_at: new Date()
            });

            // Emit event
            this.eventService.emit('NewChatEvent', [{ type: 'chat', value: chatLog }], contact.organization_id);

            // Clear cache
            this.cacheService.clearChatCache(contact.organization_id);
        }

        // Trigger webhook
        this.webhookService.triggerWebhookEvent('message.sent', { data: responseObject }, contact.organization_id);

        return responseObject;
    }

    /**
     * Send media content via WhatsApp API
     */
    async sendMedia(
        contactUuid: string,
        mediaType: string,
        mediaFileName: string,
        // mediaFilePath: string,
        mediaUrl: string,
        location: string,
        caption?: string,
        transcription?: string
    ): Promise<WhatsAppResponse> {
        const contact = await this.db.contact.findFirst({ where: { uuid: contactUuid } });
        if (!contact) {
            return { success: false, data: null, message: 'Contact not found' };
        }

        const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
        const headers = this.setHeaders();

        const requestData: any = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: contact.phone,
            type: mediaType,
            [mediaType]: {
                link: mediaUrl
            }
        };

        if (mediaType === 'document') {
            requestData[mediaType].filename = mediaFileName;
        }

        if (caption && mediaType !== 'audio') {
            requestData[mediaType].caption = caption;
        }

        const responseObject = await this.sendHttpRequest('POST', url, requestData, headers);

        if (responseObject.success) {
            const wamId = responseObject.data.messages[0].id;
            const contentType = await this.getContentTypeFromUrl(mediaUrl);
            const mediaData = this.formatMediaResponse(wamId, mediaUrl, mediaType, contentType, transcription);
            const mediaSize = await this.getMediaSizeInBytesFromUrl(mediaUrl);

            const chat = await this.db.chat.create({
                organization_id: contact.organization_id,
                wam_id: wamId,
                contact_id: contact.id,
                type: 'outbound',
                metadata: JSON.stringify(mediaData),
                status: 'sent'
            });

            const media = await this.db.chatMedia.create({
                name: mediaFileName,
                path: mediaUrl,
                location: location,
                type: contentType || 'unknown',
                size: mediaSize || 0
            });

            // Update chat with media_id
            // TODO: Implement chat update method

            const chatLog = await this.db.chatLog.create({
                contact_id: contact.id,
                entity_type: 'chat',
                entity_id: chat.id,
                created_at: new Date()
            });

            // Emit event
            this.eventService.emit('NewChatEvent', [{ type: 'chat', value: chatLog }], contact.organization_id);

            // Clear cache
            this.cacheService.clearChatCache(contact.organization_id);
        }

        // Trigger webhook
        this.webhookService.triggerWebhookEvent('message.sent', { data: responseObject }, contact.organization_id);

        return responseObject;
    }

    /**
     * Create a new WhatsApp template
     */
    async createTemplate(templateRequest: TemplateRequest): Promise<WhatsAppResponse> {
        const url = `https://graph.facebook.com/${this.apiVersion}/${this.wabaId}/message_templates`;
        const headers = this.setHeaders();

        const responseObject = await this.sendHttpRequest('POST', url, templateRequest, headers);

        if (responseObject.success) {
            // Save template to database
            await this.db.template.create({
                organization_id: this.organizationId,
                meta_id: responseObject.data.id,
                name: templateRequest.name,
                category: templateRequest.category,
                language: templateRequest.language,
                metadata: JSON.stringify(templateRequest),
                status: responseObject.data.status,
                created_by: 'system', // TODO: Get current user ID
                created_at: new Date(),
                updated_at: new Date()
            });
        }

        return responseObject;
    }

    /**
     * Update an existing WhatsApp template
     */
    async updateTemplate(uuid: string, templateRequest: TemplateRequest): Promise<WhatsAppResponse> {
        const template = await this.db.template.findFirst({ where: { uuid } });
        if (!template) {
            return { success: false, data: null, message: 'Template not found' };
        }

        const url = `https://graph.facebook.com/${this.apiVersion}/${template.meta_id}`;
        const headers = this.setHeaders();

        const responseObject = await this.sendHttpRequest('POST', url, templateRequest, headers);

        if (responseObject.success) {
            // Update template in database
            await this.db.template.update(
                { where: { uuid } },
                {
                    category: template.status === 'APPROVED' ? template.category : templateRequest.category,
                    status: 'PENDING',
                    updated_at: new Date()
                }
            );
        }

        return responseObject;
    }

    /**
     * Delete a WhatsApp template
     */
    async deleteTemplate(uuid: string): Promise<WhatsAppResponse> {
        const template = await this.db.template.findFirst({ where: { uuid } });
        if (!template) {
            return { success: false, data: null, message: 'Template not found' };
        }

        const url = `https://graph.facebook.com/${this.apiVersion}/${this.wabaId}/message_templates`;
        const headers = this.setHeaders();

        const requestData = {
            hsm_id: template.meta_id,
            name: template.name
        };

        const responseObject = await this.sendHttpRequest('DELETE', url, requestData, headers);

        if (responseObject.success) {
            // Soft delete template
            await this.db.template.update(
                { where: { uuid } },
                { deleted_at: new Date() }
            );
        }

        return responseObject;
    }

    /**
     * Get business profile information
     */
    async getBusinessProfile(): Promise<WhatsAppResponse> {
        const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/whatsapp_business_profile`;
        const headers = this.setHeaders();

        const params = new URLSearchParams({
            fields: 'about,address,description,email,profile_picture_url,websites,vertical'
        });

        const responseObject = await this.sendHttpRequest('GET', `${url}?${params}`, null, headers);
        return responseObject;
    }

    /**
     * Update business profile
     */
    async updateBusinessProfile(profileData: BusinessProfileRequest): Promise<WhatsAppResponse> {
        const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/whatsapp_business_profile`;
        const headers = this.setHeaders();

        const requestData = {
            messaging_product: 'whatsapp',
            about: profileData.about,
            address: profileData.address,
            description: profileData.description,
            vertical: profileData.industry,
            email: profileData.email
        };

        const responseObject = await this.sendHttpRequest('POST', url, requestData, headers);

        if (responseObject.success) {
            // Update organization metadata
            const organization = await this.db.organization.findFirst({ where: { id: this.organizationId } });
            if (organization) {
                const metadata = organization.metadata ? JSON.parse(organization.metadata) : {};

                if (!metadata.whatsapp) metadata.whatsapp = {};
                if (!metadata.whatsapp.business_profile) metadata.whatsapp.business_profile = {};

                metadata.whatsapp.business_profile = {
                    ...metadata.whatsapp.business_profile,
                    about: profileData.about,
                    address: profileData.address,
                    description: profileData.description,
                    industry: profileData.industry,
                    email: profileData.email
                };

                await this.db.organization.update(
                    { where: { id: this.organizationId } },
                    { metadata: JSON.stringify(metadata) }
                );
            }
        }

        return responseObject;
    }

    // Helper methods
    private buildInteractiveAction(type: string, buttons: ButtonConfig[], buttonLabel?: string): any {
        if (type === 'interactive buttons') {
            return {
                buttons: buttons.map(button => ({
                    type: 'reply',
                    reply: {
                        id: button.id,
                        title: button.title
                    }
                }))
            };
        } else if (type === 'interactive call to action url') {
            return {
                name: 'cta_url',
                parameters: buttons
            };
        } else if (type === 'interactive list') {
            return {
                sections: buttons,
                button: buttonLabel
            };
        }
        return {};
    }

    private getMediaIdFromCampaign(campaignId: string): string | undefined {
        // TODO: Implement campaign media ID extraction
        return undefined;
    }

    private buildCampaignTemplateChatMessage(templateMetadata: any, contactUuid: string): string {
        // TODO: Implement campaign template message building
        return JSON.stringify({});
    }

    private async buildTemplateChatMessage(templateContent: any, contact: Contact): Promise<string> {
        // TODO: Implement template message building
        return JSON.stringify({});
    }

    private getParameters(contact: Contact, parameter: string): string {
        switch (parameter) {
            case 'first name':
                return contact.first_name;
            case 'last name':
                return contact.last_name;
            case 'name':
                return `${contact.first_name} ${contact.last_name}`;
            case 'email':
                return contact.email || '';
            case 'phone':
                return contact.phone;
            default:
                return '';
        }
    }

    private async getContentTypeFromUrl(url: string): Promise<string | null> {
        try {
            const response = await axios.head(url);
            return response.headers['content-type'] || null;
        } catch (error) {
            console.error('Error fetching headers:', error);
            return null;
        }
    }

    private formatMediaResponse(wamId: string, mediaUrl: string, mediaType: string, contentType: string | null, transcription?: string): any {
        const response: any = {
            id: wamId,
            type: mediaType,
            [mediaType]: {
                mime_type: contentType
            }
        };

        if (mediaType === 'audio' && transcription) {
            response.transcript = transcription;
        }

        return response;
    }

    private async getMediaSizeInBytesFromUrl(url: string): Promise<number | null> {
        try {
            const response = await axios.get(url, { responseType: 'arraybuffer' });
            return Buffer.byteLength(response.data);
        } catch (error) {
            console.error('Error fetching media size:', error);
            return null;
        }
    }

    private clean(text: string): string {
        // TODO: Implement text cleaning/sanitization
        return text.trim();
    }

    private setHeaders(): Record<string, string> {
        return {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json'
        };
    }

    private async sendHttpRequest(
        method: 'GET' | 'POST' | 'PUT' | 'DELETE',
        url: string,
        data?: any,
        headers?: Record<string, string>
    ): Promise<WhatsAppResponse> {
        try {
            let response: AxiosResponse;

            const config = {
                headers: headers || this.setHeaders(),
                timeout: 30000
            };

            switch (method) {
                case 'GET':
                    response = await axios.get(url, config);
                    break;
                case 'POST':
                    response = await axios.post(url, data, config);
                    break;
                case 'PUT':
                    response = await axios.put(url, data, config);
                    break;
                case 'DELETE':
                    response = await axios.delete(url, { ...config, data });
                    break;
            }

            return {
                success: true,
                data: response.data
            };
        } catch (error: any) {
            console.error('HTTP Request Error:', error);

            if (error.response) {
                const errorData = error.response.data;
                return {
                    success: false,
                    data: errorData,
                    message: errorData?.error?.error_user_msg || errorData?.error?.message || 'Request failed'
                };
            }

            return {
                success: false,
                data: null,
                message: error.message || 'Network error'
            };
        }
    }
}