<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller\Admin;

use App\Tests\Support\Commande\CommandesAdminWebTestCase;

/**
 * F-10 — Back-office des commandes (US-54, US-56) : liste filtrable, détail, validation et refus de la file « à vérifier »,
 * contrôle d'accès par rôle et par second facteur, trace dans le journal d'audit et dans l'historique.
 */
final class CommandesAdminControllerTest extends CommandesAdminWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.100';
    }

    // ---- Liste et détail ---------------------------------------------------------------------------------------

    public function testLaFileAVerifierListeLaCommandeEtLeGestionnaireVoitSonDetail(): void
    {
        $commande = $this->commandeAVerifier(2);

        $liste = $this->admin('GET', '/api/admin/commandes?statut=A_VERIFIER&q='.urlencode($commande['acheteur']['email']), $this->jetonPour(self::GESTIONNAIRE));

        self::assertSame(200, $liste['statut']);
        self::assertSame(1, $liste['corps']['total']);
        self::assertGreaterThanOrEqual(1, $liste['corps']['aVerifier']);
        self::assertSame([
            'reference' => $commande['reference'], 'statut' => 'A_VERIFIER', 'total' => '320.00', 'articles' => 2,
            'client' => $commande['acheteur']['email'],
        ], array_diff_key($liste['corps']['commandes'][0], ['creeeLe' => true]));
        self::assertStringContainsString('no-store', (string) $this->client->getResponse()->headers->get('Cache-Control'));

        $detail = $this->admin('GET', '/api/admin/commandes/'.strtoupper($commande['reference']), $this->jetonPour(self::GESTIONNAIRE));

        self::assertSame(200, $detail['statut']);
        $corps = $detail['corps'];
        self::assertSame('A_VERIFIER', $corps['statut']);
        self::assertSame(0, $corps['client']['commandesPrecedentes'], 'première commande : critère de RG-14 visible');
        self::assertSame(['quantite' => 2, 'clesReservees' => 2, 'clesVendues' => 0], array_intersect_key($corps['lignes'][0], ['quantite' => 0, 'clesReservees' => 0, 'clesVendues' => 0]));
        self::assertSame([['statut' => 'ACCEPTE', 'derniersChiffres' => '4242']], array_map(static fn (array $p): array => array_intersect_key($p, ['statut' => 0, 'derniersChiffres' => 0]), $corps['paiements']));
        self::assertSame(['EN_ATTENTE_PAIEMENT', 'A_VERIFIER'], array_column($corps['historique'], 'nouveauStatut'));
        $json = json_encode($corps, \JSON_THROW_ON_ERROR);
        foreach ($commande['cles'] as $cle) {
            self::assertStringNotContainsString($cle, $json, 'aucune clé de licence dans le back-office des commandes');
        }
        self::assertStringNotContainsString('4242424242424242', $json);
    }

    public function testRechercheParDebutDeReferenceEtPagination(): void
    {
        $commande = $this->commandeAVerifier();

        $trouvee = $this->admin('GET', '/api/admin/commandes?q='.substr($commande['reference'], 0, 8));
        self::assertContains($commande['reference'], array_column($trouvee['corps']['commandes'], 'reference'));

        $joker = $this->admin('GET', '/api/admin/commandes?q=%25');
        self::assertSame(0, $joker['corps']['total'], '« % » est cherché tel quel, il ne renvoie pas toutes les commandes');

        $loin = $this->admin('GET', '/api/admin/commandes?page=9999');
        self::assertSame([], $loin['corps']['commandes']);
    }

    public function testFiltresInvalidesRefuses(): void
    {
        foreach (['statut=PERDUE', 'page=0', 'page=abc', 'q='.str_repeat('a', 101)] as $parametres) {
            self::assertSame(422, $this->admin('GET', '/api/admin/commandes?'.$parametres)['statut'], $parametres);
        }
    }

    public function testCommandeInconnueOuReferenceForgee(): void
    {
        self::assertSame(404, $this->admin('GET', '/api/admin/commandes/0b4e3f7a-1c2d-4e5f-8a9b-0c1d2e3f4a5b')['statut']);
        self::assertSame(404, $this->admin('POST', '/api/admin/commandes/0b4e3f7a-1c2d-4e5f-8a9b-0c1d2e3f4a5b/validation')['statut']);
        self::assertSame(404, $this->admin('GET', "/api/admin/commandes/1'%20OR%20'1'='1")['statut'], 'la route n\'accepte qu\'un UUID');
    }

    // ---- Validation --------------------------------------------------------------------------------------------

    public function testLAdministrateurValideLesClesDeviennentRevelablesEtLaDecisionEstTracee(): void
    {
        $commande = $this->commandeAVerifier();
        $adminId = $this->idCompte(self::ADMIN);

        $reponse = $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/validation');

        self::assertSame(200, $reponse['statut'], json_encode($reponse['corps'], \JSON_THROW_ON_ERROR));
        self::assertSame('PAYEE', $reponse['corps']['statut']);
        self::assertNotNull($reponse['corps']['payeeLe']);
        self::assertSame(['nouveauStatut' => 'PAYEE', 'auteur' => self::ADMIN], array_intersect_key(end($reponse['corps']['historique']), ['nouveauStatut' => 0, 'auteur' => 0]));
        self::assertSame(1, $this->clesPar($commande['reference'], 'VENDUE'));
        self::assertSame(['ACCEPTE'], $this->statutsPaiements($commande['reference']));
        self::assertSame(1, (int) $this->connexion->fetchOne(
            "SELECT count(*) FROM journal_audit WHERE action = 'COMMANDE_VALIDEE' AND ressource = 'commande' AND ressource_id = CAST(:c AS uuid) AND utilisateur_id = CAST(:u AS uuid) AND ip_hachee IS NOT NULL",
            ['c' => $this->idCommande($commande['reference']), 'u' => $adminId],
        ), 'qui, quoi, quand, sur quelle ressource');

        // Le client peut maintenant révéler sa clé (F-08)
        $cleId = (string) $this->connexion->fetchOne(
            'SELECT k.id::text FROM cle_licence k JOIN ligne_commande l ON l.id = k.ligne_commande_id WHERE l.commande_id = CAST(:c AS uuid)',
            ['c' => $this->idCommande($commande['reference'])],
        );
        $this->reveler($cleId, $commande['acheteur']['jeton']);
        self::assertSame(200, $this->etat()['statut']);
    }

    // ---- Refus -------------------------------------------------------------------------------------------------

    public function testLAdministrateurRefuseLesClesRetournentEnStockEtLePaiementEstRembourse(): void
    {
        $commande = $this->commandeAVerifier(2);
        $stockAvant = $this->stockDisponible($commande['offre']);

        $reponse = $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/refus', langue: 'en');

        self::assertSame(200, $reponse['statut'], json_encode($reponse['corps'], \JSON_THROW_ON_ERROR));
        self::assertSame('REMBOURSEE', $reponse['corps']['statut']);
        self::assertSame(['REMBOURSE'], $this->statutsPaiements($commande['reference']));
        self::assertSame(0, $this->clesPar($commande['reference'], 'RESERVEE'));
        self::assertSame($stockAvant + 2, $this->stockDisponible($commande['offre']), 'clés libérées, de nouveau en vente');
        self::assertSame(1, (int) $this->connexion->fetchOne(
            "SELECT count(*) FROM journal_audit WHERE action = 'COMMANDE_REMBOURSEE' AND ressource_id = CAST(:c AS uuid) AND utilisateur_id = CAST(:u AS uuid)",
            ['c' => $this->idCommande($commande['reference']), 'u' => $this->idCompte(self::ADMIN)],
        ));

        // Le client voit sa commande remboursée et ne peut ni la payer ni l'annuler
        $this->json('GET', '/api/commandes/'.$commande['reference'], jeton: $commande['acheteur']['jeton']);
        self::assertSame('REMBOURSEE', $this->etat()['corps']['statut']);
        self::assertSame(409, $this->payer($commande['reference'], $commande['acheteur'])['statut']);
    }

    // ---- Une seule décision ------------------------------------------------------------------------------------

    public function testUneCommandeDejaTraiteeNeSeDecidePlusDeuxFois(): void
    {
        $commande = $this->commandeAVerifier();
        self::assertSame(200, $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/validation')['statut']);

        $refus = $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/refus');
        $encore = $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/validation', langue: 'en');

        self::assertSame(409, $refus['statut']);
        self::assertStringContainsString('plus à vérifier', (string) $refus['corps']['message']);
        self::assertSame(409, $encore['statut']);
        self::assertStringContainsString('no longer awaiting review', (string) $encore['corps']['message']);
        self::assertSame('PAYEE', $this->statutCommande($commande['reference']), 'la première décision tient');
        self::assertSame(1, (int) $this->connexion->fetchOne(
            "SELECT count(*) FROM journal_audit WHERE action IN ('COMMANDE_VALIDEE', 'COMMANDE_REMBOURSEE') AND ressource_id = CAST(:c AS uuid)",
            ['c' => $this->idCommande($commande['reference'])],
        ), 'une décision refusée ne laisse pas de trace de décision');
    }

    public function testUneCommandeEnAttenteDePaiementNeSeValidePasDepuisLeBackOffice(): void
    {
        $acheteur = $this->acheteur();
        $reference = $this->commander($acheteur, $this->offreEnStock());

        $reponse = $this->admin('POST', '/api/admin/commandes/'.$reference.'/validation');

        self::assertSame(409, $reponse['statut'], 'fn_valider_commande l\'accepterait : le back-office ne valide que la file « à vérifier »');
        self::assertSame('EN_ATTENTE_PAIEMENT', $this->statutCommande($reference));
        self::assertSame(1, $this->clesPar($reference, 'RESERVEE'));
    }

    // ---- Contrôle d'accès --------------------------------------------------------------------------------------

    public function testSeulLAdministrateurAvecSecondFacteurDecide(): void
    {
        $commande = $this->commandeAVerifier();
        $uri = '/api/admin/commandes/'.$commande['reference'];

        foreach ([
            'gestionnaire' => $this->jetonPour(self::GESTIONNAIRE),
            'modérateur' => $this->jetonPour(self::MODERATEUR),
            'client' => $commande['acheteur']['jeton'],
            'admin sans A2F' => $this->jetonPour(self::ADMIN, false),
        ] as $qui => $jeton) {
            self::assertSame(403, $this->admin('POST', $uri.'/validation', $jeton)['statut'], $qui.' : validation');
            self::assertSame(403, $this->admin('POST', $uri.'/refus', $jeton)['statut'], $qui.' : refus');
        }
        $this->json('POST', $uri.'/validation');
        self::assertSame(401, $this->etat()['statut'], 'anonyme');

        self::assertSame('A_VERIFIER', $this->statutCommande($commande['reference']), 'aucune tentative n\'a rien changé');
    }

    public function testLaConsultationEstReserveeAuGestionnaireEtALAdministrateur(): void
    {
        $commande = $this->commandeAVerifier();

        self::assertSame(200, $this->admin('GET', '/api/admin/commandes', $this->jetonPour(self::GESTIONNAIRE))['statut']);
        self::assertSame(200, $this->admin('GET', '/api/admin/commandes')['statut']);
        self::assertSame(403, $this->admin('GET', '/api/admin/commandes', $this->jetonPour(self::MODERATEUR))['statut'], 'séparation des devoirs');
        self::assertSame(403, $this->admin('GET', '/api/admin/commandes/'.$commande['reference'], $commande['acheteur']['jeton'])['statut'], 'le client passe par /api/commandes');
        self::assertSame(403, $this->admin('GET', '/api/admin/commandes', $this->jetonPour(self::GESTIONNAIRE, false))['statut'], 'second facteur exigé');
    }

    private function stockDisponible(string $offre): int
    {
        return (int) $this->connexion->fetchOne("SELECT count(*) FROM cle_licence WHERE offre_id = CAST(:o AS uuid) AND statut = 'DISPONIBLE'", ['o' => $offre]);
    }
}
