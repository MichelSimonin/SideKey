<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/**
 * Détail d'une commande pour le back-office : de quoi décider d'une commande « à vérifier » (ancienneté du compte,
 * première commande, paiements) sans jamais montrer de clé de licence ni de donnée de carte au-delà des 4 derniers chiffres.
 */
final class CommandeAdminDetail
{
    /**
     * @param list<LigneCommandeAdmin> $lignes
     * @param list<PaiementAdmin>      $paiements
     * @param list<EtapeHistorique>    $historique du plus ancien au plus récent
     */
    public function __construct(
        public readonly string $id,
        public readonly string $reference,
        public readonly string $statut,
        public readonly int $montantCentimes,
        public readonly \DateTimeImmutable $creeLe,
        public readonly ?\DateTimeImmutable $payeeLe,
        public readonly ClientCommande $client,
        public readonly array $lignes,
        public readonly array $paiements,
        public readonly array $historique,
    ) {
    }

    public function aVerifier(): bool
    {
        return 'A_VERIFIER' === $this->statut;
    }
}
