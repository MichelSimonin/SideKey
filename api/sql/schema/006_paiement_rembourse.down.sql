-- Annulation de 006_paiement_rembourse.sql (F-10). Avant F-10, un paiement remboursé restait ACCEPTE : on y revient,
-- sinon l'ancienne contrainte refuserait les lignes existantes.
UPDATE paiement SET statut = 'ACCEPTE' WHERE statut = 'REMBOURSE';
ALTER TABLE paiement DROP CONSTRAINT ck_paiement_statut;
ALTER TABLE paiement ADD CONSTRAINT ck_paiement_statut CHECK (statut IN ('EN_ATTENTE','ACCEPTE','REFUSE','ERREUR'));
