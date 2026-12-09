'use client'

import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle,
  Loader,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  importTemplateService,
  type ImportTemplate,
  type FieldConfig,
  type CustomField,
} from '@/services/importTemplateService'

const STANDARD_FIELDS = [
  { name: 'first_name', label: 'First Name' },
  { name: 'last_name', label: 'Last Name' },
  { name: 'email', label: 'Email' },
  { name: 'phone', label: 'Phone' },
  { name: 'student_id', label: 'Student ID' },
  { name: 'form_id', label: 'Form' },
]

const CUSTOM_FIELD_TYPES = ['text', 'email', 'phone', 'number', 'select', 'date'] as const

export function ImportTemplateEditor() {
  const { templateId } = useParams<{ templateId: string }>()
  const navigate = useNavigate()

  const isNewTemplate = templateId === 'new'

  const [loading, setLoading] = useState(!isNewTemplate)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [fieldsConfig, setFieldsConfig] = useState<Record<string, FieldConfig>>({})
  const [customFields, setCustomFields] = useState<CustomField[]>([])

  useEffect(() => {
    if (isNewTemplate) {
      // Initialize new template with all standard fields visible
      const config: Record<string, FieldConfig> = {}
      STANDARD_FIELDS.forEach(field => {
        config[field.name] = { visible: true, required: false, label: field.label }
      })
      setFieldsConfig(config)
    } else {
      loadTemplate()
    }
  }, [templateId])

  const loadTemplate = async () => {
    if (!templateId || templateId === 'new') return

    try {
      setLoading(true)
      setError(null)
      const template = await importTemplateService.getTemplate(templateId)
      setName(template.name)
      setDescription(template.description || '')
      setIsDefault(template.is_default)
      setFieldsConfig(template.fields_config)
      setCustomFields(template.custom_fields || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load template')
    } finally {
      setLoading(false)
    }
  }

  const handleFieldToggle = (fieldName: string) => {
    setFieldsConfig(prev => ({
      ...prev,
      [fieldName]: {
        ...prev[fieldName],
        visible: !prev[fieldName]?.visible,
      },
    }))
  }

  const handleFieldRequired = (fieldName: string) => {
    setFieldsConfig(prev => ({
      ...prev,
      [fieldName]: {
        ...prev[fieldName],
        required: !prev[fieldName]?.required,
      },
    }))
  }

  const handleAddCustomField = () => {
    const newField: CustomField = {
      id: Date.now().toString(),
      name: '',
      type: 'text',
      required: false,
      label: '',
    }
    setCustomFields([...customFields, newField])
  }

  const handleUpdateCustomField = (id: string, updates: Partial<CustomField>) => {
    setCustomFields(customFields.map(f => f.id === id ? { ...f, ...updates } : f))
  }

  const handleDeleteCustomField = (id: string) => {
    setCustomFields(customFields.filter(f => f.id !== id))
  }

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Template name is required')
      return
    }

    try {
      setSaving(true)
      setError(null)

      const dto = {
        name,
        description,
        fields_config: fieldsConfig,
        custom_fields: customFields,
        is_default: isDefault,
      }

      if (isNewTemplate) {
        await importTemplateService.createTemplate(dto)
      } else {
        await importTemplateService.updateTemplate(templateId!, dto)
      }

      setSuccess(`Template ${isNewTemplate ? 'created' : 'updated'} successfully!`)
      setTimeout(() => navigate('/settings/import-templates'), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="h-8 w-8 text-gray-400 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={() => navigate('/settings/import-templates')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <h1 className="text-3xl font-bold text-gray-900">
          {isNewTemplate ? 'Create Import Template' : 'Edit Import Template'}
        </h1>
      </div>

      {/* Alerts */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700">{success}</AlertDescription>
        </Alert>
      )}

      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle>Template Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Template Name *
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., School A Default, High Schools, etc."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe when to use this template..."
            />
          </div>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded"
            />
            <span className="text-sm text-gray-700">Set as default template</span>
          </label>
        </CardContent>
      </Card>

      {/* Standard Fields Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Standard Fields</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {STANDARD_FIELDS.map(field => {
              const config = fieldsConfig[field.name] || { visible: false, required: false }
              return (
                <div key={field.name} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                  <label className="flex items-center gap-2 flex-1">
                    <input
                      type="checkbox"
                      checked={config.visible}
                      onChange={() => handleFieldToggle(field.name)}
                      className="rounded"
                    />
                    <span className="font-medium text-gray-900">{field.label}</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.required}
                      onChange={() => handleFieldRequired(field.name)}
                      disabled={!config.visible}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-600">Required</span>
                  </label>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Custom Fields */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Custom Fields</CardTitle>
          <Button onClick={handleAddCustomField} variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Field
          </Button>
        </CardHeader>
        <CardContent>
          {customFields.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">
              No custom fields yet. Add one to extend your import with organization-specific fields.
            </p>
          ) : (
            <div className="space-y-4">
              {customFields.map((field, idx) => (
                <div key={field.id} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-gray-900">Custom Field {idx + 1}</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteCustomField(field.id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Field Name *
                      </label>
                      <Input
                        value={field.name}
                        onChange={(e) =>
                          handleUpdateCustomField(field.id, { name: e.target.value })
                        }
                        placeholder="e.g., student_grade"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Field Label *
                      </label>
                      <Input
                        value={field.label}
                        onChange={(e) =>
                          handleUpdateCustomField(field.id, { label: e.target.value })
                        }
                        placeholder="e.g., Student Grade"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Field Type
                      </label>
                      <Select
                        value={field.type}
                        onValueChange={(value: any) =>
                          handleUpdateCustomField(field.id, { type: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CUSTOM_FIELD_TYPES.map(type => (
                            <SelectItem key={type} value={type}>
                              {type.charAt(0).toUpperCase() + type.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <label className="flex items-center gap-2 pt-6">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) =>
                          handleUpdateCustomField(field.id, { required: e.target.checked })
                        }
                        className="rounded"
                      />
                      <span className="text-sm text-gray-700">Required</span>
                    </label>
                  </div>

                  {field.type === 'select' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Options (comma-separated)
                      </label>
                      <Input
                        value={field.options?.join(', ') || ''}
                        onChange={(e) =>
                          handleUpdateCustomField(field.id, {
                            options: e.target.value.split(',').map(o => o.trim()).filter(Boolean),
                          })
                        }
                        placeholder="e.g., Grade 9, Grade 10, Grade 11"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-2 justify-end">
        <Button
          variant="outline"
          onClick={() => navigate('/settings/import-templates')}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save Template'}
        </Button>
      </div>
    </div>
  )
}

export default ImportTemplateEditor
