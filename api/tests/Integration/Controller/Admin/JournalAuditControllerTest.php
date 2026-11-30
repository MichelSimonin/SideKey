<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller\Admin;

use App\Tests\Support\Commande\CommandesAdminWebTestCase;

/** F-10 — Consultation du journal d'audit (US-57) : filtres, lecture seule, ADMIN seul, aucune donnée sensible exposée. */
final class JournalAuditControllerTest extends CommandesAdminWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.101';
    }

    public function testLAdministrateurRetrouveLaDecisionParActionEtRessource(): void
    {
        $commande = $this->commandeAVerifier();
        $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/validation');
        $commandeId = $this->idCommande($commande['reference']);

        $reponse = $this->admin('GET', '/api/admin/journal-audit?action=COMMANDE_VALIDEE&ressource=commande&ressourceId='.$commandeId.'&du='.date('Y-m-d').'&au='.date('Y-m-d'));

        self::assertSame(200, $reponse['statut'], json_encode($reponse['corps'], \JSON_THROW_ON_ERROR));
        self::assertSame(1, $reponse['corps']['total']);
        $entree = $reponse['corps']['entrees'][0];
        self::assertSame(['id', 'action', 'ressource', 'ressourceId', 'auteur', 'le'], array_keys($entree), 'pas d\'empreinte d\'IP exposée');
        self::assertSame(['COMMANDE_VALIDEE', 'commande', $commandeId, self::ADMIN], [$entree['action'], $entree['ressource'], $entree['ressourceId'], $entree['auteur']]);
        self::assertStringContainsString('no-store', (string) $this->client->getResponse()->headers->get('Cache-Control'));
    }

    public function testFiltreParAuteurEtPlusRecentesDabord(): void
    {
        $commande = $this->commandeAVerifier();

        $reponse = $this->admin('GET', '/api/admin/journal-audit?auteur='.urlencode($commande['acheteur']['email']));

        self::assertSame(200, $reponse['statut']);
        self::assertEqualsCanonicalizing(['PAIEMENT_ACCEPTE', 'COMMANDE_A_VERIFIER'], array_column($reponse['corps']['entrees'], 'action'), 'seules les actions de ce client');
        self::assertSame([$commande['acheteur']['email']], array_values(array_unique(array_column($reponse['corps']['entrees'], 'auteur'))));
        $dates = array_column($reponse['corps']['entrees'], 'le');
        $triees = $dates;
        rsort($triees);
        self::assertSame($triees, $dates);
    }

    public function testFiltresInvalidesRefuses(): void
    {
        foreach (['action=DROP_TABLE', 'ressource=Commande;', 'ressourceId=abc', 'du=31/12/2026', 'page=0', 'auteur='.str_repeat('a', 101)] as $parametres) {
            self::assertSame(422, $this->admin('GET', '/api/admin/journal-audit?'.$parametres)['statut'], $parametres);
        }
    }

    public function testReserveALAdministrateurEtEnLectureSeule(): void
    {
        self::assertSame(403, $this->admin('GET', '/api/admin/journal-audit', $this->jetonPour(self::GESTIONNAIRE))['statut']);
        self::assertSame(403, $this->admin('GET', '/api/admin/journal-audit', $this->jetonPour(self::MODERATEUR))['statut']);
        self::assertSame(403, $this->admin('GET', '/api/admin/journal-audit', $this->jetonPour(self::ADMIN, false))['statut']);
        foreach (['POST', 'PUT', 'PATCH', 'DELETE'] as $methode) {
            self::assertSame(405, $this->admin($methode, '/api/admin/journal-audit')['statut'], $methode);
        }
    }
}
