<?php

declare(strict_types=1);

namespace App\Dto\Request;

use Symfony\Component\Validator\Constraints as Assert;

/** Avis d'un client (US-40, RG-30) : note de 1 à 5, commentaire de 10 à 1 000 caractères une fois les espaces retirés. */
final class AvisRequest
{
    public function __construct(
        #[Assert\NotNull]
        #[Assert\Range(min: 1, max: 5)]
        public readonly ?int $note = null,

        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(min: 10, max: 1000, normalizer: 'trim')]
        public readonly string $commentaire = '',
    ) {
    }
}
