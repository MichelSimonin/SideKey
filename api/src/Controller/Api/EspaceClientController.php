<?php

declare(strict_types=1);

namespace App\Controller\Api;

use App\Dto\Request\CodeA2fRequest;
use App\Dto\Request\ConfirmationMotDePasseRequest;
use App\Dto\Request\DesactivationA2fRequest;
use App\Dto\Request\ModifierProfilRequest;
use App\Dto\Response\UtilisateurResponse;
use App\Security\Http\QrCode;
use App\Security\Utilisateur;
use App\Service\Auth\ComptesUtilisateurs;
use App\Service\Compte\EspaceClientService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * Espace client (E10) : profil, A2F facultative, export et suppression des données. Toutes les routes exigent un jeton
 * d'accès (access_control) et n'agissent que sur le compte du jeton : aucun identifiant de compte n'est accepté en entrée.
 * Réponses `no-store` : données personnelles et secrets d'enrôlement.
 */
#[Route('/api/moi', name: 'api_moi_')]
final class EspaceClientController
{
    public function __construct(
        private readonly EspaceClientService $espace,
        private readonly ComptesUtilisateurs $comptes,
    ) {
    }

    #[Route('', name: 'modifier', methods: ['PATCH'])]
    public function modifier(Request $requete, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] ModifierProfilRequest $corps): JsonResponse
    {
        $this->espace->modifierProfil($utilisateur->compte, trim($corps->prenom), trim($corps->nom), $corps->langue, mb_strtolower(trim($corps->email)), $corps->motDePasseActuel, $requete->getClientIp());
        $compte = $this->comptes->parId($utilisateur->compte->id) ?? $utilisateur->compte;

        return self::json(['utilisateur' => UtilisateurResponse::depuis($compte)]);
    }

    #[Route('/export', name: 'export', methods: ['GET'])]
    public function exporter(Request $requete, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        $export = $this->espace->exporter($utilisateur->compte, $requete->getClientIp());
        $reponse = self::json(['profil' => $export->profil, 'commandes' => $export->commandes, 'exporteLe' => (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM)]);
        $reponse->headers->set('Content-Disposition', 'attachment; filename="sidekey-mes-donnees.json"');

        return $reponse;
    }

    #[Route('/suppression', name: 'suppression', methods: ['POST'])]
    public function supprimer(Request $requete, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] ConfirmationMotDePasseRequest $corps): Response
    {
        $this->espace->supprimer($utilisateur->compte, $corps->motDePasse, $requete->getClientIp(), $utilisateur->jti, $utilisateur->expiration, $utilisateur->familleId);

        return new Response(null, Response::HTTP_NO_CONTENT, ['Cache-Control' => 'no-store']);
    }

    #[Route('/a2f/enrolement', name: 'a2f_enrolement', methods: ['POST'])]
    public function demarrerA2f(#[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        $enrolement = $this->espace->demarrerA2f($utilisateur->compte);

        return self::json(['secret' => $enrolement->secret, 'uri' => $enrolement->uri, 'qrCode' => QrCode::uriDonnees($enrolement->uri)]);
    }

    #[Route('/a2f/activation', name: 'a2f_activation', methods: ['POST'])]
    public function activerA2f(Request $requete, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] CodeA2fRequest $corps): JsonResponse
    {
        return self::json(['codesSecours' => $this->espace->activerA2f($utilisateur->compte, $corps->code, (string) $requete->getClientIp())]);
    }

    #[Route('/a2f/desactivation', name: 'a2f_desactivation', methods: ['POST'])]
    public function desactiverA2f(Request $requete, #[CurrentUser] Utilisateur $utilisateur, #[MapRequestPayload(acceptFormat: 'json')] DesactivationA2fRequest $corps): Response
    {
        $this->espace->desactiverA2f($utilisateur->compte, $corps->motDePasse, $corps->code, (string) $requete->getClientIp());

        return new Response(null, Response::HTTP_NO_CONTENT, ['Cache-Control' => 'no-store']);
    }

    /** @param array<string, mixed> $donnees */
    private static function json(array $donnees): JsonResponse
    {
        $reponse = new JsonResponse($donnees);
        $reponse->headers->set('Cache-Control', 'no-store');

        return $reponse;
    }
}
