<?php

declare(strict_types=1);

namespace App\Dto\Request;

use Symfony\Component\Validator\Constraints as Assert;

/** Retrait de l'A2F facultative (US-22) : le mot de passe ET un code de l'application (ou de secours). */
final class DesactivationA2fRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Length(max: 128)]
        public readonly string $motDePasse = '',

        #[Assert\NotBlank]
        #[Assert\Length(max: 20)]
        #[Assert\Regex(pattern: '/^(\d{3} ?\d{3}|[A-Za-z2-7]{5}[- ]?[A-Za-z2-7]{5})$/', message: 'a2f.code_format')]
        public readonly string $code = '',
    ) {
    }
}
