<?php

declare(strict_types=1);

namespace App\Dto\Request;

use App\Service\Audit\FiltreJournalAudit;
use App\Service\Audit\JournalAudit;
use Symfony\Component\Validator\Constraints as Assert;

/** Paramètres de GET /api/admin/journal-audit (US-57) : tous facultatifs, tous validés avant d'atteindre le SQL. */
final class RechercheJournalAuditRequest
{
    public function __construct(
        #[Assert\Choice(choices: JournalAudit::ACTIONS)]
        public readonly ?string $action = null,

        #[Assert\Regex(pattern: '/^[a-z_]{1,40}$/')]
        public readonly ?string $ressource = null,

        #[Assert\Uuid(strict: false)]
        public readonly ?string $ressourceId = null,

        #[Assert\Length(max: 100)]
        public readonly ?string $auteur = null,

        #[Assert\Date]
        public readonly ?string $du = null,

        #[Assert\Date]
        public readonly ?string $au = null,

        #[Assert\Range(min: 1, max: 10_000)]
        public readonly int $page = 1,
    ) {
    }

    public function versFiltre(): FiltreJournalAudit
    {
        return new FiltreJournalAudit(
            $this->action, $this->ressource, $this->ressourceId, $this->auteur,
            self::date($this->du), self::date($this->au), $this->page,
        );
    }

    private static function date(?string $valeur): ?\DateTimeImmutable
    {
        if (null === $valeur || '' === $valeur) {
            return null;
        }
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $valeur);

        return false === $date ? null : $date;
    }
}
