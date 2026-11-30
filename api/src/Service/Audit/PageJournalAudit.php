<?php

declare(strict_types=1);

namespace App\Service\Audit;

/** Une page du journal d'audit, des entrées les plus récentes aux plus anciennes (50 par page). */
final class PageJournalAudit
{
    public const PAR_PAGE = 50;

    /** @param list<EntreeJournalAudit> $entrees */
    public function __construct(
        public readonly array $entrees,
        public readonly int $total,
        public readonly int $page,
    ) {
    }

    public function nombrePages(): int
    {
        return max(1, (int) ceil($this->total / self::PAR_PAGE));
    }
}
