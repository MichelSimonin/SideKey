<?php

declare(strict_types=1);

namespace App\Service\Commande\Admin;

use App\Exception\CommandeIntrouvableException;
use App\Service\Catalogue\CatalogueCache;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

/**
 * Back-office des commandes (US-54, US-56, écran E14). Couche métier.
 *
 * Consultation : permission « consulter les commandes » (GESTIONNAIRE, ADMIN). Décision sur une commande « à vérifier »
 * (RG-14) : permission « valider une commande suspecte » (ADMIN seul), vérifiée par le contrôleur.
 *   - valider : A_VERIFIER → PAYEE, les clés réservées deviennent vendues et révélables par le client ;
 *   - refuser : A_VERIFIER → REMBOURSEE, les clés reviennent en stock et le paiement est remboursé.
 * La décision et sa trace dans le journal d'audit sont validées ensemble (même transaction) : pas de décision sans trace.
 * Le refus remet des clés en vente : le cache du catalogue est invalidé après la validation en base.
 */
final class GestionCommandes
{
    public function __construct(
        private readonly CommandesAdmin $commandes,
        private readonly CatalogueCache $cache,
        private readonly LoggerInterface $logger = new NullLogger(),
    ) {
    }

    public function lister(FiltreCommandesAdmin $filtre): PageCommandesAdmin
    {
        return $this->commandes->lister($filtre);
    }

    public function detail(string $reference): CommandeAdminDetail
    {
        return $this->commandes->detail($reference) ?? throw new CommandeIntrouvableException();
    }

    public function valider(string $reference, string $acteurId, ?string $adresseIp): CommandeAdminDetail
    {
        $this->commandes->valider($reference, $acteurId, $adresseIp);

        return $this->detail($reference);
    }

    public function refuser(string $reference, string $acteurId, ?string $adresseIp): CommandeAdminDetail
    {
        $decision = $this->commandes->refuser($reference, $acteurId, $adresseIp);

        // Le stock disponible figure dans les fiches et les listes du catalogue (F-01). Après la validation en base :
        // un cache en panne ne défait pas la décision, il sert au pire un stock trop bas jusqu'à son expiration.
        try {
            foreach (array_unique($decision->slugs) as $slug) {
                $this->cache->invaliderJeu($slug);
            }
            $this->cache->invaliderListes();
        } catch (\RedisException $e) {
            $this->logger->warning('Refus de commande : invalidation du cache impossible, Redis indisponible ({message})', ['message' => $e->getMessage()]);
        }

        return $this->detail($reference);
    }
}
