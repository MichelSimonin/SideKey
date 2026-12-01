<?php

declare(strict_types=1);

namespace App\Dto\Request;

use Symfony\Component\Validator\Constraints as Assert;

/** Mot de passe actuel confirmant une action sensible (suppression du compte, US-25). */
final class ConfirmationMotDePasseRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Length(max: 128)]
        public readonly string $motDePasse = '',
    ) {
    }
}
