<?php

declare(strict_types=1);

namespace App\Service\Avis;

use App\Exception\AvisException;
use App\Exception\JeuIntrouvableException;
use App\Service\Audit\JournalAudit;

/**
 * Avis clients et modération (P-01, US-40 à US-42, RG-30, RG-31). Un avis exige un achat payé du jeu ; il est unique par
 * client et par jeu ; toute création ou modification le renvoie en modération. Seuls les avis publiés sont visibles du
 * public. Le texte est stocké tel quel et échappé à l'affichage (React) : aucun HTML n'est interprété.
 *
 * @phpstan-import-type AvisPublic from RegistreAvis
 * @phpstan-import-type MonAvis from RegistreAvis
 * @phpstan-import-type AvisModere from RegistreAvis
 */
final class AvisService
{
    public const STATUTS = ['EN_ATTENTE', 'PUBLIE', 'REFUSE'];
    public const PAR_PAGE = 10;
    public const PAR_PAGE_MODERATION = 20;

    public function __construct(
        private readonly RegistreAvis $registre,
        private readonly JournalAudit $audit,
    ) {
    }

    /** @return array{avis: list<AvisPublic>, total: int} */
    public function publies(string $slug, int $page): array
    {
        return $this->registre->publies($this->jeu($slug), $page, self::PAR_PAGE);
    }

    /** @return array{peutDonnerAvis: bool, avis: MonAvis|null} */
    public function duClient(string $utilisateurId, string $slug): array
    {
        $jeuId = $this->jeu($slug);

        return ['peutDonnerAvis' => $this->registre->aAchete($utilisateurId, $jeuId), 'avis' => $this->registre->duClient($utilisateurId, $jeuId)];
    }

    /**
     * @return MonAvis
     *
     * @throws AvisException achat payé requis (403)
     */
    public function enregistrer(string $utilisateurId, string $slug, int $note, string $commentaire, string $langue): array
    {
        $jeuId = $this->jeu($slug);
        if (!$this->registre->aAchete($utilisateurId, $jeuId)) {
            throw AvisException::achatRequis();
        }
        $this->registre->enregistrer($utilisateurId, $jeuId, $note, $commentaire, $langue);

        return $this->registre->duClient($utilisateurId, $jeuId) ?? throw AvisException::introuvable();
    }

    public function supprimer(string $utilisateurId, string $slug): void
    {
        if (!$this->registre->supprimer($utilisateurId, $this->jeu($slug))) {
            throw AvisException::introuvable();
        }
    }

    /** @return array{avis: list<AvisModere>, total: int, compteurs: array<string, int>} */
    public function aModerer(string $statut, int $page): array
    {
        return $this->registre->aModerer($statut, $page, self::PAR_PAGE_MODERATION);
    }

    public function publier(string $avisId, string $moderateurId, ?string $ip): void
    {
        if (!$this->registre->moderer($avisId, 'PUBLIE', null)) {
            throw AvisException::introuvable();
        }
        $this->audit->tracer(JournalAudit::AVIS_PUBLIE, 'avis', $avisId, $moderateurId, $ip);
    }

    /** Refus ou masquage d'un avis déjà publié : motif obligatoire (US-42, contrainte ck_avis_motif). */
    public function refuser(string $avisId, string $motif, string $moderateurId, ?string $ip): void
    {
        if (!$this->registre->moderer($avisId, 'REFUSE', $motif)) {
            throw AvisException::introuvable();
        }
        $this->audit->tracer(JournalAudit::AVIS_REFUSE, 'avis', $avisId, $moderateurId, $ip);
    }

    private function jeu(string $slug): string
    {
        return $this->registre->jeuActif($slug) ?? throw new JeuIntrouvableException();
    }
}
