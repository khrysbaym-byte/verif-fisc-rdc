import { CATALOGUE, CATS, SERVICES, type Cat, type DocBib } from './catalogue';
import { PROCEDURES } from './procedures';
import { HUISSIER, LETTRES } from './lettres';
import { DECLARATIONS } from './declarations';
import { norm } from '../recherche';

/** Une base légale mène soit à un article (recherche), soit à un document du catalogue. */
export function docDeBase(b: string): string | undefined {
  if (/^Note de service 101/.test(b)) return 'p-ns101';
  if (/^Note de service 0248/.test(b)) return 'n23-248';
  if (/^AUVE 2023/.test(b)) return 'l-auve';
  if (/^Arrêté 059\/2025/.test(b)) return 'l-med';
  if (/^Arrêté 015\/2017/.test(b)) return 'l-015-17';
  return undefined;
}

export type Sorte = 'doc' | 'procedure' | 'lettre' | 'declaration' | 'mien';
export interface Fiche { sorte: Sorte; id: string; cat: Cat; titre: string; detail: string; cherche: string }
/** Tout le contenu de la bibliothèque, pour la recherche par titre. */
export const FICHES_BIB: Fiche[] = [
  ...PROCEDURES.map((p): Fiche => ({ sorte: 'procedure', id: p.id, cat: p.cat, titre: p.titre, detail: `Procédure, ${p.etapes.length} étapes`, cherche: norm([p.titre, p.quand, p.groupe, 'procedure etape', ...p.etapes.map((e) => e.t)].join(' ')) })),
  ...LETTRES.map((l): Fiche => ({ sorte: 'lettre', id: l.id, cat: 'lettres', titre: l.titre, detail: `Modèle, ${l.groupe}`, cherche: norm([l.titre, l.quand, l.groupe, l.objet, 'lettre modele'].join(' ')) })),
  ...DECLARATIONS.map((d): Fiche => ({ sorte: 'declaration', id: d.id, cat: 'decl', titre: d.titre, detail: `Déclaration, ${d.periode.toLowerCase()}`, cherche: norm([d.titre, d.court, d.code ?? '', d.impots.join(' '), 'declaration formulaire'].join(' ')) })),
  ...CATALOGUE.map((d): Fiche => ({ sorte: 'doc', id: d.id, cat: d.cat, titre: d.titre, detail: [CATS.find((c) => c.v === d.cat)!.l, d.auteur, d.an].filter(Boolean).join(', '), cherche: cherchable(d) })),
];
export function cherchable(d: DocBib): string { return norm([d.titre, CATS.find((c) => c.v === d.cat)!.l, d.ref, d.auteur, d.an, d.rayon, d.role, d.impots.join(' '), d.services.map((s) => SERVICES[s]).join(' ')].filter(Boolean).join(' ')); }

const VIDE = new Set(['de', 'la', 'le', 'les', 'des', 'du', 'un', 'une', 'et', 'en', 'sur', 'pour', 'a', 'd', 'l', 'quel', 'quelle', 'est', 'comment', 'dans', 'au', 'aux']);
/** Tous les mots doivent se trouver dans la fiche ; ceux du titre pèsent davantage. */
export function filtrerFiches<T extends Fiche>(q: string, fiches: T[], max = 40): T[] {
  const ms = norm(q).split(/[^a-z0-9/]+/).filter((m) => m && !VIDE.has(m)).map((m) => (m.length > 4 ? m.replace(/(es|s|x)$/, '') : m));
  if (!ms.length) return [];
  return fiches.map((f) => {
    const t = norm(f.titre);
    let s = 0;
    for (const m of ms) { if (!f.cherche.includes(m)) return { f, s: 0 }; s += t.includes(m) ? 3 : 1; if (new RegExp(`(^|[^a-z0-9])${m.replace(/\W/g, '\\$&')}`).test(t)) s += 1; }
    return { f, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, max).map((x) => x.f);
}
export const ACTES_HUISSIER = LETTRES.filter((l) => l.groupe === HUISSIER);
/** Nombre d'éléments affichés dans une rubrique ; les actes de l'huissier paraissent aussi dans Recouvrement. */
export const compte = (c: Cat) => FICHES_BIB.filter((f) => f.cat === c).length + (c === 'recouv' ? ACTES_HUISSIER.length : 0);

/** Clé de tri du plus ancien au plus récent : date écrite dans le titre ou la référence, sinon mois, sinon année et numéro. Sans date : à la fin. */
export function cleDate(d: { titre: string; ref?: string; an?: number; mois?: string }): string {
  if (!d.an) return '9999';
  const j = [...`${d.ref ?? ''} ${d.titre}`.matchAll(/(\d\d)\/(\d\d)\/(\d{4})/g)].find((m) => Number(m[3]) === d.an);
  const n = /n° (?:01\/)?(\d+)/.exec(d.ref ?? '')?.[1];
  // Un communiqué annonce souvent une échéance d'un autre mois : son mois de publication passe avant.
  return d.mois ? `${d.mois}-00` : j ? `${d.an}-${j[2]}-${j[1]}` : n ? `${d.an}-00-${n.padStart(5, '0')}` : `${d.an}`;
}
export const parDate = (a: Parameters<typeof cleDate>[0], b: Parameters<typeof cleDate>[0]) => cleDate(a).localeCompare(cleDate(b));
