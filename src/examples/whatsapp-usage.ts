import { createWhatsAppServiceFromEnv } from '../services/ServiceProvider.js';
import { WhatsAppConfig } from '../types/whatsapp.js';

// Example usage of the WhatsApp service
export async function exampleWhatsAppUsage() {
    try {
        // Create service instance
        const whatsappService = createWhatsAppServiceFromEnv();

        // Example 1: Send a simple text message
        const textMessageResponse = await whatsappService.sendMessage(
            'contact-uuid-here',
            'Hello! This is a test message from our TypeScript WhatsApp service.',
            'user-id-here'
        );

        console.log('Text message response:', textMessageResponse);

        // Example 2: Send an interactive button message
        const buttonMessageResponse = await whatsappService.sendMessage(
            'contact-uuid-here',
            'Please choose an option:',
            'user-id-here',
            'interactive buttons',
            [
                { id: 'option1', title: 'Option 1' },
                { id: 'option2', title: 'Option 2' }
            ]
        );

        console.log('Button message response:', buttonMessageResponse);

        // Example 3: Send media
        const mediaResponse = await whatsappService.sendMedia(
            'contact-uuid-here',
            'image',
            'example.jpg',
            '/path/to/file',
            'https://example.com/image.jpg',
            'local',
            'This is an example image'
        );

        console.log('Media response:', mediaResponse);

        // Example 4: Get business profile
        const profileResponse = await whatsappService.getBusinessProfile();
        console.log('Business profile:', profileResponse);

        // Example 5: Create a template
        const templateResponse = await whatsappService.createTemplate({
            name: 'hello_world',
            language: 'en_US',
            category: 'MARKETING',
            components: [
                {
                    type: 'BODY',
                    text: 'Hello {{1}}, welcome to our service!'
                }
            ]
        });

        console.log('Template creation response:', templateResponse);

    } catch (error) {
        console.error('WhatsApp service error:', error);
    }
}

// Example of creating service with custom configuration
export function createCustomWhatsAppService() {
    const customConfig: WhatsAppConfig = {
        accessToken: 'your-access-token',
        apiVersion: 'v17.0',
        appId: 'your-app-id',
        phoneNumberId: 'your-phone-number-id',
        wabaId: 'your-waba-id',
        organizationId: 'your-org-id'
    };

    // You would need to implement your own service provider with actual dependencies
    // const service = WhatsAppServiceProvider.createWhatsAppService(customConfig);
    // return service;
}

// Run example if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    exampleWhatsAppUsage().catch(console.error);
}