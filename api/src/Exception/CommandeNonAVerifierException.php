<?php

declare(strict_types=1);

namespace App\Exception;

/** Décision du back-office sur une commande qui n'est pas (ou plus) « à vérifier » : déjà validée ou refusée (409). */
final class CommandeNonAVerifierException extends ExceptionMetier
{
    public function __construct()
    {
        parent::__construct('error.commande_non_a_verifier');
    }

    public function codeHttp(): int
    {
        return 409;
    }
}
