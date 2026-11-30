-- ============================================================================
-- SideKey — F-10 : refus d'une commande « à vérifier » par l'administrateur (CDC §6.4, US-56, RG-14).
--
-- A_VERIFIER → REMBOURSEE : les clés RESERVEE reviennent en stock (elles n'ont jamais été vendues ni révélées)
-- et le paiement accepté passe en REMBOURSE, de façon atomique.
-- La validation (A_VERIFIER → PAYEE) réutilise fn_valider_commande ; l'API vérifie avant l'appel, sous verrou,
-- que la commande est bien à vérifier (fn_valider_commande accepte aussi une commande en attente de paiement).
--
-- Même écriture défensive que les fonctions de T-02 : SECURITY INVOKER (droits de l'appelant, sk_app),
-- search_path figé, paramètres contrôlés, erreurs signalées par SQLSTATE. La transition est aussi contrôlée par
-- trg_commande_transition et historisée par trg_commande_historique (auteur : sidekey.auteur_id).
--
-- Codes d'erreur : 22004 paramètre NULL · P0002 commande introuvable · SK005 commande qui n'est plus à vérifier
-- Tests : api/tests/Database/13_refus_commande_test.sql
-- ============================================================================

CREATE FUNCTION fn_refuser_commande(p_commande uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_commande commande%ROWTYPE;
    v_liberees integer;
BEGIN
    IF p_commande IS NULL THEN
        RAISE EXCEPTION 'fn_refuser_commande : commande obligatoire' USING ERRCODE = '22004';
    END IF;

    -- Verrou de la commande : deux administrateurs qui décident en même temps passent l'un après l'autre,
    -- le second trouve la commande déjà traitée et reçoit SK005
    SELECT * INTO v_commande FROM commande WHERE id = p_commande FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'fn_refuser_commande : commande % introuvable', p_commande USING ERRCODE = 'P0002';
    END IF;
    IF v_commande.statut <> 'A_VERIFIER' THEN
        RAISE EXCEPTION 'fn_refuser_commande : la commande % n''est pas à vérifier (statut %)', v_commande.id, v_commande.statut
            USING ERRCODE = 'SK005';
    END IF;

    UPDATE cle_licence k
       SET statut = 'DISPONIBLE', reservee_le = NULL, ligne_commande_id = NULL, modifie_le = now()
      FROM ligne_commande l
     WHERE l.id = k.ligne_commande_id AND l.commande_id = p_commande AND k.statut = 'RESERVEE';
    GET DIAGNOSTICS v_liberees = ROW_COUNT;

    UPDATE paiement SET statut = 'REMBOURSE', modifie_le = now()
     WHERE commande_id = p_commande AND statut = 'ACCEPTE';

    UPDATE commande SET statut = 'REMBOURSEE', modifie_le = now() WHERE id = p_commande;

    RETURN v_liberees;
END
$$;

COMMENT ON FUNCTION fn_refuser_commande(uuid) IS
    'Refuse une commande à vérifier : clés remises en stock, paiement remboursé, commande REMBOURSEE. SK005 sinon.';

REVOKE ALL ON FUNCTION fn_refuser_commande(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fn_refuser_commande(uuid) TO sk_app;
