import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import CardFormPage from './pages/CardFormPage'
import CloudPage from './pages/CloudPage'
import CardPage from './pages/CardPage'
import DashboardPage from './pages/DashboardPage'
import FavoritesPage from './pages/FavoritesPage'
import GraphPage from './pages/GraphPage'
import NotFoundPage from './pages/NotFoundPage'
import SettingsPage from './pages/SettingsPage'
import SpacesPage from './pages/SpacesPage'
import WorkspacePage from './pages/WorkspacePage'

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="espaces" element={<SpacesPage />} />
        <Route path="espaces/:workspaceId" element={<WorkspacePage />} />
        <Route path="cartes" element={<Navigate to="/espaces" replace />} />
        {/* « nouvelle » est déclarée avant « :cardId » pour qu'elle ne soit jamais lue comme un identifiant. */}
        <Route path="cartes/nouvelle" element={<CardFormPage mode="create" />} />
        <Route path="cartes/:cardId" element={<CardPage />} />
        <Route path="cartes/:cardId/modifier" element={<CardFormPage mode="edit" />} />
        <Route path="favoris" element={<FavoritesPage />} />
        <Route path="graphe" element={<GraphPage />} />
        <Route path="cloud" element={<CloudPage />} />
        <Route path="parametres" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}