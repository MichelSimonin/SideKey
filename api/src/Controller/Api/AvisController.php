<?php

declare(strict_types=1);

namespace App\Controller\Api;

use App\Dto\Request\AvisRequest;
use App\Dto\Request\PageAvisRequest;
use App\Security\Permission;
use App\Security\Utilisateur;
use App\Service\Avis\AvisService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Avis clients (P-01) : lecture publique des avis publiés d'un jeu (E03) ; avis du client connecté sur un jeu acheté
 * (US-40, US-41). Le client n'agit que sur son propre avis : aucun identifiant de compte n'est accepté en entrée.
 */
final class AvisController
{
    private const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';

    public function __construct(private readonly AvisService $avis)
    {
    }

    #[Route('/api/jeux/{slug}/avis', name: 'api_jeux_avis', requirements: ['slug' => self::SLUG], methods: ['GET'])]
    public function publies(string $slug, #[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] PageAvisRequest $criteres = new PageAvisRequest()): JsonResponse
    {
        $resultat = $this->avis->publies($slug, $criteres->page);
        $reponse = new JsonResponse($resultat + [
            'page' => $criteres->page,
            'nombrePages' => max(1, (int) ceil($resultat['total'] / AvisService::PAR_PAGE)),
        ]);
        $reponse->setPublic();
        $reponse->setMaxAge(60);

        return $reponse;
    }

    #[Route('/api/moi/avis/{slug}', name: 'api_moi_avis', requirements: ['slug' => self::SLUG], methods: ['GET'])]
    #[IsGranted(Permission::DeposerAvis->value)]
    public function monAvis(string $slug, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return self::prive($this->avis->duClient($utilisateur->compte->id, $slug));
    }

    #[Route('/api/moi/avis/{slug}', name: 'api_moi_avis_enregistrer', requirements: ['slug' => self::SLUG], methods: ['PUT'])]
    #[IsGranted(Permission::DeposerAvis->value)]
    public function enregistrer(string $slug, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] AvisRequest $corps): JsonResponse
    {
        $compte = $utilisateur->compte;

        return self::prive(['avis' => $this->avis->enregistrer($compte->id, $slug, (int) $corps->note, trim($corps->commentaire), $compte->langue)]);
    }

    #[Route('/api/moi/avis/{slug}', name: 'api_moi_avis_supprimer', requirements: ['slug' => self::SLUG], methods: ['DELETE'])]
    #[IsGranted(Permission::DeposerAvis->value)]
    public function supprimer(string $slug, #[CurrentUser] Utilisateur $utilisateur): Response
    {
        $this->avis->supprimer($utilisateur->compte->id, $slug);

        return new Response(null, Response::HTTP_NO_CONTENT, ['Cache-Control' => 'no-store']);
    }

    /** @param array<string, mixed> $donnees */
    private static function prive(array $donnees): JsonResponse
    {
        $reponse = new JsonResponse($donnees);
        $reponse->headers->set('Cache-Control', 'no-store');

        return $reponse;
    }
}
