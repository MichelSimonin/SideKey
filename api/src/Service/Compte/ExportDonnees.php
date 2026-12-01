<?php

declare(strict_types=1);

namespace App\Service\Compte;

/**
 * Export des données personnelles (droit d'accès et de portabilité, RGPD art. 15 et 20) : profil et commandes.
 * Les valeurs des clés de licence n'y figurent pas : elles restent consultables dans l'espace client, une à une et
 * journalisées (F-08). Aucun secret (mot de passe, A2F) n'est exporté.
 */
final class ExportDonnees
{
    /**
     * @param array<string, mixed>       $profil
     * @param list<array<string, mixed>> $commandes
     */
    public function __construct(
        public readonly array $profil,
        public readonly array $commandes,
    ) {
    }
}
