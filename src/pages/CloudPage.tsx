import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Cloud, Download, HardDrive, LogOut, RefreshCw, Shield, Trash2, Upload } from 'lucide-react'
import { PageHeader } from '../components/common/PageHeader'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingState } from '../components/common/LoadingState'
import { createBackup, prepareRestore, applyRestore } from '../services/backup'
import type { PreparedRestore } from '../services/backup'
import { supabase, cloudConfigured, CLOUD_MAX_BACKUPS } from '../services/cloud/supabase'
import { getUsername, signIn, signOut, signUp } from '../services/cloud/auth'
import { deleteCloudBackup, downloadCloudBackup, listCloudBackups, uploadCloudBackup } from '../services/cloud/backupService'
import type { CloudBackup } from '../services/cloud/backupService'
import { downloadBlob } from '../utils/downloadBlob'
import { formatDateTime } from '../utils/formatDate'
import { formatFileSize } from '../utils/formatFileSize'

function AuthPanel({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'signup') await signUp(username, password)
      else await signIn(username, password)
      onAuthenticated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-raised text-gold"><Cloud size={21} /></span>
        <div><h2 className="font-display text-xl text-ink">NODUS Cloud</h2><p className="text-sm text-muted">Votre coffre de sauvegardes en ligne</p></div>
      </div>
      <div className="mb-5 grid grid-cols-2 rounded-lg bg-raised p-1">
        <button type="button"
        className={`rounded-md px-3 py-2 text-sm ${mode === 'login' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}
        onClick={() => { setMode('login'); setError(null) }}>Connexion</button>
        <button type="button" className={`rounded-md px-3 py-2 text-sm ${mode === 'signup' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}
          onClick={() => { setMode('signup'); setError(null) }}>Créer un compte</button>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm text-muted">Nom d’utilisateur
          <input autoComplete="username" required minLength={3} maxLength={24} value={username} onChange={e => setUsername(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-ink outline-none focus:border-gold" placeholder="ex. michel_01" />
        </label>
        <label className="block text-sm text-muted">Mot de passe
          <input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} type="password" value={password} onChange={e => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-ink outline-none focus:border-gold" placeholder="8 caractères minimum" />
        </label>
        {error && <p role="alert" className="rounded-lg bg-tone-rose/10 p-3 text-sm text-tone-rose">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full" icon={<Cloud size={16} />}>{busy ? 'Veuillez patienter…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}</Button>
      </form>
      <p className="mt-4 text-xs leading-relaxed text-faint">Le nom d’utilisateur est unique. Aucun email personnel n’est demandé. La récupération de compte n’est pas disponible pour cette première version.</p>
    </section>
  )
}

export default function CloudPage() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine)
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    return () => { window.removeEventListener('online', updateOnline); window.removeEventListener('offline', updateOnline) }
  }, [])
  const offlineNotice = !isOnline ? <div role="status" className="mb-4 rounded-xl border border-tone-sky/40 bg-tone-sky/10 p-3 text-sm text-ink">Vous êtes hors ligne. Vos données locales NODUS restent accessibles ; le coffre Cloud nécessite une connexion Internet.</div> : null
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoading, setSessionLoading] = useState(Boolean(supabase))
  const [records, setRecords] = useState<CloudBackup[]>([])
  const recordsRequestRef = useRef(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CloudBackup | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<CloudBackup | null>(null)
  const [prepared, setPrepared] = useState<PreparedRestore | null>(null)
  const [restoreAck, setRestoreAck] = useState(false)
  const [restoreBusy, setRestoreBusy] = useState(false)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setSessionLoading(false)
    })
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setSessionLoading(false) }).catch(() => setSessionLoading(false))
    return () => listener.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const requestId = ++recordsRequestRef.current
    setLoading(true); setError(null)
    try {
      const nextRecords = await listCloudBackups()
      if (requestId === recordsRequestRef.current) setRecords(nextRecords)
    } catch (e) {
      if (requestId === recordsRequestRef.current) setError(e instanceof Error ? e.message : 'Chargement des sauvegardes impossible.')
    } finally {
      if (requestId === recordsRequestRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!session || !isOnline) {
      recordsRequestRef.current += 1
      return
    }

    const requestId = ++recordsRequestRef.current
    async function loadRecords() {
      await Promise.resolve()
      if (requestId !== recordsRequestRef.current) return
      setLoading(true)
      setError(null)
      try {
        const nextRecords = await listCloudBackups()
        if (requestId === recordsRequestRef.current) setRecords(nextRecords)
      } catch (e) {
        if (requestId === recordsRequestRef.current) setError(e instanceof Error ? e.message : 'Chargement des sauvegardes impossible.')
      } finally {
        if (requestId === recordsRequestRef.current) setLoading(false)
      }
    }

    void loadRecords()
    return () => {
      if (requestId === recordsRequestRef.current) recordsRequestRef.current += 1
    }
  }, [session, isOnline])

  async function upload() {
    setBusyId('upload'); setError(null); setNotice(null)
    try {
      const backup = await createBackup()
      const saved = await uploadCloudBackup(backup.blob, backup.fileName, backup.manifest.counts)
      setNotice(`Sauvegarde envoyée : ${saved.file_name}`)
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Envoi échoué.') }
    finally { setBusyId(null) }
  }

  async function download(record: CloudBackup) {
    setBusyId(record.id); setError(null)
    try { const blob = await downloadCloudBackup(record); downloadBlob(blob, record.file_name); setNotice(`Téléchargement lancé : ${record.file_name}`) }
    catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement échoué.') }
    finally { setBusyId(null) }
  }

  async function analyzeRestore(record: CloudBackup) {
    setBusyId(record.id); setError(null); setRestoreError(null); setRestoreTarget(record); setPrepared(null); setRestoreAck(false)
    try { const blob = await downloadCloudBackup(record); const result = await prepareRestore(blob); setPrepared(result) }
    catch (e) { setRestoreError(e instanceof Error ? e.message : 'Archive impossible à analyser.') }
    finally { setBusyId(null) }
  }

  async function restore() {
    if (!prepared || !restoreAck) return
    setRestoreBusy(true); setRestoreError(null)
    try { const report = await applyRestore(prepared); const warningTotal = report.warnings.length + report.archiveWarnings.length; setNotice(`Restauration terminée. Les données locales ont été remplacées.${warningTotal ? ` ${warningTotal} avertissement(s) à consulter dans l’archive.` : ''}`); setRestoreTarget(null); setPrepared(null); setRestoreAck(false) }
    catch (e) { setRestoreError(e instanceof Error ? e.message : 'Restauration échouée.') }
    finally { setRestoreBusy(false) }
  }

  async function remove() {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id); setError(null)
    try { await deleteCloudBackup(deleteTarget); setNotice('Sauvegarde supprimée du coffre.'); setDeleteTarget(null); await refresh() }
    catch (e) { setError(e instanceof Error ? e.message : 'Suppression échouée.') }
    finally { setBusyId(null) }
  }

  async function logout() {
    setError(null)
    try { await signOut() } catch (e) { setError(e instanceof Error ? e.message : 'Déconnexion impossible.') }
  }

  if (!cloudConfigured) return <><PageHeader title="NODUS Cloud" description="Coffre de sauvegardes en ligne." /><div role="alert" className="rounded-xl border border-tone-rose/40 bg-tone-rose/10 p-4 text-sm text-tone-rose">Supabase n’est pas configuré. Définissez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans votre fichier d’environnement, puis redémarrez Vite.</div></>
  if (sessionLoading) return <>{offlineNotice}<LoadingState label="Vérification de la session…" /></>
  if (!session) return <>{offlineNotice}<PageHeader title="NODUS Cloud" description="Conservez vos archives ZIP en ligne, sans synchroniser vos données locales." /><AuthPanel onAuthenticated={() => {}} /></>

  return (
    <>
      {offlineNotice}
      <PageHeader title="NODUS Cloud" description="Un coffre privé pour conserver et récupérer vos sauvegardes ZIP." actions={<Button variant="secondary" icon={<LogOut size={16} />} onClick={() => void logout()}>Déconnexion</Button>} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
        <div><p className="font-medium text-ink">Connecté : {getUsername(session.user)}</p><p className="text-xs text-muted">Archives conservées : {records.length} / {CLOUD_MAX_BACKUPS}</p></div>
        <Button variant="secondary" size="sm" icon={<RefreshCw size={15} />} onClick={() => void refresh()} disabled={loading || !isOnline}>Actualiser</Button>
      </div>
      <div className="mb-6 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-start gap-3"><Shield size={19} className="mt-0.5 shrink-0 text-gold" /><div className="min-w-0"><h2 className="font-medium text-ink">Coffre privé</h2><p className="mt-1 text-sm leading-relaxed text-muted">Les données continuent d’être stockées localement. Le cloud ne reçoit que les archives ZIP que vous choisissez d’envoyer. Limite : 5 archives, 100 Mo par fichier. Aucune suppression automatique.</p></div></div>
        <Button className="mt-4" icon={<Upload size={16} />} disabled={busyId !== null || records.length >= CLOUD_MAX_BACKUPS || !isOnline} onClick={() => void upload()}>{busyId === 'upload' ? 'Création et envoi…' : 'Créer et envoyer une sauvegarde'}</Button>
        {records.length >= CLOUD_MAX_BACKUPS && <p className="mt-2 text-sm text-muted">Le coffre est plein. Supprimez manuellement une archive avant d’en ajouter une.</p>}
      </div>
      {notice && <p role="status" className="mb-4 rounded-lg border border-tone-sage/40 bg-tone-sage/10 p-3 text-sm text-ink">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-lg border border-tone-rose/40 bg-tone-rose/10 p-3 text-sm text-tone-rose">{error}</p>}
      {loading && isOnline ? <LoadingState label="Chargement du coffre…" /> : records.length === 0 ? <EmptyState icon={HardDrive} title="Aucune sauvegarde cloud" description="Créez une archive depuis vos données locales pour la conserver ici." /> :
        <div className="space-y-3">
          {records.map(record => <article key={record.id} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0"><h3 className="break-all font-medium text-ink">{record.file_name}</h3><p className="mt-1 text-sm text-muted">{formatDateTime(record.created_at)} · {formatFileSize(record.size_bytes)}</p><p className="mt-2 text-xs text-muted">{record.counts?.workspaces ?? '—'} espaces · {record.counts?.cards ?? '—'} cartes · {record.counts?.relations ?? '—'} relations · {record.counts?.images ?? '—'} images</p></div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" icon={<Download size={15} />} disabled={busyId !== null || !isOnline} onClick={() => void download(record)}>Télécharger</Button>
                <Button size="sm" variant="secondary" icon={<HardDrive size={15} />} disabled={busyId !== null || !isOnline} onClick={() => void analyzeRestore(record)}>Restaurer</Button>
                <Button size="sm" variant="danger" icon={<Trash2 size={15} />} disabled={busyId !== null || !isOnline} onClick={() => setDeleteTarget(record)}>Supprimer</Button>
              </div>
            </div>
          </article>)}
        </div>}
      <ConfirmDialog open={deleteTarget !== null} title="Supprimer cette sauvegarde cloud ?" description="L’archive sera définitivement supprimée du stockage en ligne. Cette action ne touche pas aux données locales." confirmLabel="Supprimer définitivement" tone="danger" isPending={busyId === deleteTarget?.id} onCancel={() => setDeleteTarget(null)} onConfirm={() => void remove()} error={error} />
      <ConfirmDialog open={restoreTarget !== null} title="Remplacer les données locales ?" description="La restauration remplace toutes les données locales NODUS. L’archive cloud sera conservée." confirmLabel="Restaurer" tone="danger" isPending={restoreBusy} confirmDisabled={!prepared || !restoreAck} onCancel={() => { if (!restoreBusy) { setRestoreTarget(null); setPrepared(null); setRestoreAck(false) } }} onConfirm={() => void restore()} error={restoreError}>
        {prepared && <div className="space-y-3"><p>Cette archive contient {prepared.counts.workspaces} espaces, {prepared.counts.cards} cartes, {prepared.counts.relations} relations et {prepared.counts.images} images.</p>{(prepared.warnings.length + prepared.archiveWarnings.length) > 0 && <p className="text-tone-rose">Attention : {prepared.warnings.length + prepared.archiveWarnings.length} avertissement(s) dans cette archive.</p>}<label className="flex items-start gap-2 rounded-lg border border-line p-3 text-ink"><input type="checkbox" checked={restoreAck} onChange={e => setRestoreAck(e.target.checked)} className="mt-1 accent-gold" /><span>Je comprends que mes données locales seront remplacées.</span></label></div>}
        {!prepared && !restoreError && <p>Analyse de l’archive téléchargée…</p>}
      </ConfirmDialog>
    </>
  )
}
