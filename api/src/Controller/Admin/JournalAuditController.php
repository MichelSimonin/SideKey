<?php

declare(strict_types=1);

namespace App\Controller\Admin;

use App\Dto\Request\RechercheJournalAuditRequest;
use App\Dto\Response\CommandeAdminResponse;
use App\Security\Permission;
use App\Service\Audit\LectureJournalAudit;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Back-office : consultation du journal d'audit (US-57, BX-16), en lecture seule. ADMIN seul (« rôles et audit », CDC §11.5).
 * Aucune route n'écrit, ne modifie ni ne supprime une entrée : le journal est en ajout seul jusque dans la base.
 */
#[Route('/api/admin/journal-audit', name: 'api_admin_journal_audit_')]
#[IsGranted(Permission::GererRolesEtAudit->value)]
final class JournalAuditController
{
    public function __construct(private readonly LectureJournalAudit $journal)
    {
    }

    #[Route('', name: 'liste', methods: ['GET'])]
    public function liste(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] RechercheJournalAuditRequest $criteres = new RechercheJournalAuditRequest()): JsonResponse
    {
        return ReponseAdmin::json(CommandeAdminResponse::journal($this->journal->lister($criteres->versFiltre())));
    }
}
