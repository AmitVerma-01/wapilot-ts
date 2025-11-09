import {
    AuthService,
    UserService,
    OrganizationService,
    ContactService,
    ChatService,
    TemplateService,
    CampaignService,
    SettingService,
    TeamService,
    SubscriptionService,
    BillingService,
    RoleService,
    AutoReplyService,
    NotificationService,
    EmailService,
    MediaService
} from '../services';

// Example usage of the converted TypeScript services

async function exampleUsage() {
    try {
        // Authentication
        const authService = new AuthService();
        const authResult = await authService.authenticateSession({
            email: 'user@example.com',
            password: 'password123'
        });

        if (authResult) {
            console.log('User authenticated:', authResult.user.email);
            console.log('Organization ID:', authResult.organization_id);
        }

        // User Management
        const userService = new UserService('user');
        const users = await userService.get({ search: 'john', limit: 10 });
        console.log('Found users:', users.length);

        // Create a new user with organization
        const newUser = await userService.store({
            first_name: 'John',
            last_name: 'Doe',
            email: 'john.doe@example.com',
            password: 'password123',
            organization_name: 'Acme Corp'
        });
        console.log('Created user:', newUser.id);

        // Organization Management
        const orgService = new OrganizationService();
        const organizations = await orgService.get({ search: 'Acme' });
        console.log('Found organizations:', organizations.length);

        if (organizations.length > 0) {
            const orgId = organizations[0].id;

            // Contact Management
            const contactService = new ContactService();
            const newContact = await contactService.store({
                organization_id: Number(orgId),
                first_name: 'Jane',
                last_name: 'Smith',
                phone: '+1234567890',
                email: 'jane.smith@example.com'
            }, Number(newUser.id));
            console.log('Created contact:', newContact.id);

            // Chat Management
            const chatService = new ChatService();
            const newChat = await chatService.store({
                organization_id: Number(orgId),
                contact_id: Number(newContact.id),
                type: 'inbound',
                metadata: {
                    message: 'Hello, this is a test message',
                    timestamp: new Date().toISOString()
                }
            });
            console.log('Created chat:', newChat.id);

            // Template Management
            const templateService = new TemplateService();
            const newTemplate = await templateService.store({
                organization_id: orgId,
                meta_id: 'welcome_template',
                name: 'Welcome Message',
                category: 'greeting',
                language: 'en',
                metadata: {
                    body: 'Welcome to our service!',
                    header: 'Hello {{1}}',
                    footer: 'Thank you for choosing us'
                }
            }, newUser.id);
            console.log('Created template:', newTemplate.id);

            // Campaign Management
            const campaignService = new CampaignService();
            // Note: You would need to create a contact group first
            // const newCampaign = await campaignService.store({
            //   organization_id: Number(orgId),
            //   name: 'Welcome Campaign',
            //   template_id: Number(newTemplate.id),
            //   contact_group_id: 1, // Assuming contact group exists
            //   metadata: { description: 'Welcome new users' }
            // }, Number(newUser.id));

            // Team Management
            const teamService = new TeamService();
            const teamMembers = await teamService.getByOrganization(orgId);
            console.log('Team members:', teamMembers.length);

            // Settings Management
            const settingService = new SettingService();
            await settingService.updateSetting('app_name', 'My WhatsApp Bot');
            const appName = await settingService.getAppName();
            console.log('App name:', appName);

            // Update multiple settings
            await settingService.updateSettings({
                trial_period: '30',
                max_contacts: '1000',
                socials: {
                    facebook: 'https://facebook.com/mycompany',
                    twitter: 'https://twitter.com/mycompany'
                }
            });

            // Get statistics
            const contactStats = await contactService.getStats(Number(orgId));
            console.log('Contact statistics:', contactStats);

            const chatStats = await chatService.getStats(Number(orgId));
            console.log('Chat statistics:', chatStats);

            const templateStats = await templateService.getStats(orgId);
            console.log('Template statistics:', templateStats);

            const teamStats = await teamService.getStats(orgId);
            console.log('Team statistics:', teamStats);
        }

    } catch (error) {
        console.error('Error in example usage:', error);
    }
}

// Export the example function
export { exampleUsage };

// Example of service initialization with dependency injection
export class ServiceContainer {
    private static instance: ServiceContainer;

    public authService: AuthService;
    public userService: UserService;
    public organizationService: OrganizationService;
    public contactService: ContactService;
    public chatService: ChatService;
    public templateService: TemplateService;
    public campaignService: CampaignService;
    public settingService: SettingService;
    public teamService: TeamService;

    private constructor() {
        this.authService = new AuthService();
        this.userService = new UserService();
        this.organizationService = new OrganizationService();
        this.contactService = new ContactService();
        this.chatService = new ChatService();
        this.templateService = new TemplateService();
        this.campaignService = new CampaignService();
        this.settingService = new SettingService();
        this.teamService = new TeamService();
    }

    public static getInstance(): ServiceContainer {
        if (!ServiceContainer.instance) {
            ServiceContainer.instance = new ServiceContainer();
        }
        return ServiceContainer.instance;
    }
}

// Usage example:
// const services = ServiceContainer.getInstance();
// const users = await services.userService.get({ limit: 10 });