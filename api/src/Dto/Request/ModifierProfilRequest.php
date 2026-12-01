<?php

declare(strict_types=1);

namespace App\Dto\Request;

use Symfony\Component\Validator\Constraints as Assert;

/** Corps de PATCH /api/moi (US-24) : identité, e-mail et langue. Ni rôle, ni état, ni secret : un champ inconnu est ignoré. */
final class ModifierProfilRequest
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 80)]
        #[Assert\Regex(pattern: '/^[^<>\p{C}]*$/u', message: 'name.forbidden_characters')]
        public readonly string $prenom = '',

        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 80)]
        #[Assert\Regex(pattern: '/^[^<>\p{C}]*$/u', message: 'name.forbidden_characters')]
        public readonly string $nom = '',

        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 254)]
        #[Assert\Email(mode: Assert\Email::VALIDATION_MODE_HTML5)]
        public readonly string $email = '',

        #[Assert\Choice(choices: ['fr', 'en'])]
        public readonly string $langue = 'fr',

        // Exigé seulement si l'e-mail change (vérifié par le service, sans en dire plus que « incorrect »).
        #[Assert\Length(max: 128)]
        public readonly ?string $motDePasseActuel = null,
    ) {
    }
}
