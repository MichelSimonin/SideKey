import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { AdminHome, AdminLayout } from './features/admin/AdminLayout'
import { GameEditorPage } from './features/admin/GameEditorPage'
import { GamesAdminPage } from './features/admin/GamesAdminPage'
import { OrderAdminPage } from './features/admin/OrderAdminPage'
import { OrdersAdminPage } from './features/admin/OrdersAdminPage'
import { PlatformsPage } from './features/admin/PlatformsPage'
import { PublishersPage } from './features/admin/PublishersPage'
import { RequireCatalogueAccess, RequireOrdersAccess } from './features/admin/RequireCatalogueAccess'
import { AuthPage } from './features/auth/AuthPage'
import { AuthProvider } from './features/auth/AuthProvider'
import { CataloguePage } from './features/catalogue/CataloguePage'
import { GamePage } from './features/catalogue/GamePage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'

/** Application : fournisseur d'authentification, gabarit commun et routes. Le routeur est monté par main.tsx. */
function App() {
  return (
    <AuthProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/jeux/:slug" element={<GamePage />} />
          <Route path="/connexion" element={<AuthPage mode="login" />} />
          <Route path="/inscription" element={<AuthPage mode="register" />} />
          {/* Back-office (F-09, F-10) : chaque garde masque sa section, l'API vérifie permission et A2F à chaque appel. */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminHome />} />
            <Route path="jeux" element={<RequireCatalogueAccess><GamesAdminPage /></RequireCatalogueAccess>} />
            <Route path="jeux/nouveau" element={<RequireCatalogueAccess><GameEditorPage /></RequireCatalogueAccess>} />
            <Route path="jeux/:id" element={<RequireCatalogueAccess><GameEditorPage /></RequireCatalogueAccess>} />
            <Route path="editeurs" element={<RequireCatalogueAccess><PublishersPage /></RequireCatalogueAccess>} />
            <Route path="plateformes" element={<RequireCatalogueAccess><PlatformsPage /></RequireCatalogueAccess>} />
            <Route path="commandes" element={<RequireOrdersAccess><OrdersAdminPage /></RequireOrdersAccess>} />
            <Route path="commandes/:reference" element={<RequireOrdersAccess><OrderAdminPage /></RequireOrdersAccess>} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
    </AuthProvider>
  )
}

export default App
