<?php

declare(strict_types=1);

namespace App\Tests\Security;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Request;

/**
 * Adresse du client derrière les proxys (T-04). La limitation de débit et le journal d'audit lisent getClientIp() : cette adresse ne
 * doit venir de X-Forwarded-For que si la requête arrive d'un proxy de confiance, jamais d'un client qui forge l'en-tête.
 */
final class ProxysDeConfianceTest extends WebTestCase
{
    protected function tearDown(): void
    {
        unset($_SERVER['SYMFONY_TRUSTED_PROXIES'], $_ENV['SYMFONY_TRUSTED_PROXIES']);
        // Réglage statique de Symfony : remis à zéro pour ne pas influencer les autres tests
        Request::setTrustedProxies([], Request::HEADER_X_FORWARDED_FOR);
        parent::tearDown();
    }

    /** @param array<string, string> $serveur */
    private function adresseVue(array $serveur, string $variable = ''): string
    {
        if ('' !== $variable) {
            $_SERVER['SYMFONY_TRUSTED_PROXIES'] = $_ENV['SYMFONY_TRUSTED_PROXIES'] = $variable;
        }
        $client = static::createClient();
        $client->request('GET', '/api/health', server: $serveur);

        return (string) $client->getRequest()->getClientIp();
    }

    public function testSansProxyDeConfianceLEnTeteForgeEstIgnore(): void
    {
        // Configuration de dev et de test : la variable est absente, aucun en-tête X-Forwarded-* n'est cru
        $adresse = $this->adresseVue(['REMOTE_ADDR' => '203.0.113.50', 'HTTP_X_FORWARDED_FOR' => '198.51.100.7']);

        self::assertSame('203.0.113.50', $adresse);
    }

    public function testDerriereLeProxyDeLaPileLAdresseDuClientEstCelleDeXForwardedFor(): void
    {
        // Nginx (réseau privé de la pile) transmet ce que Caddy a ajouté : l'adresse réelle du visiteur
        $adresse = $this->adresseVue(['REMOTE_ADDR' => '172.18.0.5', 'HTTP_X_FORWARDED_FOR' => '203.0.113.9'], 'private_ranges');

        self::assertSame('203.0.113.9', $adresse);
    }

    public function testUneAdresseForgeeParLeClientNEstPasRetenue(): void
    {
        // Le client écrit « 198.51.100.1 » ; Caddy ajoute son adresse réelle à droite : c'est la plus à droite non fiable qui compte
        $adresse = $this->adresseVue(['REMOTE_ADDR' => '172.18.0.5', 'HTTP_X_FORWARDED_FOR' => '198.51.100.1, 203.0.113.9'], 'private_ranges');

        self::assertSame('203.0.113.9', $adresse);
    }

    public function testUnPairPublicNEstJamaisUnProxyDeConfiance(): void
    {
        // Contournement de Caddy (port exposé par erreur) : un pair public ne peut pas choisir son adresse
        $adresse = $this->adresseVue(['REMOTE_ADDR' => '203.0.113.50', 'HTTP_X_FORWARDED_FOR' => '198.51.100.7'], 'private_ranges');

        self::assertSame('203.0.113.50', $adresse);
    }

    public function testLeSchemaHttpsEstReconnuDerriereLeProxy(): void
    {
        $_SERVER['SYMFONY_TRUSTED_PROXIES'] = $_ENV['SYMFONY_TRUSTED_PROXIES'] = 'private_ranges';
        $client = static::createClient();
        $client->request('GET', '/api/health', server: ['REMOTE_ADDR' => '172.18.0.5', 'HTTP_X_FORWARDED_PROTO' => 'https']);

        self::assertTrue($client->getRequest()->isSecure());
    }
}
