<?php
/**
 * Code d'installation : demandé une seule fois, à la création du premier compte administrateur.
 * Il est tiré au hasard et écrit dans un fichier du serveur : seule la personne qui a accès au serveur peut le lire.
 * Le fichier est en .php et s'arrête aussitôt : ouvert dans un navigateur, il n'affiche rien, même sans .htaccess.
 */
declare(strict_types=1);

const VF_FICHIER_CODE = 'code-installation.php';

function code_installation(string $dossier): string {
    $f = $dossier . '/' . VF_FICHIER_CODE;
    if (!is_dir($dossier)) mkdir($dossier, 0750, true);
    if (!is_file($f)) {
        $signes = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans I, O, 0 ni 1
        $c = '';
        for ($i = 0; $i < 16; $i++) $c .= ($i > 0 && $i % 4 === 0 ? '-' : '') . $signes[random_int(0, 31)];
        $h = @fopen($f, 'x'); // « x » : deux premières visites simultanées ne donnent qu'un seul code
        if ($h) { fwrite($h, "<?php exit; // CODE : $c\n"); fclose($h); }
        clearstatcache(true, $f);
    }
    if (preg_match('/CODE : ([A-Z2-9]{4}(?:-[A-Z2-9]{4}){3})/', (string)@file_get_contents($f), $m)) return $m[1];
    throw new RuntimeException("Code d’installation illisible : vérifiez que PHP peut écrire dans le dossier $dossier, puis supprimez " . VF_FICHIER_CODE . ' s’il existe.');
}

function code_installation_valide(string $dossier, $saisi): bool {
    $net = fn(string $s): string => (string)preg_replace('/[^A-Z0-9]/', '', strtoupper($s));
    return is_string($saisi) && hash_equals($net(code_installation($dossier)), $net($saisi));
}

/** Le code ne sert plus dès que le compte existe. */
function code_installation_utilise(string $dossier): void { @unlink($dossier . '/' . VF_FICHIER_CODE); }
