// Base Service
export { BaseService } from './BaseService';

// Core Services
export { AuthService } from './AuthService';
export { UserService } from './UserService';
export { OrganizationService } from './OrganizationService';
export { SettingService } from './SettingService';
export { TeamService } from './TeamService';
export { SubscriptionService } from './SubscriptionService';
export { BillingService } from './BillingService';
export { RoleService } from './RoleService';
export { SocialLoginService } from './SocialLoginService';
export { TwoFactorService } from './TwoFactorService';
export { TwoFactorEmailService } from './TwoFactorEmailService';

// Communication Services
export { ContactService } from './ContactService';
export { ChatService } from './ChatService';
export { TemplateService } from './TemplateService';
export { CampaignService } from './CampaignService';
export { WhatsAppService } from './WhatsAppService';
export { AutoReplyService } from './AutoReplyService';

// Utility Services
export { NotificationService } from './NotificationService';
export { EmailService } from './EmailService';
export { MediaService } from './MediaService';

// Service Provider
export { WhatsAppServiceProvider } from './ServiceProvider';

// Types
export type {
    AuthRequest,
    AuthResponse
} from './AuthService';

export type {
    CreateUserRequest,
    UpdateUserRequest,
    UserListQuery
} from './UserService';

export type {
    CreateOrganizationRequest,
    UpdateOrganizationRequest,
    OrganizationListQuery
} from './OrganizationService';

export type {
    CreateContactRequest,
    UpdateContactRequest,
    ContactListQuery
} from './ContactService';

export type {
    CreateChatRequest,
    UpdateChatRequest,
    ChatListQuery
} from './ChatService';

export type {
    CreateTemplateRequest,
    UpdateTemplateRequest,
    TemplateListQuery
} from './TemplateService';

export type {
    CreateCampaignRequest,
    UpdateCampaignRequest,
    CampaignListQuery
} from './CampaignService'; export
    type {
    UpdateSettingsRequest,
    MailConfig,
    AWSConfig,
    TrialLimits
} from './SettingService';

export type {
    CreateTeamRequest,
    UpdateTeamRequest,
    TeamListQuery
} from './TeamService';
export type {
    CreateAutoReplyRequest,
    UpdateAutoReplyRequest,
    AutoReplyListQuery
} from './AutoReplyService';

export type {
    CreateNotificationRequest,
    UpdateNotificationRequest,
    NotificationListQuery
} from './NotificationService';

export type {
    CreateEmailLogRequest,
    UpdateEmailTemplateRequest,
    EmailListQuery,
    EmailTemplateListQuery
} from './EmailService';

export type {
    UploadMediaRequest,
    MediaUploadResult,
    MediaListQuery
} from './MediaService';

export type {
    BillingDetails,
    TaxRateDetail,
    SubscriptionFeatureLimits
} from './SubscriptionService'; 
export type {
    CreateBillingTransactionRequest,
        BillingListQuery
} from './BillingService';

export type {
    CreateRoleRequest,
    UpdateRoleRequest,
    RoleListQuery,
    RoleWithPermissions
} from './RoleService';

export type {
    SocialLoginConfig,
    GoogleLoginConfig,
    FacebookLoginConfig,
    SocialUserProfile,
    SocialLoginResult
} from './SocialLoginService';