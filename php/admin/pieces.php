<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';
exiger_connexion();

$d = defauts();
$parId = [];
foreach ($d['pieces'] as $p) $parId[$p['id']] = $p;
$idsTextes = array_column($d['textes'], 'id');

traiter(function () use ($parId, $idsTextes) {
    $id = (string)($_POST['id'] ?? '');
    if (!isset($parId[$id])) throw new InvalidArgumentException('Pièce inconnue.');
    $c = config();
    $avant = $c['pieces'][$id] ?? null;
    $motif = motif_requis();
    if (($_POST['action'] ?? '') === 'retablir') {
        unset($c['pieces'][$id]);
        enregistrer($c, 'piece', $id, $avant, null, $motif);
        flash('ok', 'Pièce rétablie comme à l’origine.');
        return;
    }
    $libelle = texte_post('libelle', 500);
    if ($libelle === '') throw new InvalidArgumentException('Le libellé est obligatoire.');
    $textes = array_values(array_filter(array_map('trim', explode(',', texte_post('textes', 1000)))));
    $connus = array_merge($idsTextes, array_keys($c['textes']));
    foreach ($textes as $t) if (!in_array($t, $connus, true)) throw new InvalidArgumentException("Article inconnu : « $t » (utilisez l’identifiant affiché dans Textes et articles, ex. L23052.13).");
    $m = ['libelle' => $libelle, 'textes' => $textes, 'sanction' => texte_post('sanction', 2000), 'desactivee' => !empty($_POST['desactivee']), 'le' => gmdate('c')];
    $c['pieces'][$id] = $m;
    enregistrer($c, 'piece', $id, $avant, $m, $motif);
    flash('ok', 'Pièce enregistrée : ' . $libelle . ($m['desactivee'] ? ' (désactivée)' : ''));
});

$c = config();
if (isset($_GET['id']) && isset($parId[$_GET['id']])) {
    $p = $parId[$_GET['id']];
    $m = $c['pieces'][$p['id']] ?? [];
    entete('Modifier une pièce exigée', 'pieces.php'); ?>
    <p><a href="pieces.php">← Toutes les pièces</a></p>
    <div class="carte">
      <p class="petit">Déclaration : <b><?= h($p['declaration']) ?></b> — identifiant <code><?= h($p['id']) ?></code><?= $p['condition'] ? ' — exigée seulement si : ' . h($p['condition']) : '' ?></p>
      <p class="petit">Origine : « <?= h($p['libelle']) ?> » — articles : <?= h(implode(', ', $p['textes'])) ?: '—' ?><?= $p['sanction'] ? ' — sanction : ' . h($p['sanction']) : '' ?></p>
      <form method="post"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= h($p['id']) ?>">
        <label><span>Libellé</span><input type="text" name="libelle" required maxlength="500" value="<?= h($m['libelle'] ?? $p['libelle']) ?>"></label>
        <label><span>Articles qui l’exigent (identifiants séparés par des virgules)</span><input type="text" name="textes" maxlength="1000" value="<?= h(implode(', ', $m['textes'] ?? $p['textes'])) ?>"></label>
        <label><span>Sanction prévue par un texte (vide si aucune ; une sanction rend le manquement « majeur »)</span><textarea name="sanction" maxlength="2000" rows="3"><?= h($m['sanction'] ?? $p['sanction']) ?></textarea></label>
        <label><input type="checkbox" name="desactivee" value="1" <?= !empty($m['desactivee']) ? 'checked' : '' ?>> Ne plus exiger cette pièce (retirée de la liste et des manquements)</label>
        <label><span>Motif (obligatoire, inscrit au journal)</span><input type="text" name="motif" required maxlength="500"></label>
        <button class="btn" name="action" value="enregistrer">Enregistrer</button>
        <?php if ($m): ?> <button class="btn sec" name="action" value="retablir" formnovalidate>Rétablir l’origine</button><?php endif; ?>
      </form>
    </div>
    <?php pied(); exit;
}

entete('Pièces exigées', 'pieces.php'); ?>
<div class="alerte info">Liste des pièces que l’application demande pour chaque déclaration. Une pièce manquante devient un manquement dans le contrôle guidé et dans le rapport. Ajouter une nouvelle pièce ou une nouvelle condition demande de modifier le code (voir DEVELOPPEUR.md).</div>
<?php $decl = ''; foreach ($d['pieces'] as $p):
  $m = $c['pieces'][$p['id']] ?? null;
  if ($p['declaration'] !== $decl): if ($decl !== '') echo '</table>'; $decl = $p['declaration']; ?>
  <h2><?= h($decl) ?></h2><table><tr><th>Pièce</th><th>Articles</th><th>Condition</th><th></th></tr>
  <?php endif; ?>
  <tr><td><?= h($m['libelle'] ?? $p['libelle']) ?><?php if ($m): ?><br><span class="badge <?= !empty($m['desactivee']) ? 'off' : '' ?>"><?= !empty($m['desactivee']) ? 'désactivée' : 'modifiée' ?> le <?= h(fmt_date($m['le'] ?? '')) ?></span><?php endif; ?></td>
    <td class="petit"><?= h(implode(', ', $m['textes'] ?? $p['textes'])) ?></td><td class="petit"><?= h($p['condition']) ?></td>
    <td><a class="btn pt sec" href="pieces.php?id=<?= urlencode($p['id']) ?>">Modifier</a></td></tr>
<?php endforeach; if ($decl !== '') echo '</table>'; ?>
<?php pied();
