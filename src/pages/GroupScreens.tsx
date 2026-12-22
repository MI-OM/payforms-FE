import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ChevronRight, ChevronDown, Plus, Search, Users, X, Check, Folder, FolderOpen, UserPlus, UserMinus, Loader2, RefreshCw, Send, DollarSign, Edit2, Trash2, Download, ShieldCheck, Activity, MoreVertical, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { groupService, type GroupTreeNode } from '@/services/groupService'
import { contactService } from '@/services/contactService'
import { auditService, type AuditLog } from '@/services/auditService'
import { toast } from '@/components/ui/use-toast'

interface GroupNode {
  id: string
  name: string
  contactCount: number
  children?: GroupNode[]
  expanded?: boolean
  description?: string
  created_at?: string
}

interface LocalContact {
  id: string
  name?: string
  first_name?: string
  last_name?: string
  email: string
  phone?: string
  selected: boolean
}

export function GroupTreeView() {
  const navigate = useNavigate()
  const [tree, setTree] = useState<GroupTreeNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [selectedGroup, setSelectedGroup] = useState<GroupNode | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [totalContacts, setTotalContacts] = useState(0)
  const [totalGroups, setTotalGroups] = useState(0)
  const [page, setPage] = useState(1)
  const [recentAudit, setRecentAudit] = useState<AuditLog[]>([])

  const fetchTree = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Fetch both group tree and contacts in parallel
      const [data, contactsResponse, auditResponse] = await Promise.all([
        groupService.getGroupTree(),
        contactService.getContacts({ limit: 1 }),
        auditService.getAuditLogs({ limit: 5 }).catch(() => ({ data: [] }))
      ])
      setRecentAudit((auditResponse.data || []).filter((item) => (item.entity_type || item.entity || '').toLowerCase().includes('group')).slice(0, 2))
      
      // Clean the tree data - fix escaped quotes in names and ensure proper hierarchy
      const cleanTree = (nodes: GroupTreeNode[]): GroupTreeNode[] => {
        return nodes.map(node => ({
          ...node,
          name: (node.name || 'Unnamed')
            .replace(/^["\\]+|["\\]+$/g, '') // Remove leading/trailing quotes and backslashes
            .replace(/\\"/g, '"')              // Unescape quotes
            .trim(),
          contact_count: node.contact_count ?? 0,
          children: node.children ? cleanTree(node.children) : []
        }))
      }
      
      const cleanedData = cleanTree(data)
      setTree(cleanedData)
      const rootIds = new Set(cleanedData.map(g => g.id))
      setExpanded(rootIds)
      
      // Count total groups
      const countGroups = (nodes: GroupTreeNode[]): number => {
        return nodes.reduce((acc, node) => {
          return acc + 1 + (node.children ? countGroups(node.children) : 0)
        }, 0)
      }
      
      const totalGroups = countGroups(cleanedData)
      const totalContacts = contactsResponse.total // Use true total from /contacts endpoint
      
      setTotalGroups(totalGroups)
      setTotalContacts(totalContacts)
    } catch (err) {
      setError('Failed to load groups')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTree()
  }, [fetchTree])

  const toggleExpand = (nodeId: string) => {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(nodeId)) {
        next.delete(nodeId)
      } else {
        next.add(nodeId)
      }
      return next
    })
  }

  const flattenTree = (nodes: GroupTreeNode[]): GroupNode[] => {
    return nodes.map(node => ({
      id: node.id,
      name: node.name,
      description: node.description,
      created_at: node.created_at,
      contactCount: node.contact_count || 0,
      children: node.children ? flattenTree(node.children) : undefined,
    }))
  }

  const filterTree = (nodes: GroupNode[], query: string): GroupNode[] => {
    if (!query) return nodes
    const lowerQuery = query.toLowerCase()
    return nodes.reduce((acc: GroupNode[], node) => {
      const matches = node.name.toLowerCase().includes(lowerQuery)
      const filteredChildren = node.children ? filterTree(node.children, query) : undefined
      if (matches || (filteredChildren && filteredChildren.length > 0)) {
        acc.push({
          ...node,
          children: filteredChildren,
        })
      }
      return acc
    }, [])
  }

  const renderNode = (node: GroupNode, level: number = 0) => {
    const hasChildren = node.children && node.children.length > 0
    const isExpanded = expanded.has(node.id)
    const paddingLeft = level * 24 + 12

    return (
      <div key={node.id}>
        <div 
          className={`flex items-center gap-2 py-2 px-3 hover:bg-gray-50 cursor-pointer rounded-lg group transition-colors ${
            selectedGroup?.id === node.id ? 'bg-blue-50 border-l-2 border-blue-500' : ''
          }`}
          style={{ paddingLeft }}
          onClick={() => setSelectedGroup(node)}
        >
          {hasChildren ? (
            <button 
              onClick={(e) => { e.stopPropagation(); toggleExpand(node.id) }}
              className="p-1 hover:bg-gray-200 rounded"
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4 text-gray-500" />
              ) : (
                <ChevronRight className="h-4 w-4 text-gray-500" />
              )}
            </button>
          ) : (
            <span className="w-6" />
          )}
          <Folder className={`h-5 w-5 ${isExpanded && hasChildren ? 'text-blue-500' : 'text-gray-400'}`} />
          <span className="flex-1 font-medium text-gray-900 truncate">{node.name}</span>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{node.contactCount}</span>
          <div className="opacity-0 group-hover:opacity-100 flex gap-1">
            <button 
              onClick={(e) => { e.stopPropagation(); navigate(`/groups/${node.id}`) }}
              className="p-1.5 hover:bg-gray-200 rounded text-gray-500"
              title="Edit group"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </button>
            {hasChildren && (
              <button 
                onClick={(e) => { e.stopPropagation(); navigate(`/groups/${node.id}/subgroups`) }}
                className="p-1.5 hover:bg-gray-200 rounded text-gray-500"
                title="Manage subgroups"
              >
                <Users className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {hasChildren && isExpanded && (
          <div>
            {node.children!.map(child => renderNode(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  const flattenedTree = flattenTree(tree)
  const filteredTree = filterTree(flattenedTree, searchQuery)
  const allNodes = (() => {
    const result: GroupNode[] = []
    const visit = (nodes: GroupNode[]) => nodes.forEach((node) => { result.push(node); if (node.children?.length) visit(node.children) })
    visit(filteredTree)
    return result
  })()
  const pageSize = 10
  const visibleNodes = allNodes.slice((page - 1) * pageSize, page * pageSize)

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return <main className="mx-auto max-w-7xl space-y-5 py-4 text-[#17212b] sm:py-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Contacts　›　Groups</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Groups Management</h1><p className="mt-1 max-w-xl text-xs text-slate-500">Centralized ledger of institutional structures. Manage departmental hierarchies and access groups with precision.</p></div><div className="flex gap-2"><Button variant="secondary" size="sm" onClick={() => navigate('/contacts/export')}><Download className="mr-2 h-3.5 w-3.5" />Export CSV</Button><Button size="sm" className="bg-black hover:bg-slate-800" onClick={() => navigate('/groups/new')}><Plus className="mr-2 h-3.5 w-3.5" />Create New Group</Button></div></header>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
    <section className="grid gap-3 md:grid-cols-[112px_112px_minmax(240px,1fr)]"><div className="rounded-lg border border-slate-100 bg-white px-4 py-3 shadow-sm"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">Total Groups</p><p className="mt-1 text-2xl font-bold">{totalGroups}</p></div><div className="rounded-lg border border-slate-100 bg-white px-4 py-3 shadow-sm"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">Active Contacts</p><p className="mt-1 text-2xl font-bold">{totalContacts.toLocaleString()}</p></div><div className="flex items-center gap-2 rounded-lg border border-slate-100 bg-white p-3 shadow-sm"><div className="relative min-w-0 flex-1"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><Input className="h-9 border-0 bg-slate-50 pl-8 text-xs" placeholder="Search groups by name or institution…" value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); setPage(1) }} /></div><button type="button" className="rounded-md bg-slate-100 p-2 text-slate-500" aria-label="Group filters"><Filter className="h-4 w-4" /></button></div></section>
    <section className="overflow-hidden rounded-lg border border-slate-100 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left"><thead className="bg-slate-50 text-[9px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Group Name</th><th className="px-4 py-3">Description</th><th className="px-4 py-3 text-right">Contacts</th><th className="px-4 py-3">Created Date</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{visibleNodes.length ? visibleNodes.map((node, index) => <tr key={node.id} className="hover:bg-slate-50"><td className="px-4 py-3"><button type="button" onClick={() => navigate(`/groups/${node.id}`)} className="flex items-center gap-3 text-left"><span className={`flex h-8 w-8 items-center justify-center rounded text-[10px] font-bold ${['bg-sky-100 text-sky-800','bg-indigo-100 text-indigo-800','bg-emerald-100 text-emerald-800','bg-amber-100 text-amber-800'][index % 4]}`}>{node.name.slice(0, 2).toUpperCase()}</span><span><span className="block text-xs font-semibold">{node.name}</span><span className="block text-[8px] uppercase tracking-wider text-slate-400">{node.children?.length ? 'Parent group' : 'Contact group'}</span></span></button></td><td className="max-w-[220px] truncate px-4 py-3 text-[10px] text-slate-500">{node.description || '—'}</td><td className="px-4 py-3 text-right text-xs font-semibold">{node.contactCount.toLocaleString()}</td><td className="px-4 py-3 text-[10px] text-slate-600">{node.created_at ? new Date(node.created_at).toLocaleDateString() : '—'}</td><td className="px-4 py-3 text-right"><div className="inline-flex items-center gap-1"><button onClick={() => navigate(`/groups/${node.id}/contacts`)} title="Manage contacts" className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Users className="h-3.5 w-3.5" /></button><button onClick={() => navigate(`/groups/${node.id}`)} title="Edit group" className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Edit2 className="h-3.5 w-3.5" /></button><button onClick={() => navigate(`/groups/new?parent=${node.id}`)} title="Add subgroup" className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><MoreVertical className="h-3.5 w-3.5" /></button></div></td></tr>) : <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-500">{searchQuery ? 'No groups match your search.' : 'No groups yet. Create your first group to begin building a hierarchy.'}</td></tr>}</tbody></table></div><div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-[9px] text-slate-500"><span>Showing {allNodes.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, allNodes.length)} of {allNodes.length} groups</span><div className="flex items-center gap-1"><button disabled={page === 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded px-2 py-1 disabled:opacity-30">‹</button><span className="rounded bg-black px-2 py-1 text-white">{page}</span><button disabled={page * pageSize >= allNodes.length} onClick={() => setPage((value) => value + 1)} className="rounded px-2 py-1 disabled:opacity-30">›</button></div></div></section>
    <section className="grid gap-4 lg:grid-cols-[150px_1fr]"><button onClick={() => navigate('/activity')} className="rounded-lg bg-sky-600 p-4 text-left text-white"><ShieldCheck className="mb-3 h-6 w-6 text-sky-200" /><span className="block text-sm font-bold">Security Auditing</span><span className="mt-1 block text-[9px] leading-4 text-sky-100">View group structure changes and institutional access modifications.</span><span className="mt-3 block text-[9px] font-bold uppercase tracking-wider">Open Audit Logs →</span></button><div className="rounded-lg border border-slate-100 bg-white p-4 shadow-sm"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-semibold">Recent Hierarchy Updates</h3><button onClick={fetchTree} className="rounded-full bg-emerald-50 px-2 py-1 text-[8px] font-bold uppercase text-emerald-700">Live view</button></div><div className="space-y-3">{recentAudit.map((item) => <div key={item.id} className="flex items-start gap-2 text-[10px]"><Activity className="mt-0.5 h-3 w-3 text-sky-600" /><p><strong>{item.actor?.name || item.user?.name || item.user_email || 'System'}</strong> {item.action?.toLowerCase() || 'updated'} {item.entity_label || item.entity_details?.label || 'a group'}<span className="block text-[8px] uppercase text-slate-400">{item.created_at || item.timestamp ? new Date(item.created_at || item.timestamp!).toLocaleString() : 'Recent activity'}</span></p></div>)}{!recentAudit.length && <p className="text-[10px] text-slate-500">No recent group changes have been recorded.</p>}</div></div></section>
  </main>
}

export function GroupContactsManagement() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [contacts, setContacts] = useState<LocalContact[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [isAddMode, setIsAddMode] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [groupName, setGroupName] = useState('Group')
  const [showAllContacts, setShowAllContacts] = useState(false)
  const [allContacts, setAllContacts] = useState<LocalContact[]>([])

  const fetchGroupContacts = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [group, contactsData] = await Promise.all([
        groupService.getGroup(id),
        groupService.getGroupContacts(id, { limit: 500 })
      ])
      setGroupName(group.name)
      setContacts(contactsData.data.map(c => ({ ...c, selected: false })))
    } catch (err) {
      console.error('Failed to load group contacts', err)
    } finally {
      setLoading(false)
    }
  }, [id])

  const fetchAllContacts = useCallback(async () => {
    try {
      const response = await contactService.getContacts({ limit: 500 })
      setAllContacts(response.data.map(c => ({ 
        id: c.id, 
        name: `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email, 
        email: c.email,
        phone: c.phone,
        selected: false 
      })))
    } catch (err) {
      console.error('Failed to load all contacts', err)
    }
  }, [])

  useEffect(() => {
    fetchGroupContacts()
  }, [fetchGroupContacts])

  useEffect(() => {
    if (showAllContacts && allContacts.length === 0) {
      fetchAllContacts()
    }
  }, [showAllContacts, fetchAllContacts])

  const toggleContact = (contactId: string, contactList: LocalContact[], setContacts: React.Dispatch<React.SetStateAction<LocalContact[]>>) => {
    setContacts(contactList.map(c => 
      c.id === contactId ? { ...c, selected: !c.selected } : c
    ))
  }

  const handleRemoveSelected = async () => {
    if (!id) return
    const selectedIds = contacts.filter(c => c.selected).map(c => c.id)
    try {
      await groupService.removeContactsFromGroup(id, selectedIds)
      setContacts(contacts.filter(c => !c.selected))
      toast({ title: 'Success', description: `Removed ${selectedIds.length} contact(s)` })
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to remove contacts', variant: 'destructive' })
      console.error(err)
    }
  }

  const handleAddContacts = async () => {
    if (!id) return
    const selectedToAdd = allContacts.filter(c => c.selected)
    if (selectedToAdd.length === 0) {
      toast({ title: 'Error', description: 'Please select contacts to add', variant: 'destructive' })
      return
    }
    setIsSaving(true)
    try {
      await groupService.addContactsToGroup(id, selectedToAdd.map(c => c.id))
      toast({ title: 'Success', description: `Added ${selectedToAdd.length} contact(s) to group` })
      setAllContacts(allContacts.map(c => ({ ...c, selected: false })))
      setShowAllContacts(false)
      fetchGroupContacts()
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add contacts', variant: 'destructive' })
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  const filteredGroupContacts = contacts.filter(c => {
    const name = c.name || c.first_name || ''
    const email = c.email || ''
    return name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.toLowerCase().includes(searchQuery.toLowerCase())
  })

  const filteredAllContacts = allContacts.filter(c => {
    const name = c.name || c.first_name || ''
    const email = c.email || ''
    return !contacts.some(gc => gc.id === c.id) &&
      (name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.toLowerCase().includes(searchQuery.toLowerCase()))
  })

  const selectedGroupCount = contacts.filter(c => c.selected).length
  const selectedAddCount = allContacts.filter(c => c.selected).length

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="py-6 space-y-6">
      <div className="flex items-center gap-4">
        <button 
          onClick={() => navigate('/groups')} 
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{groupName}</h1>
          <p className="text-sm text-gray-500">{contacts.length} contacts in this group</p>
        </div>
        <div className="flex gap-2">
          {!showAllContacts ? (
            <Button variant="secondary" onClick={() => setShowAllContacts(true)}>
              <UserPlus className="h-4 w-4 mr-2" />
              Add Contacts
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => { setShowAllContacts(false); setAllContacts([]); }}>
                Cancel
              </Button>
              <Button onClick={handleAddContacts} disabled={isSaving || selectedAddCount === 0}>
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Add {selectedAddCount > 0 ? `(${selectedAddCount})` : ''}
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      {showAllContacts ? (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input 
                placeholder="Search contacts to add..." 
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-[500px] overflow-y-auto">
            {filteredAllContacts.length > 0 ? (
              filteredAllContacts.map(contact => (
                <div 
                  key={contact.id}
                  className="flex items-center gap-4 p-4 hover:bg-gray-50 cursor-pointer border-b border-gray-50"
                  onClick={() => toggleContact(contact.id, allContacts, setAllContacts)}
                >
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                    contact.selected 
                      ? 'bg-blue-500 border-blue-500' 
                      : 'border-gray-300'
                  }`}>
                    {contact.selected && <Check className="h-3 w-3 text-white" />}
                  </div>
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-blue-600 font-bold text-sm">
                      {(contact.name || contact.first_name || '').split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </span>
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{contact.name || contact.first_name || 'Unknown'}</p>
                    <p className="text-sm text-gray-500">{contact.email}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center">
                <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No contacts available to add</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input 
                placeholder="Search contacts..." 
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
            {filteredGroupContacts.map(contact => {
              const displayName = contact.name || contact.first_name || 'Unknown'
              const displayEmail = contact.email || ''
              return (
              <div 
                key={contact.id}
                className="flex items-center gap-4 p-4 hover:bg-gray-50"
              >
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 font-bold text-sm">
                    {displayName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{displayName}</p>
                  <p className="text-sm text-gray-500">{displayEmail}</p>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-red-500 hover:text-red-600 hover:bg-red-50"
                  onClick={() => {
                    setContacts(contacts.map(c => c.id === contact.id ? { ...c, selected: true } : c))
                  }}
                >
                  <UserMinus className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => navigate(`/contacts/${contact.id}`)}>
                  View
                </Button>
              </div>
              )
            })}
          </div>

          {filteredGroupContacts.length === 0 && (
            <div className="p-8 text-center">
              <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No contacts in this group</p>
              <Button 
                variant="secondary" 
                className="mt-4"
                onClick={() => setShowAllContacts(true)}
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Add Contacts
              </Button>
            </div>
          )}
        </div>
      )}

      {contacts.some(c => c.selected) && (
        <div className="fixed bottom-6 right-6 bg-white rounded-xl shadow-lg p-4 flex items-center gap-4 border border-gray-200">
          <span className="text-sm text-gray-600">
            {selectedGroupCount} contact{selectedGroupCount > 1 ? 's' : ''} selected
          </span>
          <Button variant="destructive" size="sm" onClick={handleRemoveSelected}>
            <UserMinus className="h-4 w-4 mr-2" />
            Remove Selected
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setContacts(contacts.map(c => ({ ...c, selected: false })))}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}
