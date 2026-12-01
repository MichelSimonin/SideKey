<?php

declare(strict_types=1);

namespace App\Service\Admin;

/**
 * Indicateurs du tableau de bord (US-58, P-12, écran E11). Montants en centimes entiers ; aucune donnée personnelle.
 */
final class TableauDeBord
{
    /**
     * @param list<array{jour: string, centimes: int}>                                        $ventes7Jours
     * @param list<array{offreId: string, jeu: string, plateforme: string, stock: int, seuil: int}> $stockBas
     */
    public function __construct(
        public readonly int $chiffreAffairesJourCentimes,
        public readonly int $chiffreAffairesHierCentimes,
        public readonly int $commandesJour,
        public readonly int $commandesEnAttenteJour,
        public readonly int $aVerifier,
        public readonly int $offresStockBas,
        public readonly array $ventes7Jours,
        public readonly array $stockBas,
    ) {
    }
}
