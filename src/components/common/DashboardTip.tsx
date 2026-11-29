import { ArrowRight, Lightbulb } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DASHBOARD_TIPS, TIP_CATEGORY_LABELS, pickNextTip } from '../../utils/dashboardTips'

// Dernière astuce affichée : au retour sur le tableau de bord, on n'ouvre pas sur la même.
let lastShownTipId: string | null = null

/** Une astuce d'utilisation à la fois, tirée au hasard, avec une action discrète pour en voir une autre. */
export function DashboardTip() {
  const [tip, setTip] = useState(() => pickNextTip(DASHBOARD_TIPS, lastShownTipId))

  useEffect(() => {
    lastShownTipId = tip.id
  }, [tip.id])

  return (
    <div className="mt-4">
      <p className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-faint">
        <Lightbulb size={14} className="text-gold" aria-hidden="true" />
        Astuce · {TIP_CATEGORY_LABELS[tip.category]}
      </p>
      <p aria-live="polite" className="mt-2 text-base leading-relaxed text-muted sm:min-h-[3.25rem]">
        {tip.text}
      </p>
      <button
        type="button"
        onClick={() => setTip((current) => pickNextTip(DASHBOARD_TIPS, current.id))}
        className="mt-1 inline-flex items-center gap-1.5 rounded-md py-1 text-sm text-faint transition-colors hover:text-gold"
      >
        Autre astuce
        <ArrowRight size={14} aria-hidden="true" />
      </button>
    </div>
  )
}
