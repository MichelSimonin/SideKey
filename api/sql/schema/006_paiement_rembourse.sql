-- ============================================================================
-- SideKey — F-10 : statut REMBOURSE du paiement.
--
-- Une commande « à vérifier » refusée par l'administrateur passe en REMBOURSEE (CDC §6.4, US-56) : son paiement,
-- accepté par le prestataire, est remboursé. Sans ce statut, la base garderait un paiement ACCEPTE sur une commande
-- remboursée. Le prestataire simulé ne débite rien ; un vrai prestataire recevrait ici l'ordre de remboursement.
-- REMBOURSE ne figure pas dans uq_paiement_commande_actif : une commande remboursée ne se paie plus (trigger de transition).
-- ============================================================================
ALTER TABLE paiement DROP CONSTRAINT ck_paiement_statut;
ALTER TABLE paiement ADD CONSTRAINT ck_paiement_statut CHECK (statut IN ('EN_ATTENTE','ACCEPTE','REFUSE','ERREUR','REMBOURSE'));
