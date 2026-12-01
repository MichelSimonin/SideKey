<?php

declare(strict_types=1);

namespace App\Controller\Admin;

use App\Dto\Request\PageAvisRequest;
use App\Dto\Request\RefusAvisRequest;
use App\Security\Permission;
use App\Security\Utilisateur;
use App\Service\Avis\AvisService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/** Modération des avis (US-42, écran E15) : MODERATEUR et ADMIN, avec second facteur (RbacVoter). Décisions tracées. */
#[Route('/api/admin/avis', name: 'api_admin_avis_')]
#[IsGranted(Permission::Moderer->value)]
final class AvisAdminController
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(private readonly AvisService $avis)
    {
    }

    #[Route('', name: 'liste', methods: ['GET'])]
    public function liste(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] PageAvisRequest $criteres = new PageAvisRequest()): JsonResponse
    {
        $resultat = $this->avis->aModerer($criteres->statut, $criteres->page);

        return ReponseAdmin::json($resultat + [
            'page' => $criteres->page,
            'nombrePages' => max(1, (int) ceil($resultat['total'] / AvisService::PAR_PAGE_MODERATION)),
        ]);
    }

    #[Route('/{id}/publication', name: 'publication', requirements: ['id' => self::UUID], methods: ['POST'])]
    public function publier(Request $requete, string $id, #[CurrentUser] Utilisateur $utilisateur): Response
    {
        $this->avis->publier(strtolower($id), $utilisateur->compte->id, $requete->getClientIp());

        return ReponseAdmin::vide();
    }

    #[Route('/{id}/refus', name: 'refus', requirements: ['id' => self::UUID], methods: ['POST'])]
    public function refuser(Request $requete, string $id, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] RefusAvisRequest $corps): Response
    {
        $this->avis->refuser(strtolower($id), trim($corps->motif), $utilisateur->compte->id, $requete->getClientIp());

        return ReponseAdmin::vide();
    }
}
