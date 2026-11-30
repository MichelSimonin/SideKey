<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Une page de la liste des commandes du back-office (20 par page). */
final class PageCommandesAdmin
{
    public const PAR_PAGE = 20;

    /** @param list<CommandeAdminResume> $commandes */
    public function __construct(
        public readonly array $commandes,
        public readonly int $total,
        public readonly int $page,
        /** Taille de la file « à vérifier », quel que soit le filtre : affichée en permanence dans le back-office */
        public readonly int $aVerifier,
    ) {
    }

    public function nombrePages(): int
    {
        return max(1, (int) ceil($this->total / self::PAR_PAGE));
    }
}
