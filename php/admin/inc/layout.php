<?php
declare(strict_types=1);

function flash(string $type, string $msg): void { $_SESSION['flash'][] = [$type, $msg]; }

function entete(string $titre, string $actif = ''): void {
    $menu = ['taux.php' => 'Taux et délais', 'bareme.php' => 'Barème IRPP', 'textes.php' => 'Textes et articles', 'pieces.php' => 'Pièces exigées', 'journal.php' => 'Journal', 'export.php' => 'Sauvegardes'];
    ?><!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($titre) ?> — Administration VÉRIF-FISC RDC</title><link rel="stylesheet" href="style.css"></head>
<body>
<header class="top"><a class="logo" href="index.php">VÉRIF-FISC <span>RDC</span> <small>administration</small></a>
<?php if (connecte()): ?><nav><?php foreach ($menu as $f => $l): ?><a href="<?= $f ?>" class="<?= $actif === $f ? 'on' : '' ?>"><?= h($l) ?></a><?php endforeach; ?>
<a href="../app/" target="_blank" rel="noopener">Ouvrir l’application ↗</a></nav>
<form method="post" action="index.php" class="deco"><?= champ_csrf() ?><input type="hidden" name="action" value="deconnexion"><button>Déconnexion (<?= h(nom_admin()) ?>)</button></form><?php endif; ?>
</header>
<main><h1><?= h($titre) ?></h1>
<?php foreach ($_SESSION['flash'] ?? [] as [$t, $m]): ?><div class="alerte <?= h($t) ?>"><?= h($m) ?></div><?php endforeach; unset($_SESSION['flash']);
}

function pied(): void { ?>
<p class="pied">Ce serveur ne contient que la configuration (taux, barème, textes, pièces). Les dossiers des contribuables restent chiffrés sur l’appareil de chaque agent.</p>
</main></body></html><?php
}

/** Exécute une action POST ; affiche l'erreur de validation sans rien enregistrer. */
function traiter(callable $f): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') return;
    try { $f(); }
    catch (InvalidArgumentException $e) { flash('erreur', $e->getMessage()); }
    catch (Throwable $e) { flash('erreur', 'Erreur : ' . $e->getMessage()); }
    $q = (string)($_SERVER['QUERY_STRING'] ?? '');
    header('Location: ' . basename((string)$_SERVER['SCRIPT_NAME']) . ($q !== '' ? '?' . $q : ''));
    exit;
}
