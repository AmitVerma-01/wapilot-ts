// WhatsApp API Types
export interface WhatsAppConfig {
    accessToken: string;
    apiVersion: string;
    appId: string;
    phoneNumberId: string;
    wabaId: string;
    organizationId: string;
}

export interface Contact {
    id: string;
    uuid: string;
    phone: string;
    first_name: string;
    last_name: string;
    email?: string;
    organization_id: string;
}

export interface Chat {
    id: string;
    organization_id: string;
    wam_id: string;
    contact_id: string;
    type: 'inbound' | 'outbound';
    user_id?: string;
    metadata: string;
    media_id?: string;
    status: string;
    created_at: Date;
}

export interface Template {
    id: string;
    uuid: string;
    organization_id: string;
    meta_id: string;
    name: string;
    category: string;
    language: string;
    metadata: string;
    status: string;
    created_by: string;
    created_at: Date;
    updated_at: Date;
    deleted_at?: Date;
}

export interface ChatMedia {
    id: string;
    name: string;
    path: string;
    location: string;
    type: string;
    size: number;
}

export interface Campaign {
    id: string;
    metadata: string;
}

export interface Organization {
    id: string;
    metadata?: string;
}

export interface Setting {
    key: string;
    value: string;
}

// WhatsApp API Request/Response Types
export interface WhatsAppResponse<T = any> {
    success: boolean;
    data: T;
    message?: string;
}

export interface MessageRequest {
    messaging_product: string;
    recipient_type: string;
    to: string;
    type: string;
    text?: {
        preview_url: boolean;
        body: string;
    };
    interactive?: {
        type: string;
        action: any;
        header?: any;
        body: {
            text: string;
        };
        footer?: {
            text: string;
        };
    };
    template?: any;
}

export interface ButtonConfig {
    id: string;
    title: string;
}

export interface HeaderConfig {
    format: string;
    text?: string;
    example?: string;
}

export interface TemplateComponent {
    type: string;
    format?: string;
    text?: string;
    example?: any;
    buttons?: any[];
    parameters?: any[];
}

export interface TemplateRequest {
    name: string;
    language: string;
    category: string;
    message_send_ttl_seconds?: number;
    components?: TemplateComponent[];
}

export interface BusinessProfileRequest {
    about: string;
    address: string;
    description: string;
    industry: string;
    email: string;
    profile_picture_url?: string;
}

export interface MediaUploadResponse {
    id: string;
    h: string;
}

export interface FileUpload {
    getPathname(): string;
    getSize(): number;
    getMimeType(): string;
}