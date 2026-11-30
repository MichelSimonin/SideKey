<?php

declare(strict_types=1);

namespace App\Repository;

use App\Service\Audit\EntreeJournalAudit;
use App\Service\Audit\FiltreJournalAudit;
use App\Service\Audit\LectureJournalAudit;
use App\Service\Audit\PageJournalAudit;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\ParameterType;

/**
 * Consultation du journal d'audit (SELECT seul, SQL paramétré). La colonne ip_hachee n'est jamais lue : elle ne sert qu'à
 * rapprocher des actions lors d'une enquête, directement en base.
 */
final class JournalAuditLectureRepository implements LectureJournalAudit
{
    public function __construct(private readonly Connection $connexion)
    {
    }

    public function lister(FiltreJournalAudit $filtre): PageJournalAudit
    {
        $page = max(1, min($filtre->page, 10_000));
        $conditions = '';
        $params = [];
        if (null !== $filtre->action) {
            $conditions .= ' AND a.action = :action';
            $params['action'] = $filtre->action;
        }
        if (null !== $filtre->ressource) {
            $conditions .= ' AND a.ressource = :ressource';
            $params['ressource'] = $filtre->ressource;
        }
        if (null !== $filtre->ressourceId) {
            $conditions .= ' AND a.ressource_id = CAST(:ressource_id AS uuid)';
            $params['ressource_id'] = strtolower($filtre->ressourceId);
        }
        if (null !== $filtre->auteur && '' !== trim($filtre->auteur)) {
            $conditions .= " AND lower(u.email) LIKE :auteur ESCAPE '\\'";
            $params['auteur'] = '%'.addcslashes(mb_strtolower(mb_substr(trim($filtre->auteur), 0, 100)), '%_\\').'%';
        }
        if (null !== $filtre->du) {
            $conditions .= ' AND a.cree_le >= CAST(:du AS date)';
            $params['du'] = $filtre->du->format('Y-m-d');
        }
        if (null !== $filtre->au) {
            $conditions .= " AND a.cree_le < CAST(:au AS date) + 1";   // jour de fin inclus
            $params['au'] = $filtre->au->format('Y-m-d');
        }

        $total = (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit a LEFT JOIN utilisateur u ON u.id = a.utilisateur_id WHERE true $conditions", $params);
        $decalage = ($page - 1) * PageJournalAudit::PAR_PAGE;
        $lignes = $total > $decalage ? $this->connexion->fetchAllAssociative(
            <<<SQL
                SELECT a.id::text AS id, a.action, a.ressource, a.ressource_id::text AS ressource_id, u.email, a.cree_le
                  FROM journal_audit a LEFT JOIN utilisateur u ON u.id = a.utilisateur_id
                 WHERE true $conditions
                 ORDER BY a.cree_le DESC, a.id
                 LIMIT :limite OFFSET :decalage
                SQL,
            $params + ['limite' => PageJournalAudit::PAR_PAGE, 'decalage' => $decalage],
            ['limite' => ParameterType::INTEGER, 'decalage' => ParameterType::INTEGER],
        ) : [];

        return new PageJournalAudit(array_map(static fn (array $l): EntreeJournalAudit => new EntreeJournalAudit(
            (string) $l['id'], (string) $l['action'], (string) $l['ressource'],
            null === $l['ressource_id'] ? null : (string) $l['ressource_id'],
            null === $l['email'] ? null : (string) $l['email'], new \DateTimeImmutable((string) $l['cree_le']),
        ), $lignes), $total, $page);
    }
}
