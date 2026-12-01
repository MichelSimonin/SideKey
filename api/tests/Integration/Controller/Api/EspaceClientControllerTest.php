<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller\Api;

use App\Repository\UtilisateurRepository;
use App\Tests\Support\A2f\A2fWebTestCase;
use App\Tests\Support\Auth\FabriqueCompte;

/**
 * Espace client (E10) : profil et langue (US-24), A2F facultative (US-22, P-06), export et effacement (US-25, P-05).
 * API, PostgreSQL et Redis réels. Les comptes « a2f-test-… » ne sont jamais supprimés (le journal d'audit les référence).
 */
final class EspaceClientControllerTest extends A2fWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.120';
    }

    /** @return array{id: string, email: string, jeton: string} client connecté sans A2F */
    private function client(): array
    {
        $email = 'a2f-test-client-'.bin2hex(random_bytes(5)).'@example.test';
        $repository = static::getContainer()->get(UtilisateurRepository::class);
        self::assertInstanceOf(UtilisateurRepository::class, $repository);
        $id = $repository->creerClient($email, FabriqueCompte::hash(self::MOT_DE_PASSE), 'Léa', 'Payet', 'fr');
        $connexion = $this->connecter($email);
        self::assertSame(200, $connexion['statut']);

        return ['id' => $id, 'email' => $email, 'jeton' => (string) $connexion['corps']['jetonAcces']];
    }

    public function testModifieLeProfilEtExigeLeMotDePassePourChangerLEmail(): void
    {
        $c = $this->client();

        $this->json('PATCH', '/api/moi', ['prenom' => 'Léa', 'nom' => 'Durand', 'email' => $c['email'], 'langue' => 'en', 'role' => 'ADMIN'], $c['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut'], (string) $this->client->getResponse()->getContent());
        self::assertSame(['Durand', 'en', ['CLIENT']], [$etat['corps']['utilisateur']['nom'], $etat['corps']['utilisateur']['langue'], $etat['corps']['utilisateur']['roles']]);
        self::assertStringContainsString('no-store', (string) $this->client->getResponse()->headers->get('Cache-Control'));

        $nouveau = 'a2f-test-nouveau-'.bin2hex(random_bytes(4)).'@example.test';
        $this->json('PATCH', '/api/moi', ['prenom' => 'Léa', 'nom' => 'Durand', 'email' => $nouveau, 'langue' => 'fr'], $c['jeton']);
        self::assertSame(422, $this->etat()['statut']);
        self::assertArrayHasKey('motDePasseActuel', $this->etat()['corps']['erreurs']);

        $this->json('PATCH', '/api/moi', ['prenom' => 'Léa', 'nom' => 'Durand', 'email' => $nouveau, 'langue' => 'fr', 'motDePasseActuel' => 'mauvais mot de passe'], $c['jeton']);
        self::assertSame(422, $this->etat()['statut']);

        $this->json('PATCH', '/api/moi', ['prenom' => 'Léa', 'nom' => 'Durand', 'email' => $nouveau, 'langue' => 'fr', 'motDePasseActuel' => self::MOT_DE_PASSE], $c['jeton']);
        self::assertSame(200, $this->etat()['statut']);
        self::assertSame([$nouveau, false], array_values($this->connexion->fetchAssociative('SELECT email, email_verifie FROM utilisateur WHERE id = :id::uuid', ['id' => $c['id']]) ?: []));
        self::assertSame(2, (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action = 'PROFIL_MODIFIE' AND ressource_id = :id::uuid", ['id' => $c['id']]));
    }

    public function testRefuseUnEmailDejaPrisEtDesChampsInvalides(): void
    {
        $c = $this->client();
        $autre = $this->client();

        $this->json('PATCH', '/api/moi', ['prenom' => 'Léa', 'nom' => 'Payet', 'email' => $autre['email'], 'langue' => 'fr', 'motDePasseActuel' => self::MOT_DE_PASSE], $c['jeton']);
        self::assertSame(409, $this->etat()['statut']);

        $this->json('PATCH', '/api/moi', ['prenom' => '<script>', 'nom' => '', 'email' => 'pas-un-email', 'langue' => 'de'], $c['jeton']);
        $etat = $this->etat();
        self::assertSame(422, $etat['statut']);
        self::assertEqualsCanonicalizing(['prenom', 'nom', 'email', 'langue'], array_keys($etat['corps']['erreurs']));
    }

    public function testExporteLeProfilEtLesCommandesSansAucunSecret(): void
    {
        $c = $this->client();

        $this->json('GET', '/api/moi/export', jeton: $c['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut']);
        self::assertSame(['profil', 'commandes', 'exporteLe'], array_keys($etat['corps']));
        self::assertSame($c['email'], $etat['corps']['profil']['email']);
        self::assertSame([], $etat['corps']['commandes']);
        $brut = (string) $this->client->getResponse()->getContent();
        foreach (['argon2', 'motDePasse', 'totp', 'secret', 'hash'] as $interdit) {
            self::assertStringNotContainsStringIgnoringCase($interdit, $brut);
        }
        self::assertStringContainsString('attachment', (string) $this->client->getResponse()->headers->get('Content-Disposition'));
        self::assertSame(1, (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action = 'DONNEES_EXPORTEES' AND ressource_id = :id::uuid", ['id' => $c['id']]));
    }

    public function testActiveEtRetireLAFacultativeAvecMotDePasseEtCode(): void
    {
        $c = $this->client();

        $this->json('POST', '/api/moi/a2f/enrolement', jeton: $c['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut']);
        self::assertStringStartsWith('data:image/svg+xml', (string) $etat['corps']['qrCode']);
        $secret = (string) $etat['corps']['secret'];

        $this->json('POST', '/api/moi/a2f/activation', ['code' => '000000'], $c['jeton']);
        self::assertSame(401, $this->etat()['statut']);

        $this->json('POST', '/api/moi/a2f/activation', ['code' => $this->code($secret)], $c['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut'], (string) $this->client->getResponse()->getContent());
        self::assertCount(10, $etat['corps']['codesSecours']);
        self::assertTrue((bool) $this->connexion->fetchOne('SELECT a2f_active FROM utilisateur WHERE id = :id::uuid', ['id' => $c['id']]));

        $this->json('POST', '/api/moi/a2f/enrolement', jeton: $c['jeton']);
        self::assertSame(409, $this->etat()['statut'], 'un secret actif ne se remplace pas');

        $this->json('POST', '/api/moi/a2f/desactivation', ['motDePasse' => 'mauvais mot de passe', 'code' => $this->code($secret, 1)], $c['jeton']);
        self::assertSame(422, $this->etat()['statut']);
        self::assertArrayHasKey('motDePasse', $this->etat()['corps']['erreurs']);

        $this->json('POST', '/api/moi/a2f/desactivation', ['motDePasse' => self::MOT_DE_PASSE, 'code' => $this->code($secret, 1)], $c['jeton']);
        self::assertSame(204, $this->etat()['statut'], (string) $this->client->getResponse()->getContent());
        $etatBase = $this->connexion->fetchAssociative('SELECT a2f_active, totp_secret_chiffre IS NULL AS sans_secret FROM utilisateur WHERE id = :id::uuid', ['id' => $c['id']]) ?: [];
        self::assertSame([false, true], [$etatBase['a2f_active'], $etatBase['sans_secret']]);
        self::assertSame(0, (int) $this->connexion->fetchOne('SELECT count(*) FROM code_secours WHERE utilisateur_id = :id::uuid', ['id' => $c['id']]));
        self::assertSame(1, (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action = 'A2F_DESACTIVATION' AND ressource_id = :id::uuid", ['id' => $c['id']]));
    }

    public function testUnRoleDuBackOfficeNePeutPasRetirerSonA2F(): void
    {
        $compte = $this->backOfficeEnrole('GESTIONNAIRE');
        $jeton = (string) $compte['session']['corps']['jetonAcces'];

        $this->json('POST', '/api/moi/a2f/desactivation', ['motDePasse' => self::MOT_DE_PASSE, 'code' => $this->code($compte['secret'], 1)], $jeton);

        self::assertSame(409, $this->etat()['statut']);
        self::assertStringContainsString('obligatoire', (string) $this->etat()['corps']['message']);
        self::assertTrue((bool) $this->connexion->fetchOne('SELECT a2f_active FROM utilisateur WHERE id = :id::uuid', ['id' => $compte['id']]));
    }

    public function testSupprimeLeCompteParAnonymisationEtFermeLaSession(): void
    {
        $c = $this->client();

        $this->json('POST', '/api/moi/suppression', ['motDePasse' => 'mauvais mot de passe'], $c['jeton']);
        self::assertSame(422, $this->etat()['statut']);

        $this->json('POST', '/api/moi/suppression', ['motDePasse' => self::MOT_DE_PASSE], $c['jeton']);
        self::assertSame(204, $this->etat()['statut']);

        $ligne = $this->connexion->fetchAssociative('SELECT email, prenom, nom, actif, anonymise_le IS NOT NULL AS anonymise FROM utilisateur WHERE id = :id::uuid', ['id' => $c['id']]) ?: [];
        self::assertStringEndsWith('@anonyme.invalid', (string) $ligne['email']);
        self::assertSame(['Anonyme', 'Anonyme', false, true], [$ligne['prenom'], $ligne['nom'], $ligne['actif'], $ligne['anonymise']]);

        $this->json('GET', '/api/moi', jeton: $c['jeton']);
        self::assertSame(401, $this->etat()['statut'], 'le jeton de la session supprimée est refusé');
        self::assertSame(401, $this->connecter($c['email'])['statut'], 'l\'ancien e-mail ne permet plus de se connecter');
    }

    public function testToutesLesRoutesExigentUnJeton(): void
    {
        foreach ([['PATCH', '/api/moi'], ['GET', '/api/moi/export'], ['POST', '/api/moi/suppression'], ['POST', '/api/moi/a2f/enrolement'], ['POST', '/api/moi/a2f/activation'], ['POST', '/api/moi/a2f/desactivation']] as [$methode, $uri]) {
            $this->json($methode, $uri, []);
            self::assertSame(401, $this->etat()['statut'], $methode.' '.$uri);
        }
    }
}
