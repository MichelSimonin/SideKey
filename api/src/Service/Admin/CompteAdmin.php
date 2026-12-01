<?php

declare(strict_types=1);

namespace App\Service\Admin;

/** Une ligne de la liste des comptes (E16) : ni hachage, ni secret, ni adresse IP. */
final class CompteAdmin
{
    /** @param list<string> $roles */
    public function __construct(
        public readonly string $id,
        public readonly string $prenom,
        public readonly string $nom,
        public readonly string $email,
        public readonly array $roles,
        public readonly bool $a2fActive,
        public readonly bool $actif,
        public readonly ?\DateTimeImmutable $derniereConnexion,
    ) {
    }
}
