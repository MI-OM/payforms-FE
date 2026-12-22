import { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Upload, Download, Check, Loader2, FileText, X, ChevronRight, Search, SlidersHorizontal, CircleCheck, CircleX, Clock3, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { contactService, type ImportContactRow, type ImportValidationResult } from '@/services/contactService'
import { toast } from '@/components/ui/use-toast'

type ImportStep = 'upload' | 'mapping' | 'review' | 'complete'

export function ImportContactsPage() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [currentStep, setCurrentStep] = useState<ImportStep>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [csvRows, setCsvRows] = useState<string[][]>([])
  const [parsedRows, setParsedRows] = useState<ImportContactRow[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [validationResult, setValidationResult] = useState<ImportValidationResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [importId, setImportId] = useState<string | null>(null)
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({})
  const [recentImports, setRecentImports] = useState<Awaited<ReturnType<typeof contactService.getImports>>['data']>([])
  const [importResult, setImportResult] = useState<{ created_count: number; invite_emails?: { sent: number; failed: number; skipped: number } } | null>(null)

  const requiredFields = ['email', 'first_name', 'last_name']

  useEffect(() => {
    contactService.getImports({ page: 1, limit: 5 }).then((result) => setRecentImports(result.data || [])).catch(() => setRecentImports([]))
  }, [])

  const parseCSV = (text: string): { headers: string[]; rows: string[][] } => {
    const lines = text.split('\n').filter(line => line.trim())
    if (lines.length === 0) return { headers: [], rows: [] }
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''))
    const rows = lines.slice(1).map(line => {
      const values: string[] = []
      let current = ''
      let inQuotes = false
      
      for (const char of line) {
        if (char === '"') {
          inQuotes = !inQuotes
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim())
          current = ''
        } else {
          current += char
        }
      }
      values.push(current.trim())
      return values
    })
    
    return { headers, rows }
  }

  const handleFileSelect = useCallback((selectedFile: File) => {
    setFile(selectedFile)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const { headers, rows } = parseCSV(text)
      setHeaders(headers)
      setCsvRows(rows)
      const aliases: Record<string, string> = { firstname: 'first_name', first: 'first_name', lastname: 'last_name', surname: 'last_name', phone_number: 'phone', telephone: 'phone', mobile: 'phone', studentid: 'student_id', externalid: 'external_id' }
      const nextMapping: Record<string, string> = {}
      headers.forEach((header) => {
        const normalized = header.toLowerCase().trim().replace(/[\s-]+/g, '_')
        const field = aliases[normalized] || normalized
        nextMapping[header] = ['first_name', 'last_name', 'email', 'phone', 'gender', 'student_id', 'external_id'].includes(field) ? field : 'skip'
      })
      setFieldMapping(nextMapping)
      const mappedRows: ImportContactRow[] = rows.map(row => {
        const contact: ImportContactRow = { email: '' }
        headers.forEach((header, index) => {
          const target = nextMapping[header]
          if (target && target !== 'skip') (contact as unknown as Record<string, string | undefined>)[target] = row[index] || ''
        })
        return contact
      })
      setParsedRows(mappedRows)
      setCurrentStep('mapping')
    }
    reader.readAsText(selectedFile)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && (droppedFile.type === 'text/csv' || droppedFile.name.endsWith('.csv'))) {
      handleFileSelect(droppedFile)
    } else {
      toast({
        title: 'Invalid File',
        description: 'Please upload a CSV file',
        variant: 'destructive',
      })
    }
  }, [handleFileSelect])

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleBrowseClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      handleFileSelect(selectedFile)
    }
  }

  const handleMappingComplete = async () => {
    setLoading(true)
    try {
      const mappedRows = csvRows.map((row) => {
        const contact: ImportContactRow = { email: '' }
        headers.forEach((header, index) => {
          const target = fieldMapping[header]
          if (target && target !== 'skip') (contact as unknown as Record<string, string | undefined>)[target] = row[index] || ''
        })
        return contact
      })
      setParsedRows(mappedRows)
      const validation = await contactService.validateImport(mappedRows)
      setImportId(validation.import_id || null)
      setValidationResult(validation)
      
      setCurrentStep('review')
    } catch (err) {
      console.error('Import validation error:', err)
      toast({
        title: 'Error',
        description: 'Failed to validate import. Please check your CSV format and try again.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleImport = async () => {
    if (!importId) return
    
    setLoading(true)
    try {
      const result = await contactService.commitImport(importId)
      setImportResult(result)
      setCurrentStep('complete')
      const invites = result.invite_emails
      if (invites && invites.failed > 0) {
        toast({
          title: 'Import complete — some invite emails failed',
          description: `Imported ${result.created_count} contacts, but ${invites.failed} password setup emails could not be sent. Check your email provider settings.`,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Success',
          description: `Successfully imported ${result.created_count} contacts`,
        })
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: 'Failed to import contacts. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const downloadTemplate = () => {
    const template = 'first_name,last_name,email,phone,gender,student_id\nJohn,Doe,john@example.com,+1234567890,Male,STU001'
    const blob = new Blob([template], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'contacts_template.csv'
    document.body.appendChild(a)
    a.click()
    window.URL.revokeObjectURL(url)
    document.body.removeChild(a)
  }

  const importRows = validationResult?.rows?.length ? validationResult.rows : parsedRows
  const totalRecords = importRows.length
  const createdCount = importResult?.created_count ?? 0
  const successRate = totalRecords ? Math.min(100, (createdCount / totalRecords) * 100) : 0

  return (
    <div className="min-h-screen bg-[#f6f8fa] py-4 lg:py-6 flex flex-col">
      <div className="max-w-6xl mx-auto flex-1 w-full px-4 sm:px-6">
        {/* Header */}
        <div className="mb-8">
          <Link to="/contacts" className="inline-flex items-center gap-2 text-[#188ace] text-xs uppercase tracking-widest font-semibold mb-4 hover:underline">
            <ArrowLeft className="h-4 w-4" />
            Back to Contacts
          </Link>
          <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight text-[#191c1e] mb-2">
            {currentStep === 'complete' ? 'Import Complete' : 'Bulk Import Contacts'}
          </h1>
          <p className="text-[#45464d] text-sm max-w-2xl">
            Populate your ledger by importing contacts from a CSV file. Our system will automatically map common fields for rapid ingestion.
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-3 mb-6 overflow-x-auto pb-2 text-xs">
          <div className={`flex items-center gap-3 shrink-0 ${currentStep === 'upload' ? 'opacity-100' : 'opacity-40'}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ${currentStep !== 'upload' ? 'bg-[#009668] text-white' : 'bg-black text-white'}`}>
              {currentStep === 'mapping' || currentStep === 'review' || currentStep === 'complete' ? <Check className="h-4 w-4" /> : '1'}
            </div>
            <span className={`font-bold ${currentStep !== 'upload' ? '' : 'text-[#191c1e]'}`}>Upload CSV</span>
          </div>
          <div className="w-12 h-px bg-[#c6c6cd] opacity-30 shrink-0"></div>
          <div className={`flex items-center gap-3 shrink-0 ${currentStep === 'mapping' ? 'opacity-100' : 'opacity-40'}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ${currentStep === 'review' ? 'bg-[#009668] text-white' : 'bg-[#e6e8ea] text-[#45464d]'}`}>
              {currentStep === 'review' || currentStep === 'complete' ? <Check className="h-4 w-4" /> : '2'}
            </div>
            <span className={`font-medium ${currentStep === 'mapping' ? 'text-[#191c1e] font-bold' : ''}`}>Map Fields</span>
          </div>
          <div className="w-12 h-px bg-[#c6c6cd] opacity-30 shrink-0"></div>
          <div className={`flex items-center gap-3 shrink-0 ${currentStep === 'review' || currentStep === 'complete' ? 'opacity-100' : 'opacity-40'}`}>
            <div className={`w-6 h-6 rounded-full ${currentStep === 'complete' ? 'bg-[#009668] text-white' : 'bg-[#e6e8ea] text-[#45464d]'} flex items-center justify-center font-bold text-[10px]`}>{currentStep === 'complete' ? <Check className="h-3 w-3" /> : '3'}</div>
            <span className="font-medium">Review & Finalize</span>
          </div>
        </div>

        {/* Step Content */}
        {currentStep === 'upload' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Upload Area */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg p-0.5 text-center border border-dashed border-[#c6c6cd] hover:border-[#006398] transition-colors">
                <div
                  className="bg-[#f2f4f6] rounded-md min-h-52 p-8 lg:p-10 flex flex-col items-center justify-center transition-all"
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  <div className="w-11 h-11 bg-white shadow-sm rounded-lg flex items-center justify-center mb-3">
                    <Upload className="w-5 h-5 text-black" />
                  </div>
                  <h3 className="text-lg font-bold tracking-tight mb-1">Drag and drop your file</h3>
                  <p className="text-xs text-[#45464d] mb-4">CSV files only. Maximum file size 50MB.</p>
                  <div className="flex gap-4">
                    <Button
                      onClick={handleBrowseClick}
                      className="px-5 py-2 bg-black text-white rounded-md font-bold text-xs hover:bg-slate-800"
                    >
                      Browse Files
                    </Button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    className="hidden"
                    onChange={handleFileInputChange}
                  />
                </div>
              </div>

              <section className="mt-4 rounded-lg border border-slate-100 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between"><h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">Recent Activity</h3><Link to="/contacts/imports" className="text-[10px] font-semibold text-[#188ace] hover:underline">View All</Link></div>
                {recentImports.length ? <ul className="space-y-2">{recentImports.slice(0, 3).map((item) => <li key={item.id} className="flex items-center gap-3 rounded-md bg-[#f5f7f8] px-3 py-2"><span className="flex h-7 w-7 items-center justify-center rounded bg-emerald-100 text-emerald-700"><CircleCheck className="h-3.5 w-3.5" /></span><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-slate-800">Contact import · {item.id.slice(0, 8)}</p><p className="text-[9px] text-slate-500">{item.total_count ?? 0} records · {new Date(item.created_at).toLocaleDateString()}</p></div><span className="text-[9px] font-bold uppercase text-emerald-700">{item.status}</span></li>)}</ul> : <p className="rounded-md bg-slate-50 p-3 text-xs text-slate-500">Your completed and recent imports will appear here.</p>}
              </section>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Template Download */}
              <div className="bg-[#001d31] text-white rounded-xl p-6 lg:p-8 overflow-hidden relative group">
                <div className="relative z-10">
                  <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center mb-6">
                    <Download className="w-6 h-6 text-white" />
                  </div>
                  <h4 className="text-xl font-bold mb-2">Need a template?</h4>
                  <p className="text-white/60 text-sm mb-6">Download our pre-formatted CSV template to ensure your data maps perfectly.</p>
                  <Button
                    onClick={downloadTemplate}
                    className="w-full py-3 bg-white text-black rounded-md font-bold text-xs uppercase tracking-widest hover:bg-[#f2f4f6]"
                  >
                    Download Template
                  </Button>
                </div>
              </div>

              {/* Guidelines */}
              <div className="bg-[#f2f4f6] rounded-xl p-6 lg:p-8">
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#45464d] mb-6">Import Guidelines</h4>
                <ul className="space-y-4">
                  <li className="flex gap-3">
                    <Check className="w-4 h-4 text-[#009668] mt-0.5 shrink-0" />
                    <div className="text-sm text-[#191c1e]">First row must contain unique headers.</div>
                  </li>
                  <li className="flex gap-3">
                    <Check className="w-4 h-4 text-[#009668] mt-0.5 shrink-0" />
                    <div className="text-sm text-[#191c1e]">Emails must be in valid format.</div>
                  </li>
                  <li className="flex gap-3">
                    <Check className="w-4 h-4 text-[#009668] mt-0.5 shrink-0" />
                    <div className="text-sm text-[#191c1e]">Dates should use YYYY-MM-DD formatting.</div>
                  </li>
                  <li className="flex gap-3">
                    <Check className="w-4 h-4 text-[#009668] mt-0.5 shrink-0" />
                    <div className="text-sm text-[#191c1e]">Tags should be comma-separated.</div>
                  </li>
                </ul>
              </div>

              {/* Trust Badge */}
              <div className="flex items-center gap-3 p-4 rounded-xl bg-[#002113]/5 border border-[#002113]/10">
                <svg className="w-5 h-5 text-[#009668]" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>
                </svg>
                <span className="text-xs font-semibold text-[#009668] uppercase tracking-wider">Secure SSL Encryption</span>
              </div>
            </div>
          </div>
        )}

        {currentStep === 'mapping' && (
          <div className="bg-white rounded-xl p-6 lg:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-[#191c1e]">Field Mapping</h3>
                <p className="text-sm text-[#45464d]">We found {parsedRows.length} records. Please verify the field mappings.</p>
              </div>
              <Button variant="secondary" onClick={() => setCurrentStep('upload')}>
                Upload Different File
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-[#f2f4f6]">
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#45464d]">CSV Column</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#45464d]">Sample Data</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#45464d]">Maps To</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceef0]">
                  {headers.slice(0, 10).map((header, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm font-medium">{header}</td>
                      <td className="px-4 py-3 text-sm text-[#45464d]">{csvRows[0]?.[index] || '-'}</td>
                      <td className="px-4 py-3">
                        <select
                          className="w-full bg-[#f2f4f6] border-none rounded px-3 py-2 text-sm"
                          value={fieldMapping[header] || 'skip'}
                          onChange={(e) => setFieldMapping(prev => ({ ...prev, [header]: e.target.value }))}
                        >
                          <option value="skip">Skip</option>
                          <option value="email">Email</option>
                          <option value="first_name">First Name</option>
                          <option value="last_name">Last Name</option>
                          <option value="phone">Phone</option>
                          <option value="gender">Gender</option>
                          <option value="student_id">Student ID</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-4 mt-6 pt-6 border-t border-[#e0e3e5]">
              <Button variant="secondary" onClick={() => setCurrentStep('upload')}>
                Back
              </Button>
              <Button onClick={handleMappingComplete} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    Continue to Mapping
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {currentStep === 'review' && validationResult && (
          <section className="space-y-4">
            <header><h2 className="text-xl font-bold text-[#191c1e]">Final Data Validation</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">Please review the summary below. Resolve any issues or duplicates before proceeding with the final import.</p></header>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-white p-4 shadow-sm"><p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Total records found</p><p className="mt-2 text-3xl font-bold">{totalRecords.toLocaleString()}</p><p className="mt-1 truncate text-[9px] text-slate-500">{file?.name || 'Uploaded CSV file'}</p></div>
              <div className="rounded-lg bg-[#002719] p-4 text-white shadow-sm"><p className="text-[9px] font-bold uppercase tracking-wider text-emerald-300">Ready to import</p><p className="mt-2 text-3xl font-bold text-emerald-400">{validationResult.valid.toLocaleString()}</p><p className="mt-1 text-[9px] text-emerald-200">Validated records</p></div>
              <div className="rounded-lg border-l-2 border-red-500 bg-white p-4 shadow-sm"><p className="text-[9px] font-bold uppercase tracking-wider text-red-600">Action required</p><p className="mt-2 text-3xl font-bold">{validationResult.errors.toLocaleString()}</p><p className="mt-1 text-[9px] text-slate-600">{validationResult.duplicates} duplicate rows · {Math.max(0, validationResult.errors - validationResult.duplicates)} other errors</p></div>
            </div>
            <section className="overflow-hidden rounded-lg bg-white shadow-sm"><div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><div><h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-700">Data preview (sample)</h3><p className="mt-1 text-[9px] text-slate-500">Showing up to four parsed records</p></div><span className="inline-flex items-center gap-1 text-[9px] text-slate-400"><Search className="h-3 w-3" /> Preview</span></div><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left"><thead className="bg-slate-50 text-[8px] uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-2">Full name</th><th className="px-3 py-2">Email address</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Student ID</th><th className="px-3 py-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{importRows.slice(0, 4).map((row, index) => { const rowErrors = validationResult.error_details?.find((item) => item.row_index === index)?.errors || []; const duplicate = rowErrors.some((message) => /duplicate|already exists/i.test(message)); const rowValid = rowErrors.length === 0; return <tr key={`${row.email}-${index}`} className={rowValid ? '' : 'bg-red-50/60'}><td className="px-3 py-3 text-[10px] font-medium">{[row.first_name, row.last_name].filter(Boolean).join(' ') || row.name || 'Name missing'}</td><td className="px-3 py-3 text-[10px]">{row.email || 'Missing email'}</td><td className="px-3 py-3 text-[10px]">{row.phone || '—'}</td><td className="px-3 py-3 text-[10px]">{row.student_id || '—'}</td><td className="px-3 py-3"><span title={rowErrors.join('; ')} className={`rounded px-2 py-1 text-[8px] font-bold uppercase ${rowValid ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{rowValid ? 'Valid' : duplicate ? 'Duplicate' : 'Review'}</span></td></tr>})}</tbody></table></div><div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center text-[8px] font-bold uppercase tracking-wider text-slate-500">Previewing {Math.min(importRows.length, 4)} of {totalRecords.toLocaleString()} records</div></section>
            {validationResult.errors > 0 && <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-800"><strong>{validationResult.errors} records need attention.</strong> This import cannot proceed until validation errors are resolved. Choose a corrected CSV or adjust the column mappings.</div>}
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex gap-4"><button onClick={() => setCurrentStep('mapping')} className="text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900">← Back to mapping</button>{validationResult.errors > 0 && <button onClick={() => { setFile(null); setCurrentStep('upload') }} className="text-[10px] font-bold uppercase tracking-wider text-sky-700 hover:underline">Upload corrected CSV</button>}</div><div className="flex items-center gap-3"><span className="text-right text-[9px] text-slate-500">{validationResult.valid.toLocaleString()} contacts ready</span><Button onClick={handleImport} disabled={loading || validationResult.valid === 0 || validationResult.errors > 0} className="bg-black hover:bg-slate-800">{loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Starting import…</> : validationResult.errors > 0 ? 'Resolve validation errors' : <>Start Import <ChevronRight className="ml-2 h-4 w-4" /></>}</Button></div></div>
            <div className="mx-auto flex w-fit items-center gap-2 rounded-full bg-[#002719] px-4 py-2 text-[8px] font-bold uppercase tracking-wider text-emerald-300"><ShieldCheck className="h-3 w-3" />Encryption active · secure ledger processing</div>
          </section>
        )}

        {currentStep === 'complete' && importResult && validationResult && (
          <section className="mx-auto max-w-2xl rounded-xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5 flex items-start justify-between gap-4"><div><span className="inline-flex items-center gap-1 rounded-full bg-emerald-950 px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-emerald-300"><Check className="h-3 w-3" />Import protocol verified</span><h2 className="mt-3 text-2xl font-bold">Import Complete:</h2><p className="text-lg font-bold text-sky-600">{createdCount.toLocaleString()} Contacts Added</p></div><span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Check className="h-4 w-4" /></span></div>
            <div className="mb-5 grid grid-cols-3 gap-2"><div className="rounded bg-slate-100 p-3"><p className="text-[8px] font-bold uppercase tracking-wider text-slate-500">Total rows</p><p className="mt-1 text-xl font-bold">{totalRecords.toLocaleString()}</p></div><div className="rounded border border-slate-100 p-3"><p className="text-[8px] font-bold uppercase tracking-wider text-emerald-700">Success rate</p><p className="mt-1 text-xl font-bold text-emerald-600">{successRate.toFixed(1)}%</p></div><div className="rounded bg-red-50 p-3"><p className="text-[8px] font-bold uppercase tracking-wider text-red-600">Errors found</p><p className="mt-1 text-xl font-bold text-red-600">{validationResult.errors}</p></div></div>
            <div className="rounded-lg bg-slate-100 p-4"><p className="mb-3 text-[9px] font-bold uppercase tracking-wider text-slate-600">Validation summary</p><div className="space-y-2 text-[10px]">{validationResult.errors > 0 && <div className="flex justify-between gap-3"><span>Records requiring correction</span><strong className="text-red-600">{validationResult.errors} rows</strong></div>}{validationResult.duplicates > 0 && <div className="flex justify-between gap-3"><span>Duplicate entries</span><strong className="text-red-600">{validationResult.duplicates} rows</strong></div>}{!validationResult.errors && !validationResult.duplicates && <p className="text-emerald-700">All records passed validation.</p>}{importResult.invite_emails?.failed ? <div className="flex justify-between gap-3"><span>Contact setup email delivery failures</span><strong className="text-red-600">{importResult.invite_emails.failed}</strong></div> : null}</div>{importResult.invite_emails?.failed ? <p className="mt-3 text-[9px] text-red-700">Some contacts were imported, but setup emails could not be delivered. You can resend invitations from the contact profile.</p> : null}</div>
            <div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => navigate('/contacts')} className="bg-black hover:bg-slate-800">View Contacts <ChevronRight className="ml-2 h-3.5 w-3.5" /></Button><Button variant="secondary" onClick={() => { setCurrentStep('upload'); setFile(null); setCsvRows([]); setParsedRows([]); setHeaders([]); setValidationResult(null); setImportId(null); setImportResult(null) }}>Import Another</Button></div>
          </section>
        )}
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-[#e0e3e5] p-4 mt-auto">
        <div className="max-w-5xl mx-auto flex justify-end gap-4">
          {currentStep !== 'complete' && <Button variant="secondary" onClick={() => navigate('/contacts')}>Cancel</Button>}
        </div>
      </div>
    </div>
  )
}

export function BulkContactImportsPage() {
  const navigate = useNavigate()
  const [imports, setImports] = useState<Awaited<ReturnType<typeof contactService.getImports>>['data']>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('ALL')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    contactService.getImports({ page, limit: 10 }).then((result) => {
      setImports(result.data || [])
      setTotal(result.total || 0)
    }).catch(() => {
      setImports([])
      setTotal(0)
      toast({ title: 'Could not load imports', description: 'Please try again in a moment.', variant: 'destructive' })
    }).finally(() => setLoading(false))
  }, [page])

  const filtered = imports.filter((item) => {
    const matchesQuery = item.id.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (status === 'ALL' || item.status.toUpperCase() === status)
  })
  const successful = imports.filter((item) => item.status.toUpperCase() === 'COMPLETED').length
  const active = imports.filter((item) => ['PENDING', 'VALIDATED'].includes(item.status.toUpperCase())).length
  const rate = imports.length ? Math.round((successful / imports.length) * 1000) / 10 : 0
  const formatTime = (value: string) => new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return <main className="min-h-screen bg-[#f5f7f9] px-4 py-5 text-[#18202a] sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl">
    <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2585d4]">Data management</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Bulk Imports</h1></div><Button onClick={() => navigate('/contacts/import')} className="bg-black hover:bg-slate-800"><Upload className="mr-2 h-4 w-4" />New Import</Button></div>
    <section className="mb-4 grid gap-3 sm:grid-cols-3">{[
      { label: 'Total Imports', value: total.toLocaleString(), detail: 'All contact import jobs', icon: FileText },
      { label: 'Success Rate', value: `${rate.toFixed(1)}%`, detail: `From latest ${imports.length} imports`, icon: Check },
      { label: 'Active Imports', value: String(active).padStart(2, '0'), detail: 'Pending or ready to commit', icon: Clock3 },
    ].map((card) => <div key={card.label} className="relative overflow-hidden rounded-lg border border-slate-100 bg-white px-4 py-3 shadow-sm"><p className="text-[10px] font-medium text-slate-500">{card.label}</p><p className="mt-1 text-2xl font-bold">{card.value}</p><p className="mt-1 text-[9px] text-slate-500">{card.detail}</p><card.icon className="absolute bottom-3 right-3 h-9 w-9 text-slate-200" /></div>)}</section>
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-[#edf0f3] p-2"><label className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by import ID…" className="h-9 w-full rounded bg-white pl-9 pr-3 text-xs outline-none ring-[#188ace] focus:ring-1" /></label><label className="flex h-9 items-center gap-2 rounded bg-white px-3 text-xs text-slate-600"><SlidersHorizontal className="h-3.5 w-3.5" /><select value={status} onChange={(event) => setStatus(event.target.value)} className="bg-transparent outline-none"><option value="ALL">All statuses</option><option value="COMPLETED">Completed</option><option value="PENDING">Pending</option><option value="VALIDATED">Validated</option><option value="FAILED">Failed</option></select></label></div>
    <section className="overflow-hidden rounded-lg border border-slate-100 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead className="border-b border-slate-100 text-[9px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3 font-semibold">Import ID</th><th className="px-4 py-3 font-semibold">Organization / Staff</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Timestamp</th><th className="px-4 py-3 text-right font-semibold">Records</th></tr></thead><tbody className="divide-y divide-slate-100">{loading ? <tr><td colSpan={5} className="py-12 text-center text-sm text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading import history…</td></tr> : filtered.length ? filtered.map((item) => { const state = item.status.toUpperCase(); const stateStyle = state === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : state === 'FAILED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'; const StateIcon = state === 'FAILED' ? CircleX : CircleCheck; return <tr key={item.id} className="hover:bg-slate-50"><td className="px-4 py-3"><div className="flex items-center gap-2 text-xs font-semibold"><FileText className="h-4 w-4 text-slate-400" />Contacts_{item.id.slice(0, 8)}.csv</div><p className="ml-6 text-[9px] text-slate-400">Import job {item.id.slice(0, 8)}</p></td><td className="px-4 py-3 text-xs text-slate-600">Organization contacts<br /><span className="text-[9px] text-slate-400">Current organization</span></td><td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold ${stateStyle}`}><StateIcon className="h-3 w-3" />{state}</span></td><td className="px-4 py-3 text-[10px] text-slate-600">{formatTime(item.created_at)}</td><td className="px-4 py-3 text-right text-xs font-medium">{item.success_count ?? item.total_count ?? '—'}{item.failure_count ? <span className="text-slate-400"> / {item.total_count}</span> : null}</td></tr> }) : <tr><td colSpan={5} className="py-12 text-center text-sm text-slate-500">No imports match your filters.</td></tr>}</tbody></table></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-[10px] text-slate-500"><span>Showing {total ? (page - 1) * 10 + 1 : 0} to {Math.min(page * 10, total)} of {total} imports</span><div className="flex items-center gap-1"><button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded border px-2 py-1 disabled:opacity-40">Previous</button><span className="px-2">{page}</span><button disabled={page * 10 >= total} onClick={() => setPage((current) => current + 1)} className="rounded border px-2 py-1 disabled:opacity-40">Next</button></div></div></section>
    <footer className="mt-4 flex items-center justify-between rounded-lg bg-[#edf0f3] px-4 py-3 text-[9px] text-slate-500"><span>Import status is synced from your organization records.</span><span className="font-semibold uppercase tracking-wider text-[#188ace]">Contact import activity</span></footer>
  </div></main>
}
