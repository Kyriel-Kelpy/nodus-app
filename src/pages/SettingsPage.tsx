import { BackupSection } from '../components/settings/BackupSection'
import { PageHeader } from '../components/common/PageHeader'

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" description="Préférences d’affichage, sauvegarde et export." />
      <div className="max-w-3xl">
        <BackupSection />
      </div>
    </>
  )
}
