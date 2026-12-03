<?php

declare(strict_types=1);

namespace App\Exception;

/**
 * Gestion des comptes (US-55) : compte introuvable (404), changement de son propre rôle (409, un administrateur ne
 * peut pas se retirer ses droits par erreur ni s'en donner d'autres), rôle ADMIN donné ou retiré (403 : les comptes
 * administrateurs ne se gèrent pas depuis le back-office, un administrateur ne peut ni en créer ni en rétrograder).
 */
final class GestionComptesException extends ExceptionMetier
{
    private function __construct(string $cle, private readonly int $statutHttp)
    {
        parent::__construct($cle);
    }

    public static function introuvable(): self
    {
        return new self('error.utilisateur_introuvable', 404);
    }

    public static function soiMeme(): self
    {
        return new self('error.role_soi_meme', 409);
    }

    public static function roleAdministrateur(): self
    {
        return new self('error.role_administrateur', 403);
    }

    public function codeHttp(): int
    {
        return $this->statutHttp;
    }
}
