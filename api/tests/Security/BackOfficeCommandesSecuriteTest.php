<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Tests\Support\Commande\CommandesAdminWebTestCase;
use PHPUnit\Framework\Attributes\Group;

/**
 * Critères de sécurité de F-10 :
 *   - le journal d'audit ne contient aucune clé en clair (ni en base, sous aucune forme, ni dans la réponse de consultation),
 *     après des décisions du back-office sur des commandes dont les clés sont réservées puis vendues ou libérées ;
 *   - le back-office des commandes ne montre aucune clé ni aucun numéro de carte complet ;
 *   - une décision et sa trace sont indissociables : une décision refusée (409) n'écrit rien.
 */
#[Group('database')]
#[Group('redis')]
final class BackOfficeCommandesSecuriteTest extends CommandesAdminWebTestCase
{
    protected static function adresseIp(): string
    {
        return '198.51.100.102';
    }

    public function testAucuneCleEnClairDansLeJournalNiDansLeBackOffice(): void
    {
        $validee = $this->commandeAVerifier(2);
        $refusee = $this->commandeAVerifier();
        $reponses = [];

        $reponses[] = $this->admin('POST', '/api/admin/commandes/'.$validee['reference'].'/validation');
        $reponses[] = $this->admin('POST', '/api/admin/commandes/'.$refusee['reference'].'/refus');
        $reponses[] = $this->admin('GET', '/api/admin/commandes/'.$validee['reference']);
        $reponses[] = $this->admin('GET', '/api/admin/commandes?q='.urlencode($validee['acheteur']['email']));
        $reponses[] = $this->admin('GET', '/api/admin/journal-audit?du='.date('Y-m-d'));

        // Toutes les entrées du journal qui concernent ces deux commandes et leurs acteurs, sérialisées en texte
        $journal = implode("\n", array_map('strval', $this->connexion->fetchFirstColumn(
            <<<'SQL'
                SELECT row_to_json(a)::text FROM journal_audit a
                 WHERE a.ressource_id IN (SELECT id FROM commande WHERE reference IN (CAST(:v AS uuid), CAST(:r AS uuid)))
                    OR a.utilisateur_id IN (CAST(:av AS uuid), CAST(:ar AS uuid))
                SQL,
            ['v' => $validee['reference'], 'r' => $refusee['reference'], 'av' => $validee['acheteur']['id'], 'ar' => $refusee['acheteur']['id']],
        )));
        self::assertStringContainsString('COMMANDE_VALIDEE', $journal);
        self::assertStringContainsString('COMMANDE_REMBOURSEE', $journal);

        $textes = ['journal' => $journal] + array_map(static fn (array $r): string => json_encode($r['corps'], \JSON_THROW_ON_ERROR), $reponses);
        foreach ([...$validee['cles'], ...$refusee['cles']] as $cle) {
            foreach ([$cle, strtolower($cle), str_replace('-', '', $cle), bin2hex($cle)] as $forme) {
                foreach ($textes as $ou => $texte) {
                    self::assertStringNotContainsStringIgnoringCase($forme, $texte, 'clé en clair : '.$ou);
                }
            }
        }
        foreach ($textes as $ou => $texte) {
            self::assertStringNotContainsString(self::OK, $texte, 'numéro de carte : '.$ou);
            self::assertStringNotContainsString('198.51.100.102', $texte, 'adresse IP en clair : '.$ou);
        }
    }

    public function testUneDecisionRefuseeNEcritNiDecisionNiTrace(): void
    {
        $commande = $this->commandeAVerifier();
        $avant = $this->traces();

        // Rôle insuffisant, A2F absente, référence d'autrui forgée : rien ne doit bouger
        $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/validation', $this->jetonPour(self::GESTIONNAIRE));
        $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/refus', $this->jetonPour(self::ADMIN, false));
        $this->admin('POST', '/api/admin/commandes/'.$commande['reference'].'/validation', $commande['acheteur']['jeton']);

        self::assertSame('A_VERIFIER', $this->statutCommande($commande['reference']));
        self::assertSame(1, $this->clesPar($commande['reference'], 'RESERVEE'));
        self::assertSame($avant, $this->traces());
    }

    private function traces(): int
    {
        return (int) $this->connexion->fetchOne("SELECT count(*) FROM journal_audit WHERE action IN ('COMMANDE_VALIDEE', 'COMMANDE_REMBOURSEE')");
    }
}
