<?php

declare(strict_types=1);

namespace App\Dto\Request;

use App\Service\Avis\AvisService;
use Symfony\Component\Validator\Constraints as Assert;

/** Pagination des avis publiés (E03) et file de modération filtrée par statut (E15). */
final class PageAvisRequest
{
    public function __construct(
        #[Assert\Choice(choices: AvisService::STATUTS)]
        public readonly string $statut = 'EN_ATTENTE',

        #[Assert\Range(min: 1, max: 10_000)]
        public readonly int $page = 1,
    ) {
    }
}
