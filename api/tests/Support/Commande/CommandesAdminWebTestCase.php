<?php

declare(strict_types=1);

namespace App\Tests\Support\Commande;

use App\Tests\Support\Paiement\PaiementWebTestCase;

/**
 * Base des tests HTTP du back-office des commandes et du journal d'audit (F-10) : API réelle, PostgreSQL et Redis réels.
 * Les commandes « à vérifier » sont produites par le vrai parcours (commande puis paiement accepté, RG-14) ; les comptes du
 * back-office sont ceux du jeu d'essai, avec A2F validée.
 */
abstract class CommandesAdminWebTestCase extends PaiementWebTestCase
{
    public const ADMIN = 'admin@sidekey.test';
    public const GESTIONNAIRE = 'gestionnaire@sidekey.test';
    public const MODERATEUR = 'moderateur@sidekey.test';

    /**
     * Commande « à vérifier » : compte de moins de 24 h et montant supérieur à 150 € (RG-14).
     *
     * @return array{reference: string, acheteur: array{id: string, email: string, jeton: string}, offre: string, cles: list<string>}
     */
    protected function commandeAVerifier(int $quantite = 1): array
    {
        $acheteur = $this->acheteur(ancien: false);
        $offre = $this->creerOffre(prix: '160.00');
        $cles = $this->stocker($offre, $quantite + 1);
        $reference = $this->commander($acheteur, $offre, $quantite);
        $paiement = $this->payer($reference, $acheteur);
        self::assertSame('A_VERIFIER', $paiement['corps']['commande']['statut'] ?? null, json_encode($paiement['corps'], \JSON_THROW_ON_ERROR));

        return ['reference' => $reference, 'acheteur' => $acheteur, 'offre' => $offre, 'cles' => $cles];
    }

    /**
     * @return array{statut: int, corps: array<string, mixed>}
     */
    protected function admin(string $methode, string $uri, ?string $jeton = null, string $langue = 'fr'): array
    {
        $this->json($methode, $uri, null, $jeton ?? $this->jetonPour(self::ADMIN), ['HTTP_ACCEPT_LANGUAGE' => $langue]);
        $etat = $this->etat();

        return ['statut' => $etat['statut'], 'corps' => $etat['corps']];
    }

    protected function idCommande(string $reference): string
    {
        return (string) $this->connexion->fetchOne('SELECT id::text FROM commande WHERE reference = CAST(:r AS uuid)', ['r' => $reference]);
    }

    protected function idCompte(string $email): string
    {
        return (string) $this->connexion->fetchOne('SELECT id::text FROM utilisateur WHERE email = :e', ['e' => $email]);
    }
}
