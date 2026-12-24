<?php
/**
 * API JSON de la plateforme d'entraînement, appelée par l'application (web, Android, iPhone).
 * Authentification par jeton (en-tête Authorization: Bearer …), pas de cookie : CORS ouvert sans risque CSRF.
 * Aucune donnée de contribuable n'est acceptée ni stockée.
 */
declare(strict_types=1);
require __DIR__ . '/inc/base.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

function repondre(array $d, int $code = 200): never {
    http_response_code($code);
    echo json_encode(['ok' => $code < 400] + $d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function erreur(string $m, int $code = 400): never { repondre(['erreur' => $m], $code); }

function corps(): array {
    $brut = file_get_contents('php://input', false, null, 0, 512 * 1024);
    $d = json_decode((string)$brut, true);
    if (!is_array($d)) erreur('Corps JSON attendu.');
    return $d;
}
function exiger_post(): void { if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') erreur('Méthode POST attendue.', 405); }

function utilisateur(): array {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Bearer ([a-f0-9]{64})$/', $h, $m)) erreur('Non connecté.', 401);
    $st = pf_db()->prepare('SELECT u.* FROM jetons j JOIN utilisateurs u ON u.id = j.utilisateur WHERE j.jeton = ? AND j.expire > ? AND u.actif = 1');
    $st->execute([hash('sha256', $m[1]), time()]);
    $u = $st->fetch();
    if (!$u) erreur('Session expirée : reconnectez-vous.', 401);
    return $u;
}
function nouveau_jeton(int $uid): string {
    $j = bin2hex(random_bytes(32));
    $db = pf_db();
    $db->prepare('DELETE FROM jetons WHERE expire < ?')->execute([time()]);
    $db->prepare('INSERT INTO jetons(jeton, utilisateur, expire) VALUES (?,?,?)')->execute([hash('sha256', $j), $uid, time() + 90 * 86400]);
    return $j;
}
function profil(array $u, ?string $jeton = null): array {
    $r = ['pseudo' => $u['pseudo'], 'offre' => pf_offre($u), 'expire' => $u['expire'], 'points' => (int)$u['points']];
    if ($jeton) $r['jeton'] = $jeton;
    return $r;
}

try {
    $a = (string)($_GET['a'] ?? '');
    $db = pf_db();
    switch ($a) {
        case 'inscription': {
            exiger_post();
            $c = corps();
            $p = trim((string)($c['pseudo'] ?? '')); $m = (string)($c['motdepasse'] ?? '');
            $cle = 'ins:' . pf_ip();
            if ($r = pf_bloque($cle)) erreur("Trop de tentatives : réessayez dans $r s.", 429);
            if (!pf_pseudo_valide($p)) erreur('Pseudonyme invalide : 3 à 32 lettres, chiffres, espace, point, tiret.');
            if (mb_strlen($m) < 10) erreur('Mot de passe trop court (10 caractères au moins).');
            $st = $db->prepare('SELECT 1 FROM utilisateurs WHERE pseudo = ?'); $st->execute([$p]);
            if ($st->fetchColumn()) { pf_echec($cle); erreur('Ce pseudonyme est déjà pris.', 409); }
            $db->prepare('INSERT INTO utilisateurs(pseudo, hash, cree_le) VALUES (?,?,?)')->execute([$p, password_hash($m, PASSWORD_DEFAULT), pf_maintenant()]);
            $id = (int)$db->lastInsertId();
            pf_journal($p, 'inscription');
            $st = $db->prepare('SELECT * FROM utilisateurs WHERE id = ?'); $st->execute([$id]);
            repondre(profil($st->fetch(), nouveau_jeton($id)));
        }
        case 'connexion': {
            exiger_post();
            $c = corps();
            $p = trim((string)($c['pseudo'] ?? '')); $m = (string)($c['motdepasse'] ?? '');
            foreach (['ip:' . pf_ip(), 'ps:' . mb_strtolower($p)] as $cle) if ($r = pf_bloque($cle)) erreur("Trop de tentatives : réessayez dans $r s.", 429);
            $st = $db->prepare('SELECT * FROM utilisateurs WHERE pseudo = ? AND actif = 1'); $st->execute([$p]);
            $u = $st->fetch();
            if (!$u || !password_verify($m, $u['hash'])) {
                pf_echec('ip:' . pf_ip()); pf_echec('ps:' . mb_strtolower($p));
                erreur('Pseudonyme ou mot de passe incorrect.', 401);
            }
            pf_effacer_echecs('ip:' . pf_ip()); pf_effacer_echecs('ps:' . mb_strtolower($p));
            if (password_needs_rehash($u['hash'], PASSWORD_DEFAULT)) $db->prepare('UPDATE utilisateurs SET hash = ? WHERE id = ?')->execute([password_hash($m, PASSWORD_DEFAULT), $u['id']]);
            repondre(profil($u, nouveau_jeton((int)$u['id'])));
        }
        case 'moi':
            repondre(profil(utilisateur()));
        case 'sync': {
            exiger_post();
            $u = utilisateur();
            $c = corps();
            $sessions = is_array($c['sessions'] ?? null) ? array_slice($c['sessions'], 0, 200) : [];
            $ins = $db->prepare('INSERT OR IGNORE INTO sessions_quiz(utilisateur, date, mode, total, bonnes, points, note20) VALUES (?,?,?,?,?,?,?)');
            $db->beginTransaction();
            foreach ($sessions as $s) {
                if (!is_array($s)) continue;
                $date = (string)($s['date'] ?? '');
                $total = (int)($s['total'] ?? 0); $bonnes = (int)($s['bonnes'] ?? 0); $pts = (int)($s['points'] ?? 0);
                if (!preg_match('/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/', $date) || $total < 0 || $total > 500 || $bonnes < 0 || $bonnes > $total || $pts < 0 || $pts > 40 * $total + 100) continue;
                $ins->execute([$u['id'], $date, substr(preg_replace('/[^a-z]/', '', (string)($s['mode'] ?? '')), 0, 20), $total, $bonnes, $pts, is_numeric($s['note20'] ?? null) ? (float)$s['note20'] : null]);
            }
            // Les points du classement sont recalculés à partir des sessions (pas de la valeur envoyée).
            $st = $db->prepare('SELECT COALESCE(SUM(points),0) FROM sessions_quiz WHERE utilisateur = ?'); $st->execute([$u['id']]);
            $pts = (int)$st->fetchColumn();
            $db->prepare('UPDATE utilisateurs SET points = ? WHERE id = ?')->execute([$pts, $u['id']]);
            $db->commit();
            repondre(['points' => $pts]);
        }
        case 'classement': {
            $u = utilisateur();
            $per = (string)($_GET['periode'] ?? 'semaine');
            $depuis = match ($per) { 'semaine' => gmdate('c', time() - 7 * 86400), 'mois' => gmdate('c', time() - 31 * 86400), default => '0000' };
            $st = $db->prepare('SELECT u.id, u.pseudo, COALESCE(SUM(s.points),0) AS points FROM utilisateurs u LEFT JOIN sessions_quiz s ON s.utilisateur = u.id AND s.date >= ? WHERE u.actif = 1 GROUP BY u.id ORDER BY points DESC, u.pseudo LIMIT 50');
            $st->execute([$depuis]);
            $lignes = [];
            foreach ($st->fetchAll() as $i => $l) $lignes[] = ['rang' => $i + 1, 'pseudo' => $l['pseudo'], 'points' => (int)$l['points'], 'moi' => (int)$l['id'] === (int)$u['id']];
            repondre(['lignes' => $lignes]);
        }
        case 'duel_score': {
            exiger_post();
            $u = utilisateur();
            $c = corps();
            $code = strtoupper(trim((string)($c['code'] ?? '')));
            if (!preg_match('/^[A-Z0-9]{3,16}$/', $code)) erreur('Code de duel invalide.');
            $b = (int)($c['bonnes'] ?? 0); $t = (int)($c['total'] ?? 0); $d = (int)($c['dureeS'] ?? 0);
            if ($t < 1 || $t > 50 || $b < 0 || $b > $t || $d < 0) erreur('Score invalide.');
            $db->prepare('INSERT OR IGNORE INTO duels(code, utilisateur, bonnes, total, duree, le) VALUES (?,?,?,?,?,?)')->execute([$code, $u['id'], $b, $t, $d, pf_maintenant()]);
            repondre([]);
        }
        case 'duel_etat': {
            utilisateur();
            $code = strtoupper(trim((string)($_GET['code'] ?? '')));
            $st = $db->prepare('SELECT u.pseudo, d.bonnes, d.total, d.duree AS dureeS FROM duels d JOIN utilisateurs u ON u.id = d.utilisateur WHERE d.code = ? ORDER BY d.bonnes DESC, d.duree');
            $st->execute([$code]);
            repondre(['scores' => array_map(fn($r) => ['pseudo' => $r['pseudo'], 'bonnes' => (int)$r['bonnes'], 'total' => (int)$r['total'], 'dureeS' => (int)$r['dureeS']], $st->fetchAll())]);
        }
        case 'questions': {
            $u = utilisateur();
            $offre = pf_offre($u);
            $st = $db->query("SELECT id, contenu FROM questions WHERE statut = 'publiee' ORDER BY id");
            $out = [];
            foreach ($st->fetchAll() as $r) {
                $q = json_decode($r['contenu'], true);
                if (!is_array($q) || pf_valider_question($q)) continue; // revérification : jamais de question sans source
                if (($q['reserve'] ?? 'gratuit') !== 'gratuit' && $offre === 'gratuit') continue;
                unset($q['reserve']);
                $q['id'] = (int)$r['id'];
                $out[] = $q;
            }
            repondre(['questions' => $out]);
        }
        default:
            erreur('Action inconnue.', 404);
    }
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    error_log('plateforme: ' . $e->getMessage());
    erreur('Erreur interne du serveur.', 500);
}
