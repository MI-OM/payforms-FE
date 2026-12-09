import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Plus,
  Send,
  Ban,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  CreditCard,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from '@/components/ui/use-toast'
import { groupService, type Group } from '@/services/groupService'
import { formService, type Form } from '@/services/formService'
import {
  groupPaymentService,
  type GroupPaymentBatchListItem,
  type GroupPaymentBatchDetail,
  type CreateBatchDTO,
  type BatchPaymentItem,
} from '@/services/groupPaymentService'
import { formatCurrency, formatDate } from '@/lib/formatters'

interface GroupContactOption {
  id: string
  first_name?: string
  middle_name?: string
  last_name?: string
  email?: string
}

const STATUS_COLORS: Record<string, string> = {
  PAID: 'bg-green-100 text-green-800',
  PARTIAL: 'bg-amber-100 text-amber-800',
  PENDING: 'bg-blue-100 text-blue-800',
  FAILED: 'bg-red-100 text-red-800',
}

export function GroupPaymentsPage() {
  const { id: groupId } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [group, setGroup] = useState<Group | null>(null)
  const [batches, setBatches] = useState<GroupPaymentBatchListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Create-batch form state
  const [showCreate, setShowCreate] = useState(false)
  const [forms, setForms] = useState<Form[]>([])
  const [contacts, setContacts] = useState<GroupContactOption[]>([])
  const [creating, setCreating] = useState(false)
  const [formId, setFormId] = useState('')
  const [mode, setMode] = useState<'PER_CONTACT' | 'LUMP_SUM'>('PER_CONTACT')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [includeSubgroups, setIncludeSubgroups] = useState(true)
  const [payerContactId, setPayerContactId] = useState('')
  const [payerEmail, setPayerEmail] = useState('')

  // Detail / actions state
  const [expandedBatch, setExpandedBatch] = useState<string | null>(null)
  const [batchDetail, setBatchDetail] = useState<Record<string, GroupPaymentBatchDetail>>({})
  const [detailLoading, setDetailLoading] = useState<string | null>(null)
  const [notifying, setNotifying] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [copiedRef, setCopiedRef] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!groupId) return
    try {
      setLoading(true)
      setError(null)
      const [groupData, batchesData] = await Promise.all([
        groupService.getGroup(groupId),
        groupPaymentService.listBatchesForGroup(groupId, { limit: 50 }),
      ])
      setGroup(groupData)
      setBatches(batchesData.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payment batches')
    } finally {
      setLoading(false)
    }
  }, [groupId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openCreateForm = async () => {
    setShowCreate(true)
    try {
      const [formsData, contactsData] = await Promise.all([
        formService.getForms({ limit: 100 }),
        groupService.getGroupContacts(groupId!, { limit: 200 }),
      ])
      setForms(formsData.data.filter((f) => f.is_active))
      setContacts(contactsData.data as unknown as GroupContactOption[])
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to load forms',
        variant: 'destructive',
      })
    }
  }

  const selectedForm = forms.find((f) => f.id === formId)

  const handleCreate = async () => {
    if (!groupId || !formId) {
      toast({ title: 'Error', description: 'Select a form', variant: 'destructive' })
      return
    }
    if (mode === 'LUMP_SUM' && !payerContactId && !payerEmail.trim()) {
      toast({
        title: 'Error',
        description: 'Lump-sum payments need a payer contact or email',
        variant: 'destructive',
      })
      return
    }

    const dto: CreateBatchDTO = {
      form_id: formId,
      mode,
      include_subgroups: includeSubgroups,
      ...(amount.trim() ? { amount: Number(amount) } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(dueDate ? { due_date: new Date(dueDate).toISOString() } : {}),
      ...(mode === 'LUMP_SUM'
        ? {
            ...(payerContactId ? { payer_contact_id: payerContactId } : {}),
            ...(payerEmail.trim() ? { payer_email: payerEmail.trim() } : {}),
          }
        : {}),
    }

    try {
      setCreating(true)
      const result = await groupPaymentService.createBatch(groupId, dto)
      toast({
        title: 'Batch created',
        description: `${result.summary.item_count} payment${result.summary.item_count === 1 ? '' : 's'} created${result.summary.skipped_count ? `, ${result.summary.skipped_count} skipped (already open)` : ''}`,
      })
      setShowCreate(false)
      setFormId('')
      setAmount('')
      setNote('')
      setDueDate('')
      setPayerContactId('')
      setPayerEmail('')
      setExpandedBatch(result.batch.id)
      setBatchDetail((prev) => ({ ...prev, [result.batch.id]: result.batch }))
      await loadData()
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to create batch',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const toggleBatch = async (batchId: string) => {
    if (expandedBatch === batchId) {
      setExpandedBatch(null)
      return
    }
    setExpandedBatch(batchId)
    if (!batchDetail[batchId]) {
      try {
        setDetailLoading(batchId)
        const detail = await groupPaymentService.getBatch(batchId)
        setBatchDetail((prev) => ({ ...prev, [batchId]: detail }))
      } catch (err) {
        toast({
          title: 'Error',
          description: err instanceof Error ? err.message : 'Failed to load batch',
          variant: 'destructive',
        })
      } finally {
        setDetailLoading(null)
      }
    }
  }

  const handleNotify = async (batchId: string) => {
    try {
      setNotifying(batchId)
      const result = await groupPaymentService.notifyBatch(batchId)
      toast({
        title: 'Payment requests sent',
        description: `${result.sent} emailed${result.skipped_no_email ? `, ${result.skipped_no_email} skipped (no email)` : ''}${result.failed ? `, ${result.failed} failed` : ''}`,
      })
      if (result.errors.length) {
        console.warn('Notify errors:', result.errors)
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to send payment requests',
        variant: 'destructive',
      })
    } finally {
      setNotifying(null)
    }
  }

  const handleCancel = async (batch: GroupPaymentBatchListItem) => {
    if (!confirm(`Cancel this batch? ${batch.progress.pending} unpaid payment(s) will be revoked. Already-paid payments are not affected.`)) {
      return
    }
    try {
      setCancelling(batch.id)
      await groupPaymentService.cancelBatch(batch.id)
      toast({ title: 'Batch cancelled' })
      await loadData()
      if (expandedBatch === batch.id) {
        const detail = await groupPaymentService.getBatch(batch.id)
        setBatchDetail((prev) => ({ ...prev, [batch.id]: detail }))
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to cancel batch',
        variant: 'destructive',
      })
    } finally {
      setCancelling(null)
    }
  }

  const copyPayUrl = async (item: BatchPaymentItem) => {
    try {
      await navigator.clipboard.writeText(item.pay_url)
      setCopiedRef(item.payment_id)
      setTimeout(() => setCopiedRef(null), 2000)
    } catch {
      toast({ title: 'Error', description: 'Failed to copy link', variant: 'destructive' })
    }
  }

  const openPayUrl = (item: BatchPaymentItem) => {
    window.open(item.pay_url, '_blank', 'noopener,noreferrer')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(`/groups/${groupId}`)} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to group
        </Button>
        <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(`/groups/${groupId}`)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tighter text-gray-900">
              Group Payments
            </h1>
            <p className="text-gray-500">{group?.name ?? 'Collect payments from this group'}</p>
          </div>
        </div>
        <Button onClick={showCreate ? () => setShowCreate(false) : openCreateForm}>
          <Plus className="h-4 w-4 mr-2" />
          {showCreate ? 'Close' : 'New Payment Batch'}
        </Button>
      </div>

      {/* Create batch form */}
      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>New Payment Batch</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-600">Form *</label>
                <Select value={formId} onValueChange={setFormId}>
                  <SelectTrigger><SelectValue placeholder="Select a payment form" /></SelectTrigger>
                  <SelectContent>
                    {forms.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.title} ({f.payment_type === 'FIXED' ? formatCurrency(f.amount ?? 0) : 'variable'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-600">Collection mode</label>
                <div className="flex gap-4 pt-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      checked={mode === 'PER_CONTACT'}
                      onChange={() => setMode('PER_CONTACT')}
                    />
                    Per contact (each pays their own)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      checked={mode === 'LUMP_SUM'}
                      onChange={() => setMode('LUMP_SUM')}
                    />
                    Lump sum (one payer covers all)
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-600">
                  Amount {mode === 'LUMP_SUM' ? '(total)' : '(per contact)'}
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={selectedForm?.amount ? `Default: ${formatCurrency(selectedForm.amount)}` : 'Required for variable forms'}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-600">Due date (optional)</label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600">Note (optional)</label>
              <Input
                placeholder="e.g. Term 1 fees — pay by Friday"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {mode === 'PER_CONTACT' && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={includeSubgroups}
                  onCheckedChange={(checked) => setIncludeSubgroups(Boolean(checked))}
                />
                Include contacts in subgroups
              </label>
            )}

            {mode === 'LUMP_SUM' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-600">Payer contact (optional)</label>
                  <Select value={payerContactId} onValueChange={setPayerContactId}>
                    <SelectTrigger><SelectValue placeholder="Select a contact" /></SelectTrigger>
                    <SelectContent>
                      {contacts.map((c) => {
                        const name = [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Contact'
                        return <SelectItem key={c.id} value={c.id}>{name}</SelectItem>
                      })}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-600">Or payer email</label>
                  <Input
                    type="email"
                    placeholder="payer@example.com"
                    value={payerEmail}
                    onChange={(e) => setPayerEmail(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowCreate(false)} disabled={creating}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={creating || !formId}>
                {creating ? 'Creating...' : 'Create Batch'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batches list */}
      {batches.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CreditCard className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <h3 className="font-semibold text-gray-900">No payment batches yet</h3>
            <p className="text-sm text-gray-600 mt-1">
              Create a batch to collect payments from everyone in this group at once.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {batches.map((batch) => {
            const isOpen = batch.status === 'OPEN'
            const detail = batchDetail[batch.id]
            const isExpanded = expandedBatch === batch.id
            const progress = batch.progress

            return (
              <Card key={batch.id}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-gray-900">
                          {batch.form?.title ?? 'Payment form'}
                        </h3>
                        <Badge variant="outline">{batch.mode === 'LUMP_SUM' ? 'Lump sum' : 'Per contact'}</Badge>
                        <Badge className={isOpen ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}>
                          {isOpen ? 'Open' : 'Cancelled'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {formatDate(batch.created_at)}
                        {batch.due_date ? ` · due ${formatDate(batch.due_date)}` : ''}
                        {batch.note ? ` · ${batch.note}` : ''}
                      </p>
                      <div className="mt-2 flex items-center gap-4 text-sm">
                        <span className="text-gray-600">
                          {progress.paid}/{progress.total} paid
                          {progress.partial ? ` · ${progress.partial} partial` : ''}
                          {progress.pending ? ` · ${progress.pending} pending` : ''}
                          {progress.failed ? ` · ${progress.failed} failed` : ''}
                        </span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(progress.collected)} / {formatCurrency(progress.expected)}
                        </span>
                      </div>
                      {progress.total > 0 && (
                        <div className="mt-2 h-2 w-full max-w-md rounded-full bg-gray-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-green-600 transition-all"
                            style={{ width: `${Math.round((progress.collected / Math.max(progress.expected, 1)) * 100)}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="outline" size="sm" onClick={() => toggleBatch(batch.id)}>
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        <span className="ml-1">Details</span>
                      </Button>
                      {isOpen && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleNotify(batch.id)}
                            disabled={notifying === batch.id}
                          >
                            <Send className="h-4 w-4 mr-1" />
                            {notifying === batch.id ? 'Sending...' : 'Email links'}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCancel(batch)}
                            disabled={cancelling === batch.id}
                          >
                            <Ban className="h-4 w-4 mr-1 text-red-500" />
                            {cancelling === batch.id ? 'Cancelling...' : 'Cancel'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="mt-4 border-t pt-4">
                      {detailLoading === batch.id || !detail ? (
                        <div className="flex justify-center py-6">
                          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b text-left text-xs text-gray-500 uppercase">
                                <th className="py-2 pr-4">Contact</th>
                                <th className="py-2 pr-4">Amount</th>
                                <th className="py-2 pr-4">Status</th>
                                <th className="py-2 pr-4">Reference</th>
                                <th className="py-2 text-right">Pay link</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detail.items.map((item) => (
                                <tr key={item.payment_id} className="border-b last:border-0">
                                  <td className="py-2 pr-4">
                                    <div className="font-medium text-gray-900">
                                      {item.contact_name ?? (batch.mode === 'LUMP_SUM' ? 'Payer' : '—')}
                                    </div>
                                    {item.contact_email && (
                                      <div className="text-xs text-gray-500">{item.contact_email}</div>
                                    )}
                                  </td>
                                  <td className="py-2 pr-4">
                                    {formatCurrency(item.amount)}
                                    {item.amount_paid > 0 && item.status === 'PARTIAL' && (
                                      <div className="text-xs text-gray-500">
                                        paid {formatCurrency(item.amount_paid)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2 pr-4">
                                    <span className={`text-xs px-2 py-1 rounded-full ${STATUS_COLORS[item.status] ?? 'bg-gray-100 text-gray-700'}`}>
                                      {item.status}
                                    </span>
                                  </td>
                                  <td className="py-2 pr-4 font-mono text-xs text-gray-600">
                                    {item.reference}
                                  </td>
                                  <td className="py-2 text-right">
                                    <div className="flex items-center justify-end gap-1">
                                      <Button variant="ghost" size="sm" onClick={() => copyPayUrl(item)} title="Copy pay link">
                                        {copiedRef === item.payment_id ? (
                                          <Check className="h-4 w-4 text-green-500" />
                                        ) : (
                                          <Copy className="h-4 w-4" />
                                        )}
                                      </Button>
                                      <Button variant="ghost" size="sm" onClick={() => openPayUrl(item)} title="Open pay link">
                                        <ExternalLink className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default GroupPaymentsPage
