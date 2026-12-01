<?php

declare(strict_types=1);

namespace App\Exception;

/** Avis (P-01) : achat payé requis pour donner son avis (403, US-40) ou avis introuvable (404). */
final class AvisException extends ExceptionMetier
{
    private function __construct(string $cle, private readonly int $statutHttp)
    {
        parent::__construct($cle);
    }

    public static function achatRequis(): self
    {
        return new self('error.avis_achat_requis', 403);
    }

    public static function introuvable(): self
    {
        return new self('error.avis_introuvable', 404);
    }

    public function codeHttp(): int
    {
        return $this->statutHttp;
    }
}
