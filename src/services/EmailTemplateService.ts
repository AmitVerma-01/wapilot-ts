import { readFile } from 'fs/promises';
import { join } from 'path';

export class EmailTemplateService {
  private templateCache: Map<string, string> = new Map();
  private templatesPath = join(process.cwd(), 'email', 'templates');

  /**
   * Load email template from file with fallback to inline template
   */
  async loadTemplate(templateName: string, fallbackTemplate?: string): Promise<string> {
    // Check cache first
    if (this.templateCache.has(templateName)) {
      return this.templateCache.get(templateName)!;
    }

    try {
      const templatePath = join(this.templatesPath, `${templateName}.html`);
      const template = await readFile(templatePath, 'utf-8');
      
      // Cache the template
      this.templateCache.set(templateName, template);
      
      console.log(`✅ Loaded email template: ${templateName}`);
      return template;
    } catch (error) {
      console.warn(`⚠️  Template file not found: ${templateName}.html, using fallback`);
      
      if (fallbackTemplate) {
        return fallbackTemplate;
      }
      
      throw new Error(`Template ${templateName} not found and no fallback provided`);
    }
  }

  /**
   * Replace placeholders in template
   */
  replacePlaceholders(template: string, data: Record<string, string>): string {
    let result = template;
    
    for (const [key, value] of Object.entries(data)) {
      const placeholder = `{{${key}}}`;
      result = result.replace(new RegExp(placeholder, 'g'), value);
    }
    
    return result;
  }

  /**
   * Clear template cache (useful for development)
   */
  clearCache(): void {
    this.templateCache.clear();
  }
}
