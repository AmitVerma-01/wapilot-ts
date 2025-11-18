// Base Service
export { BaseService } from './BaseService.js';

// Core Services
export { AuthService } from './AuthService.js';
export { UserService } from './UserService.js';
export { OrganizationService } from './OrganizationService.js';
export { SettingService } from './SettingService.js';
export { TeamService } from './TeamService.js';
export { SubscriptionService } from './SubscriptionService.js';
export { BillingService } from './BillingService.js';
export { RoleService } from './RoleService.js';
export { SocialLoginService } from './SocialLoginService.js';
export { TwoFactorService } from './TwoFactorService.js';
export { TwoFactorEmailService } from './TwoFactorEmailService.js';

// Communication Services
export { ContactService } from './ContactService.js';
export { ChatService } from './ChatService.js';
export { TemplateService } from './TemplateService.js';
export { CampaignService } from './CampaignService.js';
export { WhatsAppService } from './WhatsAppService.js';
export { AutoReplyService } from './AutoReplyService.js';

// Utility Services
export { NotificationService } from './NotificationService.js';
export { EmailService } from './EmailService.js';
export { MediaService } from './MediaService.js';

// Service Provider
export { WhatsAppServiceProvider } from './ServiceProvider.js';

// Types
export type { AuthRequest, AuthResponse } from './AuthService.js';

export type { CreateUserRequest, UpdateUserRequest, UserListQuery } from './UserService.js';

export type {
  CreateOrganizationRequest,
  UpdateOrganizationRequest,
  OrganizationListQuery,
} from './OrganizationService.js';

export type {
  CreateContactRequest,
  UpdateContactRequest,
  ContactListQuery,
} from './ContactService.js';

export type { CreateChatRequest, UpdateChatRequest, ChatListQuery } from './ChatService.js';

export type {
  CreateTemplateRequest,
  UpdateTemplateRequest,
  TemplateListQuery,
} from './TemplateService.js';

export type {
  CreateCampaignRequest,
  UpdateCampaignRequest,
  CampaignListQuery,
} from './CampaignService.js';
export type { UpdateSettingsRequest, MailConfig, AWSConfig, TrialLimits } from './SettingService.js';

export type { CreateTeamRequest, UpdateTeamRequest, TeamListQuery } from './TeamService.js';
export type {
  CreateAutoReplyRequest,
  UpdateAutoReplyRequest,
  AutoReplyListQuery,
} from './AutoReplyService.js';

export type {
  CreateNotificationRequest,
  UpdateNotificationRequest,
  NotificationListQuery,
} from './NotificationService.js';

export type {
  CreateEmailLogRequest,
  UpdateEmailTemplateRequest,
  EmailListQuery,
  EmailTemplateListQuery,
} from './EmailService.js';

export type { UploadMediaRequest, MediaUploadResult, MediaListQuery } from './MediaService.js';

export type {
  BillingDetails,
  TaxRateDetail,
  SubscriptionFeatureLimits,
} from './SubscriptionService.js';
export type { CreateBillingTransactionRequest, BillingListQuery } from './BillingService.js';

export type {
  CreateRoleRequest,
  UpdateRoleRequest,
  RoleListQuery,
  RoleWithPermissions,
} from './RoleService.js';

export type {
  SocialLoginConfig,
  GoogleLoginConfig,
  FacebookLoginConfig,
  SocialUserProfile,
  SocialLoginResult,
} from './SocialLoginService.js';
