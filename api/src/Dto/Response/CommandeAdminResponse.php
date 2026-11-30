<?php

declare(strict_types=1);

namespace App\Dto\Response;

use App\Service\Audit\EntreeJournalAudit;
use App\Service\Audit\PageJournalAudit;
use App\Service\Commande\Admin\CommandeAdminDetail;
use App\Service\Commande\Admin\CommandeAdminResume;
use App\Service\Commande\Admin\EtapeHistorique;
use App\Service\Commande\Admin\LigneCommandeAdmin;
use App\Service\Commande\Admin\PageCommandesAdmin;
use App\Service\Commande\Admin\PaiementAdmin;

/**
 * Contrat de sortie du back-office des commandes et du journal d'audit (F-10). La référence est le seul identifiant de
 * commande exposé ; aucune clé de licence (seulement des nombres de clés) ; une carte n'apparaît que par ses 4 derniers
 * chiffres ; le journal ne montre pas l'empreinte de l'adresse IP.
 */
final class CommandeAdminResponse
{
    /** @return array<string, mixed> */
    public static function page(PageCommandesAdmin $page): array
    {
        return [
            'commandes' => array_map(static fn (CommandeAdminResume $c): array => [
                'reference' => $c->reference,
                'statut' => $c->statut,
                'total' => PanierResponse::montant($c->montantCentimes),
                'articles' => $c->nombreArticles,
                'client' => $c->clientEmail,
                'creeeLe' => $c->creeLe->format(\DateTimeInterface::ATOM),
            ], $page->commandes),
            'total' => $page->total,
            'page' => $page->page,
            'nombrePages' => $page->nombrePages(),
            'aVerifier' => $page->aVerifier,
        ];
    }

    /** @return array<string, mixed> */
    public static function detail(CommandeAdminDetail $c): array
    {
        return [
            'reference' => $c->reference,
            'statut' => $c->statut,
            'total' => PanierResponse::montant($c->montantCentimes),
            'creeeLe' => $c->creeLe->format(\DateTimeInterface::ATOM),
            'payeeLe' => $c->payeeLe?->format(\DateTimeInterface::ATOM),
            'client' => [
                'email' => $c->client->email,
                'compteCreeLe' => $c->client->compteCreeLe->format(\DateTimeInterface::ATOM),
                'commandesPrecedentes' => $c->client->commandesPrecedentes,
            ],
            'lignes' => array_map(static fn (LigneCommandeAdmin $l): array => [
                'titre' => $l->titre,
                'plateforme' => $l->plateforme,
                'quantite' => $l->quantite,
                'prixUnitaire' => PanierResponse::montant($l->prixUnitaireCentimes),
                'sousTotal' => PanierResponse::montant($l->sousTotalCentimes()),
                'clesReservees' => $l->clesReservees,
                'clesVendues' => $l->clesVendues,
            ], $c->lignes),
            'paiements' => array_map(static fn (PaiementAdmin $p): array => [
                'statut' => $p->statut,
                'codeRetour' => $p->codeRetour,
                'derniersChiffres' => $p->derniersChiffres,
                'creeLe' => $p->creeLe->format(\DateTimeInterface::ATOM),
            ], $c->paiements),
            'historique' => array_map(static fn (EtapeHistorique $h): array => [
                'ancienStatut' => $h->ancienStatut,
                'nouveauStatut' => $h->nouveauStatut,
                'auteur' => $h->auteurEmail,
                'le' => $h->le->format(\DateTimeInterface::ATOM),
            ], $c->historique),
        ];
    }

    /** @return array<string, mixed> */
    public static function journal(PageJournalAudit $page): array
    {
        return [
            'entrees' => array_map(static fn (EntreeJournalAudit $e): array => [
                'id' => $e->id,
                'action' => $e->action,
                'ressource' => $e->ressource,
                'ressourceId' => $e->ressourceId,
                'auteur' => $e->auteurEmail,
                'le' => $e->le->format(\DateTimeInterface::ATOM),
            ], $page->entrees),
            'total' => $page->total,
            'page' => $page->page,
            'nombrePages' => $page->nombrePages(),
        ];
    }
}
