<?php

declare(strict_types=1);

namespace App\Repository;

use App\Exception\EmailDejaUtiliseException;
use App\Service\Compte\ComptesClients;
use App\Service\Panier\PanierId;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;

/**
 * Espace client (P-05, P-06) en SQL paramétré avec le compte sk_app. L'unicité de l'e-mail est garantie par l'index de la
 * base (pas de SELECT préalable : pas de course). L'anonymisation se fait en une transaction : identité, secrets, codes
 * de secours et accès disparaissent ensemble ; les commandes restent (pièces comptables).
 */
final class EspaceClientRepository implements ComptesClients
{
    public function __construct(private readonly Connection $connexion)
    {
    }

    public function modifierProfil(string $utilisateurId, string $prenom, string $nom, string $langue, string $email): void
    {
        $this->verifier($utilisateurId);
        try {
            $this->connexion->executeStatement(
                <<<'SQL'
                    UPDATE utilisateur
                       SET prenom = :prenom, nom = :nom, langue_code = :langue,
                           email_verifie = CASE WHEN lower(email) = lower(:email) THEN email_verifie ELSE false END,
                           email = :email, modifie_le = now()
                     WHERE id = :id::uuid AND anonymise_le IS NULL
                    SQL,
                ['prenom' => $prenom, 'nom' => $nom, 'langue' => $langue, 'email' => $email, 'id' => strtolower($utilisateurId)],
            );
        } catch (UniqueConstraintViolationException) {
            throw new EmailDejaUtiliseException();
        }
    }

    public function desactiverA2f(string $utilisateurId): void
    {
        $this->verifier($utilisateurId);
        $id = strtolower($utilisateurId);
        $this->connexion->transactional(static function (Connection $c) use ($id): void {
            $c->executeStatement('UPDATE utilisateur SET a2f_active = false, totp_secret_chiffre = NULL, modifie_le = now() WHERE id = :id::uuid', ['id' => $id]);
            $c->executeStatement('DELETE FROM code_secours WHERE utilisateur_id = :id::uuid', ['id' => $id]);
        });
    }

    public function anonymiser(string $utilisateurId, string $hachageInutilisable): void
    {
        $this->verifier($utilisateurId);
        $id = strtolower($utilisateurId);
        $this->connexion->transactional(static function (Connection $c) use ($id, $hachageInutilisable): void {
            $c->executeStatement(
                <<<'SQL'
                    UPDATE utilisateur
                       SET email = 'anonyme-' || id::text || '@anonyme.invalid', prenom = 'Anonyme', nom = 'Anonyme',
                           mot_de_passe_hash = :hash, totp_secret_chiffre = NULL, a2f_active = false, email_verifie = false,
                           actif = false, anonymise_le = now(), modifie_le = now()
                     WHERE id = :id::uuid AND anonymise_le IS NULL
                    SQL,
                ['hash' => $hachageInutilisable, 'id' => $id],
            );
            $c->executeStatement('DELETE FROM code_secours WHERE utilisateur_id = :id::uuid', ['id' => $id]);
        });
    }

    private function verifier(string $id): void
    {
        if (!PanierId::estUuid($id)) {
            throw new \InvalidArgumentException('Identifiant invalide.');
        }
    }
}
