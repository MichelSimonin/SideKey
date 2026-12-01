<?php

declare(strict_types=1);

namespace App\Dto\Request;

use App\Service\Admin\GestionComptes;
use Symfony\Component\Validator\Constraints as Assert;

/** Nouveau rôle d'un compte (US-55) : liste blanche des rôles de la table role. */
final class ChangementRoleRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Choice(choices: GestionComptes::ROLES)]
        public readonly string $role = '',
    ) {
    }
}
