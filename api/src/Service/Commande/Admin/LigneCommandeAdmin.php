<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

final class LigneCommandeAdmin
{
    public function __construct(
        public readonly string $titre,
        public readonly string $plateforme,
        public readonly int $quantite,
        public readonly int $prixUnitaireCentimes,
        /** Clés de la ligne par statut (RESERVEE, VENDUE…) : des nombres, jamais une clé */
        public readonly int $clesReservees,
        public readonly int $clesVendues,
    ) {
    }

    public function sousTotalCentimes(): int
    {
        return $this->quantite * $this->prixUnitaireCentimes;
    }
}
