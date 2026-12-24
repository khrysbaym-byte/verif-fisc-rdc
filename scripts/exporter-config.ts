/**
 * Produit defaults.json : toutes les valeurs du code (taux, barème, textes, pièces exigées).
 * L'espace d'administration PHP s'en sert pour afficher les formulaires et les valeurs d'origine.
 * Usage : npx tsx scripts/exporter-config.ts <fichier de sortie>
 */
import { writeFileSync } from 'node:fs';
import { TAUX, BAREME_ANNUEL } from '../src/knowledge/rates';
import { TEXTES } from '../src/knowledge/textes';
import { fmtSource, DOCS } from '../src/knowledge/sources';
import { MATIERES, NIVEAUX, NOM_REGIME } from '../src/knowledge/quiz/types';
import { MODULES_CONTROLE } from '../src/engine/modules';

const sortie = process.argv[2] ?? 'php/app/config/defaults.json';
const pieces = new Map<string, unknown>();
for (const m of MODULES_CONTROLE) {
  for (const p of m.pieces) {
    if (pieces.has(p.id)) continue;
    pieces.set(p.id, { id: p.id, module: m.id, impot: m.impot, declaration: m.libelle, libelle: p.libelle, textes: p.textes, sanction: p.sanction ?? '', condition: p.conditionLibelle ?? '' });
  }
}
const data = {
  genereLe: new Date().toISOString(),
  avertissement: 'Valeurs du code de l’application (lecture seule). Les modifications sont enregistrées dans config.json.',
  taux: TAUX.map((t) => ({ id: t.id, libelle: t.libelle, valeur: t.valeur, unite: t.unite ?? '', impot: t.impot, du: t.du ?? '', au: t.au ?? '', statut: t.statut, note: t.note ?? '', sources: t.sources.map(fmtSource) })),
  bareme: BAREME_ANNUEL,
  textes: TEXTES.map((t) => ({ ...t })),
  pieces: [...pieces.values()],
};
writeFileSync(sortie, JSON.stringify(data, null, 1));
console.log(`defaults.json : ${data.taux.length} taux, ${data.textes.length} textes, ${data.pieces.length} pièces → ${sortie}`);

// Référentiel de la plateforme d'entraînement (php/plateforme) : documents sources et matières autorisés.
const ref = process.argv[3];
if (ref) {
  writeFileSync(ref, JSON.stringify({
    genereLe: data.genereLe,
    docs: Object.entries(DOCS).map(([id, d]) => ({ id, titre: d.titre })),
    matieres: MATIERES, niveaux: NIVEAUX, regimes: NOM_REGIME,
  }, null, 1));
  console.log(`referentiel.json : ${Object.keys(DOCS).length} documents → ${ref}`);
}
