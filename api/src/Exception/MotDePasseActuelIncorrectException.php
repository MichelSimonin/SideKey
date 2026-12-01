<?php

declare(strict_types=1);

namespace App\Exception;

/**
 * Le mot de passe actuel saisi pour confirmer une action sensible est faux (422, erreur rattachée au champ). Le message
 * est le même quelle que soit la cause : il ne dit rien du mot de passe.
 */
final class MotDePasseActuelIncorrectException extends ExceptionMetier
{
    public function __construct(private readonly string $champ = 'motDePasse')
    {
        parent::__construct('error.unprocessable');
    }

    public function codeHttp(): int
    {
        return 422;
    }

    public function erreursChamps(): array
    {
        return [$this->champ => 'error.mot_de_passe_actuel_incorrect'];
    }
}
