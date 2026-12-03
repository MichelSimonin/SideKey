/** Contrats du back-office catalogue (F-09). Reflètent les DTO de sortie de l'API (CatalogueAdminResponse). */

export type Publisher = { id: string; nom: string; nombreJeux: number }

export type Platform = { id: string; code: string; libelle: string; nombreOffres: number }

export type GenreOption = { slug: string; libelle: string }

export type AdminOffer = {
  id: string
  plateforme: { id: string; code: string; libelle: string }
  /** Prix TTC en chaîne décimale (« 14.99 »), tel que stocké : jamais de nombre à virgule flottante. */
  prix: string
  seuilAlerte: number
  actif: boolean
  /** Version lue avec l'offre, à rendre à la modification (verrouillage optimiste, US-51). */
  version: number
  /** Clés disponibles : calculé par l'API, jamais saisi. */
  stock: number
}

export type AdminGame = {
  id: string
  slug: string
  titre: string
  dateSortie: string | null
  pegi: number
  actif: boolean
  jaquette: string | null
  editeur: { id: string; nom: string }
  descriptions: { fr: string; en: string }
  genres: string[]
  offres: AdminOffer[]
}

export type AdminGameRow = {
  id: string
  slug: string
  titre: string
  editeur: string
  pegi: number
  actif: boolean
  jaquette: string | null
  nombreOffres: number
}

export type AdminGamePage = { jeux: AdminGameRow[]; page: number; nombrePages: number; total: number }

export type GameStatus = 'tous' | 'actifs' | 'inactifs'

/** Corps de création et de modification d'un jeu (JeuRequest). Le slug vide est omis : l'API le dérive du titre. */
export type GameInput = {
  titre: string
  slug: string | null
  dateSortie: string | null
  pegi: number
  editeurId: string
  actif: boolean
  descriptions: { fr: string; en: string }
  genres: string[]
}

export type OfferInput = { prix: string; seuilAlerte: number; actif: boolean }

/** Permission qui ouvre le back-office catalogue (matrice RBAC, CDC §11.5). */
export const CATALOGUE_PERMISSION = 'gerer_catalogue'

/** Contraintes de l'image de jaquette, reflets de ValidationJaquette côté API (qui reste seule juge). */
export const COVER_MAX_BYTES = 512 * 1024
export const COVER_TYPE = 'image/webp'

// --- Back-office des commandes (F-10) ---------------------------------------------------------------

/** Permissions du back-office des commandes (matrice RBAC, CDC §11.5). Masquent l'interface ; l'API seule autorise. */
export const ORDERS_PERMISSION = 'consulter_commandes'
export const REVIEW_PERMISSION = 'valider_commande_suspecte'

export const ORDER_STATUSES = ['EN_ATTENTE_PAIEMENT', 'A_VERIFIER', 'PAYEE', 'EXPIREE', 'ANNULEE', 'REMBOURSEE'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type OrderStatusFilter = 'tous' | OrderStatus

export type AdminOrderRow = {
  reference: string
  statut: OrderStatus
  /** Montant TTC en chaîne décimale, calculé par l'API. */
  total: string
  articles: number
  client: string
  creeeLe: string
}

export type AdminOrderPage = { commandes: AdminOrderRow[]; total: number; page: number; nombrePages: number; aVerifier: number }

/** Détail d'une commande : jamais de clé de licence (des nombres de clés) ni de carte au-delà des 4 derniers chiffres. */
export type AdminOrder = {
  reference: string
  statut: OrderStatus
  total: string
  creeeLe: string
  payeeLe: string | null
  client: { email: string; compteCreeLe: string; commandesPrecedentes: number }
  lignes: Array<{
    titre: string
    plateforme: string
    quantite: number
    prixUnitaire: string
    sousTotal: string
    clesReservees: number
    clesVendues: number
  }>
  paiements: Array<{ statut: string; codeRetour: string | null; derniersChiffres: string | null; creeLe: string }>
  historique: Array<{ ancienStatut: OrderStatus | null; nouveauStatut: OrderStatus; auteur: string | null; le: string }>
}

/** Journal d'audit et gestion des comptes (US-55, US-57) : ADMIN seul, avec A2F. */
export const AUDIT_PERMISSION = 'gerer_roles_et_audit'
/** Modération des avis (US-42) : MODERATEUR et ADMIN. */
export const MODERATION_PERMISSION = 'moderer'

/** Actions tracées par l'API (JournalAudit::ACTIONS) : liste blanche du filtre. */
export const AUDIT_ACTIONS = [
  'REVELATION_CLE', 'IMPORT_CLES', 'A2F_ACTIVATION', 'A2F_CODE_SECOURS_UTILISE', 'A2F_ECHEC',
  'CATALOGUE_CREATION', 'CATALOGUE_MODIFICATION', 'CATALOGUE_SUPPRESSION',
  'PAIEMENT_ACCEPTE', 'PAIEMENT_REFUSE', 'PAIEMENT_BLOQUE', 'COMMANDE_A_VERIFIER', 'PAIEMENT_A_REMBOURSER',
  'COMMANDE_VALIDEE', 'COMMANDE_REMBOURSEE',
  'PROFIL_MODIFIE', 'DONNEES_EXPORTEES', 'COMPTE_ANONYMISE', 'A2F_DESACTIVATION',
  'ROLE_MODIFIE', 'AVIS_PUBLIE', 'AVIS_REFUSE',
] as const

export type AuditEntry = { id: string; action: string; ressource: string; ressourceId: string | null; auteur: string | null; le: string }
export type AuditPage = { entrees: AuditEntry[]; total: number; page: number; nombrePages: number }
export type AuditCriteria = { action: string; auteur: string; du: string; au: string; page: number }

/** Rapport d'un import de clés (F-08) : une ligne refusée est désignée par son numéro, jamais par sa valeur. */
export type ImportReport = {
  id: string
  fichier: string
  statut: string
  lignes: number
  acceptees: number
  doublons: number
  erreurs: number
  refus: Array<{ ligne: number; motif: 'format' | 'doublon_fichier' | 'doublon_stock' }>
}

/** Tableau de bord (P-12, E11) : montants en chaînes décimales calculées par l'API. */
export type Dashboard = {
  chiffreAffairesJour: string
  chiffreAffairesHier: string
  commandesJour: number
  commandesEnAttenteJour: number
  aVerifier: number
  offresStockBas: number
  ventes: Array<{ jour: string; montant: string }>
  stockBas: Array<{ offreId: string; jeu: string; plateforme: string; stock: number; seuil: number }>
}

export const ROLES = ['CLIENT', 'MODERATEUR', 'GESTIONNAIRE', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]
/** Rôles qu'un administrateur peut donner : le rôle ADMIN ne se donne ni ne se retire depuis le back-office (refusé par l'API). */
export const ASSIGNABLE_ROLES = ['CLIENT', 'MODERATEUR', 'GESTIONNAIRE'] as const satisfies readonly Role[]

export type AdminAccount = {
  id: string
  prenom: string
  nom: string
  email: string
  roles: Role[]
  a2fActive: boolean
  actif: boolean
  derniereConnexion: string | null
}
export type AdminAccountPage = { comptes: AdminAccount[]; total: number; page: number; nombrePages: number }
