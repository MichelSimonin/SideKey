<?php

declare(strict_types=1);

namespace App\Service\Admin;

interface ComptesAdmin
{
    /** @return array{comptes: list<CompteAdmin>, total: int} */
    public function lister(?string $recherche, int $page, int $parPage): array;

    /** Remplace le rôle du compte ; faux si le compte n'existe pas (ou est anonymisé). */
    public function changerRole(string $utilisateurId, string $role): bool;
}
