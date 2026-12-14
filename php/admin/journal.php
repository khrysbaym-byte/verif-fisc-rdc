<?php
declare(strict_types=1);
require __DIR__ . '/inc/boot.php';
require __DIR__ . '/inc/layout.php';
exiger_connexion();

$lignes = is_file(VF_JOURNAL) ? file(VF_JOURNAL, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [];
$lignes = array_reverse($lignes);
$enc = fn($v) => $v === null ? '—' : json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
entete('Journal des modifications', 'journal.php'); ?>
<p class="petit"><?= count($lignes) ?> entrée(s), de la plus récente à la plus ancienne. Le journal ne peut pas être modifié depuis cette interface.</p>
<table>
  <tr><th>Date (UTC)</th><th>Par</th><th>Élément</th><th>Motif</th><th>Avant</th><th>Après</th></tr>
  <?php foreach (array_slice($lignes, 0, 500) as $l): $e = json_decode($l, true); if (!is_array($e)) continue; ?>
  <tr><td class="petit"><?= h(fmt_date($e['le'] ?? '')) ?></td><td><?= h($e['par'] ?? '') ?></td><td><?= h(($e['type'] ?? '') . ' ' . ($e['id'] ?? '')) ?></td><td><?= h($e['motif'] ?? '') ?></td>
    <td><pre class="diff"><?= h($enc($e['avant'] ?? null)) ?></pre></td><td><pre class="diff"><?= h($enc($e['apres'] ?? null)) ?></pre></td></tr>
  <?php endforeach; ?>
</table>
<?php pied();
