import { Settings } from 'lucide-react'
import { EmptyState } from '../components/common/EmptyState'
import { PageHeader } from '../components/common/PageHeader'

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" description="Préférences d’affichage, sauvegarde et export." />
      <EmptyState
        icon={Settings}
        title="Bientôt disponible"
        description="Les réglages apparaîtront ici au fil des prochaines missions."
      />
    </>
  )
}