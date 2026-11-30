<?php

declare(strict_types=1);

namespace App\Service\Audit;

/**
 * Lecture du journal d'audit (US-57, F-10) : consultation seule, filtrée et paginée. Implémentation :
 * Repository/JournalAuditLectureRepository (SELECT seul ; sk_app n'a ni UPDATE ni DELETE sur journal_audit).
 */
interface LectureJournalAudit
{
    public function lister(FiltreJournalAudit $filtre): PageJournalAudit;
}
