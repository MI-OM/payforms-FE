import { useState, useEffect, useCallback } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, Plus, Edit, ChevronRight, UserPlus, Trash2, Loader2, ArrowLeft, Folder, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { groupService, type Group, type Contact } from '@/services/groupService'
import { toast } from '@/components/ui/use-toast'

export function ContactsGroupsManagement() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    groupService.getGroups({ limit: 100 }).then(response => {
      setGroups(response.data)
    }).catch(err => {
      console.error('Failed to load groups', err)
    }).finally(() => setLoading(false))
  }, [])

  const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-orange-500', 'bg-red-500']

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => navigate('/contacts')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div className="flex-1">
            <h1 className="text-4xl font-extrabold tracking-tighter text-gray-900 mb-2">Groups</h1>
            <p className="text-gray-500">Organize your contacts into groups.</p>
          </div>
          <Button className="flex items-center gap-2" onClick={() => navigate('/groups/new')}>
            <Plus className="h-4 w-4" />
            Create Group
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-6 mb-8">
          {groups.map((group, index) => (
            <Link key={group.id} to={`/groups/${group.id}`} className="bg-white rounded-xl p-6 border border-gray-100 hover:border-blue-200 transition-colors cursor-pointer shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className={`w-3 h-3 rounded-full ${colors[index % colors.length]}`} />
                <span className="font-bold text-gray-900">{group.contact_count ?? group.contactCount ?? 0}</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900">{group.name}</h3>
              <p className="text-sm text-gray-500">{group.contact_count ?? group.contactCount ?? 0} contacts</p>
            </Link>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-sm">
          <div className="p-6 border-b border-gray-100">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-gray-900">All Groups</h3>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input className="pl-10" placeholder="Search groups..." />
              </div>
            </div>
          </div>

          <div className="divide-y divide-gray-100">
            {groups.map((group) => (
              <div key={group.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600">
                    {(group.name || 'G').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{group.name}</p>
                    <p className="text-sm text-gray-500">{group.description || 'No description'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">{group.contact_count ?? group.contactCount ?? 0} contacts</span>
                  <Link to={`/groups/${group.id}`} className="text-gray-400 hover:text-gray-600">
                    <ChevronRight className="h-5 w-5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
  )
}

export function GroupEditorView() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<{ id: string; first_name?: string; last_name?: string; email?: string }[]>([])
  const [parentGroup, setParentGroup] = useState<Group | null>(null)
  const [allGroups, setAllGroups] = useState<Group[]>([])
  const [form, setForm] = useState({ name: '', description: '', parent_group_id: '' as string | undefined })

  const parentGroupId = searchParams.get('parent')

  useEffect(() => {
    if (!id) {
      groupService.getGroups({ limit: 100 }).then(response => {
        setAllGroups(response.data)
      }).catch(err => {
        console.error('Failed to load groups', err)
      })
    }
  }, [id])

  useEffect(() => {
    if (!id) {
      if (parentGroupId) {
        groupService.getGroup(parentGroupId).then(parent => {
          setParentGroup(parent)
          setForm(prev => ({ ...prev, parent_group_id: parentGroupId }))
        }).catch(err => {
          console.error('Failed to load parent group', err)
        })
      }
      setLoading(false)
      return
    }
    setLoading(true)
    Promise.all([
      groupService.getGroup(id),
      groupService.getGroupContacts(id, { limit: 50 })
    ]).then(([groupData, contactsData]) => {
      setGroup(groupData)
      setForm({ name: groupData.name, description: groupData.description || '', parent_group_id: groupData.parent_group_id })
      setMembers(contactsData.data)
    }).catch(err => {
      console.error('Failed to load group', err)
    }).finally(() => setLoading(false))
  }, [id, parentGroupId])

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast({ title: 'Error', description: 'Group name is required', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      if (id) {
        await groupService.updateGroup(id, { name: form.name, description: form.description })
      } else {
        const createData = {
          name: form.name,
          description: form.description,
          parent_group_id: form.parent_group_id || undefined
        }
        await groupService.createGroup(createData)
      }
      navigate(id ? (parentGroupId ? `/groups/${parentGroupId}/subgroups` : '/groups') : (form.parent_group_id ? `/groups/${form.parent_group_id}/subgroups` : '/groups'))
      toast({ title: 'Success', description: `Group ${id ? 'updated' : 'created'} successfully` })
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to save group', variant: 'destructive' })
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id || !confirm('Are you sure you want to delete this group?')) return
    try {
      await groupService.deleteGroup(id)
      navigate('/groups')
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to delete group', variant: 'destructive' })
      console.error(err)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  const isSubgroup = !id && parentGroupId

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <button onClick={() => navigate(isSubgroup && parentGroupId ? `/groups/${parentGroupId}/subgroups` : '/groups')} className="text-xs text-slate-500 hover:text-slate-900">Directory　›　Group Editor</button>
          <div><h1 className="text-3xl font-bold leading-tight tracking-tight">Group<br />Architecture</h1><p className="mt-2 text-xs leading-5 text-slate-500">Define organizational structures with hierarchical precision. Group access and nested reporting lines.</p></div>
          <div className="rounded-lg bg-slate-100 p-4"><p className="mb-3 text-[9px] font-bold uppercase tracking-widest text-slate-500">Current hierarchy</p><div className="flex items-start gap-2"><Folder className="mt-0.5 h-4 w-4 text-sky-600" /><div><p className="text-xs font-semibold">{parentGroup?.name || 'Organization groups'}</p>{form.name && <p className="mt-1 border-l border-slate-300 pl-3 text-[10px] italic text-slate-500">{form.name}</p>}</div></div></div>
          {id && <div className="space-y-2"><Button variant="secondary" className="w-full" onClick={() => navigate(`/groups/${id}/payments`)}>Payments</Button><Button variant="outline" className="w-full text-red-600" onClick={handleDelete}>Delete Group</Button></div>}
        </aside>
        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-100 bg-white px-5 py-4"><div><span className="mb-1 inline-block rounded bg-sky-50 px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-sky-700">{id ? 'Active record' : isSubgroup ? 'New subgroup' : 'New record'}</span><h2 className="text-lg font-semibold">{id ? group?.name : isSubgroup ? `Add under ${parentGroup?.name || 'parent group'}` : 'Create group'}</h2></div>{id && <span className="text-right text-[8px] uppercase tracking-wider text-slate-500">Last modified<br />{group?.created_at ? new Date(group.created_at).toLocaleDateString() : '—'}</span>}</div>

        <div className="bg-white rounded-xl p-5 sm:p-7 mb-4 shadow-sm">
          {isSubgroup && parentGroup && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                  <span className="text-sm font-bold text-blue-600">{(parentGroup.name || 'P').charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <p className="text-xs text-blue-600 font-medium uppercase">Parent Group</p>
                  <p className="font-bold text-gray-900">{parentGroup.name || 'Parent Group'}</p>
                </div>
              </div>
            </div>
          )}
          {!isSubgroup && !id && allGroups.length > 0 && (
            <div className="mb-6 space-y-2">
              <label className="text-[10px] uppercase tracking-widest text-gray-500 font-bold block">
                Parent Group (Optional)
              </label>
              <select
                className="w-full px-3 py-3 bg-slate-100 border border-transparent rounded-sm text-sm"
                value={form.parent_group_id || ''}
                onChange={(e) => setForm({ ...form, parent_group_id: e.target.value || undefined })}
              >
                <option value="">No parent - create as top-level group</option>
                {allGroups.filter(g => g.id !== id).map(group => (
                  <option key={group.id} value={group.id}>{group.name}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500">Select a parent group to create this as a subgroup</p>
            </div>
          )}
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest text-gray-500 font-bold block">
                {isSubgroup ? 'Subgroup' : 'Group'} Name
              </label>
              <Input 
                value={form.name} 
                onChange={(e) => setForm({ ...form, name: e.target.value })} 
                placeholder={isSubgroup ? "Enter subgroup name" : "Enter group name"}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest text-gray-500 font-bold block">Description</label>
              <textarea 
                className="w-full h-28 px-3 py-3 bg-slate-100 border border-transparent rounded-sm text-sm resize-y"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enter group description"
              />
            </div>
          </div>
        </div>

        {id && (
          <div className="bg-white rounded-xl p-5 sm:p-7 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900">Group Members ({members.length})</h3>
              <Button size="sm" variant="secondary" className="flex items-center gap-1" onClick={() => navigate(`/groups/${id}/contacts`)}>
                <UserPlus className="h-4 w-4" />
                Manage Members
              </Button>
            </div>
            <div className="space-y-3">
              {members.slice(0, 5).map((member) => {
                const displayName = `${member.first_name || ''} ${member.last_name || ''}`.trim() || member.email || 'Unknown'
                return (
                  <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-gray-900">{displayName}</span>
                    </div>
                  </div>
                )
              })}
              {members.length > 5 && (
                <p className="text-sm text-gray-500 text-center">...and {members.length - 5} more</p>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => navigate(isSubgroup && parentGroupId ? `/groups/${parentGroupId}/subgroups` : '/groups')}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !form.name}>
            {saving ? 'Saving...' : id ? 'Save Changes' : isSubgroup ? 'Create Subgroup' : 'Create Group'}
          </Button>
        </div>
        </div>
      </div>
  )
}

export function SubgroupManagementView() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [subgroups, setSubgroups] = useState<Group[]>([])
  const [parentGroup, setParentGroup] = useState<Group | null>(null)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    groupService.getGroups({ limit: 100 }).then(response => {
      const parent = response.data.find(g => g.id === id)
      setParentGroup(parent || null)
      setSubgroups(response.data.filter(g => g.parent_group_id === id))
    }).catch(err => {
      console.error('Failed to load subgroups', err)
    }).finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return <div className="flex min-h-64 items-center justify-center text-sm text-slate-500">Loading group hierarchy…</div>
  }

  const totalSubgroupContacts = subgroups.reduce((sum, group) => sum + (group.contact_count ?? group.contactCount ?? 0), 0)

  return (
    <main className="mx-auto max-w-6xl space-y-5 py-4 text-[#17212b]">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[9px] text-slate-500">Institutions　›　Global Ledger　›　{parentGroup?.name || 'Group'}</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{parentGroup?.name || 'Group hierarchy'}</h1><div className="mt-2 flex items-center gap-2"><span className="rounded-full bg-emerald-900 px-2.5 py-1 text-[8px] font-bold uppercase tracking-wider text-emerald-100">Institutional hub</span><span className="text-xs font-medium text-slate-600">{(parentGroup?.contact_count ?? parentGroup?.contactCount ?? totalSubgroupContacts).toLocaleString()} Active Contacts</span></div></div><Button onClick={() => navigate(`/groups/new?parent=${id}`)} className="bg-indigo-100 text-indigo-800 hover:bg-indigo-200"><Plus className="mr-2 h-4 w-4" />Add New Subgroup</Button></header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(240px,0.8fr)]">
        <section className="rounded-lg border border-slate-100 bg-white p-4 shadow-sm"><div className="mb-4 flex items-center justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Hierarchy structure</p><p className="mt-1 text-[10px] text-slate-400">{subgroups.length} direct subgroups · {totalSubgroupContacts.toLocaleString()} contacts within children</p></div><button className="text-[9px] font-semibold text-sky-700" onClick={() => navigate(`/groups/${id}`)}>Edit parent</button></div>
          <div className="space-y-2">{subgroups.map((subgroup, index) => { const count = subgroup.contact_count ?? subgroup.contactCount ?? 0; return <button key={subgroup.id} onClick={() => navigate(`/groups/${subgroup.id}/subgroups`)} className="flex w-full items-center gap-3 rounded-md bg-slate-50 px-3 py-3 text-left hover:bg-slate-100"><span className="text-slate-400">≡</span><span className="flex h-7 w-7 items-center justify-center rounded bg-white text-xs font-bold text-slate-600 shadow-sm">{index + 1}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{subgroup.name}</span><span className="text-[9px] text-slate-500">{count.toLocaleString()} contacts</span></span><span className="text-[9px] text-slate-400">›</span></button>})}{!subgroups.length && <div className="rounded border border-dashed border-slate-200 py-10 text-center"><Folder className="mx-auto mb-2 h-7 w-7 text-slate-300"/><p className="text-xs font-semibold text-slate-600">No subgroups yet</p><p className="mt-1 text-[10px] text-slate-400">Create a subgroup to build out this hierarchy.</p></div>}
            <div className="rounded-md border border-dashed border-slate-200 p-4 text-center"><Folder className="mx-auto mb-2 h-5 w-5 text-slate-300"/><p className="text-[10px] font-medium text-slate-600">Create a new root subgroup</p><p className="mb-3 text-[9px] text-slate-400">Start organizing with a top-level category</p><Button size="sm" onClick={() => navigate(`/groups/new?parent=${id}`)}><Plus className="mr-1 h-3 w-3"/>Add subgroup</Button></div>
          </div>
        </section>
        <aside className="space-y-4"><section className="rounded-lg bg-slate-100 p-4"><h2 className="mb-4 text-[9px] font-bold uppercase tracking-widest text-slate-600">Distribution overview</h2>{subgroups.length ? subgroups.slice(0, 4).map((group, index) => { const count = group.contact_count ?? group.contactCount ?? 0; const percent = totalSubgroupContacts ? Math.round(count / totalSubgroupContacts * 100) : 0; const color = ['bg-sky-600','bg-emerald-500','bg-indigo-500','bg-amber-500'][index % 4]; return <div key={group.id} className="mb-4 last:mb-0"><div className="mb-1 flex items-center justify-between"><span className={`rounded-full px-2 py-1 text-[8px] font-bold uppercase ${color} text-white`}>{group.name}</span><span className="text-[9px] font-semibold">{percent}%</span></div><div className="h-1.5 rounded-full bg-slate-200"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(percent, 2)}%` }} /></div></div>}) : <p className="text-[10px] text-slate-500">Subgroup distribution appears here once child groups are added.</p>}</section>
          <section className="rounded-lg bg-sky-600 p-4 text-white"><h2 className="text-xs font-bold">Recent Audit</h2><div className="mt-3 border-l border-white/40 pl-3"><p className="text-[10px] font-semibold">{subgroups.length ? `${subgroups.length} subgroups in this hierarchy` : 'No hierarchy changes recorded here yet'}</p><p className="mt-1 text-[8px] text-sky-100">Current organization structure</p></div><Button onClick={() => navigate('/activity')} size="sm" className="mt-4 w-full bg-white text-sky-800 hover:bg-sky-50">View full logs</Button></section>
          <section className="flex items-center gap-3 rounded-lg bg-slate-100 p-3"><ShieldCheck className="h-5 w-5 text-sky-700"/><div><p className="text-[8px] font-bold uppercase tracking-wider text-slate-600">Security protocol</p><p className="text-[9px] text-slate-500">End-to-end ledger encryption</p></div></section>
        </aside>
      </div>
    </main>
  )
}
