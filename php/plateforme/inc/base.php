<?php
/**
 * VÉRIF-FISC RDC — plateforme d'entraînement en ligne : noyau commun.
 * Base SQLite séparée de la configuration de l'institution (php/admin).
 * Elle ne contient AUCUNE donnée de contribuable : pseudonymes, points, résultats de quiz,
 * questions proposées par l'équipe pédagogique et abonnements.
 */
declare(strict_types=1);

define('PF_DATA', dirname(__DIR__) . '/data');
define('PF_DB', PF_DATA . '/plateforme.sqlite');
define('PF_REF', __DIR__ . '/referentiel.json');

const PF_OFFRES = ['gratuit' => 'Gratuit', 'professionnel' => 'Professionnel', 'premium' => 'Premium', 'institutionnel' => 'Institutionnel'];
const PF_ROLES = ['apprenant' => 'Apprenant', 'contributeur' => 'Contributeur juridique', 'validateur' => 'Validateur', 'admin' => 'Administrateur'];
const PF_TYPES = ['qcm' => 'QCM', 'vraifaux' => 'Vrai / faux', 'calcul' => 'Calcul', 'cas' => 'Cas (contribuable face au fisc)'];

function pf_db(): PDO {
    static $db = null;
    if ($db) return $db;
    if (!is_dir(PF_DATA)) mkdir(PF_DATA, 0750, true);
    $db = new PDO('sqlite:' . PF_DB, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $db->exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
    $db->exec(<<<SQL
CREATE TABLE IF NOT EXISTS utilisateurs (
  id INTEGER PRIMARY KEY, pseudo TEXT NOT NULL UNIQUE COLLATE NOCASE, hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'apprenant', offre TEXT NOT NULL DEFAULT 'gratuit', expire TEXT,
  points INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS jetons (jeton TEXT PRIMARY KEY, utilisateur INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, expire INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions_quiz (
  id INTEGER PRIMARY KEY, utilisateur INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  date TEXT NOT NULL, mode TEXT NOT NULL, total INTEGER NOT NULL, bonnes INTEGER NOT NULL, points INTEGER NOT NULL, note20 REAL,
  UNIQUE(utilisateur, date)
);
CREATE TABLE IF NOT EXISTS duels (code TEXT NOT NULL, utilisateur INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, bonnes INTEGER NOT NULL, total INTEGER NOT NULL, duree INTEGER NOT NULL, le TEXT NOT NULL, PRIMARY KEY(code, utilisateur));
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY, contenu TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'proposee',
  auteur INTEGER REFERENCES utilisateurs(id), validateur INTEGER REFERENCES utilisateurs(id),
  motif TEXT, cree_le TEXT NOT NULL, modifie_le TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS paiements (id INTEGER PRIMARY KEY, utilisateur INTEGER NOT NULL REFERENCES utilisateurs(id), offre TEXT NOT NULL, mois INTEGER NOT NULL, montant TEXT, reference TEXT, moyen TEXT NOT NULL, admin INTEGER, le TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tentatives (cle TEXT PRIMARY KEY, n INTEGER NOT NULL, jusqua INTEGER NOT NULL DEFAULT 0, le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY, le TEXT NOT NULL, qui TEXT, action TEXT NOT NULL, detail TEXT);
SQL);
    return $db;
}

function pf_maintenant(): string { return gmdate('c'); }
function pf_ip(): string { return substr((string)($_SERVER['REMOTE_ADDR'] ?? '?'), 0, 64); }
function pf_journal(string $qui, string $action, string $detail = ''): void {
    pf_db()->prepare('INSERT INTO journal(le, qui, action, detail) VALUES (?,?,?,?)')->execute([pf_maintenant(), $qui, $action, mb_substr($detail, 0, 2000)]);
}

/** Limitation des essais : 5 échecs → blocage 10 minutes (par adresse et par pseudonyme). */
function pf_bloque(string $cle): int {
    $st = pf_db()->prepare('SELECT jusqua FROM tentatives WHERE cle = ?');
    $st->execute([$cle]);
    $j = (int)($st->fetchColumn() ?: 0);
    return max(0, $j - time());
}
function pf_echec(string $cle): void {
    $db = pf_db();
    $db->prepare('DELETE FROM tentatives WHERE le < ?')->execute([time() - 86400]);
    $st = $db->prepare('SELECT n FROM tentatives WHERE cle = ?');
    $st->execute([$cle]);
    $n = (int)($st->fetchColumn() ?: 0) + 1;
    $jusqua = $n >= 5 ? time() + 600 : 0;
    $db->prepare('INSERT INTO tentatives(cle, n, jusqua, le) VALUES (?,?,?,?) ON CONFLICT(cle) DO UPDATE SET n = excluded.n, jusqua = excluded.jusqua, le = excluded.le')
       ->execute([$cle, $n >= 5 ? 0 : $n, $jusqua, time()]);
}
function pf_effacer_echecs(string $cle): void { pf_db()->prepare('DELETE FROM tentatives WHERE cle = ?')->execute([$cle]); }

function pf_pseudo_valide(string $p): bool { return (bool)preg_match('/^[\p{L}\p{N}_.\- ]{3,32}$/u', $p); }

/** Offre effective : une offre payante échue redevient « gratuit ». */
function pf_offre(array $u): string {
    if ($u['offre'] !== 'gratuit' && $u['expire'] && $u['expire'] < gmdate('Y-m-d')) return 'gratuit';
    return $u['offre'];
}

function pf_referentiel(): array {
    $r = is_file(PF_REF) ? json_decode((string)file_get_contents(PF_REF), true) : null;
    return is_array($r) ? $r : ['docs' => [], 'matieres' => [], 'niveaux' => [], 'regimes' => []];
}

/**
 * Contrôle d'une question avant enregistrement : une question SANS fiche source est refusée.
 * Retourne la liste des erreurs (vide = valide).
 */
function pf_valider_question(array $q): array {
    $ref = pf_referentiel();
    $e = [];
    $docs = array_column($ref['docs'], 'id');
    if (!isset($ref['matieres'][$q['matiere'] ?? ''])) $e[] = 'Matière inconnue.';
    if (!in_array((int)($q['niveau'] ?? 0), [1, 2, 3, 4], true)) $e[] = 'Niveau invalide (1 à 4).';
    if (!isset($ref['regimes'][$q['regime'] ?? ''])) $e[] = 'Régime invalide.';
    if (!isset(PF_TYPES[$q['type'] ?? ''])) $e[] = 'Type invalide.';
    if (mb_strlen(trim((string)($q['enonce'] ?? ''))) < 10) $e[] = 'Énoncé trop court.';
    $f = $q['fiche'] ?? [];
    if (trim((string)($f['texte'] ?? '')) === '') $e[] = 'Fiche source obligatoire : indiquez le texte (loi, code, cours).';
    if (!in_array($f['source']['doc'] ?? '', $docs, true)) $e[] = 'Fiche source obligatoire : choisissez le document source dans la liste.';
    if (trim((string)($f['article'] ?? '')) === '' && trim((string)($f['source']['loc'] ?? '')) === '') $e[] = 'Fiche source obligatoire : indiquez l’article ou la page.';
    if (in_array($q['type'] ?? '', ['qcm', 'vraifaux', 'cas'], true)) {
        $c = $q['choix'] ?? [];
        if (!is_array($c) || count($c) < 2) $e[] = 'Au moins deux choix.';
        elseif (count(array_unique($c)) !== count($c)) $e[] = 'Choix en double.';
        $b = $q['bonne'] ?? -1;
        if (!is_int($b) || $b < 0 || $b >= count((array)$c)) $e[] = 'Bonne réponse invalide.';
    }
    if (($q['type'] ?? '') === 'calcul' && !is_numeric($q['reponse'] ?? null)) $e[] = 'Réponse numérique obligatoire pour un calcul.';
    if (empty($q['correction']) || !is_array($q['correction'])) $e[] = 'Correction (explication) obligatoire.';
    return $e;
}

/** Paiement : interface prête pour un prestataire agréé ; seule l'activation manuelle existe aujourd'hui. */
interface Paiement {
    public function nom(): string;
    /** Enregistre un paiement confirmé et prolonge l'offre ; retourne la nouvelle date d'échéance. */
    public function activer(int $utilisateur, string $offre, int $mois, string $montant, string $reference, int $admin): string;
}
final class PaiementManuel implements Paiement {
    public function nom(): string { return 'manuel'; }
    public function activer(int $utilisateur, string $offre, int $mois, string $montant, string $reference, int $admin): string {
        if (!isset(PF_OFFRES[$offre]) || $mois < 1 || $mois > 36) throw new InvalidArgumentException('Offre ou durée invalide');
        $db = pf_db();
        $st = $db->prepare('SELECT offre, expire FROM utilisateurs WHERE id = ?');
        $st->execute([$utilisateur]);
        $u = $st->fetch();
        if (!$u) throw new InvalidArgumentException('Utilisateur introuvable');
        $depart = ($u['offre'] === $offre && $u['expire'] && $u['expire'] >= gmdate('Y-m-d')) ? $u['expire'] : gmdate('Y-m-d');
        $exp = (new DateTimeImmutable($depart))->modify("+$mois month")->format('Y-m-d');
        $db->beginTransaction();
        $db->prepare('UPDATE utilisateurs SET offre = ?, expire = ? WHERE id = ?')->execute([$offre, $exp, $utilisateur]);
        $db->prepare('INSERT INTO paiements(utilisateur, offre, mois, montant, reference, moyen, admin, le) VALUES (?,?,?,?,?,?,?,?)')
           ->execute([$utilisateur, $offre, $mois, $montant, $reference, $this->nom(), $admin, pf_maintenant()]);
        $db->commit();
        return $exp;
    }
}
