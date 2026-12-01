import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { AdminHome, AdminLayout } from './features/admin/AdminLayout'
import { GameEditorPage } from './features/admin/GameEditorPage'
import { GamesAdminPage } from './features/admin/GamesAdminPage'
import { OrderAdminPage } from './features/admin/OrderAdminPage'
import { OrdersAdminPage } from './features/admin/OrdersAdminPage'
import { PlatformsPage } from './features/admin/PlatformsPage'
import { PublishersPage } from './features/admin/PublishersPage'
import { AuditLogPage } from './features/admin/AuditLogPage'
import { AccountsPage } from './features/admin/AccountsPage'
import { DashboardPage } from './features/admin/DashboardPage'
import { ModerationPage } from './features/admin/ModerationPage'
import { ImportKeysPage } from './features/admin/ImportKeysPage'
import { RequireAuditAccess, RequireCatalogueAccess, RequireModerationAccess, RequireOrdersAccess } from './features/admin/RequireCatalogueAccess'
import { AuthPage } from './features/auth/AuthPage'
import { AuthProvider } from './features/auth/AuthProvider'
import { RequireAuth } from './features/auth/RequireAuth'
import { CataloguePage } from './features/catalogue/CataloguePage'
import { GamePage } from './features/catalogue/GamePage'
import { CartPage } from './features/commande/CartPage'
import { CheckoutSummaryPage } from './features/commande/CheckoutSummaryPage'
import { ConfirmationPage } from './features/commande/ConfirmationPage'
import { PaymentPage } from './features/commande/PaymentPage'
import { MyKeysPage } from './features/compte/MyKeysPage'
import { ProfilePage } from './features/compte/ProfilePage'
import { CartProvider } from './features/panier/CartProvider'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'

/** Application : fournisseur d'authentification, gabarit commun et routes. Le routeur est monté par main.tsx. */
function App() {
  return (
    <AuthProvider>
      <CartProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/jeux/:slug" element={<GamePage />} />
          <Route path="/connexion" element={<AuthPage mode="login" />} />
          <Route path="/inscription" element={<AuthPage mode="register" />} />
          <Route path="/panier" element={<CartPage />} />
          <Route path="/commande" element={<RequireAuth><CheckoutSummaryPage /></RequireAuth>} />
          <Route path="/commande/:reference/paiement" element={<RequireAuth><PaymentPage /></RequireAuth>} />
          <Route path="/commande/:reference/confirmation" element={<RequireAuth><ConfirmationPage /></RequireAuth>} />
          <Route path="/compte/cles" element={<RequireAuth><MyKeysPage /></RequireAuth>} />
          <Route path="/compte/profil" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          {/* Back-office (F-09, F-10) : chaque garde masque sa section, l'API vérifie permission et A2F à chaque appel. */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminHome />} />
            <Route path="tableau-de-bord" element={<RequireOrdersAccess><DashboardPage /></RequireOrdersAccess>} />
            <Route path="jeux" element={<RequireCatalogueAccess><GamesAdminPage /></RequireCatalogueAccess>} />
            <Route path="jeux/nouveau" element={<RequireCatalogueAccess><GameEditorPage /></RequireCatalogueAccess>} />
            <Route path="jeux/:id" element={<RequireCatalogueAccess><GameEditorPage /></RequireCatalogueAccess>} />
            <Route path="editeurs" element={<RequireCatalogueAccess><PublishersPage /></RequireCatalogueAccess>} />
            <Route path="plateformes" element={<RequireCatalogueAccess><PlatformsPage /></RequireCatalogueAccess>} />
            <Route path="import" element={<RequireCatalogueAccess><ImportKeysPage /></RequireCatalogueAccess>} />
            <Route path="commandes" element={<RequireOrdersAccess><OrdersAdminPage /></RequireOrdersAccess>} />
            <Route path="commandes/:reference" element={<RequireOrdersAccess><OrderAdminPage /></RequireOrdersAccess>} />
            <Route path="journal" element={<RequireAuditAccess><AuditLogPage /></RequireAuditAccess>} />
            <Route path="avis" element={<RequireModerationAccess><ModerationPage /></RequireModerationAccess>} />
            <Route path="utilisateurs" element={<RequireAuditAccess><AccountsPage /></RequireAuditAccess>} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
      </CartProvider>
    </AuthProvider>
  )
}

export default App
