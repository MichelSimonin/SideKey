<?php

declare(strict_types=1);

namespace App\Repository;

use App\Service\Avis\RegistreAvis;
use App\Service\Panier\PanierId;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\ParameterType;

/**
 * Avis (P-01) en SQL paramétré. Auteur réduit au prénom et à l'initiale du nom ; jamais d'e-mail ni d'identifiant de compte
 * dans une réponse. L'unicité par client et par jeu (RG-31) est garantie par uq_avis_utilisateur_jeu : l'écriture est un
 * upsert qui renvoie l'avis en modération.
 */
final class AvisRepository implements RegistreAvis
{
    public function __construct(private readonly Connection $connexion)
    {
    }

    public function jeuActif(string $slug): ?string
    {
        $id = $this->connexion->fetchOne('SELECT id::text FROM jeu WHERE slug = :slug AND actif', ['slug' => $slug]);

        return false === $id ? null : (string) $id;
    }

    public function aAchete(string $utilisateurId, string $jeuId): bool
    {
        return false !== $this->connexion->fetchOne(
            <<<'SQL'
                SELECT 1 FROM commande c
                  JOIN ligne_commande l ON l.commande_id = c.id
                  JOIN offre o ON o.id = l.offre_id
                 WHERE c.utilisateur_id = :utilisateur::uuid AND o.jeu_id = :jeu::uuid AND c.statut = 'PAYEE'
                 LIMIT 1
                SQL,
            ['utilisateur' => $utilisateurId, 'jeu' => $jeuId],
        );
    }

    public function publies(string $jeuId, int $page, int $parPage): array
    {
        $total = (int) $this->connexion->fetchOne("SELECT count(*) FROM avis WHERE jeu_id = :jeu::uuid AND statut_moderation = 'PUBLIE'", ['jeu' => $jeuId]);
        $lignes = $this->connexion->fetchAllAssociative(
            "SELECT a.id::text AS id, a.note, a.commentaire, u.prenom || ' ' || left(u.nom, 1) || '.' AS auteur, a.langue_code, a.cree_le
               FROM avis a JOIN utilisateur u ON u.id = a.utilisateur_id
              WHERE a.jeu_id = :jeu::uuid AND a.statut_moderation = 'PUBLIE'
              ORDER BY coalesce(a.modifie_le, a.cree_le) DESC, a.id
              LIMIT :limite OFFSET :decalage",
            ['jeu' => $jeuId, 'limite' => $parPage, 'decalage' => ($page - 1) * $parPage],
            ['limite' => ParameterType::INTEGER, 'decalage' => ParameterType::INTEGER],
        );

        return [
            'avis' => array_map(static fn (array $l): array => [
                'id' => (string) $l['id'],
                'note' => (int) $l['note'],
                'commentaire' => (string) $l['commentaire'],
                'auteur' => (string) $l['auteur'],
                'langue' => trim((string) $l['langue_code']),
                'creeLe' => self::date((string) $l['cree_le']),
            ], $lignes),
            'total' => $total,
        ];
    }

    public function duClient(string $utilisateurId, string $jeuId): ?array
    {
        $l = $this->connexion->fetchAssociative(
            'SELECT id::text AS id, note, commentaire, statut_moderation, motif_refus, cree_le, modifie_le
               FROM avis WHERE utilisateur_id = :utilisateur::uuid AND jeu_id = :jeu::uuid',
            ['utilisateur' => $utilisateurId, 'jeu' => $jeuId],
        );
        if (false === $l) {
            return null;
        }

        return [
            'id' => (string) $l['id'],
            'note' => (int) $l['note'],
            'commentaire' => (string) $l['commentaire'],
            'statut' => (string) $l['statut_moderation'],
            'motifRefus' => null === $l['motif_refus'] ? null : (string) $l['motif_refus'],
            'creeLe' => self::date((string) $l['cree_le']),
            'modifieLe' => null === $l['modifie_le'] ? null : self::date((string) $l['modifie_le']),
        ];
    }

    public function enregistrer(string $utilisateurId, string $jeuId, int $note, string $commentaire, string $langue): string
    {
        return (string) $this->connexion->fetchOne(
            <<<'SQL'
                INSERT INTO avis (note, commentaire, utilisateur_id, jeu_id, langue_code)
                VALUES (:note, :commentaire, :utilisateur::uuid, :jeu::uuid, :langue)
                ON CONFLICT ON CONSTRAINT uq_avis_utilisateur_jeu DO UPDATE
                   SET note = EXCLUDED.note, commentaire = EXCLUDED.commentaire, langue_code = EXCLUDED.langue_code,
                       statut_moderation = 'EN_ATTENTE', motif_refus = NULL, modifie_le = now()
                RETURNING id::text
                SQL,
            ['note' => $note, 'commentaire' => $commentaire, 'utilisateur' => $utilisateurId, 'jeu' => $jeuId, 'langue' => $langue],
            ['note' => ParameterType::INTEGER],
        );
    }

    public function supprimer(string $utilisateurId, string $jeuId): bool
    {
        return $this->connexion->executeStatement(
            'DELETE FROM avis WHERE utilisateur_id = :utilisateur::uuid AND jeu_id = :jeu::uuid',
            ['utilisateur' => $utilisateurId, 'jeu' => $jeuId],
        ) > 0;
    }

    public function aModerer(string $statut, int $page, int $parPage): array
    {
        $compteurs = ['EN_ATTENTE' => 0, 'PUBLIE' => 0, 'REFUSE' => 0];
        foreach ($this->connexion->fetchAllKeyValue('SELECT statut_moderation, count(*) FROM avis GROUP BY statut_moderation') as $cle => $nombre) {
            $compteurs[(string) $cle] = (int) $nombre;
        }
        $lignes = $this->connexion->fetchAllAssociative(
            "SELECT a.id::text AS id, a.note, a.commentaire, a.statut_moderation, a.motif_refus, a.langue_code, a.cree_le, a.modifie_le,
                    u.prenom || ' ' || left(u.nom, 1) || '.' AS auteur, j.titre, j.slug
               FROM avis a
               JOIN utilisateur u ON u.id = a.utilisateur_id
               JOIN jeu j ON j.id = a.jeu_id
              WHERE a.statut_moderation = :statut
              ORDER BY coalesce(a.modifie_le, a.cree_le), a.id
              LIMIT :limite OFFSET :decalage",
            ['statut' => $statut, 'limite' => $parPage, 'decalage' => ($page - 1) * $parPage],
            ['limite' => ParameterType::INTEGER, 'decalage' => ParameterType::INTEGER],
        );

        return [
            'avis' => array_map(static fn (array $l): array => [
                'id' => (string) $l['id'],
                'note' => (int) $l['note'],
                'commentaire' => (string) $l['commentaire'],
                'statut' => (string) $l['statut_moderation'],
                'motifRefus' => null === $l['motif_refus'] ? null : (string) $l['motif_refus'],
                'langue' => trim((string) $l['langue_code']),
                'auteur' => (string) $l['auteur'],
                'jeu' => ['titre' => (string) $l['titre'], 'slug' => (string) $l['slug']],
                'creeLe' => self::date((string) $l['cree_le']),
                'modifieLe' => null === $l['modifie_le'] ? null : self::date((string) $l['modifie_le']),
            ], $lignes),
            'total' => $compteurs[$statut] ?? 0,
            'compteurs' => $compteurs,
        ];
    }

    public function moderer(string $avisId, string $statut, ?string $motif): bool
    {
        if (!PanierId::estUuid($avisId)) {
            return false;
        }

        return $this->connexion->executeStatement(
            'UPDATE avis SET statut_moderation = :statut, motif_refus = :motif, modifie_le = now() WHERE id = :id::uuid',
            ['statut' => $statut, 'motif' => $motif, 'id' => strtolower($avisId)],
        ) > 0;
    }

    private static function date(string $valeur): string
    {
        return (new \DateTimeImmutable($valeur))->format(\DateTimeInterface::ATOM);
    }
}
