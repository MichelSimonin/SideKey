<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller\Admin;

use App\Tests\Support\Commande\CommandesAdminWebTestCase;

/**
 * Tableau de bord (P-12, E11) et gestion des comptes et des rôles (US-55, E16) : PostgreSQL et Redis réels, droits par
 * rôle et second facteur, aucune donnée sensible exposée, changement de rôle tracé et réversible.
 */
final class TableauDeBordEtComptesTest extends CommandesAdminWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.121';
    }

    public function testLeTableauDeBordCompteLesVentesDuJourEtLaFileAVerifier(): void
    {
        $avant = $this->admin('GET', '/api/admin/tableau-de-bord');
        self::assertSame(200, $avant['statut'], json_encode($avant['corps'], \JSON_THROW_ON_ERROR));
        self::assertSame(
            ['chiffreAffairesJour', 'chiffreAffairesHier', 'commandesJour', 'commandesEnAttenteJour', 'aVerifier', 'offresStockBas', 'ventes', 'stockBas'],
            array_keys($avant['corps']),
        );
        self::assertCount(7, $avant['corps']['ventes']);
        self::assertSame(date('Y-m-d'), $avant['corps']['ventes'][6]['jour']);
        self::assertMatchesRegularExpression('/^\d+\.\d{2}$/', $avant['corps']['chiffreAffairesJour']);

        $this->commandeAVerifier();
        $apres = $this->admin('GET', '/api/admin/tableau-de-bord', $this->jetonPour(self::GESTIONNAIRE));

        self::assertSame(200, $apres['statut']);
        self::assertSame($avant['corps']['aVerifier'] + 1, $apres['corps']['aVerifier']);
        self::assertSame($avant['corps']['commandesJour'] + 1, $apres['corps']['commandesJour']);
        self::assertStringContainsString('no-store', (string) $this->client->getResponse()->headers->get('Cache-Control'));
    }

    public function testLeTableauDeBordEstFermeAuxAutresRolesEtSansSecondFacteur(): void
    {
        self::assertSame(403, $this->admin('GET', '/api/admin/tableau-de-bord', $this->jetonPour(self::MODERATEUR))['statut']);
        self::assertSame(403, $this->admin('GET', '/api/admin/tableau-de-bord', $this->jetonPour(self::ADMIN, false))['statut']);
        $this->json('GET', '/api/admin/tableau-de-bord');
        self::assertSame(401, $this->etat()['statut']);
    }

    public function testListeLesComptesSansAucunSecretEtRechercheSansJoker(): void
    {
        $liste = $this->admin('GET', '/api/admin/utilisateurs?q='.urlencode(self::GESTIONNAIRE));

        self::assertSame(200, $liste['statut']);
        self::assertSame(1, $liste['corps']['total']);
        $compte = $liste['corps']['comptes'][0];
        self::assertSame(['id', 'prenom', 'nom', 'email', 'roles', 'a2fActive', 'actif', 'derniereConnexion'], array_keys($compte));
        self::assertSame(['GESTIONNAIRE'], $compte['roles']);
        $brut = (string) $this->client->getResponse()->getContent();
        foreach (['hash', 'totp', 'argon', 'secret'] as $interdit) {
            self::assertStringNotContainsStringIgnoringCase($interdit, $brut);
        }

        self::assertSame(0, $this->admin('GET', '/api/admin/utilisateurs?q='.urlencode('%'))['corps']['total'], 'le joker LIKE est échappé');
        self::assertSame(422, $this->admin('GET', '/api/admin/utilisateurs?page=0')['statut']);
    }

    public function testChangeLeRoleDUnCompteEtTraceLeChangement(): void
    {
        $client = $this->acheteur();
        $jeton = $this->jetonPour(self::ADMIN);

        $this->json('PUT', '/api/admin/utilisateurs/'.$client['id'].'/role', ['role' => 'MODERATEUR'], $jeton);
        self::assertSame(204, $this->etat()['statut'], (string) $this->client->getResponse()->getContent());
        self::assertSame(['MODERATEUR'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $client['id']]));
        self::assertSame(1, (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action = 'ROLE_MODIFIE' AND ressource_id = :id::uuid", ['id' => $client['id']]));

        $this->json('PUT', '/api/admin/utilisateurs/'.$client['id'].'/role', ['role' => 'CLIENT'], $jeton);
        self::assertSame(204, $this->etat()['statut']);
        self::assertSame(['CLIENT'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $client['id']]));
    }

    public function testRefuseSonPropreRoleUnRoleInconnuEtUnCompteInexistant(): void
    {
        $jeton = $this->jetonPour(self::ADMIN);

        $this->json('PUT', '/api/admin/utilisateurs/'.$this->idCompte(self::ADMIN).'/role', ['role' => 'CLIENT'], $jeton);
        self::assertSame(409, $this->etat()['statut']);
        self::assertSame(['ADMIN'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $this->idCompte(self::ADMIN)]));

        $this->json('PUT', '/api/admin/utilisateurs/'.$this->idCompte(self::GESTIONNAIRE).'/role', ['role' => 'SUPERADMIN'], $jeton);
        self::assertSame(422, $this->etat()['statut']);

        $this->json('PUT', '/api/admin/utilisateurs/00000000-0000-4000-8000-000000000000/role', ['role' => 'CLIENT'], $jeton);
        self::assertSame(404, $this->etat()['statut']);
    }

    public function testUnAdministrateurNeDonneNiNeRetireLeRoleAdministrateur(): void
    {
        $jeton = $this->jetonPour(self::ADMIN);
        $client = $this->acheteur();

        $this->json('PUT', '/api/admin/utilisateurs/'.$client['id'].'/role', ['role' => 'ADMIN'], $jeton);
        self::assertSame(403, $this->etat()['statut']);
        self::assertSame(['CLIENT'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $client['id']]));

        // Un second administrateur ne peut pas non plus être rétrogradé depuis le back-office.
        $this->connexion->executeStatement("UPDATE utilisateur_role SET role_code = 'ADMIN' WHERE utilisateur_id = :id::uuid", ['id' => $client['id']]);
        $this->json('PUT', '/api/admin/utilisateurs/'.$client['id'].'/role', ['role' => 'CLIENT'], $jeton);
        self::assertSame(403, $this->etat()['statut']);
        self::assertSame(['ADMIN'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $client['id']]));
        self::assertSame(0, (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action = 'ROLE_MODIFIE' AND ressource_id = :id::uuid", ['id' => $client['id']]));
    }

    public function testLaGestionDesComptesEstReserveeALAdministrateur(): void
    {
        $cible = $this->idCompte(self::MODERATEUR);
        foreach ([$this->jetonPour(self::GESTIONNAIRE), $this->jetonPour(self::MODERATEUR), $this->jetonPour(self::ADMIN, false)] as $jeton) {
            self::assertSame(403, $this->admin('GET', '/api/admin/utilisateurs', $jeton)['statut']);
            $this->json('PUT', '/api/admin/utilisateurs/'.$cible.'/role', ['role' => 'ADMIN'], $jeton);
            self::assertSame(403, $this->etat()['statut']);
        }
        self::assertSame(['MODERATEUR'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $cible]));
    }
}
