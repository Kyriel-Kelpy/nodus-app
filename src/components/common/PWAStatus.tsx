import { useEffect, useRef, useState } from 'react'
import { Download, RefreshCw, X } from 'lucide-react'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function isIOSInstallHelpNeeded() {
  const ua = navigator.userAgent
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  return isIOS && isSafari && !window.matchMedia('(display-mode: standalone)').matches
}

export function PWAStatus() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [showIOSHelp, setShowIOSHelp] = useState(isIOSInstallHelpNeeded)
  const [updateReady, setUpdateReady] = useState(false)
  const [dismissedInstall, setDismissedInstall] = useState(false)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches)
  const reloadForUpdateRef = useRef(false)

  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
      setShowIOSHelp(false)
    }
    window.addEventListener('beforeinstallprompt', onInstallPrompt)
    window.addEventListener('appinstalled', onInstalled)

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      let mounted = true
      const onControllerChange = () => { if (reloadForUpdateRef.current) window.location.reload() }
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
      void navigator.serviceWorker.register('/sw.js').then((reg) => {
        if (!mounted) return
        if (reg.waiting && navigator.serviceWorker.controller) setUpdateReady(true)
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) setUpdateReady(true)
          })
        })
        void reg.update().catch(() => undefined)
      }).catch(() => undefined)
      return () => {
        mounted = false
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
        window.removeEventListener('beforeinstallprompt', onInstallPrompt)
        window.removeEventListener('appinstalled', onInstalled)
      }
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  function applyUpdate() {
    if (!window.confirm('Actualiser NODUS pour appliquer la mise à jour ? Pensez à enregistrer vos modifications en cours.')) return
    // Le SW en attente est activé explicitement, puis controllerchange recharge la page.
    reloadForUpdateRef.current = true
    void navigator.serviceWorker?.getRegistration().then((registration) => {
      registration?.waiting?.postMessage({ type: 'SKIP_WAITING' })
    })
  }

  if (installed || (!updateReady && (!installPrompt && !showIOSHelp || dismissedInstall))) return null

  return (
    <div className="fixed inset-x-3 bottom-3 z-[80] mx-auto flex max-w-xl flex-col gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5">
      {updateReady && <div role="status" className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-xl">
        <RefreshCw size={18} className="shrink-0 text-gold" />
        <p className="flex-1 text-sm text-ink">Une mise à jour de NODUS est disponible.</p>
        <button type="button" onClick={applyUpdate} className="rounded-lg bg-gold px-3 py-2 text-sm font-medium text-gold-ink">Actualiser</button>
      </div>}
      {(installPrompt || showIOSHelp) && !dismissedInstall && <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-xl">
        <Download size={18} className="shrink-0 text-gold" />
        <div className="flex-1 text-sm text-ink">
          {showIOSHelp ? <><p className="font-medium">Installer NODUS</p><p className="mt-1 text-muted">Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».</p></> : <p className="font-medium">Installer NODUS sur cet appareil</p>}
          {installPrompt && <button type="button" onClick={() => void install()} className="mt-1 rounded-lg bg-gold px-3 py-1.5 font-medium text-gold-ink">Installer</button>}
        </div>
        <button type="button" aria-label="Masquer" onClick={() => setDismissedInstall(true)} className="rounded-md p-1 text-muted hover:text-ink"><X size={16} /></button>
      </div>}
    </div>
  )
}
