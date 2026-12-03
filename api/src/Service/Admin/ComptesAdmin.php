<?php

declare(strict_types=1);

namespace App\Service\Admin;

interface ComptesAdmin
{
    /** @return array{comptes: list<CompteAdmin>, total: int} */
    public function lister(?string $recherche, int $page, int $parPage): array;

    /**
     * Remplace le rôle du compte, sous verrou de la ligne : introuvable si le compte n'existe pas (ou est anonymisé),
     * refusé si le compte visé est administrateur.
     */
    public function changerRole(string $utilisateurId, string $role): ChangementRole;
}
