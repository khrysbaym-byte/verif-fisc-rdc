<?php
/**
 * Espace d'administration de la plateforme d'entraînement :
 * questions (proposer → valider → publier, source obligatoire), utilisateurs et rôles,
 * abonnements (activation manuelle après paiement), statistiques, journal.
 */
declare(strict_types=1);
require __DIR__ . '/inc/base.php';

header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'none'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
session_name('vfplateforme');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'secure' => $https, 'samesite' => 'Strict']);
session_start();
if (isset($_SESSION['derniere']) && time() - $_SESSION['derniere'] > 1800) { $_SESSION = []; session_regenerate_id(true); }
$_SESSION['derniere'] = time();

function h($s): string { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function csrf(): string { if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32)); return $_SESSION['csrf']; }
function champ_csrf(): string { return '<input type="hidden" name="csrf" value="' . h(csrf()) . '">'; }
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $t = $_POST['csrf'] ?? '';
    if (!is_string($t) || !hash_equals(csrf(), $t)) { http_response_code(400); exit('Requête refusée (jeton de sécurité invalide). Rechargez la page.'); }
}

$db = pf_db();
$ref = pf_referentiel();
$moi = null;
if (!empty($_SESSION['uid'])) {
    $st = $db->prepare("SELECT * FROM utilisateurs WHERE id = ? AND actif = 1 AND role IN ('admin','validateur','contributeur')");
    $st->execute([$_SESSION['uid']]);
    $moi = $st->fetch() ?: null;
}
$aucunAdmin = !(int)$db->query("SELECT COUNT(*) FROM utilisateurs WHERE role = 'admin'")->fetchColumn();
$msg = []; $err = [];
if ($aucunAdmin) { require dirname(__DIR__) . '/admin/inc/installation.php'; try { code_installation(PF_DATA); } catch (RuntimeException $e) { http_response_code(500); exit(h($e->getMessage())); } }
$peut = fn(string ...$roles) => $moi && in_array($moi['role'], $roles, true);

// ---------- connexion / création du premier administrateur ----------
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'premier' && $aucunAdmin) {
    $p = trim((string)$_POST['pseudo']); $m = (string)$_POST['motdepasse'];
    $cle = 'inst:' . pf_ip();
    if ($r = pf_bloque($cle)) $err[] = "Trop de tentatives : réessayez dans $r s.";
    elseif (!code_installation_valide(PF_DATA, $_POST['code'] ?? '')) { pf_echec($cle); $err[] = 'Code d’installation incorrect. Il se trouve sur le serveur, dans le fichier plateforme/data/' . VF_FICHIER_CODE . '.'; }
    elseif (!pf_pseudo_valide($p)) $err[] = 'Pseudonyme invalide.';
    elseif (mb_strlen($m) < 12) $err[] = 'Mot de passe : 12 caractères au moins.';
    elseif ($m !== (string)$_POST['confirmation']) $err[] = 'Les deux mots de passe diffèrent.';
    else {
        $st = $db->prepare('SELECT id FROM utilisateurs WHERE pseudo = ?'); $st->execute([$p]);
        if ($id = $st->fetchColumn()) $db->prepare("UPDATE utilisateurs SET role = 'admin', hash = ? WHERE id = ?")->execute([password_hash($m, PASSWORD_DEFAULT), $id]);
        else { $db->prepare("INSERT INTO utilisateurs(pseudo, hash, role, cree_le) VALUES (?,?, 'admin', ?)")->execute([$p, password_hash($m, PASSWORD_DEFAULT), pf_maintenant()]); $id = $db->lastInsertId(); }
        code_installation_utilise(PF_DATA); pf_effacer_echecs($cle);
        pf_journal($p, 'création du premier administrateur');
        session_regenerate_id(true); $_SESSION['uid'] = (int)$id;
        header('Location: admin.php'); exit;
    }
}
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'connexion') {
    $p = trim((string)$_POST['pseudo']);
    $cle = 'adm:' . pf_ip();
    if ($r = pf_bloque($cle)) $err[] = "Trop de tentatives : réessayez dans $r s.";
    else {
        $st = $db->prepare("SELECT * FROM utilisateurs WHERE pseudo = ? AND actif = 1 AND role IN ('admin','validateur','contributeur')");
        $st->execute([$p]); $u = $st->fetch();
        if ($u && password_verify((string)$_POST['motdepasse'], $u['hash'])) {
            pf_effacer_echecs($cle); session_regenerate_id(true); $_SESSION['uid'] = (int)$u['id'];
            pf_journal($u['pseudo'], 'connexion administration');
            header('Location: admin.php'); exit;
        }
        pf_echec($cle); $err[] = 'Identifiants incorrects ou compte sans rôle d’administration.';
    }
}
if (($_GET['p'] ?? '') === 'deconnexion') { $_SESSION = []; session_regenerate_id(true); header('Location: admin.php'); exit; }

function lignes(string $s): array { return array_values(array_filter(array_map('trim', preg_split('/\R/', $s)), fn($x) => $x !== '')); }

// ---------- actions ----------
if ($moi && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $act = (string)($_POST['action'] ?? '');
    try {
        if ($act === 'proposer' && $peut('admin', 'validateur', 'contributeur')) {
            $type = (string)$_POST['type'];
            $q = [
                'matiere' => (string)$_POST['matiere'], 'niveau' => (int)$_POST['niveau'], 'regime' => (string)$_POST['regime'], 'type' => $type,
                'titre' => trim((string)$_POST['titre']) ?: null, 'enonce' => trim((string)$_POST['enonce']),
                'correction' => lignes((string)$_POST['correction']),
                'fiche' => ['texte' => trim((string)$_POST['f_texte']), 'article' => trim((string)$_POST['f_article']) ?: null, 'version' => trim((string)$_POST['f_version']) ?: null,
                    'vigueur' => trim((string)$_POST['f_vigueur']) ?: null, 'source' => ['doc' => (string)$_POST['f_doc'], 'loc' => trim((string)$_POST['f_loc']) ?: null], 'validee' => gmdate('Y-m-d')],
                'reserve' => isset(PF_OFFRES[$_POST['reserve'] ?? '']) ? $_POST['reserve'] : 'gratuit',
            ];
            if ($type === 'cas') { $q['faits'] = trim((string)$_POST['faits']); $q['probleme'] = trim((string)$_POST['probleme']); }
            if (in_array($type, ['qcm', 'cas'], true)) { $q['choix'] = lignes((string)$_POST['choix']); $q['bonne'] = (int)$_POST['bonne'] - 1; }
            if ($type === 'vraifaux') { $q['choix'] = ['Vrai', 'Faux']; $q['bonne'] = $_POST['vf'] === 'faux' ? 1 : 0; }
            if ($type === 'calcul') { $q['reponse'] = is_numeric(str_replace([' ', ','], ['', '.'], (string)$_POST['reponse'])) ? (float)str_replace([' ', ','], ['', '.'], (string)$_POST['reponse']) : null; $q['tolerance'] = 1; }
            $q = array_filter($q, fn($v) => $v !== null);
            $e = pf_valider_question($q);
            if ($e) { $err = array_merge(['Question refusée :'], $e); $_SESSION['brouillon'] = $_POST; }
            else {
                $db->prepare('INSERT INTO questions(contenu, statut, auteur, cree_le, modifie_le) VALUES (?,?,?,?,?)')->execute([json_encode($q, JSON_UNESCAPED_UNICODE), 'proposee', $moi['id'], pf_maintenant(), pf_maintenant()]);
                pf_journal($moi['pseudo'], 'question proposée', '#' . $db->lastInsertId());
                unset($_SESSION['brouillon']);
                $msg[] = 'Question proposée : elle doit être validée par un validateur puis publiée.';
            }
        }
        if (in_array($act, ['valider', 'publier', 'rejeter', 'retirer'], true) && $peut('admin', 'validateur')) {
            $id = (int)$_POST['id'];
            $st = $db->prepare('SELECT * FROM questions WHERE id = ?'); $st->execute([$id]); $q = $st->fetch();
            if (!$q) throw new RuntimeException('Question introuvable');
            $attendu = ['valider' => 'proposee', 'publier' => 'validee', 'rejeter' => null, 'retirer' => 'publiee'][$act];
            if ($attendu && $q['statut'] !== $attendu) throw new RuntimeException('Étape non permise depuis l’état « ' . $q['statut'] . ' ».');
            if ($act === 'valider' && (int)$q['auteur'] === (int)$moi['id'] && $moi['role'] !== 'admin') throw new RuntimeException('Le validateur doit être une autre personne que l’auteur.');
            if (in_array($act, ['valider', 'publier'], true) && ($e = pf_valider_question(json_decode($q['contenu'], true) ?: []))) throw new RuntimeException('Refusée : ' . implode(' ', $e));
            $nouveau = ['valider' => 'validee', 'publier' => 'publiee', 'rejeter' => 'rejetee', 'retirer' => 'validee'][$act];
            $db->prepare('UPDATE questions SET statut = ?, validateur = COALESCE(?, validateur), motif = ?, modifie_le = ? WHERE id = ?')
               ->execute([$nouveau, $act === 'valider' ? $moi['id'] : null, trim((string)($_POST['motif'] ?? '')) ?: null, pf_maintenant(), $id]);
            pf_journal($moi['pseudo'], "question $act", "#$id" . ((int)$q['auteur'] === (int)$moi['id'] && $act === 'valider' ? ' (auteur = validateur, administrateur)' : ''));
            $msg[] = "Question #$id : $nouveau.";
        }
        if ($act === 'role' && $peut('admin')) {
            $id = (int)$_POST['id']; $r = (string)$_POST['role'];
            if (!isset(PF_ROLES[$r])) throw new RuntimeException('Rôle invalide');
            if ($id === (int)$moi['id'] && $r !== 'admin') throw new RuntimeException('Vous ne pouvez pas retirer votre propre rôle d’administrateur.');
            $db->prepare('UPDATE utilisateurs SET role = ? WHERE id = ?')->execute([$r, $id]);
            pf_journal($moi['pseudo'], 'rôle modifié', "#$id → $r"); $msg[] = 'Rôle modifié.';
        }
        if ($act === 'actif' && $peut('admin')) {
            $id = (int)$_POST['id'];
            if ($id === (int)$moi['id']) throw new RuntimeException('Action impossible sur votre propre compte.');
            $db->prepare('UPDATE utilisateurs SET actif = 1 - actif WHERE id = ?')->execute([$id]);
            $db->prepare('DELETE FROM jetons WHERE utilisateur = ?')->execute([$id]);
            pf_journal($moi['pseudo'], 'compte activé/désactivé', "#$id"); $msg[] = 'Compte mis à jour.';
        }
        if ($act === 'mdp' && $peut('admin')) {
            // Mot de passe oublié : un nouveau est tiré au hasard, montré une seule fois ; les appareils connectés sont déconnectés.
            $id = (int)$_POST['id'];
            $st = $db->prepare('SELECT pseudo FROM utilisateurs WHERE id = ?'); $st->execute([$id]); $p = $st->fetchColumn();
            if ($p === false) throw new RuntimeException('Compte introuvable');
            $signes = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; $n = '';
            for ($i = 0; $i < 14; $i++) $n .= $signes[random_int(0, strlen($signes) - 1)];
            $db->prepare('UPDATE utilisateurs SET hash = ? WHERE id = ?')->execute([password_hash($n, PASSWORD_DEFAULT), $id]);
            $db->prepare('DELETE FROM jetons WHERE utilisateur = ?')->execute([$id]);
            pf_effacer_echecs('ps:' . mb_strtolower((string)$p));
            pf_journal($moi['pseudo'], 'mot de passe réinitialisé', "#$id");
            $msg[] = "Nouveau mot de passe de « $p » : $n  — notez-le maintenant, il ne sera plus affiché.";
        }
        if ($act === 'abonnement' && $peut('admin')) {
            $exp = (new PaiementManuel())->activer((int)$_POST['id'], (string)$_POST['offre'], (int)$_POST['mois'], trim((string)$_POST['montant']), trim((string)$_POST['reference']), (int)$moi['id']);
            pf_journal($moi['pseudo'], 'abonnement activé (paiement manuel)', '#' . (int)$_POST['id'] . ' ' . $_POST['offre'] . ' jusqu’au ' . $exp);
            $msg[] = "Abonnement activé jusqu’au $exp.";
        }
    } catch (Throwable $e) { $err[] = $e->getMessage(); }
}

// ---------- affichage ----------
$page = $moi ? (string)($_GET['p'] ?? 'questions') : 'connexion';
?><!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plateforme d’entraînement – administration</title><link rel="stylesheet" href="style.css"></head><body>
<header><b>VÉRIF-FISC RDC</b> · Plateforme d’entraînement
<?php if ($moi): ?><nav>
  <a href="?p=questions" class="<?= $page === 'questions' ? 'on' : '' ?>">Questions</a>
  <?php if ($peut('admin')): ?><a href="?p=utilisateurs" class="<?= $page === 'utilisateurs' ? 'on' : '' ?>">Utilisateurs et abonnements</a><?php endif; ?>
  <a href="?p=stats" class="<?= $page === 'stats' ? 'on' : '' ?>">Statistiques</a>
  <?php if ($peut('admin')): ?><a href="?p=journal" class="<?= $page === 'journal' ? 'on' : '' ?>">Journal</a><?php endif; ?>
  <a href="?p=deconnexion">Déconnexion (<?= h($moi['pseudo']) ?> – <?= h(PF_ROLES[$moi['role']]) ?>)</a>
</nav><?php endif; ?></header>
<main>
<?php foreach ($msg as $m): ?><p class="ok"><?= h($m) ?></p><?php endforeach; ?>
<?php if ($err): ?><div class="err"><?php foreach ($err as $m): ?><div><?= h($m) ?></div><?php endforeach; ?></div><?php endif; ?>

<?php if (!$moi && $aucunAdmin): ?>
  <section><h2>Créer le premier compte administrateur</h2>
  <p>Aucun administrateur n’existe encore. Ce compte gère les questions, les rôles et les abonnements.</p>
  <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="premier">
  <label>Code d’installation : 16 signes, à lire sur le serveur dans le fichier <code>plateforme/data/<?= h(VF_FICHIER_CODE) ?></code><input name="code" required maxlength="40" autocomplete="off" spellcheck="false"></label>
  <label>Pseudonyme<input name="pseudo" required></label>
  <label>Mot de passe (12 caractères au moins)<input type="password" name="motdepasse" required minlength="12"></label>
  <label>Confirmer<input type="password" name="confirmation" required></label>
  <button>Créer</button></form></section>
<?php elseif (!$moi): ?>
  <section><h2>Connexion</h2>
  <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="connexion">
  <label>Pseudonyme<input name="pseudo" required></label><label>Mot de passe<input type="password" name="motdepasse" required></label>
  <button>Se connecter</button></form>
  <p class="petit">Réservé aux comptes ayant un rôle : administrateur, validateur ou contributeur juridique.</p></section>

<?php elseif ($page === 'questions'):
  $b = $_SESSION['brouillon'] ?? [];
  $v = fn($k, $d = '') => h($b[$k] ?? $d);
  $filtre = (string)($_GET['statut'] ?? 'proposee');
  $st = $db->prepare('SELECT q.*, a.pseudo AS auteur_p, v.pseudo AS valid_p FROM questions q LEFT JOIN utilisateurs a ON a.id = q.auteur LEFT JOIN utilisateurs v ON v.id = q.validateur WHERE q.statut = ? ORDER BY q.id DESC LIMIT 200');
  $st->execute([$filtre]);
  $compte = $db->query('SELECT statut, COUNT(*) n FROM questions GROUP BY statut')->fetchAll(PDO::FETCH_KEY_PAIR);
?>
  <section><h2>Circuit des questions</h2>
  <p class="petit">Proposer → valider (par une autre personne) → publier. Une question sans fiche source (texte, document, article ou page) est refusée à chaque étape, et l’application la refuse aussi à la réception.</p>
  <p><?php foreach (['proposee' => 'Proposées', 'validee' => 'Validées', 'publiee' => 'Publiées', 'rejetee' => 'Rejetées'] as $k => $l): ?>
    <a class="puce <?= $filtre === $k ? 'on' : '' ?>" href="?p=questions&amp;statut=<?= $k ?>"><?= $l ?> (<?= (int)($compte[$k] ?? 0) ?>)</a>
  <?php endforeach; ?></p>
  <?php foreach ($st->fetchAll() as $r): $q = json_decode($r['contenu'], true) ?: []; $e = pf_valider_question($q); ?>
    <article>
      <div class="petit">#<?= (int)$r['id'] ?> · <?= h($ref['matieres'][$q['matiere'] ?? ''] ?? '?') ?> · niveau <?= (int)($q['niveau'] ?? 0) ?> · <?= h(PF_TYPES[$q['type'] ?? ''] ?? '?') ?> · proposée par <?= h($r['auteur_p']) ?><?= $r['valid_p'] ? ' · validée par ' . h($r['valid_p']) : '' ?></div>
      <?php if (!empty($q['titre'])): ?><b><?= h($q['titre']) ?></b><?php endif; ?>
      <p><?= h($q['enonce'] ?? '') ?></p>
      <?php if (!empty($q['choix'])): ?><ol><?php foreach ($q['choix'] as $i => $c): ?><li<?= $i === ($q['bonne'] ?? -1) ? ' class="bon"' : '' ?>><?= h($c) ?></li><?php endforeach; ?></ol><?php endif; ?>
      <?php if (isset($q['reponse'])): ?><p>Réponse : <b><?= h($q['reponse']) ?></b></p><?php endif; ?>
      <p class="petit">Source : <?= h($q['fiche']['texte'] ?? '') ?> – <?= h($q['fiche']['article'] ?? '') ?> – <?= h($q['fiche']['source']['doc'] ?? '') ?> <?= h($q['fiche']['source']['loc'] ?? '') ?></p>
      <?php if ($e): ?><p class="err"><?= h(implode(' ', $e)) ?></p><?php endif; ?>
      <?php if ($r['motif']): ?><p class="petit">Motif : <?= h($r['motif']) ?></p><?php endif; ?>
      <?php if ($peut('admin', 'validateur')): ?><form method="post" class="ligne"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int)$r['id'] ?>">
        <input name="motif" placeholder="Motif (facultatif)">
        <?php if ($r['statut'] === 'proposee'): ?><button name="action" value="valider">Valider</button><?php endif; ?>
        <?php if ($r['statut'] === 'validee'): ?><button name="action" value="publier">Publier</button><?php endif; ?>
        <?php if ($r['statut'] === 'publiee'): ?><button name="action" value="retirer">Retirer de la publication</button><?php endif; ?>
        <?php if ($r['statut'] !== 'rejetee'): ?><button name="action" value="rejeter" class="danger">Rejeter</button><?php endif; ?>
      </form><?php endif; ?>
    </article>
  <?php endforeach; ?></section>

  <section><h2>Proposer une question</h2>
  <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="proposer">
    <div class="grille">
      <label>Matière<select name="matiere"><?php foreach ($ref['matieres'] as $k => $l): ?><option value="<?= h($k) ?>"<?= ($b['matiere'] ?? '') === $k ? ' selected' : '' ?>><?= h($l) ?></option><?php endforeach; ?></select></label>
      <label>Niveau<select name="niveau"><?php foreach ($ref['niveaux'] as $n): ?><option value="<?= (int)$n['n'] ?>"<?= (int)($b['niveau'] ?? 1) === (int)$n['n'] ? ' selected' : '' ?>><?= h($n['l']) ?></option><?php endforeach; ?></select></label>
      <label>Régime<select name="regime"><?php foreach ($ref['regimes'] as $k => $l): ?><option value="<?= h($k) ?>"<?= ($b['regime'] ?? '') === $k ? ' selected' : '' ?>><?= h($l) ?></option><?php endforeach; ?></select></label>
      <label>Type<select name="type"><?php foreach (PF_TYPES as $k => $l): ?><option value="<?= h($k) ?>"<?= ($b['type'] ?? '') === $k ? ' selected' : '' ?>><?= h($l) ?></option><?php endforeach; ?></select></label>
      <label>Réservée à l’offre<select name="reserve"><?php foreach (PF_OFFRES as $k => $l): ?><option value="<?= h($k) ?>"><?= h($l) ?></option><?php endforeach; ?></select></label>
    </div>
    <label>Titre (facultatif)<input name="titre" value="<?= $v('titre') ?>"></label>
    <label>Énoncé / question<textarea name="enonce" rows="3" required><?= $v('enonce') ?></textarea></label>
    <label>Faits (type « cas »)<textarea name="faits" rows="2"><?= $v('faits') ?></textarea></label>
    <label>Problème juridique (type « cas »)<textarea name="probleme" rows="2"><?= $v('probleme') ?></textarea></label>
    <label>Choix, un par ligne (QCM et cas)<textarea name="choix" rows="4"><?= $v('choix') ?></textarea></label>
    <div class="grille">
      <label>N° de la bonne réponse<input type="number" name="bonne" min="1" max="8" value="<?= $v('bonne', '1') ?>"></label>
      <label>Vrai / faux<select name="vf"><option value="vrai">Vrai</option><option value="faux"<?= ($b['vf'] ?? '') === 'faux' ? ' selected' : '' ?>>Faux</option></select></label>
      <label>Réponse numérique (calcul)<input name="reponse" value="<?= $v('reponse') ?>"></label>
    </div>
    <label>Correction expliquée, une étape par ligne<textarea name="correction" rows="4" required><?= $v('correction') ?></textarea></label>
    <fieldset><legend>Fiche source (obligatoire)</legend>
      <label>Texte (loi, code, cours)<input name="f_texte" value="<?= $v('f_texte') ?>" required></label>
      <div class="grille">
        <label>Document source<select name="f_doc" required><option value="">— choisir —</option><?php foreach ($ref['docs'] as $d): ?><option value="<?= h($d['id']) ?>"<?= ($b['f_doc'] ?? '') === $d['id'] ? ' selected' : '' ?>><?= h($d['titre']) ?></option><?php endforeach; ?></select></label>
        <label>Article<input name="f_article" value="<?= $v('f_article') ?>"></label>
        <label>Page / diapo<input name="f_loc" value="<?= $v('f_loc') ?>"></label>
        <label>Version (JO)<input name="f_version" value="<?= $v('f_version') ?>"></label>
        <label>Vigueur<input name="f_vigueur" value="<?= $v('f_vigueur') ?>"></label>
      </div>
    </fieldset>
    <button>Proposer</button>
  </form></section>

<?php elseif ($page === 'utilisateurs' && $peut('admin')):
  $us = $db->query('SELECT * FROM utilisateurs ORDER BY points DESC, pseudo LIMIT 500')->fetchAll();
  $pay = $db->query('SELECT p.*, u.pseudo FROM paiements p JOIN utilisateurs u ON u.id = p.utilisateur ORDER BY p.id DESC LIMIT 50')->fetchAll();
?>
  <section><h2>Utilisateurs</h2>
  <p class="petit">Paiement : en attendant un prestataire agréé (mobile money, carte), l’abonnement est activé ici <b>après réception du paiement</b>. Le montant et la référence sont notés au journal. Aucune coordonnée bancaire n’est enregistrée.</p>
  <table><tr><th>Pseudonyme</th><th>Rôle</th><th>Offre</th><th>Points</th><th>Abonnement</th><th></th></tr>
  <?php foreach ($us as $u): ?><tr class="<?= $u['actif'] ? '' : 'inactif' ?>">
    <td><?= h($u['pseudo']) ?><div class="petit">depuis le <?= h(substr($u['cree_le'], 0, 10)) ?></div></td>
    <td><form method="post" class="ligne"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int)$u['id'] ?>"><select name="role"><?php foreach (PF_ROLES as $k => $l): ?><option value="<?= $k ?>"<?= $u['role'] === $k ? ' selected' : '' ?>><?= h($l) ?></option><?php endforeach; ?></select><button name="action" value="role">OK</button></form></td>
    <td><?= h(PF_OFFRES[pf_offre($u)]) ?><?= $u['expire'] ? '<div class="petit">jusqu’au ' . h($u['expire']) . '</div>' : '' ?></td>
    <td><?= (int)$u['points'] ?></td>
    <td><form method="post" class="ligne"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int)$u['id'] ?>">
      <select name="offre"><?php foreach (PF_OFFRES as $k => $l) if ($k !== 'gratuit'): ?><option value="<?= $k ?>"><?= h($l) ?></option><?php endif; ?></select>
      <input type="number" name="mois" min="1" max="36" value="1" class="court"> mois
      <input name="montant" placeholder="Montant reçu" class="court"><input name="reference" placeholder="Référence du paiement" class="court">
      <button name="action" value="abonnement">Activer</button></form></td>
    <td><form method="post"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int)$u['id'] ?>"><button name="action" value="actif" class="danger"><?= $u['actif'] ? 'Désactiver' : 'Réactiver' ?></button> <button name="action" value="mdp">Nouveau mot de passe</button></form></td>
  </tr><?php endforeach; ?></table></section>
  <section><h2>Derniers paiements enregistrés</h2><table><tr><th>Date</th><th>Utilisateur</th><th>Offre</th><th>Mois</th><th>Montant</th><th>Référence</th><th>Moyen</th></tr>
  <?php foreach ($pay as $p): ?><tr><td><?= h(substr($p['le'], 0, 10)) ?></td><td><?= h($p['pseudo']) ?></td><td><?= h($p['offre']) ?></td><td><?= (int)$p['mois'] ?></td><td><?= h($p['montant']) ?></td><td><?= h($p['reference']) ?></td><td><?= h($p['moyen']) ?></td></tr><?php endforeach; ?></table></section>

<?php elseif ($page === 'stats'):
  $n = fn(string $sql) => (int)$db->query($sql)->fetchColumn();
?>
  <section><h2>Statistiques</h2><table>
    <tr><td>Comptes</td><td><?= $n('SELECT COUNT(*) FROM utilisateurs') ?></td></tr>
    <tr><td>Comptes actifs ces 7 derniers jours</td><td><?= $n("SELECT COUNT(DISTINCT utilisateur) FROM sessions_quiz WHERE date >= '" . gmdate('Y-m-d', time() - 7 * 86400) . "'") ?></td></tr>
    <tr><td>Séries de quiz enregistrées</td><td><?= $n('SELECT COUNT(*) FROM sessions_quiz') ?></td></tr>
    <tr><td>Réponses justes / total</td><td><?= $n('SELECT COALESCE(SUM(bonnes),0) FROM sessions_quiz') ?> / <?= $n('SELECT COALESCE(SUM(total),0) FROM sessions_quiz') ?></td></tr>
    <tr><td>Abonnements payants en cours</td><td><?= $n("SELECT COUNT(*) FROM utilisateurs WHERE offre <> 'gratuit' AND expire >= '" . gmdate('Y-m-d') . "'") ?></td></tr>
    <tr><td>Questions publiées</td><td><?= $n("SELECT COUNT(*) FROM questions WHERE statut = 'publiee'") ?></td></tr>
    <tr><td>Duels joués</td><td><?= $n('SELECT COUNT(DISTINCT code) FROM duels') ?></td></tr>
  </table></section>

<?php elseif ($page === 'journal' && $peut('admin')): ?>
  <section><h2>Journal</h2><table><tr><th>Date (UTC)</th><th>Qui</th><th>Action</th><th>Détail</th></tr>
  <?php foreach ($db->query('SELECT * FROM journal ORDER BY id DESC LIMIT 300') as $j): ?><tr><td><?= h(substr($j['le'], 0, 19)) ?></td><td><?= h($j['qui']) ?></td><td><?= h($j['action']) ?></td><td><?= h($j['detail']) ?></td></tr><?php endforeach; ?></table></section>
<?php endif; ?>
</main></body></html>
