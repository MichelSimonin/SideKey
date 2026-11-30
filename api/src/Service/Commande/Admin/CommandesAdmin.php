<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

use App\Exception\CommandeIntrouvableException;
use App\Exception\CommandeNonAVerifierException;

/**
 * Accès aux commandes pour le back-office (F-10). Implémentation : Repository/CommandesAdminRepository (DBAL, SQL paramétré,
 * compte sk_app, fonctions PL/pgSQL fn_valider_commande et fn_refuser_commande).
 *
 * Contrairement à Commandes (côté client), les lectures ne sont pas filtrées sur un client : la permission
 * « consulter les commandes » est vérifiée avant, dans le contrôleur. Aucune clé de licence n'est lue ici.
 */
interface CommandesAdmin
{
    public function lister(FiltreCommandesAdmin $filtre): PageCommandesAdmin;

    public function detail(string $reference): ?CommandeAdminDetail;

    /**
     * A_VERIFIER → PAYEE (clés vendues), et trace dans le journal d'audit, dans UNE transaction.
     *
     * @throws CommandeIntrouvableException
     * @throws CommandeNonAVerifierException commande qui n'est pas (ou plus) à vérifier
     */
    public function valider(string $reference, string $acteurId, ?string $adresseIp): DecisionCommande;

    /**
     * A_VERIFIER → REMBOURSEE (clés remises en stock, paiement remboursé), et trace dans le journal d'audit, dans UNE transaction.
     *
     * @throws CommandeIntrouvableException
     * @throws CommandeNonAVerifierException
     */
    public function refuser(string $reference, string $acteurId, ?string $adresseIp): DecisionCommande;
}
