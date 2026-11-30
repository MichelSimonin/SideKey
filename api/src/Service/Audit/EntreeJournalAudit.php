<?php

declare(strict_types=1);

namespace App\Service\Audit;

/**
 * Une entrée du journal : qui, quoi, quand, sur quelle ressource. L'adresse IP n'est pas exposée (elle n'est stockée
 * que sous forme d'empreinte HMAC) et aucune valeur sensible n'existe dans la table (ni clé, ni carte, ni mot de passe).
 */
final class EntreeJournalAudit
{
    public function __construct(
        public readonly string $id,
        public readonly string $action,
        public readonly string $ressource,
        public readonly ?string $ressourceId,
        /** null : action anonyme (échec de connexion…) ou compte du système */
        public readonly ?string $auteurEmail,
        public readonly \DateTimeImmutable $le,
    ) {
    }
}
