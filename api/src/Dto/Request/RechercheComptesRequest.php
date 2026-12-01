<?php

declare(strict_types=1);

namespace App\Dto\Request;

use Symfony\Component\Validator\Constraints as Assert;

/** Recherche dans la liste des comptes (E16) : texte borné, page bornée. */
final class RechercheComptesRequest
{
    public function __construct(
        #[Assert\Length(max: 100)]
        public readonly ?string $q = null,

        #[Assert\Range(min: 1, max: 10_000)]
        public readonly int $page = 1,
    ) {
    }
}
