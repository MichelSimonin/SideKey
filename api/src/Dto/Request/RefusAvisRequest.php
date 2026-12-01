<?php

declare(strict_types=1);

namespace App\Dto\Request;

use Symfony\Component\Validator\Constraints as Assert;

/** Motif de refus d'un avis (US-42) : obligatoire, 255 caractères au plus (colonne motif_refus). */
final class RefusAvisRequest
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 255, normalizer: 'trim')]
        public readonly string $motif = '',
    ) {
    }
}
