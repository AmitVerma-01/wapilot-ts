# TypeScript Services

This directory contains all the converted PHP services to TypeScript, using Prisma for database operations.

## Converted Services

### Core Services

1. **BaseService** - Abstract base class for all services
   - Provides common functionality like UUID generation and database transactions
   - All services extend this class

2. **AuthService** - Authentication and session management
   - User login/logout
   - JWT token generation and verification
   - Session management

3. **UserService** - User management
   - CRUD operations for users
   - User creation with organization setup
   - Role-based user management

4. **OrganizationService** - Organization management
   - CRUD operations for organizations
   - Organization statistics
   - User-organization relationships

5. **SettingService** - Application settings management
   - System configuration
   - Mail, AWS, and other service configurations
   - Trial limits and feature toggles

6. **TeamService** - Team member management
   - Team CRUD operations
   - Role assignments (owner, manager, agent)
   - Permission checking

7. **SubscriptionService** - Subscription and billing logic
   - Subscription status checking
   - Feature limit enforcement
   - Billing calculations
   - Plan management

8. **BillingService** - Financial transactions
   - Credit/debit/payment transactions
   - Account balance calculations
   - Billing history and reports

9. **RoleService** - Role and permission management
   - Role CRUD operations
   - Permission assignments
   - Module-based permissions

10. **SocialLoginService** - Social authentication (Google, Facebook)
    - OAuth configuration management
    - Social login flow handling
    - User creation/linking with social accounts
    - Provider status checking

### Communication Services

11. **ContactService** - Contact management
    - Contact CRUD operations
    - Contact groups and favorites
    - Search and filtering

12. **ChatService** - Chat message management
    - Message CRUD operations
    - Conversation handling
    - Read status management

13. **TemplateService** - WhatsApp template management
    - Template CRUD operations
    - Template approval workflow
    - Multi-language support

14. **CampaignService** - Marketing campaign management
    - Campaign CRUD operations
    - Campaign scheduling
    - Campaign logging and statistics

15. **WhatsAppService** - WhatsApp API integration
    - Message sending (text, media, templates)
    - Business profile management
    - Media handling

16. **AutoReplyService** - Automated response system
    - Auto-reply rule management
    - Message matching and triggering
    - Multi-language support with Arabic handling

### Utility Services

17. **NotificationService** - User notifications
    - Notification CRUD operations
    - Bulk notifications
    - Read status management

18. **EmailService** - Email management
    - Email logging and tracking
    - Template management
    - Email queue processing

19. **MediaService** - File upload and management
    - Local and S3 storage support
    - File type handling
    - Media statistics

## Key Features

### Database Integration
- All services use Prisma ORM for type-safe database operations
- Proper transaction handling for complex operations
- Consistent error handling and logging

### Type Safety
- Full TypeScript support with proper interfaces
- Request/response type definitions
- Prisma-generated types for database models

### Consistent API
- Standardized CRUD operations across all services
- Consistent query interfaces with pagination and filtering
- Uniform error handling

### Business Logic
- Feature limit enforcement based on subscription plans
- Multi-tenant organization support
- Role-based access control

## Usage Examples

```typescript
// Initialize services
const userService = new UserService();
const orgService = new OrganizationService();
const contactService = new ContactService();

// Create a user with organization
const user = await userService.store({
  first_name: 'John',
  last_name: 'Doe',
  email: 'john@example.com',
  password: 'password123',
  organization_name: 'Acme Corp'
});

// Get organization contacts
const contacts = await contactService.get({
  organization_id: user.organization_id,
  limit: 10
});

// Send auto-reply
const autoReplyService = new AutoReplyService();
await autoReplyService.store({
  organization_id: user.organization_id,
  name: 'Welcome Message',
  trigger: 'hello,hi',
  match_criteria: 'contains',
  response_type: 'text',
  response: 'Welcome to our service!'
}, user.id);
```

## Service Container

A service container is provided for dependency injection:

```typescript
import { ServiceContainer } from '../examples/services-usage';

const services = ServiceContainer.getInstance();
const users = await services.userService.get({ limit: 10 });
```

## Migration Notes

### From PHP to TypeScript
- All Laravel Eloquent operations converted to Prisma
- PHP arrays converted to TypeScript objects/interfaces
- Laravel validation replaced with TypeScript type checking
- Session management adapted for stateless JWT approach

### Database Changes
- Foreign key relationships properly defined in Prisma schema
- Soft deletes handled consistently across all models
- UUID generation using crypto.randomUUID()

### Error Handling
- PHP exceptions converted to TypeScript Error objects
- Consistent error messages and logging
- Transaction rollback on errors

## TODO Items

Several features require additional implementation:

1. **Payment Processing** - Integration with payment gateways
2. **AWS S3 Integration** - Complete S3 upload implementation
3. **Email Sending** - SMTP/SES/SendGrid integration
4. **Webhook System** - Event triggering system
5. **AI Integration** - IntelliReply module integration
6. **Flow Builder** - Automated flow execution
7. **Module System** - Dynamic module loading

## Testing

Each service should be tested with:
- Unit tests for individual methods
- Integration tests for database operations
- Mock tests for external API calls

## Performance Considerations

- Database queries are optimized with proper indexing
- Pagination implemented for large datasets
- Caching strategies can be added for frequently accessed data
- Connection pooling handled by Prisma

## Security

- Input validation through TypeScript interfaces
- SQL injection prevention via Prisma
- Authentication required for all operations
- Role-based access control implemented