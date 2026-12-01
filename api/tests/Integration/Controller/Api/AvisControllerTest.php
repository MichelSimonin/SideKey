<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller\Api;

use App\Tests\Support\Commande\CommandesAdminWebTestCase;

/** Avis clients et modération (P-01, US-40 à US-42) : PostgreSQL et Redis réels. */
final class AvisControllerTest extends CommandesAdminWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.122';
    }

    private function slug(string $offre): string
    {
        return (string) $this->connexion->fetchOne('SELECT j.slug FROM offre o JOIN jeu j ON j.id = o.jeu_id WHERE o.id = :id::uuid', ['id' => $offre]);
    }

    public function testAchatRequisPuisAvisModerePublieEtVisible(): void
    {
        $acheteur = $this->acheteur();
        $offre = $this->creerOffre();
        $this->stocker($offre, 2);
        $slug = $this->slug($offre);
        $corps = ['note' => 4, 'commentaire' => '  <b>Très bon jeu</b>, je recommande.  '];

        $this->json('PUT', '/api/moi/avis/'.$slug, $corps, $acheteur['jeton']);
        self::assertSame(403, $this->etat()['statut'], 'achat payé requis');

        $this->payer($this->commander($acheteur, $offre), $acheteur);
        $this->json('GET', '/api/moi/avis/'.$slug, jeton: $acheteur['jeton']);
        self::assertTrue($this->etat()['corps']['peutDonnerAvis']);

        $this->json('PUT', '/api/moi/avis/'.$slug, ['note' => 9, 'commentaire' => 'court'], $acheteur['jeton']);
        self::assertEqualsCanonicalizing(['note', 'commentaire'], array_keys($this->etat()['corps']['erreurs']));

        $this->json('PUT', '/api/moi/avis/'.$slug, $corps, $acheteur['jeton']);
        $etat = $this->etat();
        self::assertSame(200, $etat['statut'], (string) $this->client->getResponse()->getContent());
        self::assertSame(['EN_ATTENTE', '<b>Très bon jeu</b>, je recommande.'], [$etat['corps']['avis']['statut'], $etat['corps']['avis']['commentaire']]);
        $id = $etat['corps']['avis']['id'];

        $this->json('GET', '/api/jeux/'.$slug.'/avis');
        $avant = $this->etat()['corps']['total'];
        self::assertNotContains($id, array_column($this->etat()['corps']['avis'], 'id'), 'non publié : invisible');

        $jeton = $this->jetonPour(self::MODERATEUR);
        $this->json('POST', '/api/admin/avis/'.$id.'/refus', ['motif' => ' '], $jeton);
        self::assertSame(422, $this->etat()['statut'], 'motif obligatoire');
        $this->json('POST', '/api/admin/avis/'.$id.'/publication', [], $jeton);
        self::assertSame(204, $this->etat()['statut']);

        $this->json('GET', '/api/jeux/'.$slug.'/avis');
        $public = $this->etat()['corps'];
        self::assertSame($avant + 1, $public['total']);
        self::assertSame(['id', 'note', 'commentaire', 'auteur', 'langue', 'creeLe'], array_keys($public['avis'][0]));
        self::assertStringNotContainsString('@', (string) $this->client->getResponse()->getContent());
        self::assertSame(1, (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action = 'AVIS_PUBLIE' AND ressource_id = :id::uuid", ['id' => $id]));

        $this->json('PUT', '/api/moi/avis/'.$slug, ['note' => 2, 'commentaire' => 'Avis modifié après quelques heures.'], $acheteur['jeton']);
        self::assertSame('EN_ATTENTE', $this->etat()['corps']['avis']['statut'], 'une modification renvoie en modération');
        self::assertSame(1, (int) $this->connexion->fetchOne('SELECT count(*) FROM avis WHERE id = :id::uuid', ['id' => $id]), 'un avis par client et par jeu');

        $this->json('POST', '/api/admin/avis/'.$id.'/refus', ['motif' => 'Hors sujet'], $jeton);
        self::assertSame(204, $this->etat()['statut']);
        $this->json('GET', '/api/moi/avis/'.$slug, jeton: $acheteur['jeton']);
        self::assertSame(['REFUSE', 'Hors sujet'], [$this->etat()['corps']['avis']['statut'], $this->etat()['corps']['avis']['motifRefus']]);

        $this->json('DELETE', '/api/moi/avis/'.$slug, jeton: $acheteur['jeton']);
        self::assertSame(204, $this->etat()['statut']);
        $this->json('DELETE', '/api/moi/avis/'.$slug, jeton: $acheteur['jeton']);
        self::assertSame(404, $this->etat()['statut']);
    }

    public function testLaModerationEstReserveeAuxModerateursAvecSecondFacteur(): void
    {
        $liste = $this->admin('GET', '/api/admin/avis?statut=EN_ATTENTE', $this->jetonPour(self::MODERATEUR));
        self::assertSame(200, $liste['statut']);
        self::assertSame(['EN_ATTENTE', 'PUBLIE', 'REFUSE'], array_keys($liste['corps']['compteurs']));
        self::assertSame(422, $this->admin('GET', '/api/admin/avis?statut=AUTRE', $this->jetonPour(self::MODERATEUR))['statut']);
        foreach ([$this->jetonPour(self::GESTIONNAIRE), $this->jetonPour(self::MODERATEUR, false)] as $jeton) {
            self::assertSame(403, $this->admin('GET', '/api/admin/avis', $jeton)['statut']);
        }
        $this->json('POST', '/api/admin/avis/00000000-0000-4000-8000-000000000000/publication', [], $this->jetonPour(self::ADMIN));
        self::assertSame(404, $this->etat()['statut']);
        $this->json('GET', '/api/jeux/jeu-inexistant-zz/avis');
        self::assertSame(404, $this->etat()['statut']);
    }
}
