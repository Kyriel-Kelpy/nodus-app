import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/common/EmptyState'
import { buttonClasses } from '../utils/buttonClasses'

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page introuvable"
      description="Ce chemin ne mène nulle part, pour l’instant."
      action={
        <Link to="/" className={buttonClasses('secondary', 'md')}>
          Retour à l’accueil
        </Link>
      }
    />
  )
}