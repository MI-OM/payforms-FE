'use client'

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Edit2,
  Trash2,
  Copy,
  Check,
  X,
  AlertCircle,
  Settings,
  ChevronRight,
  Loader,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { importTemplateService, type ImportTemplate } from '@/services/importTemplateService'

export function ImportTemplateManagement() {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<ImportTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    loadTemplates()
  }, [])

  const loadTemplates = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await importTemplateService.listTemplates()
      setTemplates(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load templates')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTemplate = () => {
    navigate('/settings/import-templates/new')
  }

  const handleEditTemplate = (templateId: string) => {
    navigate(`/settings/import-templates/${templateId}/edit`)
  }

  const handleDeleteTemplate = async (templateId: string) => {
    try {
      setDeleting(true)
      setError(null)
      await importTemplateService.deleteTemplate(templateId)
      setTemplates(templates.filter(t => t.id !== templateId))
      setShowDeleteConfirm(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete template')
    } finally {
      setDeleting(false)
    }
  }

  const handleSetAsDefault = async (templateId: string) => {
    try {
      setError(null)
      await importTemplateService.setAsDefault(templateId)
      setTemplates(templates.map(t => ({
        ...t,
        is_default: t.id === templateId,
      })))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set default template')
    }
  }

  const handleCopyTemplate = async (templateId: string) => {
    const template = templates.find(t => t.id === templateId)
    if (!template) return

    try {
      const newTemplate = await importTemplateService.createTemplate({
        name: `${template.name} (Copy)`,
        description: template.description ?? undefined,
        fields_config: template.fields_config,
        custom_fields: template.custom_fields,
      })
      setTemplates([...templates, newTemplate])
      setCopied(templateId)
      setTimeout(() => setCopied(null), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to copy template')
    }
  }

  const filteredTemplates = templates.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.description?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Import Templates</h1>
          <p className="text-gray-600 mt-1">
            Manage custom fields and configurations for contact imports
          </p>
        </div>
        <Button onClick={handleCreateTemplate} size="lg">
          <Plus className="h-4 w-4 mr-2" />
          Create Template
        </Button>
      </div>

      {/* Alerts */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-blue-900">About Import Templates</h3>
              <p className="text-sm text-blue-700 mt-1">
                Templates define which columns are required, optional, or hidden when importing contacts.
                Create custom templates to match your organization's needs with support for custom fields
                (text, email, phone, number, select, and date types).
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search */}
      {templates.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search templates..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      )}

      {/* Templates List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader className="h-8 w-8 text-gray-400 animate-spin" />
        </div>
      ) : filteredTemplates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Settings className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <h3 className="font-semibold text-gray-900">No Templates Found</h3>
            <p className="text-sm text-gray-600 mt-1">
              {templates.length === 0
                ? 'Create your first import template to get started'
                : 'No templates match your search'}
            </p>
            {templates.length === 0 && (
              <Button onClick={handleCreateTemplate} className="mt-4">
                <Plus className="h-4 w-4 mr-2" />
                Create Template
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredTemplates.map((template) => (
            <Card key={template.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold text-gray-900 text-lg">
                        {template.name}
                      </h3>
                      {template.is_default && (
                        <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                          Default
                        </Badge>
                      )}
                    </div>
                    {template.description && (
                      <p className="text-sm text-gray-600 mb-3">
                        {template.description}
                      </p>
                    )}

                    {/* Field Summary */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Standard Fields: </span>
                        <span className="font-semibold text-gray-900">
                          {Object.keys(template.fields_config).length}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-600">Custom Fields: </span>
                        <span className="font-semibold text-gray-900">
                          {template.custom_fields?.length || 0}
                        </span>
                      </div>
                    </div>

                    {/* Custom Fields Preview */}
                    {template.custom_fields && template.custom_fields.length > 0 && (
                      <div className="mt-3">
                        <p className="text-xs font-semibold text-gray-700 mb-2">Custom Fields:</p>
                        <div className="flex flex-wrap gap-2">
                          {template.custom_fields.map((field) => (
                            <Badge key={field.id} variant="outline" className="text-xs">
                              {field.name}
                              {field.required && <span className="text-red-500 ml-1">*</span>}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Metadata */}
                    <p className="text-xs text-gray-500 mt-3">
                      Created {new Date(template.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    {!template.is_default && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSetAsDefault(template.id)}
                        title="Set as default"
                      >
                        <Check className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopyTemplate(template.id)}
                      title="Duplicate template"
                    >
                      {copied === template.id ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEditTemplate(template.id)}
                      title="Edit template"
                    >
                      <Edit2 className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowDeleteConfirm(template.id)}
                      title="Delete template"
                      disabled={template.is_default}
                    >
                      <Trash2 className="h-4 w-4 text-gray-400 hover:text-red-600" />
                    </Button>

                    {/* Delete Confirmation */}
                    {showDeleteConfirm === template.id && (
                      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
                        <Card className="w-full max-w-sm">
                          <CardHeader>
                            <CardTitle>Delete Template?</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <p className="text-sm text-gray-600">
                              Are you sure you want to delete "{template.name}"?
                              This action cannot be undone.
                            </p>
                            <div className="flex gap-2 justify-end">
                              <Button
                                variant="outline"
                                onClick={() => setShowDeleteConfirm(null)}
                                disabled={deleting}
                              >
                                Cancel
                              </Button>
                              <Button
                                variant="destructive"
                                onClick={() => handleDeleteTemplate(template.id)}
                                disabled={deleting}
                              >
                                {deleting ? 'Deleting...' : 'Delete'}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default ImportTemplateManagement
