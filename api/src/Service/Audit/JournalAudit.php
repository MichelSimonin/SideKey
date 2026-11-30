<?php

declare(strict_types=1);

namespace App\Service\Audit;

/**
 * Journal d'audit (BX-16, ENF-12) : table journal_audit, en ajout seul (droits SGBD et trigger immuable).
 * On trace l'action et la ressource, jamais une valeur sensible : ni clé de licence, ni adresse IP en clair.
 * Implémentation : Repository/JournalAuditRepository.
 */
interface JournalAudit
{
    public const REVELATION_CLE = 'REVELATION_CLE';
    public const IMPORT_CLES = 'IMPORT_CLES';
    public const A2F_ACTIVATION = 'A2F_ACTIVATION';
    public const A2F_CODE_SECOURS = 'A2F_CODE_SECOURS_UTILISE';
    public const A2F_ECHEC = 'A2F_ECHEC';
    public const CATALOGUE_CREATION = 'CATALOGUE_CREATION';
    public const CATALOGUE_MODIFICATION = 'CATALOGUE_MODIFICATION';
    public const CATALOGUE_SUPPRESSION = 'CATALOGUE_SUPPRESSION';
    public const PAIEMENT_ACCEPTE = 'PAIEMENT_ACCEPTE';
    public const PAIEMENT_REFUSE = 'PAIEMENT_REFUSE';
    public const PAIEMENT_BLOQUE = 'PAIEMENT_BLOQUE';
    public const COMMANDE_A_VERIFIER = 'COMMANDE_A_VERIFIER';
    public const PAIEMENT_A_REMBOURSER = 'PAIEMENT_A_REMBOURSER';
    public const COMMANDE_VALIDEE = 'COMMANDE_VALIDEE';
    public const COMMANDE_REMBOURSEE = 'COMMANDE_REMBOURSEE';

    /** Toutes les actions tracées : seules valeurs acceptées par le filtre de consultation du journal (F-10). */
    public const ACTIONS = [
        self::REVELATION_CLE, self::IMPORT_CLES, self::A2F_ACTIVATION, self::A2F_CODE_SECOURS, self::A2F_ECHEC,
        self::CATALOGUE_CREATION, self::CATALOGUE_MODIFICATION, self::CATALOGUE_SUPPRESSION,
        self::PAIEMENT_ACCEPTE, self::PAIEMENT_REFUSE, self::PAIEMENT_BLOQUE, self::COMMANDE_A_VERIFIER, self::PAIEMENT_A_REMBOURSER,
        self::COMMANDE_VALIDEE, self::COMMANDE_REMBOURSEE,
    ];

    public function tracer(string $action, string $ressource, ?string $ressourceId, ?string $utilisateurId, ?string $adresseIp): void;
}
