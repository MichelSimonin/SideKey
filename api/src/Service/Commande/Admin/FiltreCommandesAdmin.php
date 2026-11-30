<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

/** Critères de la liste des commandes du back-office, déjà validés par le DTO de requête. */
final class FiltreCommandesAdmin
{
    public const STATUTS = ['EN_ATTENTE_PAIEMENT', 'A_VERIFIER', 'PAYEE', 'EXPIREE', 'ANNULEE', 'REMBOURSEE'];

    public function __construct(
        /** null : tous les statuts */
        public readonly ?string $statut = null,
        /** Début de la référence ou partie de l'e-mail du client */
        public readonly ?string $recherche = null,
        public readonly int $page = 1,
    ) {
    }

    /** La file « à vérifier » se traite dans l'ordre d'arrivée ; les autres listes montrent d'abord les plus récentes. */
    public function plusAnciennesDabord(): bool
    {
        return 'A_VERIFIER' === $this->statut;
    }
}
