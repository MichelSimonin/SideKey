<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Ce que le back-office voit du client d'une commande : les critères de RG-14, pas plus (minimisation). */
final class ClientCommande
{
    public function __construct(
        public readonly string $email,
        public readonly \DateTimeImmutable $compteCreeLe,
        /** Autres commandes du client déjà payées, à vérifier ou remboursées (0 : première commande au sens de RG-14) */
        public readonly int $commandesPrecedentes,
    ) {
    }
}
