<?php

declare(strict_types=1);

namespace App\Service\Avis;

/**
 * Stockage des avis (P-01) : lu et écrit par AvisService, implémenté par AvisRepository. Les auteurs ne sont exposés que
 * par leur prénom et l'initiale du nom (minimisation RGPD).
 *
 * @phpstan-type AvisPublic array{id: string, note: int, commentaire: string, auteur: string, langue: string, creeLe: string}
 * @phpstan-type MonAvis array{id: string, note: int, commentaire: string, statut: string, motifRefus: ?string, creeLe: string, modifieLe: ?string}
 * @phpstan-type AvisModere array{id: string, note: int, commentaire: string, statut: string, motifRefus: ?string, langue: string, auteur: string, jeu: array{titre: string, slug: string}, creeLe: string, modifieLe: ?string}
 */
interface RegistreAvis
{
    /** Identifiant d'un jeu actif, ou null. */
    public function jeuActif(string $slug): ?string;

    /** Le client a-t-il une commande PAYEE contenant une offre de ce jeu (US-40) ? */
    public function aAchete(string $utilisateurId, string $jeuId): bool;

    /** @return array{avis: list<AvisPublic>, total: int} */
    public function publies(string $jeuId, int $page, int $parPage): array;

    /** @return MonAvis|null */
    public function duClient(string $utilisateurId, string $jeuId): ?array;

    /** Crée ou remplace l'avis du client sur ce jeu, toujours renvoyé en modération (US-41) ; renvoie son identifiant. */
    public function enregistrer(string $utilisateurId, string $jeuId, int $note, string $commentaire, string $langue): string;

    public function supprimer(string $utilisateurId, string $jeuId): bool;

    /** @return array{avis: list<AvisModere>, total: int, compteurs: array<string, int>} */
    public function aModerer(string $statut, int $page, int $parPage): array;

    /** Change le statut d'un avis ; faux si l'avis n'existe pas. */
    public function moderer(string $avisId, string $statut, ?string $motif): bool;
}
