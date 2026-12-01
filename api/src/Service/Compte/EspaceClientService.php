<?php

declare(strict_types=1);

namespace App\Service\Compte;

use App\Exception\A2fEtatIncompatibleException;
use App\Exception\MotDePasseActuelIncorrectException;
use App\Security\Utilisateur;
use App\Service\A2f\A2fService;
use App\Service\A2f\EnrolementA2f;
use App\Service\Audit\JournalAudit;
use App\Service\Auth\Compte;
use App\Service\Auth\SessionService;
use App\Service\Commande\CommandeService;
use App\Service\Commande\LigneCommandeDetail;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * Espace client (écran E10) : profil et langue (US-24), A2F facultative (US-22, P-06), export et effacement des
 * données (US-25, P-05, RGPD). Les actions sensibles exigent le mot de passe actuel (changer d'e-mail, supprimer le
 * compte) ou le mot de passe et un code (retirer l'A2F). Chaque action est tracée, sans aucune donnée sensible.
 */
final class EspaceClientService
{
    public function __construct(
        private readonly ComptesClients $comptes,
        private readonly A2fService $a2f,
        private readonly CommandeService $commandes,
        private readonly SessionService $sessions,
        private readonly PasswordHasherFactoryInterface $hashers,
        private readonly JournalAudit $audit,
    ) {
    }

    /** @throws MotDePasseActuelIncorrectException e-mail modifié sans le bon mot de passe actuel (422) */
    public function modifierProfil(Compte $compte, string $prenom, string $nom, string $langue, string $email, #[\SensitiveParameter] ?string $motDePasseActuel, ?string $ip): void
    {
        if (0 !== strcasecmp($email, $compte->email)) {
            $this->exigerMotDePasse($compte, $motDePasseActuel, 'motDePasseActuel');
        }
        $this->comptes->modifierProfil($compte->id, $prenom, $nom, $langue, $email);
        $this->audit->tracer(JournalAudit::PROFIL_MODIFIE, 'utilisateur', $compte->id, $compte->id, $ip);
    }

    public function exporter(Compte $compte, ?string $ip): ExportDonnees
    {
        $commandes = [];
        foreach ($this->commandes->lister($compte->id) as $resume) {
            $detail = $this->commandes->consulter($resume->reference, $compte->id);
            $commandes[] = [
                'reference' => $detail->reference,
                'statut' => $detail->statut,
                'total' => number_format($detail->montantCentimes / 100, 2, '.', ''),
                'creeeLe' => $detail->creeLe->format(\DateTimeInterface::ATOM),
                'payeeLe' => $detail->payeeLe?->format(\DateTimeInterface::ATOM),
                'lignes' => array_map(static fn (LigneCommandeDetail $l): array => [
                    'titre' => $l->titre,
                    'plateforme' => $l->plateforme,
                    'quantite' => $l->quantite,
                    'prixUnitaire' => number_format($l->prixUnitaireCentimes / 100, 2, '.', ''),
                ], $detail->lignes),
            ];
        }
        $this->audit->tracer(JournalAudit::DONNEES_EXPORTEES, 'utilisateur', $compte->id, $compte->id, $ip);

        return new ExportDonnees([
            'prenom' => $compte->prenom,
            'nom' => $compte->nom,
            'email' => $compte->email,
            'langue' => $compte->langue,
            'roles' => $compte->roles,
            'a2fActive' => $compte->a2fActive,
        ], $commandes);
    }

    /** @throws A2fEtatIncompatibleException A2F déjà active (409) */
    public function demarrerA2f(Compte $compte): EnrolementA2f
    {
        return $this->a2f->demarrerEnrolement($compte);
    }

    /** @return list<string> les 10 codes de secours, montrés une seule fois */
    public function activerA2f(Compte $compte, string $code, string $ip): array
    {
        return $this->a2f->activerDepuisEspaceClient($compte, $code, $ip);
    }

    /**
     * Retire l'A2F facultative : mot de passe ET code exigés (US-22). Un rôle du back-office ne peut pas la retirer.
     *
     * @throws A2fEtatIncompatibleException       A2F imposée au rôle, ou non active (409)
     * @throws MotDePasseActuelIncorrectException mot de passe faux (422)
     */
    public function desactiverA2f(Compte $compte, #[\SensitiveParameter] string $motDePasse, string $code, string $ip): void
    {
        if ([] !== array_intersect($compte->roles, Compte::ROLES_BACK_OFFICE)) {
            throw new A2fEtatIncompatibleException(A2fEtatIncompatibleException::OBLIGATOIRE);
        }
        $this->exigerMotDePasse($compte, $motDePasse, 'motDePasse');
        $this->a2f->verifierCode($compte, $code, $ip);
        $this->comptes->desactiverA2f($compte->id);
        $this->audit->tracer(JournalAudit::A2F_DESACTIVATION, 'utilisateur', $compte->id, $compte->id, $ip);
    }

    /**
     * Supprime le compte par anonymisation (CDC §12.1) et ferme la session en cours. Les autres sessions tombent d'elles-mêmes :
     * un compte anonymisé n'est plus trouvé à la requête suivante.
     *
     * @throws MotDePasseActuelIncorrectException mot de passe faux (422)
     */
    public function supprimer(Compte $compte, #[\SensitiveParameter] string $motDePasse, ?string $ip, ?string $jti, ?int $expiration, ?string $familleId): void
    {
        $this->exigerMotDePasse($compte, $motDePasse, 'motDePasse');
        $this->audit->tracer(JournalAudit::COMPTE_ANONYMISE, 'utilisateur', $compte->id, $compte->id, $ip);
        $hasher = $this->hashers->getPasswordHasher(Utilisateur::class);
        $this->comptes->anonymiser($compte->id, $hasher->hash(bin2hex(random_bytes(32))));
        if (null !== $jti && null !== $expiration && null !== $familleId) {
            $this->sessions->deconnecter($jti, $expiration, $familleId);
        }
    }

    private function exigerMotDePasse(Compte $compte, #[\SensitiveParameter] ?string $motDePasse, string $champ): void
    {
        $hasher = $this->hashers->getPasswordHasher(Utilisateur::class);
        if (null === $motDePasse || '' === $motDePasse || !$hasher->verify($compte->motDePasseHash, $motDePasse)) {
            throw new MotDePasseActuelIncorrectException($champ);
        }
    }
}
