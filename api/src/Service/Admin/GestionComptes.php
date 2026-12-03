<?php

declare(strict_types=1);

namespace App\Service\Admin;

use App\Exception\GestionComptesException;
use App\Service\Audit\JournalAudit;

/**
 * Gestion des comptes et des rôles (US-55, écran E16), réservée à l'ADMIN avec A2F. Un rôle du back-office devra
 * activer l'A2F à sa prochaine connexion (F-04) ; le changement est tracé, sans donnée personnelle dans la trace.
 */
final class GestionComptes
{
    public const ROLES = ['CLIENT', 'MODERATEUR', 'GESTIONNAIRE', 'ADMIN'];
    /** Rôles qu'un administrateur peut donner : le rôle ADMIN ne s'attribue pas depuis le back-office. */
    public const ROLES_ATTRIBUABLES = ['CLIENT', 'MODERATEUR', 'GESTIONNAIRE'];
    public const PAR_PAGE = 25;

    public function __construct(
        private readonly ComptesAdmin $comptes,
        private readonly JournalAudit $audit,
    ) {
    }

    /** @return array{comptes: list<CompteAdmin>, total: int} */
    public function lister(?string $recherche, int $page): array
    {
        return $this->comptes->lister($recherche, $page, self::PAR_PAGE);
    }

    /**
     * @throws GestionComptesException son propre rôle (409), rôle ADMIN demandé ou compte visé administrateur (403),
     *                                 compte introuvable (404)
     */
    public function changerRole(string $utilisateurId, string $role, string $acteurId, ?string $ip): void
    {
        if (0 === strcasecmp($utilisateurId, $acteurId)) {
            throw GestionComptesException::soiMeme();
        }
        if (!\in_array($role, self::ROLES_ATTRIBUABLES, true)) {
            throw GestionComptesException::roleAdministrateur();
        }
        match ($this->comptes->changerRole($utilisateurId, $role)) {
            ChangementRole::Fait => null,
            ChangementRole::Introuvable => throw GestionComptesException::introuvable(),
            ChangementRole::CibleAdministrateur => throw GestionComptesException::roleAdministrateur(),
        };
        $this->audit->tracer(JournalAudit::ROLE_MODIFIE, 'utilisateur', $utilisateurId, $acteurId, $ip);
    }
}
