<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Résultat d'une décision du back-office, validée en base. */
final class DecisionCommande
{
    /** @param list<string> $slugs jeux de la commande (invalidation du cache du catalogue) */
    public function __construct(
        public readonly string $reference,
        public readonly string $statut,
        public readonly int $clesLiberees,
        public readonly array $slugs,
    ) {
    }
}
