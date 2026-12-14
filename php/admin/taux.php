<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';
exiger_connexion();

$d = defauts();
$parId = [];
foreach ($d['taux'] as $t) $parId[$t['id']] = $t;

traiter(function () use ($parId) {
    $id = (string)($_POST['id'] ?? '');
    if (!isset($parId[$id])) throw new InvalidArgumentException('Taux inconnu.');
    $o = $parId[$id];
    $c = config();
    $avant = $c['taux'][$id] ?? null;
    $motif = motif_requis();

    if (($_POST['action'] ?? '') === 'retablir') {
        unset($c['taux'][$id]);
        enregistrer($c, 'taux', $id, $avant, null, $motif);
        flash('ok', 'Valeur d’origine rétablie : ' . $o['libelle']);
        return;
    }
    $v = nombre((string)($_POST['valeur'] ?? ''));
    if ($v === null || $v < 0) throw new InvalidArgumentException('Valeur invalide.');
    if ($o['unite'] === '%') {
        if ($v > 100) throw new InvalidArgumentException('Un pourcentage doit être compris entre 0 et 100.');
        $v = round($v / 100, 8);
    }
    $du = (string)($_POST['du'] ?? ''); $au = (string)($_POST['au'] ?? '');
    if (!est_date($du) || !est_date($au)) throw new InvalidArgumentException('Date invalide.');
    if ($du !== '' && $au !== '' && $du > $au) throw new InvalidArgumentException('La date de début doit précéder la date de fin.');
    $statut = (string)($_POST['statut'] ?? '');
    if (!in_array($statut, STATUTS, true)) throw new InvalidArgumentException('Statut invalide.');
    $m = ['valeur' => $v, 'statut' => $statut, 'du' => $du, 'au' => $au, 'motif' => $motif, 'le' => gmdate('c')];
    $note = texte_post('note', 2000); if ($note !== '' || $o['note'] !== '') $m['note'] = $note;
    $ref = texte_post('reference', 500); if ($ref !== '') $m['reference'] = $ref;
    $c['taux'][$id] = $m;
    enregistrer($c, 'taux', $id, $avant, $m, $motif);
    flash('ok', 'Taux enregistré : ' . $o['libelle']);
});

$c = config();
$edit = isset($_GET['id']) && isset($parId[$_GET['id']]) ? $parId[$_GET['id']] : null;

if ($edit) {
    $m = $c['taux'][$edit['id']] ?? [];
    $val = $m['valeur'] ?? $edit['valeur'];
    $affiche = $edit['unite'] === '%' ? rtrim(rtrim(number_format($val * 100, 6, ',', ''), '0'), ',') : rtrim(rtrim(number_format((float)$val, 6, ',', ''), '0'), ',');
    entete('Modifier un taux', 'taux.php'); ?>
    <p><a href="taux.php">← Tous les taux</a></p>
    <div class="carte">
      <h2><?= h($edit['libelle']) ?></h2>
      <p class="petit">Identifiant : <code><?= h($edit['id']) ?></code> — impôt : <?= h($edit['impot']) ?> — valeur d’origine : <b><?= h(fmt_valeur($edit['valeur'], $edit['unite'])) ?></b><?= $edit['du'] ? ' — du ' . h($edit['du']) : '' ?><?= $edit['au'] ? ' — au ' . h($edit['au']) : '' ?></p>
      <p class="petit">Sources d’origine : <?= h(implode(' ; ', $edit['sources'])) ?></p>
      <?php if ($edit['note']): ?><p class="petit">Note d’origine : <?= h($edit['note']) ?></p><?php endif; ?>
      <form method="post"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= h($edit['id']) ?>">
        <div class="grille">
          <label><span>Nouvelle valeur <?= $edit['unite'] === '%' ? '(en %, ex. 30 ou 2,5)' : '(' . h($edit['unite']) . ')' ?></span><input type="text" name="valeur" value="<?= h($affiche) ?>" required inputmode="decimal"></label>
          <label><span>Applicable à partir du (facultatif)</span><input type="date" name="du" value="<?= h($m['du'] ?? $edit['du']) ?>"></label>
          <label><span>Jusqu’au (facultatif)</span><input type="date" name="au" value="<?= h($m['au'] ?? $edit['au']) ?>"></label>
          <label><span>Statut</span><select name="statut"><?php foreach (STATUTS as $s): ?><option <?= ($m['statut'] ?? $edit['statut']) === $s ? 'selected' : '' ?>><?= h($s) ?></option><?php endforeach; ?></select></label>
        </div>
        <label><span>Texte de référence (loi, article, page) — affiché comme source dans l’application</span><input type="text" name="reference" maxlength="500" value="<?= h($m['reference'] ?? '') ?>" placeholder="ex. LFR n° 26/032, art. 5"></label>
        <label><span>Note affichée dans le Guide (facultatif)</span><textarea name="note" maxlength="2000"><?= h($m['note'] ?? $edit['note']) ?></textarea></label>
        <label><span>Motif de la modification (obligatoire, inscrit au journal)</span><input type="text" name="motif" required maxlength="500"></label>
        <button class="btn" name="action" value="enregistrer">Enregistrer</button>
        <?php if ($m): ?> <button class="btn sec" name="action" value="retablir" formnovalidate>Rétablir la valeur d’origine</button><?php endif; ?>
      </form>
      <p class="petit">Pour « Rétablir », indiquez aussi le motif.</p>
    </div>
    <?php pied(); exit;
}

$impots = array_values(array_unique(array_column($d['taux'], 'impot')));
$fi = (string)($_GET['impot'] ?? '');
$q = mb_strtolower(trim((string)($_GET['q'] ?? '')));
entete('Taux et délais', 'taux.php'); ?>
<form class="filtres" method="get">
  <label><span>Impôt</span><select name="impot"><option value="">Tous</option><?php foreach ($impots as $i): ?><option <?= $fi === $i ? 'selected' : '' ?>><?= h($i) ?></option><?php endforeach; ?></select></label>
  <label><span>Rechercher</span><input type="text" name="q" value="<?= h($q) ?>"></label>
  <button class="btn sec">Filtrer</button>
</form>
<table>
  <tr><th>Libellé</th><th>Impôt</th><th class="r">Valeur appliquée</th><th class="r">Origine</th><th>Validité</th><th></th></tr>
  <?php foreach ($d['taux'] as $t):
    if ($fi !== '' && $t['impot'] !== $fi) continue;
    if ($q !== '' && !str_contains(mb_strtolower($t['libelle'] . ' ' . $t['id'] . ' ' . $t['note']), $q)) continue;
    $m = $c['taux'][$t['id']] ?? null; ?>
    <tr>
      <td><?= h($t['libelle']) ?><?php if ($m): ?><br><span class="badge">modifié le <?= h(fmt_date($m['le'] ?? '')) ?></span> <span class="petit"><?= h($m['motif'] ?? '') ?></span><?php endif; ?></td>
      <td><?= h($t['impot']) ?></td>
      <td class="r mono"><b><?= h(fmt_valeur($m['valeur'] ?? $t['valeur'], $t['unite'])) ?></b></td>
      <td class="r mono petit"><?= h(fmt_valeur($t['valeur'], $t['unite'])) ?></td>
      <td class="petit"><?= h(trim(($m['du'] ?? $t['du']) . ' → ' . ($m['au'] ?? $t['au']), ' →')) ?></td>
      <td><a class="btn pt sec" href="taux.php?id=<?= urlencode($t['id']) ?>">Modifier</a></td>
    </tr>
  <?php endforeach; ?>
</table>
<?php pied();
