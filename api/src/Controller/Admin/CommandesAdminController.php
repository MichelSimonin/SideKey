<?php

declare(strict_types=1);

namespace App\Controller\Admin;

use App\Dto\Request\RechercheCommandesAdminRequest;
use App\Dto\Response\CommandeAdminResponse;
use App\Security\Permission;
use App\Security\Utilisateur;
use App\Service\Commande\Admin\GestionCommandes;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Back-office : commandes et file « à vérifier » (US-54, US-56, écran E14).
 * Consulter : GESTIONNAIRE et ADMIN. Valider ou refuser une commande suspecte : ADMIN seul (CDC §11.5).
 * Les deux exigent en plus le second facteur de la session (RbacVoter, permissions du back-office).
 */
#[Route('/api/admin/commandes', name: 'api_admin_commandes_')]
#[IsGranted(Permission::ConsulterCommandes->value)]
final class CommandesAdminController
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(private readonly GestionCommandes $commandes)
    {
    }

    #[Route('', name: 'liste', methods: ['GET'])]
    public function liste(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] RechercheCommandesAdminRequest $criteres = new RechercheCommandesAdminRequest()): JsonResponse
    {
        return ReponseAdmin::json(CommandeAdminResponse::page($this->commandes->lister($criteres->versFiltre())));
    }

    #[Route('/{reference}', name: 'detail', requirements: ['reference' => self::UUID], methods: ['GET'])]
    public function detail(string $reference): JsonResponse
    {
        return ReponseAdmin::json(CommandeAdminResponse::detail($this->commandes->detail($reference)));
    }

    #[Route('/{reference}/validation', name: 'valider', requirements: ['reference' => self::UUID], methods: ['POST'])]
    #[IsGranted(Permission::ValiderCommandeSuspecte->value)]
    public function valider(Request $requete, string $reference, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return ReponseAdmin::json(CommandeAdminResponse::detail($this->commandes->valider($reference, $utilisateur->compte->id, $requete->getClientIp())));
    }

    #[Route('/{reference}/refus', name: 'refuser', requirements: ['reference' => self::UUID], methods: ['POST'])]
    #[IsGranted(Permission::ValiderCommandeSuspecte->value)]
    public function refuser(Request $requete, string $reference, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return ReponseAdmin::json(CommandeAdminResponse::detail($this->commandes->refuser($reference, $utilisateur->compte->id, $requete->getClientIp())));
    }
}
