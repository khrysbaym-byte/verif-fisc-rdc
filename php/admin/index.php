<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';

$action = (string)($_POST['action'] ?? '');

// Déconnexion
if ($action === 'deconnexion') {
    $_SESSION = [];
    session_regenerate_id(true);
    header('Location: index.php');
    exit;
}

// Première visite : création du compte administrateur
if (compte() === null) {
    require __DIR__ . '/inc/installation.php';
    try { code_installation(VF_DATA); } catch (RuntimeException $e) { http_response_code(500); exit(h($e->getMessage())); } // écrit le fichier s'il n'existe pas encore
    if ($action === 'creer') {
        $nom = trim((string)($_POST['nom'] ?? ''));
        $mdp = (string)($_POST['mdp'] ?? '');
        $err = '';
        if ($reste = bloque()) $err = 'Trop d’essais. Réessayez dans ' . ceil($reste / 60) . ' minute(s).';
        elseif (!code_installation_valide(VF_DATA, $_POST['code'] ?? '')) { noter_echec(); $err = 'Code d’installation incorrect. Il se trouve sur le serveur, dans le fichier admin/data/' . VF_FICHIER_CODE . '.'; }
        elseif (mb_strlen($nom) < 2 || mb_strlen($nom) > 100) $err = 'Indiquez votre nom (2 à 100 caractères).';
        elseif (strlen($mdp) < 10 || !preg_match('/[A-Za-z]/', $mdp) || !preg_match('/\d/', $mdp)) $err = 'Mot de passe : 10 caractères minimum, avec des lettres et des chiffres.';
        elseif ($mdp !== (string)($_POST['mdp2'] ?? '')) $err = 'Les deux mots de passe sont différents.';
        if ($err) flash('erreur', $err);
        else {
            ecrire_json(VF_COMPTE, ['nom' => $nom, 'hash' => password_hash($mdp, PASSWORD_DEFAULT), 'creeLe' => gmdate('c')]);
            code_installation_utilise(VF_DATA);
            effacer_echecs();
            session_regenerate_id(true);
            $_SESSION['admin'] = $nom;
            journal('compte', 'administrateur', null, $nom, 'Création du compte administrateur');
            flash('ok', 'Compte administrateur créé.');
        }
        header('Location: index.php');
        exit;
    }
    entete('Première utilisation : créer le compte administrateur'); ?>
    <div class="carte connexion">
      <p>Ce compte protège la modification des taux, des textes et des pièces exigées. Choisissez un mot de passe solide : il ne peut pas être récupéré (en cas d’oubli, supprimez le fichier <code>admin/data/compte.json</code> sur le serveur).</p>
      <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="creer">
        <label><span>Code d’installation : 16 signes, à lire sur le serveur dans le fichier <code>admin/data/<?= h(VF_FICHIER_CODE) ?></code></span><input type="text" name="code" required maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        <label><span>Nom et fonction</span><input type="text" name="nom" required maxlength="100" autocomplete="name"></label>
        <label><span>Mot de passe (10 caractères minimum, lettres et chiffres)</span><input type="password" name="mdp" required autocomplete="new-password"></label>
        <label><span>Confirmer le mot de passe</span><input type="password" name="mdp2" required autocomplete="new-password"></label>
        <button class="btn">Créer le compte</button>
      </form>
    </div>
    <?php pied(); exit;
}

// Connexion
if (!connecte()) {
    if ($action === 'connexion') {
        $reste = bloque();
        if ($reste > 0) flash('erreur', 'Trop d’essais. Réessayez dans ' . ceil($reste / 60) . ' minute(s).');
        elseif (password_verify((string)($_POST['mdp'] ?? ''), compte()['hash'])) {
            effacer_echecs();
            session_regenerate_id(true);
            $_SESSION['admin'] = compte()['nom'];
            header('Location: index.php');
            exit;
        } else { noter_echec(); flash('erreur', 'Mot de passe incorrect.'); }
        header('Location: index.php');
        exit;
    }
    entete('Connexion'); ?>
    <div class="carte connexion">
      <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="connexion">
        <p>Administrateur : <b><?= h(compte()['nom']) ?></b></p>
        <label><span>Mot de passe</span><input type="password" name="mdp" required autofocus autocomplete="current-password"></label>
        <button class="btn">Se connecter</button>
      </form>
    </div>
    <?php pied(); exit;
}

// Tableau de bord
$d = defauts();
$c = config();
$nbT = count($c['taux']); $nbX = count($c['textes']); $nbP = count($c['pieces']);
entete('Tableau de bord'); ?>
<div class="carte">
  <p>Les modifications enregistrées ici sont lues par l’application au démarrage (fichier <code>app/config/config.json</code>). Chaque agent les reçoit à sa prochaine ouverture avec Internet ; hors ligne, l’application garde la dernière version reçue. Un agent peut encore ajuster un taux pour lui-même dans ses Paramètres.</p>
  <table>
    <tr><th>Élément</th><th class="r">Dans le code</th><th class="r">Modifiés ici</th><th></th></tr>
    <tr><td>Taux et délais</td><td class="r"><?= count($d['taux']) ?></td><td class="r"><?= $nbT ?></td><td><a href="taux.php">Gérer</a></td></tr>
    <tr><td>Barème IRPP</td><td class="r"><?= count($d['bareme']) ?> tranches</td><td class="r"><?= empty($c['bareme']) ? 'non' : 'oui' ?></td><td><a href="bareme.php">Gérer</a></td></tr>
    <tr><td>Textes et articles</td><td class="r"><?= count($d['textes']) ?></td><td class="r"><?= $nbX ?></td><td><a href="textes.php">Gérer</a></td></tr>
    <tr><td>Pièces exigées</td><td class="r"><?= count($d['pieces']) ?></td><td class="r"><?= $nbP ?></td><td><a href="pieces.php">Gérer</a></td></tr>
  </table>
  <p class="petit">Configuration : version <?= (int)($c['version'] ?? 0) ?><?= !empty($c['modifieLe']) ? ', modifiée le ' . h(fmt_date($c['modifieLe'])) . ' par ' . h($c['modifiePar'] ?? '') : ' (aucune modification)' ?>. Valeurs du code générées le <?= h(fmt_date($d['genereLe'] ?? '')) ?>.</p>
</div>
<div class="alerte info">Règle : ne saisissez une valeur que si elle figure dans un texte lu (loi, arrêté, note de service) et citez-le dans le motif. Le journal garde la trace de chaque modification.</div>
<?php pied();
