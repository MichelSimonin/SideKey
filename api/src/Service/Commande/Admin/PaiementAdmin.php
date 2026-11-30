<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Une tentative de paiement : jamais de numéro de carte, seulement ses 4 derniers chiffres (PCI DSS). */
final class PaiementAdmin
{
    public function __construct(
        public readonly string $statut,
        public readonly ?string $codeRetour,
        public readonly ?string $derniersChiffres,
        public readonly \DateTimeImmutable $creeLe,
    ) {
    }
}
