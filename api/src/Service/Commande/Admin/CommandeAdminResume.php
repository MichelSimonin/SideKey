<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Une ligne de la liste des commandes du back-office. */
final class CommandeAdminResume
{
    public function __construct(
        public readonly string $reference,
        public readonly string $statut,
        public readonly int $montantCentimes,
        public readonly int $nombreArticles,
        public readonly string $clientEmail,
        public readonly \DateTimeImmutable $creeLe,
    ) {
    }
}
