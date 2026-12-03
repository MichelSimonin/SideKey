<?php

declare(strict_types=1);

namespace App\Repository;

use App\Service\Admin\CompteAdmin;
use App\Service\Admin\ChangementRole;
use App\Service\Admin\ComptesAdmin;
use App\Service\Panier\PanierId;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\ParameterType;

/**
 * Comptes du back-office (US-55) : projection explicite (jamais mot_de_passe_hash ni totp_secret_chiffre), recherche à
 * jokers échappés, comptes anonymisés exclus. Le rôle est remplacé dans une transaction : un compte a toujours un rôle.
 */
final class ComptesAdminRepository implements ComptesAdmin
{
    public function __construct(private readonly Connection $connexion)
    {
    }

    public function lister(?string $recherche, int $page, int $parPage): array
    {
        $filtre = 'u.anonymise_le IS NULL';
        $params = [];
        if (null !== $recherche && '' !== trim($recherche)) {
            $filtre .= " AND (u.email ILIKE :q ESCAPE '\\' OR (u.prenom || ' ' || u.nom) ILIKE :q ESCAPE '\\')";
            $params['q'] = '%'.addcslashes(trim($recherche), '%_\\').'%';
        }
        $total = (int) $this->connexion->fetchOne("SELECT count(*) FROM utilisateur u WHERE $filtre", $params);
        $lignes = $this->connexion->fetchAllAssociative(
            <<<SQL
                SELECT u.id::text AS id, u.prenom, u.nom, u.email, u.a2f_active, u.actif, u.derniere_connexion,
                       string_agg(r.role_code, ',' ORDER BY r.role_code) AS roles
                  FROM utilisateur u
                  LEFT JOIN utilisateur_role r ON r.utilisateur_id = u.id
                 WHERE $filtre
                 GROUP BY u.id
                 ORDER BY bool_or(r.role_code <> 'CLIENT') DESC, u.nom, u.prenom, u.id
                 LIMIT :limite OFFSET :decalage
                SQL,
            $params + ['limite' => $parPage, 'decalage' => ($page - 1) * $parPage],
            ['limite' => ParameterType::INTEGER, 'decalage' => ParameterType::INTEGER],
        );

        return [
            'comptes' => array_map(static fn (array $l): CompteAdmin => new CompteAdmin(
                (string) $l['id'],
                (string) $l['prenom'],
                (string) $l['nom'],
                (string) $l['email'],
                null === $l['roles'] ? [] : explode(',', (string) $l['roles']),
                (bool) $l['a2f_active'],
                (bool) $l['actif'],
                null === $l['derniere_connexion'] ? null : new \DateTimeImmutable((string) $l['derniere_connexion']),
            ), $lignes),
            'total' => $total,
        ];
    }

    public function changerRole(string $utilisateurId, string $role): ChangementRole
    {
        if (!PanierId::estUuid($utilisateurId)) {
            return ChangementRole::Introuvable;
        }
        $id = strtolower($utilisateurId);

        return $this->connexion->transactional(static function (Connection $c) use ($id, $role): ChangementRole {
            $existe = $c->fetchOne('SELECT 1 FROM utilisateur WHERE id = :id::uuid AND anonymise_le IS NULL FOR UPDATE', ['id' => $id]);
            if (false === $existe) {
                return ChangementRole::Introuvable;
            }
            // Contrôle sous verrou : un administrateur ne peut pas en rétrograder un autre.
            $admin = $c->fetchOne("SELECT 1 FROM utilisateur_role WHERE utilisateur_id = :id::uuid AND role_code = 'ADMIN'", ['id' => $id]);
            if (false !== $admin) {
                return ChangementRole::CibleAdministrateur;
            }
            $c->executeStatement('DELETE FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $id]);
            $c->executeStatement('INSERT INTO utilisateur_role (utilisateur_id, role_code) VALUES (:id::uuid, :role)', ['id' => $id, 'role' => $role]);
            $c->executeStatement('UPDATE utilisateur SET modifie_le = now() WHERE id = :id::uuid', ['id' => $id]);

            return ChangementRole::Fait;
        });
    }
}
