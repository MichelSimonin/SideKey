-- Tests de fn_refuser_commande et du statut REMBOURSE (F-10) : cas nominal ET cas d'erreur, sur base vide.
-- SQLSTATE : 22004 paramètre NULL · P0002 introuvable · SK005 commande qui n'est pas à vérifier · 42501 droit refusé
BEGIN;
\ir _helpers.sql

-- Commande « à vérifier » telle que la laisse F-07 : clés réservées, paiement accepté
CREATE FUNCTION pg_temp.mk_a_verifier(p_offre uuid, p_quantite integer DEFAULT 1) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE c uuid; l uuid;
BEGIN
    c := pg_temp.mk_commande();
    INSERT INTO ligne_commande (quantite, prix_unitaire, commande_id, offre_id) VALUES (p_quantite, 29.99, c, p_offre) RETURNING id INTO l;
    FOR i IN 1..p_quantite LOOP PERFORM pg_temp.mk_cle(p_offre); END LOOP;
    PERFORM fn_reserver_cles(p_offre, p_quantite, l);
    INSERT INTO paiement (montant, statut, cle_idempotence, derniers_chiffres, commande_id)
    VALUES (29.99 * p_quantite, 'ACCEPTE', md5(c::text), '4242', c);
    UPDATE commande SET statut = 'A_VERIFIER' WHERE id = c;
    RETURN c;
END $$;

DO $$
DECLARE
    o uuid; c uuid; v uuid; autre uuid;
    n integer;
BEGIN
    -- ===== Refus : clés remises en stock, paiement remboursé, commande REMBOURSEE, historique ==========
    o := pg_temp.mk_offre();
    c := pg_temp.mk_a_verifier(o, 2);
    autre := pg_temp.mk_cle(o, 'RESERVEE', pg_temp.mk_ligne(pg_temp.mk_commande(), o));   -- clé d'une autre commande

    PERFORM set_config('sidekey.auteur_id', pg_temp.mk_user()::text, true);
    n := fn_refuser_commande(c);
    PERFORM pg_temp.ok(n = 2, 'refus : deux clés libérées');
    PERFORM pg_temp.ok((SELECT statut FROM commande WHERE id = c) = 'REMBOURSEE', 'refus : commande REMBOURSEE');
    PERFORM pg_temp.ok((SELECT statut FROM paiement WHERE commande_id = c) = 'REMBOURSE', 'refus : paiement REMBOURSE');
    PERFORM pg_temp.ok(NOT EXISTS (SELECT 1 FROM cle_licence k JOIN ligne_commande l ON l.id = k.ligne_commande_id WHERE l.commande_id = c),
                       'refus : plus aucune clé rattachée à la commande');
    PERFORM pg_temp.ok((SELECT count(*) FROM cle_licence WHERE offre_id = o AND statut = 'DISPONIBLE' AND reservee_le IS NULL) = 2,
                       'refus : clés de nouveau disponibles');
    PERFORM pg_temp.ok((SELECT statut FROM cle_licence WHERE id = autre) = 'RESERVEE', 'refus : les clés des autres commandes ne bougent pas');
    PERFORM pg_temp.ok(EXISTS (SELECT 1 FROM commande_historique
                                WHERE commande_id = c AND ancien_statut = 'A_VERIFIER' AND nouveau_statut = 'REMBOURSEE'
                                  AND auteur_id = current_setting('sidekey.auteur_id')::uuid),
                       'refus : transition historisée avec son auteur (RG-21)');

    -- ===== Validation d'une commande à vérifier (fn_valider_commande, F-07 et F-10) ====================
    v := pg_temp.mk_a_verifier(o);
    PERFORM pg_temp.ok(fn_valider_commande(v) = 'PAYEE', 'validation : commande à vérifier payée');
    PERFORM pg_temp.ok((SELECT bool_and(k.statut = 'VENDUE') FROM cle_licence k JOIN ligne_commande l ON l.id = k.ligne_commande_id WHERE l.commande_id = v),
                       'validation : clés vendues');

    -- ===== Cas d'erreur ==============================================================================
    PERFORM pg_temp.rejette('SELECT fn_refuser_commande(NULL)', '22004', 'refus : commande NULL refusée');
    PERFORM pg_temp.rejette(format('SELECT fn_refuser_commande(%L)', gen_random_uuid()), 'P0002', 'refus : commande inconnue');
    PERFORM pg_temp.rejette(format('SELECT fn_refuser_commande(%L)', c), 'SK005', 'refus : déjà remboursée');
    PERFORM pg_temp.rejette(format('SELECT fn_refuser_commande(%L)', v), 'SK005', 'refus : commande validée (PAYEE) refusée');
    PERFORM pg_temp.rejette(format('SELECT fn_refuser_commande(%L)', pg_temp.mk_commande()), 'SK005', 'refus : commande en attente de paiement refusée');
    PERFORM pg_temp.rejette(format('SELECT fn_valider_commande(%L)', c), 'SK005', 'validation : commande remboursée refusée');

    -- ===== Contrainte du statut de paiement ==========================================================
    PERFORM pg_temp.rejette(
        format($q$INSERT INTO paiement (montant, statut, cle_idempotence, commande_id) VALUES (1, 'ANNULE', 'x', %L)$q$, pg_temp.mk_commande()),
        '23514', 'paiement : statut inconnu refusé');

    -- ===== Droits ====================================================================================
    PERFORM pg_temp.ok(has_function_privilege('sk_app', 'fn_refuser_commande(uuid)', 'EXECUTE'), 'sk_app peut exécuter fn_refuser_commande');
    PERFORM pg_temp.ok(NOT has_function_privilege('sk_reporting', 'fn_refuser_commande(uuid)', 'EXECUTE'), 'sk_reporting ne peut pas refuser');
    c := pg_temp.mk_a_verifier(o);
    PERFORM pg_temp.rejette_en_tant_que('sk_reporting', format('SELECT fn_refuser_commande(%L)', c), '42501', 'sk_reporting : refus refusé');
    PERFORM pg_temp.accepte_en_tant_que('sk_app', format('SELECT fn_refuser_commande(%L)', c), 'sk_app : refus exécuté');
END
$$;

ROLLBACK;
