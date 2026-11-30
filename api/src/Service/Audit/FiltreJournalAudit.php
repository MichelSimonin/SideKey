<?php

declare(strict_types=1);

namespace App\Service\Audit;

/** Critères de consultation du journal, déjà validés par le DTO de requête. Bornes de dates incluses. */
final class FiltreJournalAudit
{
    public function __construct(
        /** Une des valeurs de JournalAudit::ACTIONS */
        public readonly ?string $action = null,
        public readonly ?string $ressource = null,
        public readonly ?string $ressourceId = null,
        /** Partie de l'e-mail de l'auteur */
        public readonly ?string $auteur = null,
        public readonly ?\DateTimeImmutable $du = null,
        public readonly ?\DateTimeImmutable $au = null,
        public readonly int $page = 1,
    ) {
    }
}
