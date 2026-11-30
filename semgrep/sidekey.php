<?php

// Cas de test des règles de sidekey.yml : « ruleid » = la règle DOIT signaler la ligne suivante, « ok » = elle ne doit PAS.
// Lancer : semgrep --test semgrep

function sql(\Doctrine\DBAL\Connection $c, string $titre, array $ids): void
{
    // ruleid: sidekey-sql-concatenation
    $c->fetchAllAssociative('SELECT * FROM jeu WHERE titre = \'' . $titre . '\'');
    // ruleid: sidekey-sql-concatenation
    $c->executeStatement("DELETE FROM jeu WHERE id = $titre");
    // ruleid: sidekey-sql-concatenation
    $c->fetchOne('SELECT count(*) FROM jeu WHERE slug = ' . $titre);
    // ok: sidekey-sql-concatenation
    $c->fetchAllAssociative(self::SELECT . ' WHERE id = :id', ['id' => $ids[0]]);
    // ruleid: sidekey-sql-concatenation
    $c->fetchAllAssociative(self::SELECT . $titre);
    // ok: sidekey-sql-concatenation
    $c->fetchAllAssociative('SELECT * FROM jeu WHERE titre = :titre', ['titre' => $titre]);
    // ok: sidekey-sql-concatenation
    $c->executeStatement('UPDATE jeu SET actif = false WHERE id = :id', ['id' => $ids[0]]);
}

function dangereux(string $x): void
{
    // ruleid: sidekey-unserialize
    unserialize($x);
    // ruleid: sidekey-commande-systeme
    exec($x);
    // ruleid: sidekey-commande-systeme
    shell_exec($x);
    // ruleid: sidekey-commande-systeme
    system($x);
    // ruleid: sidekey-hachage-faible
    md5($x);
    // ruleid: sidekey-hachage-faible
    sha1($x);
    // ruleid: sidekey-aleatoire-non-cryptographique
    mt_rand();
    // ruleid: sidekey-aleatoire-non-cryptographique
    uniqid();
    // ok: sidekey-hachage-faible
    hash('sha256', $x);
    // ok: sidekey-aleatoire-non-cryptographique
    random_bytes(16);
    // ok: sidekey-unserialize
    json_decode($x, true);
}
