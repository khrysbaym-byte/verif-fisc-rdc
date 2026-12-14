<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';
exiger_connexion();

$d = defauts();
$origine = [];
foreach ($d['textes'] as $t) $origine[$t['id']] = $t;

/** Textes effectifs : origine + modifications + articles ajoutés. */
function textes_effectifs(array $origine, array $c): array {
    $r = $origine;
    foreach ($c['textes'] as $id => $m) $r[$id] = array_merge($r[$id] ?? ['id' => $id, 'theme' => '', 'doc' => '', 'page' => 0, 'nature' => 'résumé'], $m, ['id' => $id]);
    return $r;
}

traiter(function () use ($origine) {
    $c = config();
    $motif = motif_requis();
    $action = (string)($_POST['action'] ?? '');
    $id = (string)($_POST['id'] ?? '');

    if ($action === 'retablir') {
        if (!isset($c['textes'][$id])) throw new InvalidArgumentException('Aucune modification à annuler.');
        $avant = $c['textes'][$id];
        unset($c['textes'][$id]);
        enregistrer($c, 'texte', $id, $avant, null, $motif);
        flash('ok', isset($origine[$id]) ? 'Texte d’origine rétabli.' : 'Article ajouté supprimé.');
        return;
    }
    $nature = (string)($_POST['nature'] ?? 'résumé');
    if (!in_array($nature, ['extrait', 'résumé'], true)) throw new InvalidArgumentException('Nature invalide.');
    $page = trim((string)($_POST['page'] ?? ''));
    if ($page !== '' && (!ctype_digit($page) || (int)$page > 100000)) throw new InvalidArgumentException('Page invalide.');
    $m = [
        'loi' => texte_post('loi', 200), 'art' => texte_post('art', 60), 'theme' => texte_post('theme', 300),
        'doc' => texte_post('doc', 300), 'page' => $page === '' ? 0 : (int)$page, 'nature' => $nature,
        'texte' => texte_post('texte', 20000), 'modifie' => texte_post('modifie', 500), 'le' => gmdate('c'),
    ];
    if ($m['loi'] === '' || $m['art'] === '' || $m['texte'] === '') throw new InvalidArgumentException('Loi, article et texte sont obligatoires.');
    if ($m['modifie'] === '') unset($m['modifie']);
    if ($action === 'ajouter') {
        $slug = function (string $s): string {
            if (function_exists('iconv')) { $a = @iconv('UTF-8', 'ASCII//TRANSLIT', $s); if (is_string($a)) $s = $a; }
            return (string)preg_replace('/[^A-Za-z0-9]+/', '', $s);
        };
        $id = 'ADM.' . substr($slug($m['loi']) ?: 'X', 0, 16) . '.' . (substr($slug($m['art']), 0, 12) ?: '0');
        if (isset($origine[$id]) || isset($c['textes'][$id])) $id .= '.' . bin2hex(random_bytes(2));
    } elseif (!isset($origine[$id]) && !isset($c['textes'][$id])) throw new InvalidArgumentException('Article inconnu.');
    if (!preg_match('/^[\w.-]{1,40}$/', $id)) throw new InvalidArgumentException('Identifiant invalide.');
    $avant = $c['textes'][$id] ?? null;
    $c['textes'][$id] = $m;
    enregistrer($c, 'texte', $id, $avant, $m, $motif);
    flash('ok', ($action === 'ajouter' ? 'Article ajouté' : 'Texte enregistré') . ' (identifiant ' . $id . ').');
});

$c = config();
$tous = textes_effectifs($origine, $c);

function formulaire(array $t, bool $nouveau, bool $modifie): void { ?>
  <form method="post"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= h($t['id'] ?? '') ?>">
    <div class="grille">
      <label><span>Loi ou texte</span><input type="text" name="loi" required maxlength="200" value="<?= h($t['loi'] ?? '') ?>" placeholder="ex. LFR n° 26/032"></label>
      <label><span>Article</span><input type="text" name="art" required maxlength="60" value="<?= h($t['art'] ?? '') ?>" placeholder="ex. 5 ou 57 bis"></label>
      <label><span>Thème</span><input type="text" name="theme" maxlength="300" value="<?= h($t['theme'] ?? '') ?>"></label>
      <label><span>Document source</span><input type="text" name="doc" maxlength="300" value="<?= h($t['doc'] ?? '') ?>" placeholder="ex. Journal officiel n° … du …"></label>
      <label><span>Page</span><input type="text" name="page" inputmode="numeric" value="<?= h((string)($t['page'] ?? '')) ?>"></label>
      <label><span>Nature</span><select name="nature"><option value="extrait" <?= ($t['nature'] ?? '') === 'extrait' ? 'selected' : '' ?>>Extrait (copie exacte du texte)</option><option value="résumé" <?= ($t['nature'] ?? 'résumé') === 'résumé' ? 'selected' : '' ?>>Résumé</option></select></label>
    </div>
    <label><span>Texte de l’article</span><textarea name="texte" required maxlength="20000" rows="8"><?= h($t['texte'] ?? '') ?></textarea></label>
    <label><span>Mention de modification (facultatif, ex. « modifié par la LFR n° 26/032 »)</span><input type="text" name="modifie" maxlength="500" value="<?= h($t['modifie'] ?? '') ?>"></label>
    <label><span>Motif (obligatoire, inscrit au journal)</span><input type="text" name="motif" required maxlength="500"></label>
    <button class="btn" name="action" value="<?= $nouveau ? 'ajouter' : 'enregistrer' ?>"><?= $nouveau ? 'Ajouter l’article' : 'Enregistrer' ?></button>
    <?php if ($modifie): ?> <button class="btn sec" name="action" value="retablir" formnovalidate><?= !$nouveau && !empty($t['_ajoute']) ? 'Supprimer cet article ajouté' : 'Rétablir le texte d’origine' ?></button><?php endif; ?>
  </form>
<?php }

if (isset($_GET['nouveau'])) {
    entete('Ajouter un article', 'textes.php'); ?>
    <p><a href="textes.php">← Tous les textes</a></p>
    <div class="alerte info">Ajoutez uniquement un article lu dans le texte officiel. L’article apparaît dans le Guide de l’application (onglet « Textes officiels »). Pour qu’un calcul l’utilise, il faut aussi modifier le code (voir DEVELOPPEUR.md).</div>
    <div class="carte"><?php formulaire([], true, false); ?></div>
    <?php pied(); exit;
}

if (isset($_GET['id']) && isset($tous[$_GET['id']])) {
    $t = $tous[$_GET['id']];
    $t['_ajoute'] = !isset($origine[$t['id']]);
    entete('Modifier un article', 'textes.php'); ?>
    <p><a href="textes.php">← Tous les textes</a></p>
    <div class="carte">
      <p class="petit">Identifiant : <code><?= h($t['id']) ?></code><?= $t['_ajoute'] ? ' — article ajouté par l’administration' : '' ?></p>
      <?php if (!$t['_ajoute']): ?><details><summary>Texte d’origine</summary><p class="petit"><?= nl2br(h($origine[$t['id']]['texte'])) ?></p></details><?php endif; ?>
      <?php formulaire($t, false, isset($c['textes'][$t['id']])); ?>
    </div>
    <?php pied(); exit;
}

$q = mb_strtolower(trim((string)($_GET['q'] ?? '')));
$lois = array_values(array_unique(array_column($tous, 'loi')));
$fl = (string)($_GET['loi'] ?? '');
entete('Textes et articles', 'textes.php'); ?>
<form class="filtres" method="get">
  <label><span>Loi</span><select name="loi"><option value="">Toutes</option><?php foreach ($lois as $l): ?><option <?= $fl === $l ? 'selected' : '' ?>><?= h($l) ?></option><?php endforeach; ?></select></label>
  <label><span>Rechercher (article, thème, texte)</span><input type="text" name="q" value="<?= h($q) ?>"></label>
  <button class="btn sec">Filtrer</button> <a class="btn" href="textes.php?nouveau=1">+ Ajouter un article</a>
</form>
<table>
  <tr><th>Loi</th><th>Art.</th><th>Thème</th><th>Source</th><th></th></tr>
  <?php foreach ($tous as $t):
    if ($fl !== '' && $t['loi'] !== $fl) continue;
    if ($q !== '' && !str_contains(mb_strtolower($t['art'] . ' ' . $t['theme'] . ' ' . $t['texte']), $q)) continue;
    $m = $c['textes'][$t['id']] ?? null; ?>
    <tr><td><?= h($t['loi']) ?></td><td><?= h($t['art']) ?></td>
      <td><?= h($t['theme']) ?><?php if ($m): ?><br><span class="badge"><?= isset($origine[$t['id']]) ? 'modifié' : 'ajouté' ?> le <?= h(fmt_date($m['le'] ?? '')) ?></span><?php endif; ?></td>
      <td class="petit"><?= h($t['nature']) ?> — <?= h((string)$t['doc']) ?><?= $t['page'] ? ' p. ' . (int)$t['page'] : '' ?></td>
      <td><a class="btn pt sec" href="textes.php?id=<?= urlencode($t['id']) ?>">Voir / modifier</a></td></tr>
  <?php endforeach; ?>
</table>
<?php pied();
