<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Tests\Support\Commande\CommandesAdminWebTestCase;

/**
 * Tests de sécurité automatisés (P-02) des routes ajoutées par l'intégration de la maquette : tableau de bord, comptes et
 * rôles, espace client, avis et modération. Contrôle d'accès par rôle et second facteur (A01), IDOR et affectation de masse,
 * injections SQL et XSS stockée (A03), aucune donnée sensible dans les réponses (A02). API, PostgreSQL et Redis réels.
 */
final class EspaceClientAvisSecuriteTest extends CommandesAdminWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.123';
    }

    /** @return array{offre: string, slug: string} */
    private function jeuAchetable(int $stock = 3): array
    {
        $offre = $this->creerOffre();
        $this->stocker($offre, $stock);
        $slug = (string) $this->connexion->fetchOne('SELECT j.slug FROM offre o JOIN jeu j ON j.id = o.jeu_id WHERE o.id = :id::uuid', ['id' => $offre]);

        return ['offre' => $offre, 'slug' => $slug];
    }

    /** @param array{id: string, email: string, jeton: string} $acheteur */
    private function acheter(array $acheteur, string $offre): void
    {
        $this->payer($this->commander($acheteur, $offre), $acheteur);
    }

    public function testMatriceDAccesDesRoutesDuBackOfficeAjoutees(): void
    {
        $client = $this->acheteur()['jeton'];
        $jetons = [
            'ADMIN' => $this->jetonPour(self::ADMIN),
            'GESTIONNAIRE' => $this->jetonPour(self::GESTIONNAIRE),
            'MODERATEUR' => $this->jetonPour(self::MODERATEUR),
        ];
        $matrice = [
            '/api/admin/tableau-de-bord' => ['ADMIN', 'GESTIONNAIRE'],
            '/api/admin/utilisateurs' => ['ADMIN'],
            '/api/admin/avis' => ['ADMIN', 'MODERATEUR'],
        ];

        foreach ($matrice as $uri => $autorises) {
            $this->json('GET', $uri);
            self::assertSame(401, $this->etat()['statut'], 'visiteur sur '.$uri);
            self::assertSame(403, $this->admin('GET', $uri, $client)['statut'], 'client sur '.$uri);
            self::assertSame(403, $this->admin('GET', $uri, $this->jetonPour(self::ADMIN, false))['statut'], 'sans second facteur sur '.$uri);
            foreach ($jetons as $role => $jeton) {
                self::assertSame(\in_array($role, $autorises, true) ? 200 : 403, $this->admin('GET', $uri, $jeton)['statut'], $role.' sur '.$uri);
            }
        }
    }

    public function testUnClientNAtteintJamaisLAvisDUnAutreNiNePublieLeSien(): void
    {
        $jeu = $this->jeuAchetable();
        $alice = $this->acheteur();
        $bob = $this->acheteur();
        $this->acheter($alice, $jeu['offre']);
        $this->acheter($bob, $jeu['offre']);

        $this->json('PUT', '/api/moi/avis/'.$jeu['slug'], ['note' => 5, 'commentaire' => 'Avis d’Alice, très bon jeu.'], $alice['jeton']);
        $avisAlice = (string) $this->etat()['corps']['avis']['id'];

        // Bob tente d'écrire sur l'avis d'Alice et de se publier lui-même : les champs en trop sont ignorés.
        $this->json('PUT', '/api/moi/avis/'.$jeu['slug'], [
            'note' => 1, 'commentaire' => 'Tentative de Bob sur un autre avis.',
            'id' => $avisAlice, 'utilisateurId' => $alice['id'], 'statut' => 'PUBLIE', 'statut_moderation' => 'PUBLIE',
        ], $bob['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut']);
        self::assertNotSame($avisAlice, $etat['corps']['avis']['id']);
        self::assertSame('EN_ATTENTE', $etat['corps']['avis']['statut']);
        $ligne = $this->connexion->fetchAssociative('SELECT note, utilisateur_id::text AS auteur FROM avis WHERE id = :id::uuid', ['id' => $avisAlice]) ?: [];
        self::assertSame([5, $alice['id']], [(int) $ligne['note'], $ligne['auteur']]);

        // Bob supprime « son » avis : celui d'Alice reste.
        $this->json('DELETE', '/api/moi/avis/'.$jeu['slug'], jeton: $bob['jeton']);
        self::assertSame(204, $this->etat()['statut']);
        self::assertSame(1, (int) $this->connexion->fetchOne('SELECT count(*) FROM avis WHERE id = :id::uuid', ['id' => $avisAlice]));

        // Un client ne modère pas, même son propre avis.
        $this->json('POST', '/api/admin/avis/'.$avisAlice.'/publication', [], $alice['jeton']);
        self::assertSame(403, $this->etat()['statut']);
        self::assertSame('EN_ATTENTE', $this->connexion->fetchOne('SELECT statut_moderation FROM avis WHERE id = :id::uuid', ['id' => $avisAlice]));
    }

    public function testUnClientNeSAttribuePasDeRoleParSonProfil(): void
    {
        $client = $this->acheteur();
        $this->json('PATCH', '/api/moi', [
            'prenom' => 'Léa', 'nom' => 'Payet', 'email' => $client['email'], 'langue' => 'fr',
            'roles' => ['ADMIN'], 'role' => 'ADMIN', 'a2fActive' => true, 'actif' => true, 'emailVerifie' => true, 'id' => '00000000-0000-4000-8000-000000000000',
        ], $client['jeton']);

        self::assertSame(200, $this->etat()['statut']);
        self::assertSame(['CLIENT'], $this->connexion->fetchFirstColumn('SELECT role_code FROM utilisateur_role WHERE utilisateur_id = :id::uuid', ['id' => $client['id']]));
        $this->json('PUT', '/api/admin/utilisateurs/'.$client['id'].'/role', ['role' => 'ADMIN'], $client['jeton']);
        self::assertSame(403, $this->etat()['statut']);
    }

    public function testInjectionsSqlEtXssStockeesRestentDuTexte(): void
    {
        $jeu = $this->jeuAchetable();
        $client = $this->acheteur();
        $this->acheter($client, $jeu['offre']);
        $charge = "<script>alert(1)</script><img src=x onerror=alert(1)> '; DROP TABLE avis; --";

        $this->json('PUT', '/api/moi/avis/'.$jeu['slug'], ['note' => 3, 'commentaire' => $charge], $client['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut']);
        self::assertSame($charge, $etat['corps']['avis']['commentaire'], 'stocké et renvoyé tel quel, sans exécution ni altération');
        self::assertStringStartsWith('application/json', (string) $this->client->getResponse()->headers->get('Content-Type'));
        self::assertSame($charge, $this->connexion->fetchOne('SELECT commentaire FROM avis WHERE id = :id::uuid', ['id' => $etat['corps']['avis']['id']]));

        $moderateur = $this->jetonPour(self::MODERATEUR);
        $this->json('POST', '/api/admin/avis/'.$etat['corps']['avis']['id'].'/refus', ['motif' => "x' OR '1'='1"], $moderateur);
        self::assertSame(204, $this->etat()['statut']);
        self::assertSame(1, (int) $this->connexion->fetchOne("SELECT count(*) FROM avis WHERE motif_refus = 'x'' OR ''1''=''1'"), 'une seule ligne touchée');

        foreach (["/api/admin/avis?statut=EN_ATTENTE'%20OR%201=1--", '/api/admin/avis?page=-1', '/api/admin/avis?page=abc'] as $uri) {
            self::assertSame(422, $this->admin('GET', $uri, $moderateur)['statut'], $uri);
        }
        foreach (["/api/jeux/x'%20OR%20'1'='1/avis", '/api/moi/avis/..%2F..%2Fadmin'] as $uri) {
            $this->json('GET', $uri, jeton: $client['jeton']);
            self::assertSame(404, $this->etat()['statut'], $uri);
        }
        self::assertSame(422, $this->admin('GET', '/api/admin/utilisateurs?q='.str_repeat('a', 101))['statut'], 'recherche bornée');
    }

    public function testAucuneDonneeSensibleDansLesReponsesDuBackOfficeEtDesAvis(): void
    {
        $jeu = $this->jeuAchetable();
        $client = $this->acheteur();
        $this->acheter($client, $jeu['offre']);
        $this->json('PUT', '/api/moi/avis/'.$jeu['slug'], ['note' => 4, 'commentaire' => 'Un avis assez long pour être valide.'], $client['jeton']);
        $this->json('POST', '/api/admin/avis/'.$this->etat()['corps']['avis']['id'].'/publication', [], $this->jetonPour(self::MODERATEUR));

        $reponses = [];
        $this->json('GET', '/api/jeux/'.$jeu['slug'].'/avis');
        $reponses['avis publics'] = (string) $this->client->getResponse()->getContent();
        $this->admin('GET', '/api/admin/avis?statut=PUBLIE', $this->jetonPour(self::MODERATEUR));
        $reponses['modération'] = (string) $this->client->getResponse()->getContent();
        $this->admin('GET', '/api/admin/tableau-de-bord');
        $reponses['tableau de bord'] = (string) $this->client->getResponse()->getContent();

        foreach ($reponses as $nom => $brut) {
            self::assertStringNotContainsString($client['email'], $brut, $nom.' : aucun e-mail d’auteur');
            self::assertStringNotContainsString($client['id'], $brut, $nom.' : aucun identifiant de compte');
            foreach (['argon2', 'totp', 'hash', 'secret', 'cle_chiffree'] as $interdit) {
                self::assertStringNotContainsStringIgnoringCase($interdit, $brut, $nom.' : '.$interdit);
            }
        }
    }
}
