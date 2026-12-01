<?php

declare(strict_types=1);

namespace App\Controller\Admin;

use App\Dto\Request\ChangementRoleRequest;
use App\Dto\Request\RechercheComptesRequest;
use App\Security\Permission;
use App\Security\Utilisateur;
use App\Service\Admin\CompteAdmin;
use App\Service\Admin\GestionComptes;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/** Comptes et rôles (US-55, écran E16) : ADMIN seul, avec second facteur (RbacVoter). */
#[Route('/api/admin/utilisateurs', name: 'api_admin_utilisateurs_')]
#[IsGranted(Permission::GererRolesEtAudit->value)]
final class UtilisateursAdminController
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(private readonly GestionComptes $comptes)
    {
    }

    #[Route('', name: 'liste', methods: ['GET'])]
    public function liste(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] RechercheComptesRequest $criteres = new RechercheComptesRequest()): JsonResponse
    {
        $resultat = $this->comptes->lister($criteres->q, $criteres->page);

        return ReponseAdmin::json([
            'comptes' => array_map(static fn (CompteAdmin $c): array => [
                'id' => $c->id,
                'prenom' => $c->prenom,
                'nom' => $c->nom,
                'email' => $c->email,
                'roles' => $c->roles,
                'a2fActive' => $c->a2fActive,
                'actif' => $c->actif,
                'derniereConnexion' => $c->derniereConnexion?->format(\DateTimeInterface::ATOM),
            ], $resultat['comptes']),
            'total' => $resultat['total'],
            'page' => $criteres->page,
            'nombrePages' => max(1, (int) ceil($resultat['total'] / GestionComptes::PAR_PAGE)),
        ]);
    }

    #[Route('/{id}/role', name: 'role', requirements: ['id' => self::UUID], methods: ['PUT'])]
    public function changerRole(Request $requete, string $id, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] ChangementRoleRequest $corps): Response
    {
        $this->comptes->changerRole(strtolower($id), $corps->role, $utilisateur->compte->id, $requete->getClientIp());

        return ReponseAdmin::vide();
    }
}
