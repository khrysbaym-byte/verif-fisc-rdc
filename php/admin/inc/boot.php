<?php
/**
 * VÉRIF-FISC RDC — espace d'administration (configuration de l'institution).
 * Noyau commun : sécurité, session, jeton CSRF, lecture/écriture de la configuration, journal.
 *
 * Le serveur ne contient AUCUNE donnée de contribuable : seulement les taux, le barème,
 * les textes d'articles et la liste des pièces exigées, lus par l'application au démarrage.
 */
declare(strict_types=1);

const VF_VERSION = '1';
define('VF_DATA', dirname(__DIR__) . '/data');
define('VF_APP_CONFIG', dirname(__DIR__, 2) . '/app/config');
define('VF_CONFIG', VF_APP_CONFIG . '/config.json');
define('VF_DEFAULTS', VF_APP_CONFIG . '/defaults.json');
define('VF_COMPTE', VF_DATA . '/compte.json');
define('VF_JOURNAL', VF_DATA . '/journal.jsonl');
define('VF_TENTATIVES', VF_DATA . '/tentatives.json');
define('VF_HISTO', VF_DATA . '/historique');

// ---- en-têtes de sécurité ----
header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');

// ---- session ----
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
session_name('vfadmin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'secure' => $https, 'samesite' => 'Strict']);
session_start();
if (isset($_SESSION['derniere']) && time() - $_SESSION['derniere'] > 1800) { // 30 min d'inactivité
    $_SESSION = [];
    session_regenerate_id(true);
}
$_SESSION['derniere'] = time();

function h(?string $s): string { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

function csrf(): string {
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}
function champ_csrf(): string { return '<input type="hidden" name="csrf" value="' . h(csrf()) . '">'; }
function verifier_csrf(): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') return;
    $t = $_POST['csrf'] ?? '';
    if (!is_string($t) || !hash_equals(csrf(), $t)) {
        http_response_code(400);
        exit('Requête refusée (jeton de sécurité invalide ou expiré). Rechargez la page.');
    }
}
verifier_csrf();

// ---- fichiers JSON ----
function lire_json(string $f, $defaut) {
    if (!is_file($f)) return $defaut;
    $d = json_decode((string)file_get_contents($f), true);
    return is_array($d) ? $d : $defaut;
}
/** Écriture atomique : fichier temporaire puis renommage, sous verrou. */
function ecrire_json(string $f, $data): void {
    $dir = dirname($f);
    if (!is_dir($dir)) mkdir($dir, 0750, true);
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) throw new RuntimeException('Encodage JSON impossible');
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (file_put_contents($tmp, $json, LOCK_EX) === false) throw new RuntimeException("Écriture impossible : vérifiez les droits du dossier $dir");
    if (!rename($tmp, $f)) { @unlink($tmp); throw new RuntimeException('Remplacement du fichier impossible'); }
}

// ---- compte administrateur ----
function compte(): ?array { $c = lire_json(VF_COMPTE, null); return is_array($c) && isset($c['hash']) ? $c : null; }
function connecte(): bool { return !empty($_SESSION['admin']) && compte() !== null; }
function exiger_connexion(): void { if (!connecte()) { header('Location: index.php'); exit; } }
function nom_admin(): string { return (string)($_SESSION['admin'] ?? ''); }

// limitation des essais : 5 échecs par adresse → blocage 10 minutes
function ip(): string { return substr((string)($_SERVER['REMOTE_ADDR'] ?? '?'), 0, 64); }
function bloque(): int {
    $t = lire_json(VF_TENTATIVES, []);
    $e = $t[ip()] ?? null;
    if (!$e) return 0;
    $reste = ($e['jusqua'] ?? 0) - time();
    return $reste > 0 ? $reste : 0;
}
function noter_echec(): void {
    $t = lire_json(VF_TENTATIVES, []);
    foreach ($t as $k => $e) if (($e['le'] ?? 0) < time() - 86400) unset($t[$k]);
    $e = $t[ip()] ?? ['n' => 0];
    $e['n'] = ($e['n'] ?? 0) + 1; $e['le'] = time();
    if ($e['n'] >= 5) { $e['jusqua'] = time() + 600; $e['n'] = 0; }
    $t[ip()] = $e;
    ecrire_json(VF_TENTATIVES, $t);
}
function effacer_echecs(): void { $t = lire_json(VF_TENTATIVES, []); unset($t[ip()]); ecrire_json(VF_TENTATIVES, $t); }

// ---- configuration ----
function defauts(): array {
    $d = lire_json(VF_DEFAULTS, null);
    if (!$d) exit('Fichier app/config/defaults.json introuvable : recopiez le dossier « app » complet.');
    return $d;
}
function config(): array {
    $c = lire_json(VF_CONFIG, []);
    foreach (['taux', 'textes', 'pieces'] as $k) if (!isset($c[$k]) || !is_array($c[$k])) $c[$k] = [];
    return $c;
}
/** Enregistre la configuration (sauvegarde datée de la version précédente) et note la modification au journal. */
function enregistrer(array $c, string $type, string $id, $avant, $apres, string $motif): void {
    if (is_file(VF_CONFIG)) {
        if (!is_dir(VF_HISTO)) mkdir(VF_HISTO, 0750, true);
        $us = sprintf('%06d', (int)(fmod(microtime(true), 1) * 1e6));
        copy(VF_CONFIG, VF_HISTO . '/config-' . date('Ymd-His') . '-' . $us . '.json'); // tri chronologique par le nom
    }
    foreach (['taux', 'textes', 'pieces'] as $k) if (empty($c[$k])) $c[$k] = new stdClass();
    if (empty($c['bareme'])) unset($c['bareme']);
    $c['version'] = (int)($c['version'] ?? 0) + 1;
    $c['modifieLe'] = gmdate('c');
    $c['modifiePar'] = nom_admin();
    ecrire_json(VF_CONFIG, $c);
    journal($type, $id, $avant, $apres, $motif);
}
function journal(string $type, string $id, $avant, $apres, string $motif): void {
    $l = json_encode(['le' => gmdate('c'), 'par' => nom_admin(), 'type' => $type, 'id' => $id, 'avant' => $avant, 'apres' => $apres, 'motif' => $motif], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    file_put_contents(VF_JOURNAL, $l . "\n", FILE_APPEND | LOCK_EX);
}

// ---- validation (mêmes règles que l'application : src/knowledge/config.ts) ----
function est_date(string $s): bool { return $s === '' || (bool)preg_match('/^\d{4}-\d{2}-\d{2}$/', $s); }
const STATUTS = ['confirmé', 'à confirmer', 'écart signalé'];
function nombre(string $s): ?float {
    $s = str_replace([' ', "\u{00A0}", "\u{202F}"], '', trim($s));
    $s = str_replace(',', '.', $s);
    return is_numeric($s) ? (float)$s : null;
}
function motif_requis(): string {
    $m = trim((string)($_POST['motif'] ?? ''));
    if (mb_strlen($m) < 3) throw new InvalidArgumentException('Le motif de la modification est obligatoire (texte, article, note de service…).');
    if (mb_strlen($m) > 500) throw new InvalidArgumentException('Motif trop long (500 caractères au maximum).');
    return $m;
}
function texte_post(string $k, int $max): string {
    $v = trim((string)($_POST[$k] ?? ''));
    if (mb_strlen($v) > $max) throw new InvalidArgumentException("Champ « $k » trop long ($max caractères au maximum).");
    return $v;
}

function fmt_valeur($v, string $unite): string {
    if ($v === null || $v === '') return '—';
    if ($unite === '%') return rtrim(rtrim(number_format((float)$v * 100, 4, ',', ' '), '0'), ',') . ' %';
    return rtrim(rtrim(number_format((float)$v, 4, ',', ' '), '0'), ',') . ($unite ? ' ' . $unite : '');
}
function fmt_date(?string $iso): string { return $iso ? date('d/m/Y H:i', strtotime($iso)) : ''; }
