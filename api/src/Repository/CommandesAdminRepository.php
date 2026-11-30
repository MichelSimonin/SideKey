<?php

declare(strict_types=1);

namespace App\Repository;

use App\Exception\CommandeIntrouvableException;
use App\Exception\CommandeNonAVerifierException;
use App\Service\Audit\JournalAudit;
use App\Service\Commande\Admin\ClientCommande;
use App\Service\Commande\Admin\CommandeAdminDetail;
use App\Service\Commande\Admin\CommandeAdminResume;
use App\Service\Commande\Admin\CommandesAdmin;
use App\Service\Commande\Admin\DecisionCommande;
use App\Service\Commande\Admin\EtapeHistorique;
use App\Service\Commande\Admin\FiltreCommandesAdmin;
use App\Service\Commande\Admin\LigneCommandeAdmin;
use App\Service\Commande\Admin\PageCommandesAdmin;
use App\Service\Commande\Admin\PaiementAdmin;
use App\Service\Panier\PanierId;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\DriverException;
use Doctrine\DBAL\ParameterType;

/**
 * Commandes du back-office (DBAL, SQL paramétré, compte sk_app). Aucune colonne de clé de licence n'est lue.
 *
 * Décision sur une commande « à vérifier » — une transaction READ COMMITTED :
 *   1. auteur de l'historique posé pour la transaction (sidekey.auteur_id, lu par trg_commande_historique) ;
 *   2. verrou de la commande (FOR UPDATE) : deux administrateurs qui décident en même temps passent l'un après l'autre,
 *      le second relit la commande déjà traitée et reçoit un 409 ;
 *   3. fn_valider_commande ou fn_refuser_commande (clés, paiement et statut ensemble) ;
 *   4. trace dans journal_audit, sur la même connexion donc dans la même transaction : pas de décision sans trace.
 */
final class CommandesAdminRepository implements CommandesAdmin
{
    public function __construct(
        private readonly Connection $connexion,
        private readonly JournalAudit $audit,
    ) {
    }

    public function lister(FiltreCommandesAdmin $filtre): PageCommandesAdmin
    {
        $page = max(1, min($filtre->page, 10_000));
        $conditions = '';
        $params = [];
        if (null !== $filtre->statut) {
            $conditions .= ' AND c.statut = :statut';
            $params['statut'] = $filtre->statut;
        }
        $recherche = null === $filtre->recherche ? '' : mb_strtolower(trim($filtre->recherche));
        if ('' !== $recherche) {
            // Début de la référence (copiée depuis un e-mail client) ou partie de l'e-mail ; jokers échappés
            $echappe = addcslashes(mb_substr($recherche, 0, 100), '%_\\');
            $conditions .= " AND (c.reference::text LIKE :prefixe ESCAPE '\\' OR lower(u.email) LIKE :motif ESCAPE '\\')";
            $params['prefixe'] = $echappe.'%';
            $params['motif'] = '%'.$echappe.'%';
        }

        $total = (int) $this->connexion->fetchOne("SELECT count(*) FROM commande c JOIN utilisateur u ON u.id = c.utilisateur_id WHERE true $conditions", $params);
        $aVerifier = (int) $this->connexion->fetchOne("SELECT count(*) FROM commande WHERE statut = 'A_VERIFIER'");
        $ordre = $filtre->plusAnciennesDabord() ? 'c.cree_le ASC, c.id' : 'c.cree_le DESC, c.id';
        $decalage = ($page - 1) * PageCommandesAdmin::PAR_PAGE;
        $lignes = $total > $decalage ? $this->connexion->fetchAllAssociative(
            <<<SQL
                SELECT c.reference::text AS reference, c.statut, (c.montant_total * 100)::integer AS montant, c.cree_le, u.email,
                       coalesce((SELECT sum(l.quantite) FROM ligne_commande l WHERE l.commande_id = c.id), 0)::integer AS articles
                  FROM commande c JOIN utilisateur u ON u.id = c.utilisateur_id
                 WHERE true $conditions
                 ORDER BY $ordre
                 LIMIT :limite OFFSET :decalage
                SQL,
            $params + ['limite' => PageCommandesAdmin::PAR_PAGE, 'decalage' => $decalage],
            ['limite' => ParameterType::INTEGER, 'decalage' => ParameterType::INTEGER],
        ) : [];

        return new PageCommandesAdmin(array_map(static fn (array $l): CommandeAdminResume => new CommandeAdminResume(
            (string) $l['reference'], (string) $l['statut'], (int) $l['montant'], (int) $l['articles'], (string) $l['email'],
            new \DateTimeImmutable((string) $l['cree_le']),
        ), $lignes), $total, $page, $aVerifier);
    }

    public function detail(string $reference): ?CommandeAdminDetail
    {
        if (!PanierId::estUuid($reference)) {
            return null;   // jamais d'erreur de conversion uuid côté base pour une valeur forgée
        }
        $c = $this->connexion->fetchAssociative(
            <<<'SQL'
                SELECT c.id::text AS id, c.reference::text AS reference, c.statut, (c.montant_total * 100)::integer AS montant,
                       c.cree_le, c.payee_le, u.email, u.cree_le AS compte_cree_le,
                       (SELECT count(*) FROM commande autre
                         WHERE autre.utilisateur_id = c.utilisateur_id AND autre.id <> c.id
                           AND autre.statut IN ('PAYEE', 'A_VERIFIER', 'REMBOURSEE')
                           AND autre.cree_le < c.cree_le)::integer AS precedentes
                  FROM commande c JOIN utilisateur u ON u.id = c.utilisateur_id
                 WHERE c.reference = CAST(:r AS uuid)
                SQL,
            ['r' => strtolower($reference)],
        );
        if (false === $c) {
            return null;
        }

        $lignes = array_map(static fn (array $l): LigneCommandeAdmin => new LigneCommandeAdmin(
            (string) $l['titre'], (string) $l['plateforme'], (int) $l['quantite'], (int) $l['prix'], (int) $l['reservees'], (int) $l['vendues'],
        ), $this->connexion->fetchAllAssociative(
            <<<'SQL'
                SELECT j.titre, p.libelle AS plateforme, l.quantite, (l.prix_unitaire * 100)::integer AS prix,
                       (SELECT count(*) FROM cle_licence k WHERE k.ligne_commande_id = l.id AND k.statut = 'RESERVEE')::integer AS reservees,
                       (SELECT count(*) FROM cle_licence k WHERE k.ligne_commande_id = l.id AND k.statut = 'VENDUE')::integer AS vendues
                  FROM ligne_commande l
                  JOIN offre o      ON o.id = l.offre_id
                  JOIN jeu j        ON j.id = o.jeu_id
                  JOIN plateforme p ON p.id = o.plateforme_id
                 WHERE l.commande_id = CAST(:c AS uuid)
                 ORDER BY j.titre, p.libelle
                SQL,
            ['c' => $c['id']],
        ));

        $paiements = array_map(static fn (array $p): PaiementAdmin => new PaiementAdmin(
            (string) $p['statut'], null === $p['code_retour'] ? null : (string) $p['code_retour'],
            null === $p['derniers_chiffres'] ? null : (string) $p['derniers_chiffres'], new \DateTimeImmutable((string) $p['cree_le']),
        ), $this->connexion->fetchAllAssociative(
            'SELECT statut, code_retour, derniers_chiffres, cree_le FROM paiement WHERE commande_id = CAST(:c AS uuid) ORDER BY cree_le, id',
            ['c' => $c['id']],
        ));

        $historique = array_map(static fn (array $h): EtapeHistorique => new EtapeHistorique(
            null === $h['ancien_statut'] ? null : (string) $h['ancien_statut'], (string) $h['nouveau_statut'],
            null === $h['email'] ? null : (string) $h['email'], new \DateTimeImmutable((string) $h['cree_le']),
        ), $this->connexion->fetchAllAssociative(
            <<<'SQL'
                SELECT h.ancien_statut, h.nouveau_statut, u.email, h.cree_le
                  FROM commande_historique h LEFT JOIN utilisateur u ON u.id = h.auteur_id
                 WHERE h.commande_id = CAST(:c AS uuid)
                 ORDER BY h.cree_le, h.id
                SQL,
            ['c' => $c['id']],
        ));

        return new CommandeAdminDetail(
            (string) $c['id'], (string) $c['reference'], (string) $c['statut'], (int) $c['montant'],
            new \DateTimeImmutable((string) $c['cree_le']), null === $c['payee_le'] ? null : new \DateTimeImmutable((string) $c['payee_le']),
            new ClientCommande((string) $c['email'], new \DateTimeImmutable((string) $c['compte_cree_le']), (int) $c['precedentes']),
            $lignes, $paiements, $historique,
        );
    }

    public function valider(string $reference, string $acteurId, ?string $adresseIp): DecisionCommande
    {
        return $this->decider($reference, $acteurId, $adresseIp, 'fn_valider_commande', JournalAudit::COMMANDE_VALIDEE);
    }

    public function refuser(string $reference, string $acteurId, ?string $adresseIp): DecisionCommande
    {
        return $this->decider($reference, $acteurId, $adresseIp, 'fn_refuser_commande', JournalAudit::COMMANDE_REMBOURSEE);
    }

    /** @param 'fn_valider_commande'|'fn_refuser_commande' $fonction nom fixe, jamais une valeur reçue */
    private function decider(string $reference, string $acteurId, ?string $adresseIp, string $fonction, string $action): DecisionCommande
    {
        if (!PanierId::estUuid($reference)) {
            throw new CommandeIntrouvableException();
        }

        return $this->connexion->transactional(function (Connection $c) use ($reference, $acteurId, $adresseIp, $fonction, $action): DecisionCommande {
            $c->executeStatement('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
            $c->executeStatement("SELECT set_config('sidekey.auteur_id', :u, true)", ['u' => $acteurId]);

            $commande = $c->fetchAssociative(
                'SELECT id::text AS id, statut FROM commande WHERE reference = CAST(:r AS uuid) FOR UPDATE',
                ['r' => strtolower($reference)],
            );
            if (false === $commande) {
                throw new CommandeIntrouvableException();
            }
            // fn_valider_commande accepte aussi une commande en attente de paiement : le back-office, lui, ne valide
            // que la file « à vérifier ». Contrôle sous verrou : l'état lu ne peut plus changer d'ici la fin.
            if ('A_VERIFIER' !== $commande['statut']) {
                throw new CommandeNonAVerifierException();
            }
            $slugs = $c->fetchFirstColumn(
                'SELECT DISTINCT j.slug FROM ligne_commande l JOIN offre o ON o.id = l.offre_id JOIN jeu j ON j.id = o.jeu_id WHERE l.commande_id = CAST(:c AS uuid)',
                ['c' => $commande['id']],
            );
            try {
                $resultat = $c->fetchOne("SELECT $fonction(CAST(:c AS uuid))", ['c' => $commande['id']]);
            } catch (DriverException $e) {
                throw 'SK005' === $e->getSQLState() ? new CommandeNonAVerifierException() : $e;
            }

            $this->audit->tracer($action, 'commande', (string) $commande['id'], $acteurId, $adresseIp);

            return new DecisionCommande(
                strtolower($reference),
                'fn_valider_commande' === $fonction ? 'PAYEE' : 'REMBOURSEE',
                'fn_refuser_commande' === $fonction ? (int) $resultat : 0,
                array_map(strval(...), $slugs),
            );
        });
    }
}
