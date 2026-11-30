<?php

declare(strict_types=1);

/*
 * Contrôle de couverture à partir d'un rapport Clover de PHPUnit (T-03).
 *
 *   php scripts/couverture-clover.php <clover.xml> <seuil%> <dossier> [<dossier> …]
 *
 * Écrit un tableau Markdown (résumé du job CI et journal) : couverture globale et couverture de chaque dossier demandé.
 * Sort en erreur (code 1) si un dossier demandé est sous le seuil : ENF-07 exige au moins 70 % pour les services et les
 * repositories. La couverture globale est affichée mais ne bloque pas : les contrôleurs et le noyau Symfony sont couverts par
 * les tests HTTP, dont les lignes comptent peu.
 *
 * Mesure : instructions couvertes / instructions (« statements » de Clover), la mesure que pcov et Xdebug fournissent.
 */

if ($argc < 4) {
    fwrite(\STDERR, "Usage : php couverture-clover.php <clover.xml> <seuil%> <dossier> [<dossier> …]\n");
    exit(2);
}

[, $fichier, $seuilTexte] = $argv;
$dossiers = \array_slice($argv, 3);
if (!is_file($fichier) || !is_numeric($seuilTexte)) {
    fwrite(\STDERR, "Rapport Clover introuvable ou seuil invalide.\n");
    exit(2);
}
$seuil = (float) $seuilTexte;

$xml = simplexml_load_file($fichier);
if (false === $xml) {
    fwrite(\STDERR, "Rapport Clover illisible.\n");
    exit(2);
}

/** @var array<string, array{0: int, 1: int}> $parDossier */
$parDossier = array_fill_keys($dossiers, [0, 0]);
$total = [0, 0];
foreach ($xml->xpath('//file') ?: [] as $f) {
    $nom = str_replace('\\', '/', (string) $f['name']);
    $metriques = $f->metrics;
    $instructions = (int) $metriques['statements'];
    $couvertes = (int) $metriques['coveredstatements'];
    $total[0] += $instructions;
    $total[1] += $couvertes;
    foreach ($dossiers as $dossier) {
        if (str_contains($nom, '/'.trim($dossier, '/').'/')) {
            $parDossier[$dossier][0] += $instructions;
            $parDossier[$dossier][1] += $couvertes;
        }
    }
}

$pourcent = static fn (array $m): float => 0 === $m[0] ? 0.0 : 100 * $m[1] / $m[0];

echo "| Périmètre | Instructions couvertes | Couverture | Seuil |\n|---|---|---|---|\n";
printf("| Total du code (`src/`) | %d / %d | %.1f %% | — |\n", $total[1], $total[0], $pourcent($total));
$echec = false;
foreach ($parDossier as $dossier => $m) {
    $p = $pourcent($m);
    $ok = 0 !== $m[0] && $p >= $seuil;
    $echec = $echec || !$ok;
    printf("| `%s` | %d / %d | %.1f %% | %s ≥ %.0f %% |\n", $dossier, $m[1], $m[0], $p, $ok ? 'OK' : 'ÉCHEC', $seuil);
}

exit($echec ? 1 : 0);
