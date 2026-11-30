<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * F-10 — Statut REMBOURSE du paiement et fonction fn_refuser_commande (refus d'une commande à vérifier).
 *
 * Le SQL vit dans api/sql/ (source unique, relue en PR et jouée aussi par la CI avec psql).
 * Chaque fichier contient plusieurs commandes (et un corps PL/pgSQL) : il est envoyé d'un bloc par
 * executeStatement(), car addSql() passe par une requête préparée, que PostgreSQL limite à une seule commande.
 */
final class Version20261130090000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Paiement REMBOURSE et fonction fn_refuser_commande (F-10)';
    }

    public function up(Schema $schema): void
    {
        $this->connection->executeStatement($this->sql('schema/006_paiement_rembourse.sql'));
        $this->connection->executeStatement($this->sql('functions/003_refus_commande.sql'));
    }

    public function down(Schema $schema): void
    {
        $this->connection->executeStatement($this->sql('functions/003_refus_commande.down.sql'));
        $this->connection->executeStatement($this->sql('schema/006_paiement_rembourse.down.sql'));
    }

    private function sql(string $fichier): string
    {
        $contenu = file_get_contents(__DIR__ . '/../sql/' . $fichier);
        if (false === $contenu) {
            throw new \RuntimeException(sprintf('Fichier SQL introuvable : %s', $fichier));
        }

        return $contenu;
    }
}
