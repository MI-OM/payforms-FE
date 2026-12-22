import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { Download, Search, Filter, Plus, Loader2, Upload, Edit, FolderInput, Mail, Trash2, X, AlertTriangle, Send, Info, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { contactService, type Contact, type PaginatedResponse } from '@/services/contactService'
import { groupService, type Group, type GroupTreeNode } from '@/services/groupService'
import { reportService } from '@/services/reportService'
import { paymentService } from '@/services/paymentService'
import { toast } from '@/components/ui/use-toast'

interface DeleteModalState {
  isOpen: boolean
  contactId: string | null
  contactName: string
  status: 'confirm' | 'loading' | 'success' | 'error'
}

function getInitials(firstName?: string, lastName?: string): string {
  return [firstName, lastName].map(n => n?.[0] || '').join('').toUpperCase().slice(0, 2)
}

function getFullName(contact: { first_name?: string; last_name?: string }): string {
  return [contact.first_name, contact.last_name].filter(Boolean).join(' ')
}

function formatCurrency(amount: number): string {
  if (amount >= 1000000) {
    return `₦${(amount / 1000000).toFixed(1)}M`
  }
  if (amount >= 1000) {
    return `₦${(amount / 1000).toFixed(1)}k`
  }
  return `₦${amount.toFixed(2)}`
}

function cleanGroupName(name: string): string {
  if (!name) return ''
  return name
    .replace(/\\\"/g, '/')  // Replace escaped quotes with forward slash (hierarchy separator)
    .replace(/"/g, '/')     // Replace regular quotes with forward slash
    .replace(/\\/g, '')      // Remove remaining backslashes
    .replace(/\/\//g, '/')   // Remove double slashes
    .replace(/^\/|\/$/g, '') // Remove leading/trailing slashes
    .trim() || 'Unassigned'
}

interface ContactWithFinancials extends Contact {
  total_paid: number
  balance: number
  groups?: { id: string; name: string }[]
  group_hierarchy?: string[]
}

interface FinancialSummary {
  total_paid: number
  total_outstanding: number
  total_records: number
}

export function ContactsManagement() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [contacts, setContacts] = useState<ContactWithFinancials[]>([])
  const [groups, setGroups] = useState<GroupTreeNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null)
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([])
  const [relocationOpen, setRelocationOpen] = useState(false)
  const [relocationGroupId, setRelocationGroupId] = useState('')
  const [relocating, setRelocating] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '')
  const [financialSummary, setFinancialSummary] = useState<FinancialSummary | null>(null)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [groupContactCounts, setGroupContactCounts] = useState<Record<string, number>>({})
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    isOpen: false,
    contactId: null,
    contactName: '',
    status: 'confirm',
  })
  const [showFilter, setShowFilter] = useState(false)
  const [filters, setFilters] = useState({
    status: '' as '' | 'active' | 'inactive' | 'all',
    balance: '' as '' | 'has_balance' | 'no_balance' | 'all',
    group_id: '' as string,
  })
  const limit = 20
  const pageRef = useRef(1)
  const totalPagesRef = useRef(1)

  const fetchGroups = useCallback(async () => {
    try {
      const groupTree = await groupService.getGroupTree()
      setGroups(groupTree)
      
      const counts: Record<string, number> = {}
      const flattenGroupsForCount = (nodes: GroupTreeNode[]) => {
        for (const node of nodes) {
          counts[node.id] = node.contact_count ?? node.contactCount ?? 0
          if (node.children && node.children.length > 0) {
            flattenGroupsForCount(node.children)
          }
        }
      }
      flattenGroupsForCount(groupTree)
      
      for (const groupId of Object.keys(counts)) {
        try {
          const response = await contactService.getContacts({ group_id: groupId, limit: 1 })
          counts[groupId] = response.total
        } catch (err) {
          console.error(`Failed to fetch count for group ${groupId}:`, err)
        }
      }
      
      setGroupContactCounts(counts)
    } catch (err) {
      console.error('Failed to load groups:', err)
    }
  }, [])

  const fetchContacts = useCallback(async (retryCount = 0) => {
    setLoading(true)
    setError(null)
    try {
      const currentPage = pageRef.current
      const validPage = isNaN(currentPage) || currentPage < 1 ? 1 : currentPage
      
      const params: { page: number; limit: number; group_id?: string; search?: string; status?: string; balance?: string } = {
        page: validPage,
        limit,
      }
      if (selectedGroupId) {
        params.group_id = selectedGroupId
      } else if (filters.group_id) {
        params.group_id = filters.group_id
      }
      if (searchQuery) {
        params.search = searchQuery
      }
      if (filters.status && filters.status !== 'all') {
        params.status = filters.status
      }
      if (filters.balance && filters.balance !== 'all') {
        params.balance = filters.balance
      }
      const response: PaginatedResponse<Contact> = await contactService.getContacts(params)
      
      const contactsWithGroups = await Promise.all(
        response.data.map(async (contact) => {
          try {
            const [details, txnResponse] = await Promise.all([
              contactService.getContactDetails(contact.id).catch(() => null),
              paymentService.getTransactions({ contact_id: contact.id, limit: 100 }).catch(() => ({ data: [] }))
            ])
            
            let totalPaid = 0
            let balance = 0
            
            if (txnResponse.data) {
              txnResponse.data.forEach((txn: any) => {
                const amount = parseFloat(txn.amount_paid || txn.amount || 0)
                if (txn.status?.toUpperCase() === 'PAID') {
                  totalPaid += amount
                } else if (txn.status?.toUpperCase() === 'PENDING' || txn.status?.toUpperCase() === 'PARTIAL') {
                  balance += parseFloat(txn.balance_due || txn.amount || 0)
                }
              })
            }
            
            const contactGroups = details?.groups || contact.groups || []
            const contactHierarchy = details?.group_hierarchy || contact.group_hierarchy || []
            
            return { 
              ...contact, 
              groups: contactGroups, 
              group_hierarchy: contactHierarchy,
              total_paid: totalPaid,
              balance: balance
            }
          } catch {
            return { ...contact, groups: contact.groups || [], group_hierarchy: contact.group_hierarchy || [], total_paid: 0, balance: 0 }
          }
        })
      )
      
      setContacts(contactsWithGroups)
      setTotal(response.total)
      setTotalPages(response.totalPages)
      totalPagesRef.current = response.totalPages || 1
    } catch (err: any) {
      console.error('Error fetching contacts:', err)
      if (retryCount < 2) {
        console.log(`Retrying... (attempt ${retryCount + 1})`)
        await new Promise(resolve => setTimeout(resolve, 1000))
        return fetchContacts(retryCount + 1)
      }
      setError(err?.message || 'Failed to load contacts')
    } finally {
      setLoading(false)
    }
  }, [selectedGroupId, searchQuery, limit, filters])

  useEffect(() => {
    fetchGroups()
  }, [fetchGroups])

  useEffect(() => {
    if (!isNaN(page) && page >= 1) {
      pageRef.current = page
    }
  }, [page])

  useEffect(() => {
    fetchContacts()
  }, [fetchContacts])

  const fetchFinancialSummary = useCallback(async () => {
    setLoadingSummary(true)
    try {
      const summary = await reportService.getSummary()
      setFinancialSummary({
        total_paid: summary.payment_paid_total || 0,
        total_outstanding: summary.payment_pending_total || 0,
        total_records: total || 0
      })
    } catch (err) {
      console.error('Failed to load financial summary:', err)
      setFinancialSummary({
        total_paid: 0,
        total_outstanding: 0,
        total_records: total
      })
    } finally {
      setLoadingSummary(false)
    }
  }, [total])

  useEffect(() => {
    fetchFinancialSummary()
  }, [fetchFinancialSummary])

  const handleSelectAll = () => {
    if (selectedContactIds.length === contacts.length) {
      setSelectedContactIds([])
    } else {
      setSelectedContactIds(contacts.map(c => c.id))
    }
  }

  const handleSelectContact = (contactId: string) => {
    setSelectedContactIds(prev =>
      prev.includes(contactId)
        ? prev.filter(id => id !== contactId)
        : [...prev, contactId]
    )
  }

  const handleExportContacts = async () => {
    try {
      const blob = await contactService.exportContacts(selectedGroupId ? { group_id: selectedGroupId } : undefined)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'contacts.csv'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast({ title: 'Success', description: 'Contacts exported successfully' })
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to export contacts', variant: 'destructive' })
    }
  }

  const getGroupCount = (group: GroupTreeNode): number => {
    return groupContactCounts[group.id] ?? group.contact_count ?? 0
  }

  const handleDeleteClick = (contact: Contact) => {
    setDeleteModal({
      isOpen: true,
      contactId: contact.id,
      contactName: getFullName(contact),
      status: 'confirm',
    })
  }

  const handleDeleteConfirm = async () => {
    if (!deleteModal.contactId) return
    setDeleteModal(prev => ({ ...prev, status: 'loading' }))
    try {
      await contactService.deleteContact(deleteModal.contactId)
      setDeleteModal(prev => ({ ...prev, status: 'success' }))
      setTimeout(() => {
        setDeleteModal({ isOpen: false, contactId: null, contactName: '', status: 'confirm' })
        fetchContacts()
      }, 1500)
    } catch (err) {
      setDeleteModal(prev => ({ ...prev, status: 'error' }))
      setTimeout(() => {
        setDeleteModal(prev => ({ ...prev, status: 'confirm' }))
      }, 2000)
    }
  }

  const handleBulkDelete = () => {
    if (selectedContactIds.length === 0) return
    const firstContact = contacts.find(c => c.id === selectedContactIds[0])
    if (firstContact) {
      setDeleteModal({
        isOpen: true,
        contactId: selectedContactIds[0],
        contactName: `${selectedContactIds.length} contacts`,
        status: 'confirm',
      })
    }
  }

  const handleRelocate = async () => {
    if (!relocationGroupId || selectedContactIds.length === 0) return
    setRelocating(true)
    try {
      for (const contactId of selectedContactIds) {
        await contactService.assignGroups(contactId, [relocationGroupId])
      }
      toast({ title: 'Contacts relocated', description: `${selectedContactIds.length} contact${selectedContactIds.length === 1 ? '' : 's'} moved to the selected group.` })
      setRelocationOpen(false)
      setRelocationGroupId('')
      setSelectedContactIds([])
      await Promise.all([fetchContacts(), fetchGroups()])
    } catch (err) {
      console.error('Failed to relocate contacts:', err)
      toast({ title: 'Relocation failed', description: 'Some contacts could not be moved. Please review their group assignments and try again.', variant: 'destructive' })
    } finally {
      setRelocating(false)
    }
  }

  const flattenGroups = (nodes: GroupTreeNode[]): Group[] => {
    const result: Group[] = []
    const flatten = (items: GroupTreeNode[]) => {
      for (const item of items) {
        result.push(item)
        if (item.children && item.children.length > 0) {
          flatten(item.children)
        }
      }
    }
    flatten(nodes)
    return result
  }

  const allGroups = flattenGroups(groups)

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 py-3 sm:gap-4 lg:py-5">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="mb-1 text-2xl font-extrabold tracking-tight text-[#191c1e] sm:text-3xl">Contacts</h1>
          <p className="max-w-md text-sm text-[#45464d] sm:text-base">Manage your organization's members, assign groups, and track financial balances.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
          <Link to="/contacts/import" className="min-w-0">
            <Button variant="secondary" className="w-full bg-[#eceef0] px-3 font-semibold text-[#191c1e] transition-colors hover:bg-[#d8dadc] sm:w-auto sm:px-4">
              <Upload className="h-4 w-4" />
              <span className="truncate">Import</span>
            </Button>
          </Link>
          <Link to={selectedContactIds.length > 0 ? `/contacts/reminder?ids=${selectedContactIds.join(',')}` : '/contacts/reminder'} className="min-w-0">
            <Button variant="secondary" className="w-full bg-[#002113] px-3 font-semibold text-white transition-colors hover:bg-[#003d20] sm:w-auto sm:px-4">
              <Send className="h-4 w-4" />
              <span className="truncate">Reminder</span>
            </Button>
          </Link>
          <Link to={selectedGroupId || filters.group_id ? `/contacts/new?group=${selectedGroupId || filters.group_id}` : '/contacts/new'} className="col-span-2 sm:col-span-1">
            <Button className="w-full bg-black font-semibold text-white transition-opacity hover:opacity-90 sm:w-auto">
              <Plus className="h-4 w-4" />
              New Contact
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,2fr)_minmax(0,1fr)] gap-3 lg:grid-cols-12 lg:grid-rows-1 lg:gap-5">
        {/* Group and finance panels keep their own scroll areas. */}
        <div className="order-2 grid min-h-0 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3 lg:order-1 lg:col-span-3 lg:col-start-1 lg:grid-cols-1 lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-5">
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-white p-3 shadow-sm ring-1 ring-[#c6c6cd]/10 sm:p-4 lg:p-5">
            <div className="flex justify-between items-center mb-4 lg:mb-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#45464d]">Groups</h3>
              <Link to="/groups/new" className="text-[#006398] hover:bg-[#006398]/5 p-1 rounded transition-colors">
                <Plus className="h-4 w-4" />
              </Link>
            </div>
            <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 lg:space-y-2">
              <li>
                <button
                  onClick={() => { setSelectedGroupId(null); setPage(1); }}
                  className={`w-full flex justify-between items-center px-3 py-2 font-bold rounded-lg text-sm transition-colors ${
                    selectedGroupId === null
                      ? 'bg-[#006398]/5 text-[#006398]'
                      : 'text-[#45464d] hover:bg-[#f2f4f6]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#006398]"></span>
                    <span className="truncate">All Contacts</span>
                  </span>
                  <span className="bg-[#006398]/10 px-2 py-0.5 rounded text-[10px]">{total}</span>
                </button>
              </li>
              {allGroups.slice(0, 10).map((group) => (
                <li key={group.id}>
                  <button
                    onClick={() => { setSelectedGroupId(group.id); setPage(1); }}
                    className={`w-full flex justify-between items-center px-3 py-2 rounded-lg text-sm transition-colors ${
                      selectedGroupId === group.id
                        ? 'bg-[#006398]/5 text-[#006398] font-bold'
                        : 'text-[#45464d] font-medium hover:bg-[#f2f4f6]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#c6c6cd]"></span>
                      <span className="truncate">{cleanGroupName(group.name)}</span>
                    </span>
                    <span className="text-[#45464d]/50 text-[10px]">{getGroupCount(group)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Link to="/groups" className="mt-2 block w-full shrink-0 py-1 text-center text-xs font-semibold text-[#188ace] hover:underline lg:mt-4 lg:py-2">
              Manage Groups
            </Link>
          </div>

          <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain rounded-xl border border-transparent bg-[#eceef0] p-3 sm:p-4 lg:p-5">
            <h3 className="mb-3 text-[10px] font-bold uppercase tracking-wider text-[#45464d] lg:mb-4 lg:text-xs">Financial Status</h3>
            {loadingSummary ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-[#006398]" />
              </div>
            ) : (
              <div className="space-y-3 lg:space-y-4">
                <div>
                  <div className="mb-1 flex flex-col text-xs font-medium text-[#45464d] lg:flex-row lg:justify-between lg:text-sm">
                    <span>Total Paid</span>
                    <span className="text-[#191c1e] font-bold">{formatCurrency(financialSummary?.total_paid || 0)}</span>
                  </div>
                  <div className="h-1.5 bg-[#e0e3e5] rounded-full overflow-hidden">
                    <div className="h-full bg-[#009668] rounded-full" style={{ width: '75%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex flex-col text-xs font-medium text-[#45464d] lg:flex-row lg:justify-between lg:text-sm">
                    <span>Outstanding</span>
                    <span className="text-[#ba1a1a] font-bold">{formatCurrency(financialSummary?.total_outstanding || 0)}</span>
                  </div>
                  <div className="h-1.5 bg-[#e0e3e5] rounded-full overflow-hidden">
                    <div className="h-full bg-[#ba1a1a] rounded-full" style={{ width: '12%' }}></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Table - shows on top on mobile, right on desktop */}
        <div className="order-1 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-[#c6c6cd]/10 lg:order-2 lg:col-span-9 lg:col-start-4">
          <div className="flex shrink-0 flex-col gap-3 border-b border-[#eceef0] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2 bg-[#eceef0] px-3 py-1.5 rounded-md text-sm font-medium text-[#191c1e]">
                <input
                  className="rounded border-[#c6c6cd] text-[#006398] focus:ring-[#006398]"
                  type="checkbox"
                  checked={selectedContactIds.length === contacts.length && contacts.length > 0}
                  onChange={handleSelectAll}
                />
                <span>Selected: {selectedContactIds.length}</span>
              </div>
                  {selectedContactIds.length > 0 && (
                <div className="flex items-center gap-1">
                  <button onClick={() => setRelocationOpen(true)} className="p-2 hover:bg-[#f2f4f6] rounded transition-colors text-[#45464d] disabled:opacity-30" title="Relocate to group">
                    <FolderInput className="h-5 w-5" />
                  </button>
                  <Link to={`/contacts/reminder?ids=${selectedContactIds.join(',')}`}>
                    <button className="p-2 hover:bg-[#f2f4f6] rounded transition-colors text-[#45464d] disabled:opacity-30" title="Send Email">
                      <Mail className="h-5 w-5" />
                    </button>
                  </Link>
                  <button 
                    className="p-2 hover:bg-[#f2f4f6] rounded transition-colors text-[#ba1a1a] disabled:opacity-30" 
                    title="Delete"
                    onClick={handleBulkDelete}
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="relative min-w-[9rem] flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#45464d]" />
                <Input
                  className="w-full rounded-md border-none bg-[#f2f4f6] pl-10 text-sm sm:w-48"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                />
              </div>
              <div className="relative">
                <button 
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded transition-colors ${showFilter ? 'bg-[#f2f4f6] text-[#006398]' : 'text-[#45464d] hover:bg-[#f2f4f6]'}`}
                  onClick={() => setShowFilter(!showFilter)}
                >
                  <Filter className="h-4 w-4" />
                  Filter
                  {(filters.status || filters.balance || filters.group_id) && (
                    <span className="w-2 h-2 bg-[#006398] rounded-full"></span>
                  )}
                </button>
                {showFilter && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 p-4 z-50">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                        <select
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                          value={filters.status}
                          onChange={(e) => setFilters({ ...filters, status: e.target.value as '' | 'active' | 'inactive' | 'all' })}
                        >
                          <option value="">All</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Balance</label>
                        <select
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                          value={filters.balance}
                          onChange={(e) => setFilters({ ...filters, balance: e.target.value as '' | 'has_balance' | 'no_balance' | 'all' })}
                        >
                          <option value="">All</option>
                          <option value="has_balance">Has Balance</option>
                          <option value="no_balance">No Balance</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Group</label>
                        <select
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                          value={filters.group_id}
                          onChange={(e) => setFilters({ ...filters, group_id: e.target.value })}
                        >
                          <option value="">All Groups</option>
                          {allGroups.map(group => (
                            <option key={group.id} value={group.id}>
                              {cleanGroupName(group.name)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <button
                          className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
                          onClick={() => {
                            setFilters({ status: '', balance: '', group_id: '' })
                            setPage(1)
                          }}
                        >
                          Clear
                        </button>
                        <button
                          className="flex-1 px-3 py-2 text-sm font-medium text-white bg-[#006398] rounded hover:bg-[#005078]"
                          onClick={() => {
                            setShowFilter(false)
                            setPage(1)
                          }}
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <button
                onClick={handleExportContacts}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-[#45464d] hover:bg-[#f2f4f6] rounded transition-colors"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
            </div>
          </div>

          {loading && (
            <div className="flex min-h-0 flex-1 items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-[#006398]" />
            </div>
          )}

          {error && <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-center text-[#ba1a1a]">{error}</div>}

          {!loading && !error && contacts.length === 0 && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6 text-center text-[#45464d]">
              No contacts found. Add your first contact to get started.
            </div>
          )}

          {!loading && !error && contacts.length > 0 && (
            <>
              <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
                <table className="w-full min-w-[34rem] border-collapse text-left">
                  <thead className="sticky top-0 z-10 hidden bg-white md:table-header-group">
                    <tr className="bg-[#f2f4f6]/50">
                      <th className="px-4 lg:px-6 py-3 lg:py-4 text-xs font-bold uppercase tracking-wider text-[#45464d] w-10">
                        <input
                          className="rounded border-[#c6c6cd] text-[#006398] focus:ring-[#006398]"
                          type="checkbox"
                          checked={selectedContactIds.length === contacts.length}
                          onChange={handleSelectAll}
                        />
                      </th>
                      <th className="px-4 lg:px-6 py-3 lg:py-4 text-xs font-bold uppercase tracking-wider text-[#45464d]">Name</th>
                      <th className="px-4 lg:px-6 py-3 lg:py-4 text-xs font-bold uppercase tracking-wider text-[#45464d]">Group</th>
                      <th className="px-4 lg:px-6 py-3 lg:py-4 text-xs font-bold uppercase tracking-wider text-[#45464d] text-right hidden lg:table-cell">Total Paid</th>
                      <th className="px-4 lg:px-6 py-3 lg:py-4 text-xs font-bold uppercase tracking-wider text-[#45464d] text-right hidden lg:table-cell">Balance</th>
                      <th className="px-4 lg:px-6 py-3 lg:py-4 text-xs font-bold uppercase tracking-wider text-[#45464d] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eceef0]">
                    {contacts.map((contact) => (
                      <tr key={contact.id} className="hover:bg-[#f2f4f6] transition-colors group">
                        <td className="px-4 lg:px-6 py-3 lg:py-4">
                          <input
                            className="rounded border-[#c6c6cd] text-[#006398] focus:ring-[#006398]"
                            type="checkbox"
                            checked={selectedContactIds.includes(contact.id)}
                            onChange={() => handleSelectContact(contact.id)}
                          />
                        </td>
                        <td className="px-4 lg:px-6 py-3 lg:py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#cce5ff] text-[#001d31] font-bold text-xs flex items-center justify-center shrink-0">
                              {getInitials(contact.first_name, contact.last_name)}
                            </div>
                            <div className="min-w-0">
                              <Link to={`/contacts/${contact.id}`} className="block truncate text-sm font-bold text-[#191c1e] hover:text-[#006398] hover:underline">{getFullName(contact)}</Link>
                              <div className="text-xs text-[#45464d] truncate">{contact.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 lg:px-6 py-3 lg:py-4">
                          {contact.group_hierarchy && contact.group_hierarchy.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {contact.group_hierarchy.slice(0, 2).map((path, idx) => (
                                <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[#dae2fd] text-[#3f465c]">
                                  {cleanGroupName(path)}
                                </span>
                              ))}
                              {contact.group_hierarchy.length > 2 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                                  +{contact.group_hierarchy.length - 2}
                                </span>
                              )}
                            </div>
                          ) : contact.groups && contact.groups.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {contact.groups.slice(0, 2).map((group, idx) => (
                                <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[#dae2fd] text-[#3f465c]">
                                  {group.name}
                                </span>
                              ))}
                              {contact.groups.length > 2 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                                  +{contact.groups.length - 2}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="px-4 lg:px-6 py-3 lg:py-4 text-sm font-medium text-right text-[#191c1e] hidden lg:table-cell">{formatCurrency(contact.total_paid)}</td>
                        <td className="px-4 lg:px-6 py-3 lg:py-4 text-sm font-bold text-right text-[#ba1a1a] hidden lg:table-cell">{formatCurrency(contact.balance)}</td>
                        <td className="px-4 lg:px-6 py-3 lg:py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={`/contacts/${contact.id}`}
                              className="rounded p-2 text-[#45464d] transition-colors hover:bg-[#f2f4f6]"
                              title="View contact profile"
                            >
                              <span className="text-xs font-semibold">View</span>
                            </Link>
                            <Link
                              to={`/contacts/${contact.id}/edit`}
                              className="p-2 hover:bg-[#f2f4f6] rounded transition-colors text-[#45464d]"
                              title="Edit contact"
                            >
                              <Edit className="h-4 w-4 lg:h-5 lg:w-5" />
                            </Link>
                            <button
                              onClick={() => handleDeleteClick(contact)}
                              className="p-2 hover:bg-[#f2f4f6] rounded transition-colors text-[#ba1a1a]"
                            >
                              <Trash2 className="h-4 w-4 lg:h-5 lg:w-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex shrink-0 flex-col items-center justify-between gap-3 border-t border-[#eceef0] p-3 sm:flex-row sm:gap-4 sm:p-4 lg:p-5">
                <span className="text-xs font-medium text-[#45464d]">
                  Showing {total === 0 ? 0 : ((page - 1) * limit) + 1} to {Math.min(page * limit, total)} of {total.toLocaleString()}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, (isNaN(p) ? 1 : p) - 1))}
                    disabled={page <= 1 || loading}
                    className="px-3 py-1.5 text-xs font-bold ring-1 ring-[#c6c6cd]/15 rounded-md hover:bg-[#f2f4f6] transition-colors disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => {
                      const currentTotal = isNaN(totalPages) || totalPages < 1 ? 1 : totalPages
                      const currentPage = isNaN(page) || page < 1 ? 1 : page
                      setPage(Math.min(currentTotal, currentPage + 1))
                    }}
                    disabled={page >= totalPages || loading}
                    className="px-3 py-1.5 text-xs font-bold ring-1 ring-[#c6c6cd]/15 rounded-md hover:bg-[#f2f4f6] transition-colors disabled:opacity-50"
                  >
                    {loading ? 'Loading...' : 'Next'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {relocationOpen && (() => {
        const firstContact = contacts.find(contact => contact.id === selectedContactIds[0])
        const currentGroup = firstContact?.groups?.map(group => group.name).join(', ') || 'Unassigned'
        const availableGroups = flattenGroups(groups)
        return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="relocate-title">
          <div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="relocate-title" className="text-xl font-bold tracking-tight text-slate-900">Relocate Entity</h2><p className="mt-1 text-xs text-slate-500">Select a new organizational container for this record.</p></div><button type="button" onClick={() => setRelocationOpen(false)} aria-label="Close relocation dialog" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button></div>
            <div className="mb-5 flex items-center justify-between gap-3 rounded-md bg-slate-100 p-3"><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">Current contact{selectedContactIds.length === 1 ? '' : 's'}</p><p className="mt-1 truncate text-sm font-semibold text-slate-900">{selectedContactIds.length === 1 ? firstContact ? getFullName(firstContact) : 'Selected contact' : `${selectedContactIds.length} selected contacts`}</p>{selectedContactIds.length === 1 && firstContact && <p className="truncate text-xs text-slate-500">{firstContact.email}</p>}</div><div className="shrink-0 text-right"><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">Current group</p><p className="mt-1 max-w-40 truncate text-xs font-semibold text-slate-700">{currentGroup}</p></div></div>
            <label htmlFor="relocation-destination" className="mb-2 block text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">Destination group</label>
            <div className="relative"><select id="relocation-destination" value={relocationGroupId} onChange={event => setRelocationGroupId(event.target.value)} className="h-11 w-full appearance-none rounded-md border border-slate-200 bg-white px-3 pr-10 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"><option value="">Select an organizational group…</option>{availableGroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" /></div>
            <div className="mt-4 flex gap-2 rounded-md bg-indigo-50 p-3 text-xs leading-5 text-slate-600"><Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" /><p>Moving this contact will update its group assignment and associated ledger access.</p></div>
            <div className="mt-5 flex items-center gap-3"><Button type="button" onClick={handleRelocate} disabled={!relocationGroupId || relocating} className="flex-1 bg-black hover:bg-slate-800">{relocating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Moving…</> : <>Confirm Move <span className="ml-2">→</span></>}</Button><Button type="button" variant="ghost" onClick={() => setRelocationOpen(false)} disabled={relocating}>Cancel</Button></div>
          </div>
        </div>
      })()}

      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md mx-4 overflow-hidden">
            {deleteModal.status === 'confirm' && (
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-[#ffdad6] text-[#ba1a1a] rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trash2 className="h-8 w-8" />
                </div>
                <h3 className="text-2xl font-extrabold tracking-tighter mb-2 text-[#191c1e]">Delete Contact?</h3>
                <p className="text-[#45464d] text-sm leading-relaxed mb-8">
                  Are you sure you want to delete <span className="font-bold text-[#191c1e]">{deleteModal.contactName}</span>? This action cannot be undone.
                </p>
                <div className="space-y-3">
                  <Button 
                    className="w-full bg-[#ba1a1a] text-white hover:bg-[#93000a]"
                    onClick={handleDeleteConfirm}
                  >
                    Delete Contact
                  </Button>
                  <Button 
                    variant="secondary" 
                    className="w-full"
                    onClick={() => setDeleteModal({ isOpen: false, contactId: null, contactName: '', status: 'confirm' })}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {deleteModal.status === 'loading' && (
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-[#eceef0] rounded-full flex items-center justify-center mx-auto mb-6">
                  <Loader2 className="h-8 w-8 animate-spin text-[#006398]" />
                </div>
                <h3 className="text-xl font-extrabold mb-2 text-[#191c1e]">Deleting...</h3>
                <p className="text-[#45464d] text-sm">Please wait while we delete the contact.</p>
              </div>
            )}
            {deleteModal.status === 'success' && (
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-[#dcf0e7] text-[#009668] rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-2xl font-extrabold tracking-tighter mb-2 text-[#191c1e]">Contact Deleted</h3>
                <p className="text-[#45464d] text-sm leading-relaxed mb-8">
                  {deleteModal.contactName} has been successfully removed.
                </p>
                <Button 
                  className="w-full"
                  onClick={() => setDeleteModal({ isOpen: false, contactId: null, contactName: '', status: 'confirm' })}
                >
                  Done
                </Button>
              </div>
            )}
            {deleteModal.status === 'error' && (
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-[#ffdad6] text-[#ba1a1a] rounded-full flex items-center justify-center mx-auto mb-6">
                  <AlertTriangle className="h-8 w-8" />
                </div>
                <h3 className="text-2xl font-extrabold tracking-tighter mb-2 text-[#191c1e]">Deletion Failed</h3>
                <p className="text-[#45464d] text-sm leading-relaxed mb-8">
                  There was an error deleting this contact. Please try again.
                </p>
                <div className="space-y-3">
                  <Button 
                    className="w-full"
                    onClick={handleDeleteConfirm}
                  >
                    Try Again
                  </Button>
                  <Button 
                    variant="secondary" 
                    className="w-full"
                    onClick={() => setDeleteModal({ isOpen: false, contactId: null, contactName: '', status: 'confirm' })}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
