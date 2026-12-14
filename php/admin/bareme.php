<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';
exiger_connexion();

$d = defauts();

traiter(function () {
    $c = config();
    $avant = $c['bareme'] ?? null;
    $motif = motif_requis();
    if (($_POST['action'] ?? '') === 'retablir') {
        unset($c['bareme']);
        enregistrer($c, 'bareme', 'IRPP', $avant, null, $motif);
        flash('ok', 'Barème d’origine rétabli.');
        return;
    }
    $bornes = (array)($_POST['a'] ?? []);
    $taux = (array)($_POST['taux'] ?? []);
    $r = []; $de = 0.0;
    foreach ($taux as $i => $tx) {
        $tx = trim((string)$tx);
        $a = trim((string)($bornes[$i] ?? ''));
        if ($tx === '' && $a === '') continue;
        $t = nombre($tx);
        if ($t === null || $t < 0 || $t > 100) throw new InvalidArgumentException('Tranche ' . ($i + 1) . ' : taux invalide (0 à 100 %).');
        $borne = $a === '' ? null : nombre($a);
        if ($a !== '' && ($borne === null || $borne <= $de)) throw new InvalidArgumentException('Tranche ' . ($i + 1) . ' : la borne supérieure doit dépasser ' . number_format($de, 0, ',', ' ') . ' FC.');
        $r[] = ['de' => $de, 'a' => $borne, 'taux' => round($t / 100, 6)];
        if ($borne === null) break;
        $de = $borne;
    }
    if (!$r) throw new InvalidArgumentException('Barème vide.');
    if (end($r)['a'] !== null) throw new InvalidArgumentException('La dernière tranche doit être illimitée : laissez sa borne supérieure vide.');
    $c['bareme'] = $r;
    enregistrer($c, 'bareme', 'IRPP', $avant, $r, $motif);
    flash('ok', 'Barème enregistré (' . count($r) . ' tranches).');
});

$c = config();
$b = !empty($c['bareme']) ? $c['bareme'] : $d['bareme'];
while (count($b) < 6) $b[] = ['de' => '', 'a' => '', 'taux' => ''];
$fc = fn($v) => $v === null || $v === '' ? '' : number_format((float)$v, 0, ',', ' ');
entete('Barème progressif IRPP (annuel)', 'bareme.php'); ?>
<div class="carte">
  <p>Barème annuel du revenu imposable (art. 118 Loi n° 23/053 ; ancien barème IPR). L’application en déduit le barème mensuel (÷ 12). Chaque tranche commence à la borne de la précédente ; laissez vide la borne de la dernière tranche (« au-delà »). Les lignes vides sont ignorées.</p>
  <?php if (!empty($c['bareme'])): ?><p><span class="badge">barème modifié</span></p><?php endif; ?>
  <form method="post"><?= champ_csrf() ?>
    <table>
      <tr><th>Tranche</th><th>De (FC)</th><th>À (FC) — vide = au-delà</th><th>Taux (%)</th></tr>
      <?php foreach ($b as $i => $t): ?>
        <tr><td><?= $i + 1 ?></td><td class="mono petit"><?= $t['de'] === '' ? '(suite)' : h($fc($t['de'])) ?></td>
        <td><input type="text" name="a[<?= $i ?>]" value="<?= h($fc($t['a'])) ?>" inputmode="decimal"></td>
        <td><input type="text" name="taux[<?= $i ?>]" value="<?= $t['taux'] === '' ? '' : h(rtrim(rtrim(number_format($t['taux'] * 100, 4, ',', ''), '0'), ',')) ?>" inputmode="decimal"></td></tr>
      <?php endforeach; ?>
    </table>
    <label><span>Motif de la modification (obligatoire)</span><input type="text" name="motif" required maxlength="500"></label>
    <button class="btn" name="action" value="enregistrer">Enregistrer le barème</button>
    <?php if (!empty($c['bareme'])): ?> <button class="btn sec" name="action" value="retablir">Rétablir le barème d’origine</button><?php endif; ?>
  </form>
</div>
<div class="carte"><h2>Barème d’origine (code)</h2><table><tr><th>De</th><th>À</th><th class="r">Taux</th></tr>
<?php foreach ($d['bareme'] as $t): ?><tr><td class="mono"><?= h($fc($t['de'])) ?></td><td class="mono"><?= $t['a'] === null ? 'au-delà' : h($fc($t['a'])) ?></td><td class="r"><?= h(fmt_valeur($t['taux'], '%')) ?></td></tr><?php endforeach; ?>
</table></div>
<?php pied();
