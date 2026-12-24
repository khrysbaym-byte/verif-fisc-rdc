<?php
/**
 * Routeur pour le serveur intégré de PHP (essai sans Apache) :
 *   php -S localhost:8080 -t . router.php
 * Il applique les mêmes interdictions que le fichier .htaccess.
 */
$chemin = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/');
if (preg_match('#^/(admin|plateforme)/(data|inc)(/|$)#', $chemin) || preg_match('#\.(sqlite|sqlite-wal|sqlite-shm)$#', $chemin) || preg_match('#\.(md|jsonl|tmp)$#', $chemin) || str_contains($chemin, '/.')) {
    http_response_code(403);
    exit('Accès interdit');
}
if (str_ends_with($chemin, '/config/config.json')) header('Cache-Control: no-store');
if (str_ends_with($chemin, '.webmanifest')) header('Content-Type: application/manifest+json');
return false; // fichier statique ou script PHP : traitement normal
