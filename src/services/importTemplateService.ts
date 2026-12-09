import { apiClient } from '@/lib/apiClient'

export interface FieldConfig {
  visible: boolean
  required: boolean
  label: string
}

export interface CustomField {
  id: string
  name: string
  label: string
  type: 'text' | 'email' | 'phone' | 'number' | 'select' | 'date'
  required: boolean
  description?: string
  options?: string[]
}

export interface ImportTemplate {
  id: string
  organization_id: string
  name: string
  description: string | null
  is_default: boolean
  fields_config: Record<string, FieldConfig>
  custom_fields: CustomField[]
  created_at: string
  updated_at: string
}

export interface CreateTemplateDTO {
  name: string
  description?: string
  fields_config?: Record<string, Partial<FieldConfig>>
  custom_fields?: CustomField[]
  is_default?: boolean
}

export type UpdateTemplateDTO = Partial<CreateTemplateDTO>

export const importTemplateService = {
  /**
   * Get the default import template for the organization
   * GET /contacts/import-templates/default
   */
  async getDefaultTemplate(): Promise<ImportTemplate> {
    return apiClient.get<ImportTemplate>('/contacts/import-templates/default')
  },

  /**
   * List all import templates for the organization
   * GET /contacts/import-templates
   */
  async listTemplates(): Promise<ImportTemplate[]> {
    return apiClient.get<ImportTemplate[]>('/contacts/import-templates')
  },

  /**
   * Get a specific template by ID
   * GET /contacts/import-templates/:templateId
   */
  async getTemplate(templateId: string): Promise<ImportTemplate> {
    return apiClient.get<ImportTemplate>(`/contacts/import-templates/${templateId}`)
  },

  /**
   * Create a new import template
   * POST /contacts/import-templates
   */
  async createTemplate(dto: CreateTemplateDTO): Promise<ImportTemplate> {
    return apiClient.post<ImportTemplate>('/contacts/import-templates', dto)
  },

  /**
   * Update an existing template
   * PATCH /contacts/import-templates/:templateId
   */
  async updateTemplate(templateId: string, dto: UpdateTemplateDTO): Promise<ImportTemplate> {
    return apiClient.patch<ImportTemplate>(`/contacts/import-templates/${templateId}`, dto)
  },

  /**
   * Delete an import template
   * DELETE /contacts/import-templates/:templateId
   */
  async deleteTemplate(templateId: string): Promise<void> {
    await apiClient.delete(`/contacts/import-templates/${templateId}`)
  },

  /**
   * Get field configuration for a template (formatted for import UI)
   * GET /contacts/import-templates/:templateId/fields
   */
  async getTemplateFields(templateId: string): Promise<unknown> {
    return apiClient.get(`/contacts/import-templates/${templateId}/fields`)
  },

  /**
   * Set a template as default
   */
  async setAsDefault(templateId: string): Promise<ImportTemplate> {
    return apiClient.patch<ImportTemplate>(`/contacts/import-templates/${templateId}`, {
      is_default: true,
    })
  },
}
