<?php

declare(strict_types=1);

namespace App\Service\Compte;

/**
 * Écritures de l'espace client (P-05, P-06) : profil, A2F facultative, anonymisation. Implémentée en SQL paramétré
 * (EspaceClientRepository) ; aucune méthode ne renvoie de secret ni de hachage.
 */
interface ComptesClients
{
    /** @throws \App\Exception\EmailDejaUtiliseException adresse déjà utilisée par un autre compte (409) */
    public function modifierProfil(string $utilisateurId, string $prenom, string $nom, string $langue, string $email): void;

    /** Retire l'A2F : secret effacé, codes de secours supprimés. */
    public function desactiverA2f(string $utilisateurId): void;

    /**
     * Anonymise le compte (droit à l'effacement, CDC §12.1) : identité remplacée, connexion rendue impossible, secrets
     * effacés. Les commandes restent (pièces comptables, 10 ans) mais ne désignent plus personne.
     */
    public function anonymiser(string $utilisateurId, string $hachageInutilisable): void;
}
