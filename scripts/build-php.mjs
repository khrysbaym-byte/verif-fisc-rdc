// Assemble le dossier php/ : copie la version web (dist/) dans php/app/ en conservant la
// configuration existante (php/app/config/config.json), puis génère php/app/config/defaults.json.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const APP = 'php/app';
const CFG = `${APP}/config/config.json`;
const garde = existsSync(CFG) ? readFileSync(CFG) : null;
rmSync(APP, { recursive: true, force: true });
cpSync('dist', APP, { recursive: true });
mkdirSync(`${APP}/config`, { recursive: true });
if (garde) writeFileSync(CFG, garde);
else writeFileSync(CFG, '{}\n');
execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/exporter-config.ts', `${APP}/config/defaults.json`, 'php/plateforme/inc/referentiel.json'], { stdio: 'inherit' });
console.log('Dossier php/ prêt : copiez-le sur le serveur (voir php/LISEZMOI-PHP.md).');
