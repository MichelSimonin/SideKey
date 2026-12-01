<?php

declare(strict_types=1);

namespace App\Controller\Admin;

use App\Security\Permission;
use App\Service\Admin\LectureTableauDeBord;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Tableau de bord du back-office (US-58, P-12, écran E11) : GESTIONNAIRE et ADMIN, avec second facteur. Montants en
 * chaînes décimales (jamais de flottant), ventes des 7 derniers jours pour un graphique et son tableau équivalent.
 */
#[IsGranted(Permission::ConsulterCommandes->value)]
final class TableauDeBordController
{
    public function __construct(private readonly LectureTableauDeBord $tableau)
    {
    }

    #[Route('/api/admin/tableau-de-bord', name: 'api_admin_tableau_de_bord', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        $t = $this->tableau->lire();
        $euros = static fn (int $centimes): string => number_format($centimes / 100, 2, '.', '');

        return ReponseAdmin::json([
            'chiffreAffairesJour' => $euros($t->chiffreAffairesJourCentimes),
            'chiffreAffairesHier' => $euros($t->chiffreAffairesHierCentimes),
            'commandesJour' => $t->commandesJour,
            'commandesEnAttenteJour' => $t->commandesEnAttenteJour,
            'aVerifier' => $t->aVerifier,
            'offresStockBas' => $t->offresStockBas,
            'ventes' => array_map(static fn (array $v): array => ['jour' => $v['jour'], 'montant' => $euros($v['centimes'])], $t->ventes7Jours),
            'stockBas' => $t->stockBas,
        ]);
    }
}
