<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service\Commande\Admin;

use App\Exception\CommandeIntrouvableException;
use App\Service\Catalogue\CatalogueCache;
use App\Service\Commande\Admin\ClientCommande;
use App\Service\Commande\Admin\CommandeAdminDetail;
use App\Service\Commande\Admin\CommandesAdmin;
use App\Service\Commande\Admin\DecisionCommande;
use App\Service\Commande\Admin\FiltreCommandesAdmin;
use App\Service\Commande\Admin\GestionCommandes;
use App\Service\Commande\Admin\PageCommandesAdmin;
use App\Tests\Support\Catalogue\CacheEnMemoire;
use PHPUnit\Framework\TestCase;

/** US-54, US-56 : effets après la décision (cache du catalogue), commande introuvable, file « à vérifier » dans l'ordre d'arrivée. */
final class GestionCommandesTest extends TestCase
{
    private const REF = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

    public function testLeRefusInvalideLeCacheDesJeuxConcernesEtDesListes(): void
    {
        $cache = new CacheEnMemoire();
        $version = $cache->version;
        $service = new GestionCommandes($this->commandes(new DecisionCommande(self::REF, 'REMBOURSEE', 2, ['jeu-a', 'jeu-a', 'jeu-b'])), $cache);

        $detail = $service->refuser(self::REF, 'admin', '127.0.0.1');

        self::assertSame('REMBOURSEE', $detail->statut);
        self::assertSame($version + 1, $cache->version, 'listes invalidées : des clés reviennent en vente');
        self::assertSame(['jeu-a', 'jeu-b'], $cache->jeuxInvalides);
    }

    public function testLaValidationNeToucheQuAuStatutPasAuStock(): void
    {
        $cache = new CacheEnMemoire();
        $version = $cache->version;
        $service = new GestionCommandes($this->commandes(new DecisionCommande(self::REF, 'PAYEE', 0, ['jeu-a'])), $cache);

        self::assertSame('PAYEE', $service->valider(self::REF, 'admin', null)->statut);
        self::assertSame($version, $cache->version, 'des clés réservées deviennent vendues : le stock disponible ne change pas');
    }

    public function testRedisEnPanneApresLeRefusLaDecisionTient(): void
    {
        $cache = $this->createStub(CatalogueCache::class);
        $cache->method('invaliderListes')->willThrowException(new \RedisException('connexion refusée'));
        $service = new GestionCommandes($this->commandes(new DecisionCommande(self::REF, 'REMBOURSEE', 1, [])), $cache);

        self::assertSame('REMBOURSEE', $service->refuser(self::REF, 'admin', null)->statut);
    }

    public function testCommandeIntrouvable(): void
    {
        $service = new GestionCommandes($this->commandes(null, existe: false), new CacheEnMemoire());

        $this->expectException(CommandeIntrouvableException::class);
        $service->detail(self::REF);
    }

    public function testLaFileAVerifierSeTraiteDansLOrdreDArrivee(): void
    {
        self::assertTrue((new FiltreCommandesAdmin('A_VERIFIER'))->plusAnciennesDabord());
        self::assertFalse((new FiltreCommandesAdmin())->plusAnciennesDabord());
        self::assertFalse((new FiltreCommandesAdmin('PAYEE'))->plusAnciennesDabord());
    }

    private function commandes(?DecisionCommande $decision, bool $existe = true): CommandesAdmin
    {
        return new class($decision, $existe) implements CommandesAdmin {
            private string $statut = 'A_VERIFIER';

            public function __construct(private readonly ?DecisionCommande $decision, private readonly bool $existe)
            {
            }

            public function lister(FiltreCommandesAdmin $filtre): PageCommandesAdmin
            {
                return new PageCommandesAdmin([], 0, 1, 0);
            }

            public function detail(string $reference): ?CommandeAdminDetail
            {
                $maintenant = new \DateTimeImmutable();

                return $this->existe ? new CommandeAdminDetail('id', $reference, $this->statut, 16000, $maintenant, null, new ClientCommande('lea@example.test', $maintenant, 0), [], [], []) : null;
            }

            public function valider(string $reference, string $acteurId, ?string $adresseIp): DecisionCommande
            {
                return $this->decider();
            }

            public function refuser(string $reference, string $acteurId, ?string $adresseIp): DecisionCommande
            {
                return $this->decider();
            }

            private function decider(): DecisionCommande
            {
                \assert(null !== $this->decision);
                $this->statut = $this->decision->statut;

                return $this->decision;
            }
        };
    }
}
