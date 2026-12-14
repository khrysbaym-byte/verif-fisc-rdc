<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';
exiger_connexion();

/** Contrôle la structure d'une configuration importée ou restaurée (règles détaillées appliquées aussi par l'application). */
function verifier_structure($c): array {
    if (!is_array($c)) throw new InvalidArgumentException('Fichier illisible : ce n’est pas une configuration JSON.');
    foreach (['taux', 'textes', 'pieces'] as $k) {
        if (!isset($c[$k])) $c[$k] = [];
        if (!is_array($c[$k])) throw new InvalidArgumentException("Section « $k » invalide.");
    }
    $d = defauts();
    $ids = array_column($d['taux'], 'id');
    foreach ($c['taux'] as $id => $m) {
        if (!in_array($id, $ids, true)) throw new InvalidArgumentException("Taux inconnu : $id");
        if (isset($m['valeur']) && (!is_numeric($m['valeur']) || $m['valeur'] < 0)) throw new InvalidArgumentException("Taux $id : valeur invalide");
    }
    $pids = array_column($d['pieces'], 'id');
    foreach ($c['pieces'] as $id => $m) if (!in_array($id, $pids, true)) throw new InvalidArgumentException("Pièce inconnue : $id");
    foreach ($c['textes'] as $id => $m) if (!preg_match('/^[\w.-]{1,40}$/', (string)$id) || !is_array($m)) throw new InvalidArgumentException("Texte invalide : $id");
    if (isset($c['bareme']) && $c['bareme'] !== null && !is_array($c['bareme'])) throw new InvalidArgumentException('Barème invalide.');
    return ['taux' => $c['taux'], 'textes' => $c['textes'], 'pieces' => $c['pieces'], 'bareme' => $c['bareme'] ?? null, 'version' => (int)(config()['version'] ?? 0)];
}

if (($_GET['telecharger'] ?? '') === '1') {
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="verif-fisc-config-' . date('Ymd-His') . '.json"');
    echo json_encode(config(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

traiter(function () {
    $motif = motif_requis();
    $action = (string)($_POST['action'] ?? '');
    $avant = config();
    if ($action === 'importer') {
        $f = $_FILES['fichier'] ?? null;
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new InvalidArgumentException('Aucun fichier reçu.');
        if ($f['size'] > 2_000_000) throw new InvalidArgumentException('Fichier trop volumineux (2 Mo au maximum).');
        $c = verifier_structure(json_decode((string)file_get_contents($f['tmp_name']), true));
        enregistrer($c, 'configuration', 'import', ['version' => $avant['version'] ?? 0], ['fichier' => basename((string)$f['name'])], $motif);
        flash('ok', 'Configuration importée.');
    } elseif ($action === 'restaurer') {
        $nom = basename((string)($_POST['version'] ?? ''));
        if (!preg_match('/^config-[\w-]+\.json$/', $nom) || !is_file(VF_HISTO . '/' . $nom)) throw new InvalidArgumentException('Version introuvable.');
        $c = verifier_structure(lire_json(VF_HISTO . '/' . $nom, null));
        enregistrer($c, 'configuration', 'restauration', ['version' => $avant['version'] ?? 0], ['version' => $nom], $motif);
        flash('ok', 'Version restaurée : ' . $nom);
    } elseif ($action === 'reinitialiser') {
        enregistrer(['taux' => [], 'textes' => [], 'pieces' => [], 'version' => (int)($avant['version'] ?? 0)], 'configuration', 'réinitialisation', ['version' => $avant['version'] ?? 0], null, $motif);
        flash('ok', 'Toutes les modifications ont été retirées : l’application utilise les valeurs du code.');
    }
});

$versions = is_dir(VF_HISTO) ? array_reverse(glob(VF_HISTO . '/config-*.json') ?: []) : [];
entete('Sauvegardes et restauration', 'export.php'); ?>
<div class="carte">
  <h2>Télécharger la configuration</h2>
  <p>Fichier <code>config.json</code> actuel (taux, barème, textes et pièces modifiés). Utile pour l’archiver ou le copier sur un autre serveur.</p>
  <a class="btn" href="export.php?telecharger=1">Télécharger config.json</a>
</div>
<div class="carte">
  <h2>Importer une configuration</h2>
  <form method="post" enctype="multipart/form-data"><?= champ_csrf() ?><input type="hidden" name="action" value="importer">
    <label><span>Fichier .json</span><input type="file" name="fichier" accept=".json,application/json" required></label>
    <label><span>Motif (obligatoire)</span><input type="text" name="motif" required maxlength="500"></label>
    <button class="btn">Importer</button>
  </form>
</div>
<div class="carte">
  <h2>Versions précédentes (<?= count($versions) ?>)</h2>
  <?php if (!$versions): ?><p class="petit">Aucune version enregistrée pour l’instant.</p><?php else: ?>
  <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="restaurer">
    <label><span>Version (la plus récente en premier ; il s’agit de l’état AVANT chaque modification)</span><select name="version"><?php foreach (array_slice($versions, 0, 200) as $v): ?><?php $cv = lire_json($v, []); ?><option value="<?= h(basename($v)) ?>">Version <?= (int)($cv['version'] ?? 0) ?> — <?= !empty($cv['modifieLe']) ? h(fmt_date($cv['modifieLe'])) . ' (' . h($cv['modifiePar'] ?? '') . ')' : 'aucune modification' ?> — <?= count((array)($cv['taux'] ?? [])) ?> taux, <?= count((array)($cv['textes'] ?? [])) ?> textes, <?= count((array)($cv['pieces'] ?? [])) ?> pièces</option><?php endforeach; ?></select></label>
    <label><span>Motif (obligatoire)</span><input type="text" name="motif" required maxlength="500"></label>
    <button class="btn sec">Restaurer cette version</button>
  </form><?php endif; ?>
</div>
<div class="carte">
  <h2>Revenir aux valeurs du code</h2>
  <form method="post"><?= champ_csrf() ?><input type="hidden" name="action" value="reinitialiser">
    <label><span>Motif (obligatoire)</span><input type="text" name="motif" required maxlength="500"></label>
    <button class="btn dang">Retirer toutes les modifications</button>
  </form>
  <p class="petit">La version actuelle reste disponible dans « Versions précédentes ».</p>
</div>
<?php pied();
