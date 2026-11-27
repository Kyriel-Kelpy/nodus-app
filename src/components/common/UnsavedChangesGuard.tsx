import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BEFORE_NAVIGATE_EVENT } from '../../utils/guardedNavigation'
import { ConfirmDialog } from './ConfirmDialog'

interface UnsavedChangesGuardProps {
  /** Vrai tant que le formulaire contient des modifications non enregistrées. */
  when: boolean
}

/**
 * Protège un formulaire modifié contre une sortie accidentelle, sans routeur de données :
 * - fermeture, rechargement ou changement d'adresse de l'onglet (confirmation du navigateur) ;
 * - clic sur n'importe quel lien interne (sidebar, fil d'Ariane, boutons-liens) : fenêtre de confirmation ;
 * - navigation programmatique passant par `requestNavigation` (actions du shell).
 *
 * Limite : le bouton « Précédent » du navigateur n'est pas interceptable avec ce routeur.
 * Un bouton « Annuler » doit donc être un lien (<Link>) pour bénéficier de la protection.
 */
export function UnsavedChangesGuard({ when }: UnsavedChangesGuardProps) {
  const navigate = useNavigate()
  const [pendingDestination, setPendingDestination] = useState<string | null>(null)

  useEffect(() => {
    if (!when) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [when])

  useEffect(() => {
    if (!when) return

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a[href]')
      if (!(anchor instanceof HTMLAnchorElement)) return
      if ((anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return

      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      // Lien d'ancre sur la même page (ex. « Aller au contenu ») : pas une sortie.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return

      event.preventDefault()
      event.stopPropagation()
      setPendingDestination(`${url.pathname}${url.search}${url.hash}`)
    }

    // Phase de capture : s'exécute avant les gestionnaires de React Router.
    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [when])

  useEffect(() => {
    if (!when) return

    const handleRequest = (event: Event) => {
      if (!(event instanceof CustomEvent)) return
      const destination: unknown = event.detail?.destination
      if (typeof destination !== 'string') return
      event.preventDefault()
      setPendingDestination(destination)
    }

    window.addEventListener(BEFORE_NAVIGATE_EVENT, handleRequest)
    return () => window.removeEventListener(BEFORE_NAVIGATE_EVENT, handleRequest)
  }, [when])

  const leave = () => {
    const destination = pendingDestination
    setPendingDestination(null)
    if (destination) navigate(destination)
  }

  return (
    <ConfirmDialog
      open={pendingDestination !== null}
      title="Quitter sans enregistrer ?"
      description="Les modifications apportées à cette page seront perdues."
      confirmLabel="Quitter sans enregistrer"
      cancelLabel="Rester sur la page"
      tone="danger"
      onConfirm={leave}
      onCancel={() => setPendingDestination(null)}
    />
  )
}