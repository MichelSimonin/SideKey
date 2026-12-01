<?php

declare(strict_types=1);

namespace App\Repository;

use App\Service\Admin\LectureTableauDeBord;
use App\Service\Admin\TableauDeBord;
use Doctrine\DBAL\Connection;

/**
 * Tableau de bord (P-12) : agrégats en lecture seule, calculés par PostgreSQL (une requête par bloc, aucune boucle côté
 * PHP). Le chiffre d'affaires compte les seules commandes PAYEE, à leur date de paiement ; le stock bas compare les clés
 * DISPONIBLE au seuil d'alerte de chaque offre active.
 */
final class TableauDeBordRepository implements LectureTableauDeBord
{
    public function __construct(private readonly Connection $connexion)
    {
    }

    public function lire(): TableauDeBord
    {
        $chiffres = $this->connexion->fetchAssociative(
            <<<'SQL'
                SELECT
                    COALESCE(SUM(montant_total) FILTER (WHERE statut = 'PAYEE' AND payee_le >= date_trunc('day', now())), 0) * 100 AS ca_jour,
                    COALESCE(SUM(montant_total) FILTER (WHERE statut = 'PAYEE' AND payee_le >= date_trunc('day', now()) - interval '1 day'
                                                              AND payee_le < date_trunc('day', now())), 0) * 100 AS ca_hier,
                    count(*) FILTER (WHERE cree_le >= date_trunc('day', now())) AS commandes_jour,
                    count(*) FILTER (WHERE cree_le >= date_trunc('day', now()) AND statut = 'EN_ATTENTE_PAIEMENT') AS en_attente_jour,
                    count(*) FILTER (WHERE statut = 'A_VERIFIER') AS a_verifier
                  FROM commande
                SQL,
        );
        if (false === $chiffres) {
            $chiffres = [];
        }

        $ventes = $this->connexion->fetchAllAssociative(
            <<<'SQL'
                SELECT to_char(j.jour, 'YYYY-MM-DD') AS jour, COALESCE(SUM(c.montant_total), 0) * 100 AS centimes
                  FROM generate_series(current_date - 6, current_date, interval '1 day') AS j(jour)
                  LEFT JOIN commande c ON c.statut = 'PAYEE' AND c.payee_le::date = j.jour::date
                 GROUP BY j.jour
                 ORDER BY j.jour
                SQL,
        );

        $stockBas = $this->connexion->fetchAllAssociative(
            <<<'SQL'
                SELECT o.id::text AS offre_id, j.titre AS jeu, p.libelle AS plateforme, o.seuil_alerte AS seuil,
                       count(k.id) FILTER (WHERE k.statut = 'DISPONIBLE') AS stock
                  FROM offre o
                  JOIN jeu j ON j.id = o.jeu_id AND j.actif
                  JOIN plateforme p ON p.id = o.plateforme_id
                  LEFT JOIN cle_licence k ON k.offre_id = o.id
                 WHERE o.actif
                 GROUP BY o.id, j.titre, p.libelle, o.seuil_alerte
                HAVING count(k.id) FILTER (WHERE k.statut = 'DISPONIBLE') <= o.seuil_alerte
                 ORDER BY stock, j.titre
                SQL,
        );

        return new TableauDeBord(
            (int) round((float) ($chiffres['ca_jour'] ?? 0)),
            (int) round((float) ($chiffres['ca_hier'] ?? 0)),
            (int) ($chiffres['commandes_jour'] ?? 0),
            (int) ($chiffres['en_attente_jour'] ?? 0),
            (int) ($chiffres['a_verifier'] ?? 0),
            \count($stockBas),
            array_map(static fn (array $v): array => ['jour' => (string) $v['jour'], 'centimes' => (int) round((float) $v['centimes'])], $ventes),
            array_map(static fn (array $s): array => [
                'offreId' => (string) $s['offre_id'],
                'jeu' => (string) $s['jeu'],
                'plateforme' => (string) $s['plateforme'],
                'stock' => (int) $s['stock'],
                'seuil' => (int) $s['seuil'],
            ], \array_slice($stockBas, 0, 8)),
        );
    }
}
