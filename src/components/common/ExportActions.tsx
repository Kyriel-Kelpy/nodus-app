import { FileArchive, FileText, Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from './Button'
import { exportCardPdf, exportSharePackage, exportWorkspacePdf } from '../../services/shareExport/shareExport'

interface ExportActionsProps {
  cardId?: string
  workspaceId?: string
}

export function ExportActions({ cardId, workspaceId }: ExportActionsProps) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  //const isCard = Boolean(cardId)
  const run = async (kind: 'pdf' | 'package') => {
    if (busy) return
    setBusy(true); setNotice('')
    try {
      if (kind === 'pdf') {
        if (cardId) await exportCardPdf(cardId)
        else if (workspaceId) await exportWorkspacePdf(workspaceId)
      } else {
        const result = await exportSharePackage(cardId, workspaceId)
        if (result.externalRelations || result.externalHierarchy) setNotice(`${result.externalRelations} relation(s) et ${result.externalHierarchy} référence(s) hiérarchique(s) vers l’extérieur ne sont pas incluses.`)
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Export impossible.')
    } finally { setBusy(false) }
  }
  return <div className="flex flex-wrap items-center gap-2">
    <Button variant="secondary" size="sm" disabled={busy} icon={<FileText size={14} aria-hidden="true" />} onClick={() => void run('pdf')}>Export PDF</Button>
    <Button variant="secondary" size="sm" disabled={busy} icon={<FileArchive size={14} aria-hidden="true" />} onClick={() => void run('package')}>Archive NODUS</Button>
    {notice && <p role="status" className="basis-full text-xs text-muted">{notice}</p>}
    {busy && <span className="text-xs text-muted"><Download size={12} className="inline"/> Préparation de l’export…</span>}
  </div>
}
