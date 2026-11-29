import { FileUp, FolderPlus, Import, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useWorkspaces } from '../../hooks/useWorkspaces'
import { applyShareImport, previewShareImport } from '../../services/shareImport/shareImport'
import type { SharePreview } from '../../services/shareImport/shareImport'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { FORM_CONTROL_CLASSES } from '../../utils/formClasses'

interface Props { open: boolean; onClose: () => void; initialWorkspaceId?: string }
export function ShareImportDialog({ open, onClose, initialWorkspaceId }: Props) {
  const workspaces = useWorkspaces()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<SharePreview | null>(null)
  const [mode, setMode] = useState<'card' | 'workspace'>('card')
  const [destination, setDestination] = useState(initialWorkspaceId ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const reset = () => { setFile(null); setPreview(null); setError(''); setSuccess(''); setDestination(initialWorkspaceId ?? '') }
  const close = () => { if (!busy) { reset(); onClose() } }
  const selectFile = async (selected: File | null) => {
    setFile(selected); setPreview(null); setError(''); setSuccess('')
    if (!selected) return
    setBusy(true)
    try { const value = await previewShareImport(selected); setPreview(value); setMode(value.cards > 1 ? 'workspace' : 'card') }
    catch (e) { setError(e instanceof Error ? e.message : 'Archive invalide.') }
    finally { setBusy(false) }
  }
  const submit = async () => {
    if (!file || !preview || busy) return
    if (mode === 'card' && !destination) { setError('Choisissez un espace de destination.'); return }
    setBusy(true); setError(''); setSuccess('')
    try { const result = await applyShareImport(file, mode, destination); setSuccess(`${result.cards} carte(s), ${result.images} image(s) et ${result.relations} relation(s) importée(s).`); reset() }
    catch (e) { setError(e instanceof Error ? e.message : 'Importation impossible. Aucune donnée n’a été ajoutée.') }
    finally { setBusy(false) }
  }
  return <Dialog open={open} onClose={close} title="Importer un paquet NODUS" description="Import additif : les éléments existants ne seront jamais remplacés." dismissible={!busy} footer={<><Button variant="secondary" disabled={busy} onClick={close}>Fermer</Button><Button disabled={!file || !preview || busy || (mode === 'card' && !destination)} onClick={() => void submit()} icon={busy ? <LoaderCircle size={16} className="animate-spin"/> : <Import size={16}/>}>{busy ? 'Import…' : 'Importer'}</Button></>}>
    <div className="space-y-4">
      <label className="block text-sm font-medium">Archive (.nodus.zip)<input className={`${FORM_CONTROL_CLASSES} mt-2`} type="file" accept=".zip,application/zip" disabled={busy} onChange={(e) => void selectFile(e.target.files?.[0] ?? null)}/></label>
      {busy && !preview && <p className="text-sm text-muted">Vérification complète de l’archive…</p>}
      {preview && <div className="rounded-xl border border-line bg-subtle p-4 space-y-3"><h3 className="font-medium">Prévisualisation</h3><dl className="grid grid-cols-2 gap-2 text-sm"><dt className="text-muted">Paquet</dt><dd>{preview.name}</dd><dt className="text-muted">Cartes</dt><dd>{preview.cards}</dd><dt className="text-muted">Images</dt><dd>{preview.images}</dd><dt className="text-muted">Relations internes</dt><dd>{preview.relations}</dd><dt className="text-muted">Relations externes</dt><dd>{preview.externalRelations}</dd><dt className="text-muted">Hiérarchie externe</dt><dd>{preview.externalHierarchy}</dd></dl>
        <div className="space-y-2"><p className="text-sm font-medium">Importer comme</p><div className="flex flex-wrap gap-2"><Button variant={mode === 'card' ? 'primary' : 'secondary'} size="sm" onClick={() => setMode('card')} icon={<FileUp size={14}/>}>Cartes dans un espace</Button><Button variant={mode === 'workspace' ? 'primary' : 'secondary'} size="sm" onClick={() => setMode('workspace')} icon={<FolderPlus size={14}/>}>Nouvel espace</Button></div></div>
        {mode === 'card' ? <label className="block text-sm font-medium">Espace de destination<select className={`${FORM_CONTROL_CLASSES} mt-2`} value={destination} onChange={(e) => setDestination(e.target.value)}><option value="">Choisir…</option>{(workspaces.data ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label> : <p className="text-sm text-muted">Un nouvel espace « {preview.name} » sera créé. Il ne sera pas fusionné avec un espace existant.</p>}
        {(preview.externalRelations > 0 || preview.externalHierarchy > 0) && <p className="text-sm text-warning">Les références vers l’extérieur ({preview.externalRelations} relation(s), {preview.externalHierarchy} parent(s)) ne pourront pas être restaurées.</p>}
      </div>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}{success && <p role="status" className="text-sm text-success">{success}</p>}
    </div>
  </Dialog>
}
