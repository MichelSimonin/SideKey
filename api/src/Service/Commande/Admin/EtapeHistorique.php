<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Un changement de statut, écrit par trg_commande_historique (RG-21). Auteur null : action du système (expiration). */
final class EtapeHistorique
{
    public function __construct(
        public readonly ?string $ancienStatut,
        public readonly string $nouveauStatut,
        public readonly ?string $auteurEmail,
        public readonly \DateTimeImmutable $le,
    ) {
    }
}
