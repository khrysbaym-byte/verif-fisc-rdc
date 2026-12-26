// Questions d'examen lues dans un document de l'examinateur (Word, Excel, CSV, texte, PDF). Aucun accès réseau, stockage ni écran ici.
// Règle : une bonne réponse absente ou douteuse n'est jamais devinée ; la question est rendue « à compléter ».
import { nouvelId, type QuestionExamen, type TypeQE } from './examen';
import { grouper, lireNombre } from './num';
import { norm } from '../knowledge/recherche';

/** Une ligne de document. `m` : mise en forme de chaque caractère (GRAS, SOULIGNE, SURLIGNE, COULEUR). */
export interface LigneDoc { t: string; m?: number[] }
export const GRAS = 1, SOULIGNE = 2, SURLIGNE = 4, COULEUR = 8;
export interface QuestionLue { q: QuestionExamen; manque: string[]; avis: string[]; pointsLus: boolean; tempsLu: boolean; doublon: boolean }
export interface ResultatLecture { questions: QuestionLue[]; nonLues: string[]; avertissements: string[] }
export const MAX_QUESTIONS = 300;

interface Choix { l: string; t: string; ok: boolean; m: number; puce: boolean }
interface Brut {
  num: number | null; enonce: string; choix: Choix[]; reponses: string[]; correction: string; vf: boolean;
  points?: number; secondes?: number; tolerance?: number; type?: TypeQE; avis: string[];
}
const brut = (num: number | null, enonce: string): Brut => ({ num, enonce, choix: [], reponses: [], correction: '', vf: false, avis: [] });
const plat = (s: string) => norm(s).replace(/[^a-z0-9%]+/g, ' ').trim();
const COCHE = /[✓✔☑☒🗹✅]/u, CASE = /^\s*(?:[☐□❏❑▢○◯⬜]|\[\s?\]|\(\s\))\s*/u, COCHEE = /^\s*(?:[✓✔☑☒🗹✅]|\[[xX✓✔]\]|\([xX✓✔]\))\s*/u;

// ---------------------------------------------------------------- morceaux de ligne
function couper(l: LigneDoc, a: number, b = l.t.length): LigneDoc {
  while (a < b && /\s/.test(l.t[a])) a++;
  while (b > a && /\s/.test(l.t[b - 1])) b--;
  return { t: l.t.slice(a, b), m: l.m?.slice(a, b) };
}
/** Mise en forme commune à tous les caractères visibles. */
const marque = (l: LigneDoc): number => { let r = 15, vu = false; for (let i = 0; i < l.t.length; i++) if (/[\p{L}\p{N}]/u.test(l.t[i])) { r &= l.m?.[i] ?? 0; vu = true; } return vu ? r : 0; };

/** Plusieurs choix sur une même ligne (« … ? A. 16 %  B. 18 % ») : une ligne par choix. */
function separer(l: LigneDoc): LigneDoc[] {
  const vf = /^(.*?)((?:[☐□☑☒✓✔○]|\[[ xX]?\])?\s*)\bvrai\b\s*(?:\/|ou|-|\s)\s*((?:[☐□☑☒✓✔○]|\[[ xX]?\])?\s*)faux\s*\W*$/iu.exec(l.t);
  if (vf && (!vf[1].trim() || (vf[2].trim() && vf[3].trim()))) {
    const f = l.t.toLowerCase().lastIndexOf('faux'), v = l.t.toLowerCase().lastIndexOf('vrai');
    const coche = (s: string) => (COCHE.test(s) || /\[[xX]\]/.test(s) ? '✔ ' : '');
    const mk = (c: string, i: number): LigneDoc => ({ t: c + l.t.slice(i, i + 4), m: l.m && [...Array(c.length).fill(0), ...l.m.slice(i, i + 4)] });
    const tete = couper(l, 0, vf[1].length);
    return [...(tete.t ? [tete] : []), mk(coche(vf[2]), v), mk(coche(vf[3]), f)];
  }
  const re = /(^|[\s(*✔✓])([A-Ha-h])\s?[.)\]:]\s*(?=\S)/gu, pos: number[] = [];
  let maj: boolean | null = null, m: RegExpExecArray | null;
  while ((m = re.exec(l.t))) {
    const c = m[2], code = c.toLowerCase().charCodeAt(0) - 97;
    if (code !== pos.length || (maj !== null && (c < 'a') !== maj)) continue;
    maj = c < 'a'; pos.push(m.index + (/\s/.test(m[1]) ? 1 : 0));
  }
  if (pos.length < 2) {
    // Suite de choix commencés plus haut : « C. 20 %   D. 5 % »
    const s = /^\s*\*?([B-Hb-h])\s?[.)]\s*\S/.exec(l.t);
    if (!s) return [l];
    const p = [0]; let k = s[1].toLowerCase().charCodeAt(0) + 1;
    const r2 = /\s\*?([A-Ha-h])\s?[.)]\s*(?=\S)/g; let x: RegExpExecArray | null;
    while ((x = r2.exec(l.t))) if (x[1].toLowerCase().charCodeAt(0) === k) { p.push(x.index + 1); k++; }
    return p.map((a, i) => couper(l, a, p[i + 1]));
  }
  const out = pos.map((a, i) => couper(l, a, pos[i + 1]));
  const tete = couper(l, 0, pos[0]);
  return tete.t ? [tete, ...out] : out;
}

// ---------------------------------------------------------------- lignes reconnues
const R_QUESTION = /^(?:question\s*(?:n\s*[°ºo]\s*)?|q\s?)(\d{1,3})\b\s*[.:)\-–—]*\s*/i;
const R_NUM = /^(\d{1,3})\s*(?:[.)](?!\d)|°(?=\s)|\s[-–—](?=\s)|-(?=\s))\s*[-–—]?\s*/;
const R_LETTRE = /^[([]?([A-Ha-h])\s?(?:[.)\]:]|\s[-–—](?=\s)|[-–—](?=\s))\s*/;
const R_PUCE = /^(?:[-–—•●▪◦‣➢➤·\uf0a7\uf0b7\uf0d8]|o(?=\s{2,}|\t))\s*/u;
const NB = '\\d+(?:[.,]\\d+)?';
const R_REPONSE = /^(?:(?:la|les)\s+)?(?:bonnes?\s+)?(?:r[ée]ponses?|r[ée]p|solution|corrig[ée])(?:\s+(?:correctes?|exactes?|attendues?|justes?|bonnes?))?\.?\s*[:=]\s*/i;
const R_REP_COURTE = /^(?:bonne\s+)?r[ée]ponse\s+([A-H]|vrai|faux)\s*\.?$/i, R_REP_R = /^R\s?[:=]\s*/;
const R_EXPL = /^(?:explications?|justifications?|commentaires?|motivations?|motifs?|r[ée]f[ée]rences?|base l[ée]gale|correction)\s*[:=]\s*/i;
const R_POINTS = new RegExp(`^(?:points?|pts?|bar[èe]me|note)\\s*[:=]\\s*(${NB})\\s*(?:points?|pts?)?\\s*$`, 'i');
const R_PTS_FIN = new RegExp(`\\s*[(\\[]\\s*(?:sur\\s+|\\/\\s*)?(${NB})\\s*(?:points?|pts?)\\s*[)\\]]\\s*[.:]?\\s*`, 'i');
const R_TEMPS = /^(?:temps|dur[ée]e|chrono)\s*(?:accord[ée]e?)?\s*[:=]\s*(.+)$/i, R_TOL = new RegExp(`^(?:tol[ée]rance|[ée]cart accept[ée])\\s*[:=]\\s*(?:±|\\+\\/-)?\\s*(${NB})`, 'i');
const R_TITRE_CORRIGE = /^(?:(?:les\s+)?(?:bonnes\s+)?r[ée]ponses|corrig[ée]s?|solutions?|cl[ée]s? de correction|grille de correction)(?:\s+(?:correctes|exactes|justes|type|des?|du|aux?)\b.*)?\s*:?\s*$/i;
const R_SECTION = /^(?:(?:partie|section|chapitre|exercice|th[èe]me|s[ée]rie)\s+[\dIVXA-H]+\b|[IVX]{1,4}\s?[.)\-–](?=\s)|(?:premi[èe]re|deuxi[èe]me|troisi[èe]me|quatri[èe]me)\s+partie)/;
const R_PAGE = /^(?:page\s*)?\d{1,3}\s*(?:\/|sur)\s*\d{1,3}$|^page\s*\d{1,3}$/i;

/** « 1 min 30 », « 90 s », « 1:30 » → secondes. `sur` = faux quand l'unité manque. */
export function lireTemps(s: string): { s: number; sur: boolean } | null {
  const t = norm(s).trim().replace(/\.$/, '');
  let m = /^(\d{1,3})\s*:\s*(\d{2})$/.exec(t); if (m) return { s: +m[1] * 60 + +m[2], sur: true };
  m = /^(\d{1,3}(?:[.,]\d+)?)\s*(?:min(?:utes?)?|mn|m)\s*(?:(\d{1,2})\s*(?:s|sec(?:ondes?)?)?)?$/.exec(t); if (m) return { s: Math.round(Number(m[1].replace(',', '.')) * 60) + Number(m[2] ?? 0), sur: true };
  m = /^(\d{1,4})\s*(?:s|sec(?:ondes?)?)$/.exec(t); if (m) return { s: +m[1], sur: true };
  m = /^(\d{1,4})$/.exec(t); if (m) return { s: +m[1], sur: false };
  return null;
}
function poserTemps(b: Brut, v: string, secondesSures = false) {
  const r = lireTemps(v);
  if (!r || r.s < 10 || r.s > 36_000) b.avis.push(`Temps « ${v.trim()} » non compris : le temps commun est utilisé.`);
  else { b.secondes = r.s; if (!r.sur && !secondesSures) b.avis.push(`Temps « ${v.trim()} » lu en secondes : vérifiez.`); }
}

/** « 160 000 FC », « 16 % », « 1 000 000 × 16 % = 160 000 FC » → nombre, unité et détail. */
export function lireValeur(s: string): { n: number; unite: string; detail: string } | null {
  let t = s.trim().replace(/[.;]$/, ''), detail = '';
  const eg = t.lastIndexOf('=');
  if (eg >= 0) { if (eg > 0) detail = t; t = t.slice(eg + 1).trim(); }
  const m = /^([+\-−–(]?\s?\d[\d\s.,'’\u00a0\u202f]*\)?)\s*(%|[\p{L}$€]+(?:\s+[\p{L}]+)?)?\s*(\(.*\))?$/u.exec(t);
  if (!m) return null;
  const u = m[2] ?? '', n = lireNombre(m[1], u === '%' ? 'taux' : undefined);
  if (!Number.isFinite(n)) return null;
  return { n, unite: /^(%|fc|cdf|usd|\$|francs?( congolais)?)$/i.test(u) ? '' : u, detail: detail || (m[3] ? s.trim() : '') };
}

// ---------------------------------------------------------------- corrigé « 1-B, 2-C »
const R_CLE = /(\d{1,3})\s*[-–.:)=→]*\s*(vrai|faux|[A-H])(?![\p{L}\p{N}])/giu;
function cles(t: string): [number, string][] | null {
  const l = [...t.matchAll(R_CLE)];
  return l.length && !t.replace(R_CLE, '').replace(/[\s,;|/.\-–()]+/g, '') ? l.map((m) => [Number(m[1]), m[2]]) : null;
}

// ---------------------------------------------------------------- texte
export function depuisTexte(entree: (string | LigneDoc)[], o: { paragraphes?: boolean } = {}): ResultatLecture {
  const nonLues: string[] = [], avert: string[] = [];
  const lignes = entree.map((x): LigneDoc => (typeof x === 'string' ? { t: x } : x)).flatMap((l) => {
    const c = couper({ t: l.t.replace(/[\u200b-\u200d\ufeff\u00ad]/g, ' '), m: l.m }, 0);
    if (!c.t || cles(c.t) || R_REPONSE.test(c.t) || R_REP_COURTE.test(c.t)) return [c];
    // « D. 20 %   Réponse : B » : la réponse passe à la ligne, seulement si elle est une lettre, vrai/faux ou un nombre.
    const r = /^(.+?\S)\s*[([]?\s*\b((?:bonne\s+)?r[ée]p(?:onse)?(?:\s+(?:correcte|attendue|exacte|juste))?\s*[:=]\s*(?:[A-H]|vrai|faux|[\d][\d\s.,]*(?:%|FC|CDF|USD)?))\s*[)\]]?\s*\.?$/i.exec(c.t);
    if (r) { const i = c.t.lastIndexOf(r[2]); return [...separer(couper({ t: c.t.slice(0, i).replace(/[([]\s*$/, ''), m: c.m }, 0)), { t: r[2] }]; }
    return separer(c);
  });
  const suivante = (i: number) => { for (let k = i + 1; k < lignes.length; k++) if (lignes[k].t) return lignes[k].t; return ''; };
  const nEx = lignes.filter((l) => R_QUESTION.test(l.t)).length, nNum = lignes.filter((l) => R_NUM.test(l.t)).length;
  const explicite = nEx > 0 && lignes.findIndex((l) => R_QUESTION.test(l.t)) <= (lignes.findIndex((l) => R_NUM.test(l.t)) + 1 || Infinity) - 1, numerote = explicite || nEx + nNum > 0;

  const qs: Brut[] = [];
  let q: Brut | null = null, etat: 'enonce' | 'choix' | 'reponse' | 'attente' | 'correction' | 'corrige' | 'hors' = 'hors', dernier = 0, vide = true;
  const rep: [number, string][] = [];
  const ouvrir = (n: number | null, t: LigneDoc) => { q = brut(n, ''); qs.push(q); etat = 'enonce'; if (n) dernier = n; ajouterEnonce(t.t); };
  const joindre = (a: string, b: string) => (!a ? b : a + (o.paragraphes || /[.:;?!]$/.test(a) || R_PUCE.test(b) ? '\n' : ' ') + b);
  const ajouterEnonce = (t: string) => {
    const p = R_PTS_FIN.exec(t);
    if (p && q!.points === undefined) { q!.points = lireNombre(p[1]); t = (t.slice(0, p.index) + ' ' + t.slice(p.index + p[0].length)).trim(); }
    if (/\bvrai\s*(?:\/|ou)\s*faux\b/i.test(t)) q!.vf = true;
    t = t.replace(/\s*\(\s*vrai\s*(?:\/|ou)\s*faux\s*\)\s*\??\s*$/i, '').trim();
    if (t) q!.enonce = joindre(q!.enonce, t);
  };
  const complete = (b: Brut | null) => !!b && (b.choix.length > 0 || b.reponses.length > 0 || !!b.correction);

  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i], t = l.t, avantVide = vide;
    if (!t) { vide = true; continue; }
    vide = false;
    if (R_PAGE.test(t)) { nonLues.push(t); continue; }

    // Corrigé en fin de document
    if (qs.length) {
      const k = cles(t.replace(R_REPONSE, '').replace(/^(?:r[ée]ponses|corrig[ée]s?)\s*:?\s*/i, ''));
      if (k && (k.length >= 2 || etat === 'corrige')) { rep.push(...k); etat = 'corrige'; continue; }
      if (R_TITRE_CORRIGE.test(t) && /^\s*(?:question\s*|q\s?)?\d{1,3}\s*[-–.:)=→\s]/i.test(suivante(i)) && !(explicite && etat !== 'corrige' && q && !complete(q))) {
        const s = suivante(i), n = Number(/\d+/.exec(s)![0]);
        if (cles(s) || qs.some((x) => x.num === n)) { etat = 'corrige'; continue; }
      }
      if (etat === 'corrige') {
        const m = R_QUESTION.exec(t) ?? /^(\d{1,3})\s*[-–.:)=→]+\s*/.exec(t);
        if (m && t.length > m[0].length) rep.push([Number(m[1]), t.slice(m[0].length).replace(R_REPONSE, '')]);
        else nonLues.push(t);
        continue;
      }
    }

    // Début de question
    const e = R_QUESTION.exec(t), n = !explicite && !e ? R_NUM.exec(t) : null;
    if (e) { ouvrir(Number(e[1]), couper(l, e[0].length)); continue; }
    if (n) {
      const v = Number(n[1]);
      if (!q || etat === 'hors' || (v > dernier && v <= dernier + 5) || (v === 1 && complete(q))) { ouvrir(v, couper(l, n[0].length)); continue; }
    }
    if (R_SECTION.test(t) && (!q || complete(q) || etat === 'hors' || avantVide)) { nonLues.push(t); etat = 'hors'; if (numerote) continue; q = null; continue; }

    // Rubriques d'une question
    if (q && etat !== 'hors') {
      const c: Brut = q;
      let m: RegExpExecArray | null;
      if ((m = R_REP_COURTE.exec(t))) { c.reponses.push(m[1]); etat = 'reponse'; continue; }
      if ((m = R_REPONSE.exec(t) ?? R_REP_R.exec(t))) {
        const v = t.slice(m[0].length).trim();
        if (!v || /^[.…_\s]+$/.test(v)) etat = v ? 'reponse' : 'attente'; else { c.reponses.push(v); etat = 'reponse'; }
        continue;
      }
      if ((m = R_EXPL.exec(t))) { c.correction = joindre(c.correction, t.slice(m[0].length)); etat = 'correction'; continue; }
      if ((m = R_POINTS.exec(t))) { c.points = lireNombre(m[1]); continue; }
      if ((m = R_TEMPS.exec(t)) && /\d/.test(m[1]) && lireTemps(m[1])) { poserTemps(c, m[1]); continue; }
      if ((m = R_TOL.exec(t))) { c.tolerance = lireNombre(m[1]); continue; }
      if (etat === 'attente') { if (!(R_LETTRE.test(t) && !c.choix.length)) { c.reponses.push(t); etat = 'reponse'; continue; } etat = 'enonce'; }

      const ch = lireChoix(l, c, explicite);
      if (ch) { c.choix.push(ch); etat = 'choix'; continue; }
      if (!numerote && nouvelleSansNumero(c, t, suivante(i), avantVide)) { ouvrir(null, l); continue; }
      if (/^[._…\s]+$/.test(t)) continue; // lignes de pointillés à remplir
      if (etat === 'enonce') ajouterEnonce(t);
      else if (etat === 'choix') { const d = c.choix[c.choix.length - 1]; d.t += ' ' + t; }
      else if (etat === 'reponse' && c.reponses.length) c.reponses[c.reponses.length - 1] += ' ' + t;
      else c.correction = joindre(c.correction, t);
      continue;
    }
    if (!numerote) { ouvrir(null, l); continue; }
    nonLues.push(t);
  }

  // Le corrigé rejoint sa question. Numéros en double (plusieurs séries) : on ne devine pas.
  const parNum = new Map<number, Brut[]>(); let rang = 0;
  for (const b of qs) { rang++; const n = b.num ?? rang; parNum.set(n, [...(parNum.get(n) ?? []), b]); }
  const nbCle = new Map<number, number>(); for (const [n] of rep) nbCle.set(n, (nbCle.get(n) ?? 0) + 1);
  for (const [n, v] of rep) {
    const c = parNum.get(n) ?? [];
    if (c.length === 1) { if (!c[0].reponses.some((x) => plat(x) === plat(v))) c[0].reponses.push(v); }
    else if (!c.length) nonLues.push(`Corrigé, n° ${n} : ${v}`);
    else for (const b of c) if (!b.avis.some((a) => a.startsWith('Le corrigé'))) b.avis.push(`Le corrigé contient une réponse pour le n° ${n}, mais ${c.length} questions portent ce numéro : à attribuer vous-même.`);
  }
  const gardees = qs.filter((b) => {
    if (!b.enonce && !complete(b)) return false;
    if (!numerote && !complete(b) && !b.vf && !/\?/.test(b.enonce)) { nonLues.push(b.enonce); return false; }
    return true;
  });
  return rendre(gardees, nonLues, avert);
}

function lireChoix(l: LigneDoc, q: Brut, explicite: boolean): Choix | null {
  let s = l, ok = false, caseVue = false;
  const enlever = (n: number) => { s = couper(s, n); };
  let m = COCHEE.exec(s.t);
  if (m) { ok = true; caseVue = true; enlever(m[0].length); } else if ((m = CASE.exec(s.t))) { caseVue = true; enlever(m[0].length); }
  const etoile = /^(?:\*\*?|→|=>)\s*/.exec(s.t); let puceEtoile = false;
  if (etoile) { ok = true; enlever(etoile[0].length); puceEtoile = true; }
  const fin = (): Choix['ok'] => {
    const f = /\s*(?:\*+|[✓✔☑✅]|\((?:la\s+)?(?:bonne(?:\s+r[ée]ponse)?|r[ée]ponse(?:\s+(?:correcte|juste|exacte))?|correcte?|juste|exacte?|x)\)|\[x\])\s*$/iu.exec(s.t);
    if (f && f.index > 0) { s = couper(s, 0, f.index); return true; }
    return ok;
  };
  const attendue = String.fromCharCode(65 + q.choix.length);
  const mk = (lettre: string, puce: boolean): Choix | null => { const o = fin(); if (/^\*+\s*/.test(s.t)) s = couper(s, /^\*+\s*/.exec(s.t)![0].length); return s.t ? { l: lettre, t: s.t.replace(/\s*;$/, ''), ok: o, m: marque(s), puce } : null; };
  if ((m = R_LETTRE.exec(s.t))) {
    const c = m[1].toUpperCase();
    if (c === attendue && !(q.choix.length && q.choix[0].puce)) { enlever(m[0].length); if (!ok && /^\*+/.test(s.t)) ok = true; return mk(c, false); }
    return null;
  }
  if (explicite && (m = R_NUM.exec(s.t)) && Number(m[1]) === q.choix.length + 1) { enlever(m[0].length); return mk(m[1], false); }
  if (/^(?:vrai|faux)\W*$/i.test(s.t) && q.choix.length < 2) return mk(attendue, false);
  if (q.choix.length && !q.choix[0].puce) return null;
  if ((m = R_PUCE.exec(s.t)) && s.t.length > m[0].length) { enlever(m[0].length); return mk(attendue, true); }
  if (caseVue || (puceEtoile && etoile![0].startsWith('*'))) return mk(attendue, true);
  return null;
}
function nouvelleSansNumero(q: Brut, t: string, apres: string, avantVide: boolean): boolean {
  const choixApres = /^[*✔]?\s*[([]?[Aa]\s?[.)\]:]/.test(apres) || (R_PUCE.test(apres) || CASE.test(apres) || COCHEE.test(apres) || /^vrai\b/i.test(apres));
  if (q.choix.length || q.reponses.length || q.correction) return avantVide || /[?:]$/.test(t) || choixApres;
  return (avantVide && /[?.]$/.test(q.enonce)) || (/\?$/.test(q.enonce) && /\?$/.test(t));
}

// ---------------------------------------------------------------- tableau (Excel, CSV, tableau Word)
export type Cellule = string | number | boolean | Date | null | undefined;
type Col = 'enonce' | 'bonne' | 'points' | 'temps' | 'correction' | 'type' | 'tolerance';
function colonnes(r: Cellule[]): { c: Partial<Record<Col, number>>; choix: { i: number; l: string }[]; secondes: boolean } | null {
  const c: Partial<Record<Col, number>> = {}, choix: { i: number; l: string }[] = []; let secondes = false;
  r.forEach((x, i) => {
    const h = plat(String(x ?? '')); let m: RegExpExecArray | null;
    if (!h) return;
    if ((m = /^(?:choix|option|proposition|reponse)?\s*([a-h]|[1-8])$/.exec(h))) { choix.push({ i, l: m[1].toUpperCase() }); return; }
    const k: Col | null = /^(enonce|question|questions|intitule|enonce de la question|intitule de la question|texte)$/.test(h) ? 'enonce' : /^(bonnes? reponses?|reponses?|reponses? (correctes?|attendues?|justes?|exactes?)|solutions?|corriges?)$/.test(h) ? 'bonne'
      : /^(points?|pts|bareme|note)$/.test(h) ? 'points' : /^(temps|duree|chrono)\b/.test(h) ? 'temps' : /^(explications?|justifications?|corrections?|commentaires?|references?|base legale)\b/.test(h) ? 'correction' : h === 'type' || h === 'type de question' ? 'type' : /^(tolerance|ecart)/.test(h) ? 'tolerance' : null;
    if (k && c[k] === undefined) { c[k] = i; if (k === 'temps') secondes = /\b(s|sec|secondes?)\b/.test(h); }
  });
  return c.enonce !== undefined && (c.bonne !== undefined || choix.length >= 2) ? { c, choix, secondes } : null;
}
function texteCellule(x: Cellule): string {
  if (x === null || x === undefined) return '';
  if (x instanceof Date) return x.toLocaleDateString('fr-FR', { timeZone: 'UTC' });
  return typeof x === 'number' ? grouper(Math.round(x * 1e10) / 1e10) : typeof x === 'boolean' ? (x ? 'Vrai' : 'Faux') : x.trim();
}
/** Une question par ligne, sous une ligne d'en-tête. `null` : aucun en-tête reconnu. */
export function depuisTableau(lignes: Cellule[][]): ResultatLecture | null {
  let h = -1, col: ReturnType<typeof colonnes> = null;
  for (let i = 0; i < Math.min(15, lignes.length) && !col; i++) { col = colonnes(lignes[i]); h = i; }
  if (!col) return null;
  const { c, choix, secondes } = col, nonLues: string[] = [], qs: Brut[] = [];
  for (const r of lignes.slice(0, h)) { const t = r.map(texteCellule).filter(Boolean).join(' '); if (t) nonLues.push(t); }
  for (const r of lignes.slice(h + 1)) {
    const v = (k: Col) => (c[k] === undefined ? '' : texteCellule(r[c[k]!]));
    const plein = r.map(texteCellule).filter(Boolean);
    if (!plein.length) continue;
    if (!v('enonce')) { nonLues.push(plein.join(' | ')); continue; }
    const b = brut(null, v('enonce'));
    for (const x of choix) {
      const t = texteCellule(r[x.i]); if (!t) continue;
      if (typeof r[x.i] === 'number' && (r[x.i] as number) > 0 && (r[x.i] as number) < 1) b.avis.push(`Choix ${x.l} : Excel transmet « ${t} ». S’il s’agit d’un pourcentage, écrivez-le (« ${texteCellule((r[x.i] as number) * 100)} % »).`);
      b.choix.push({ l: x.l, t, ok: false, m: 0, puce: false });
    }
    const brute = c.bonne === undefined ? null : r[c.bonne];
    if (v('bonne')) b.reponses.push(v('bonne'));
    if (!b.choix.length && typeof brute === 'number' && brute > 0 && brute < 1) b.avis.push(`Réponse : Excel transmet « ${v('bonne')} ». S’il s’agit d’un pourcentage, écrivez ${texteCellule(brute * 100)}.`);
    b.correction = v('correction');
    if (v('points')) { const n = lireNombre(v('points')); if (n > 0) b.points = n; else b.avis.push(`Points « ${v('points')} » non compris.`); }
    if (v('temps')) poserTemps(b, v('temps').replace(/\s/g, ' '), secondes);
    if (v('tolerance')) { const n = lireNombre(v('tolerance')); if (n >= 0) b.tolerance = n; }
    const ty = plat(v('type'));
    if (ty) { b.type = /^(qcm|choix)/.test(ty) ? 'qcm' : /vrai/.test(ty) ? 'vraifaux' : /^(calcul|nombre)/.test(ty) ? 'calcul' : /^(libre|ouverte|reponse libre|redaction|question ouverte)/.test(ty) ? 'libre' : undefined; if (!b.type) b.avis.push(`Type « ${v('type')} » inconnu : type déduit de la réponse.`); }
    qs.push(b);
  }
  return rendre(qs, nonLues, []);
}

// ---------------------------------------------------------------- question finale
const MULTI = /^[A-H](?:\s*(?:,|;|et|\/|\+|&)\s*[A-H])+\s*\.?$/i;
/** Indice du choix visé par une réponse écrite, ou le motif du doute. */
function viser(ch: Choix[], v: string): { i: number; reste: string } | { doute: string } {
  const p = plat(v), t = v.trim(), exact = ch.map((c, i) => (plat(c.t) === p ? i : -1)).filter((i) => i >= 0);
  const lettre = /^[([]?([A-H]|\d)[)\].]?$/i.exec(t), parLettre = lettre ? ch.findIndex((c) => c.l === lettre[1].toUpperCase()) : -1;
  if (exact.length === 1 && (parLettre < 0 || parLettre === exact[0])) return { i: exact[0], reste: '' };
  if (exact.length && parLettre >= 0) return { doute: `La réponse « ${t} » peut désigner deux choix.` };
  if (parLettre >= 0) return { i: parLettre, reste: '' };
  if (MULTI.test(t)) return { doute: `Plusieurs bonnes réponses (« ${t} ») : gardez-en une seule ou transformez la question.` };
  const m = /^[([]?([A-H])(?:\s?[.)\]:,;]|\s[-–—]|[-–—]|\s(?=[(\p{Lu}]|car\b|parce\b))\s*(.+)$/iu.exec(t);
  if (m) {
    const i = ch.findIndex((c) => c.l === m[1].toUpperCase()), autre = ch.findIndex((c) => plat(c.t) === plat(m[2]));
    if (i >= 0 && autre >= 0 && autre !== i) return { doute: `La réponse « ${t} » se contredit : la lettre et le texte désignent deux choix différents.` };
    if (i >= 0) return { i, reste: autre === i ? '' : m[2] };
  }
  return { doute: `La réponse « ${t.slice(0, 80)} » ne correspond à aucun choix.` };
}

function rendre(bruts: Brut[], nonLues: string[], avertissements: string[]): ResultatLecture {
  if (bruts.length > MAX_QUESTIONS) avertissements.push(`Le document contient ${bruts.length} questions : seules les ${MAX_QUESTIONS} premières sont lues.`);
  const vus = new Set<string>();
  const questions = bruts.slice(0, MAX_QUESTIONS).map((b): QuestionLue => {
    const manque: string[] = [], avis = [...b.avis];
    let { choix } = b, enonce = b.enonce.trim(), type: TypeQE, bonne: number | undefined, reponse: number | undefined, correction = b.correction.trim();
    // Liste à puces de données suivie d'une réponse en nombre : ce ne sont pas des choix.
    if (choix.length && choix.every((c) => c.puce && !c.ok) && b.reponses.length === 1 && lireValeur(b.reponses[0]) && 'doute' in viser(choix, b.reponses[0]) && b.type !== 'qcm') { enonce += '\n' + choix.map((c) => '- ' + c.t).join('\n'); choix = []; }
    if (choix.length > 1 && choix.every((c) => c.ok)) choix = choix.map((c) => ({ ...c, ok: false })); // « * » simple puce
    const estVF = choix.length === 2 && plat(choix[0].t) === 'vrai' && plat(choix[1].t) === 'faux' ? 0 : choix.length === 2 && plat(choix[0].t) === 'faux' && plat(choix[1].t) === 'vrai' ? 1 : -1;
    const v0 = b.reponses[0] ?? '', m0 = /^(vrai|faux|v|f)\b\s*[.,;:)–-]*\s*(.*)$/i.exec(v0);
    const vfRep = m0 && (m0[1].length > 1 || !m0[2]) ? m0 : null;

    if (choix.length ? estVF >= 0 : b.type === 'vraifaux' || ((b.vf || vfRep) && b.type !== 'libre' && b.type !== 'qcm')) {
      type = 'vraifaux';
      if (vfRep && vfRep[1].length === 1 && !choix.length && !b.vf && !b.type) avis.push(`Réponse « ${v0} » lue comme ${/^v/i.test(v0) ? 'Vrai' : 'Faux'} : vérifiez.`);
      const lus = new Set<number>();
      for (const r of b.reponses) {
        const m = /^(vrai|faux|v|f)\b\s*[.,;:)–-]*\s*(.*)$/i.exec(r);
        if (m) { lus.add(/^v/i.test(m[1]) ? 0 : 1); if (m[2]) correction = [correction, m[2]].filter(Boolean).join('\n'); }
        else if (choix.length) { const x = viser(choix, r); if ('i' in x) lus.add(estVF ? 1 - x.i : x.i); else manque.push(x.doute); } else manque.push(`La réponse « ${r.slice(0, 80)} » n’est ni vrai ni faux.`);
      }
      const s = signes(choix); if (s.doute) manque.push(s.doute); else if (s.i !== undefined) lus.add(estVF ? 1 - s.i : s.i);
      if (lus.size === 1 && !manque.length) bonne = [...lus][0];
      else if (!manque.length) manque.push(lus.size ? 'Le document donne deux réponses différentes.' : 'Bonne réponse absente du document : cochez-la.');
      choix = [{ l: 'A', t: 'Vrai' }, { l: 'B', t: 'Faux' }] as Choix[];
    } else if (choix.length || b.type === 'qcm') {
      type = 'qcm';
      const lus = new Set<number>();
      for (const r of b.reponses) { const x = viser(choix, r); if ('i' in x) { lus.add(x.i); if (x.reste) correction = [correction, x.reste].filter(Boolean).join('\n'); } else manque.push(x.doute); }
      const s = signes(choix); if (s.doute) manque.push(s.doute); else if (s.i !== undefined) lus.add(s.i);
      if (lus.size === 1 && !manque.length) bonne = [...lus][0];
      else if (!manque.length) manque.push(lus.size ? 'Le document donne deux réponses différentes.' : 'Bonne réponse absente du document : cochez-la.');
      if (choix.length < 2) manque.push('Il faut au moins deux choix.');
      else if (new Set(choix.map((c) => c.t.trim().toLowerCase())).size < choix.length) manque.push('Deux choix sont identiques.');
    } else {
      const lues = b.reponses.map(lireValeur);
      if (b.type === 'calcul' || (b.type !== 'libre' && b.reponses.length > 0 && lues.every(Boolean))) {
        type = 'calcul';
        const v = new Set(lues.map((x) => x?.n));
        if (v.size === 1 && lues[0]) { reponse = lues[0].n; if (lues[0].unite) avis.push(`Réponse en « ${lues[0].unite} » : le participant ne tape que le nombre. Précisez l’unité dans l’énoncé.`); if (lues[0].detail) correction = [correction, lues[0].detail].filter(Boolean).join('\n'); }
        else manque.push(v.size > 1 ? 'Le document donne deux réponses différentes.' : 'Réponse attendue absente ou illisible : écrivez-la.');
      } else { type = 'libre'; if (b.reponses.length) correction = ['Réponse attendue : ' + b.reponses.join('\n'), correction].filter(Boolean).join('\n'); }
    }
    if (!enonce) manque.unshift('Énoncé absent.');
    const cle = plat(enonce) + '|' + choix.map((c) => plat(c.t)).join('|'), doublon = vus.has(cle); vus.add(cle);
    const pointsLus = !!b.points && b.points > 0 && b.points <= 100;
    if (b.points !== undefined && !pointsLus) avis.push('Points hors limites (0 à 100) : les points communs sont utilisés.');
    return {
      q: {
        id: nouvelId(), type, enonce, points: pointsLus ? b.points! : 1, secondes: b.secondes ?? (type === 'libre' ? 300 : 90), origine: 'propre',
        ...(type === 'qcm' || type === 'vraifaux' ? { choix: choix.map((c) => c.t.trim()), bonne } : {}),
        ...(type === 'calcul' ? { reponse, tolerance: b.tolerance ?? (Math.abs(reponse ?? 0) >= 1000 ? 1 : 0.01) } : {}), ...(correction ? { correction } : {}),
      }, manque, avis, pointsLus, tempsLu: b.secondes !== undefined, doublon,
    };
  });
  return { questions, nonLues, avertissements };
}
/** Choix désigné par une coche, un astérisque ou une mise en forme que lui seul porte. */
function signes(ch: Choix[]): { i?: number; doute?: string } {
  const ok = ch.map((c, i) => (c.ok ? i : -1)).filter((i) => i >= 0);
  if (ok.length > 1) return { doute: 'Plusieurs choix sont cochés comme bons : gardez-en un seul.' };
  const vus = new Set(ok);
  let plusieurs = false;
  for (const f of [GRAS, SOULIGNE, SURLIGNE, COULEUR]) { const l = ch.map((c, i) => (c.m & f ? i : -1)).filter((i) => i >= 0); if (l.length === 1) vus.add(l[0]); else if (l.length && l.length < ch.length) plusieurs = true; }
  if (vus.size > 1) return { doute: 'La mise en forme désigne plusieurs choix : cochez le bon.' };
  if (!vus.size && plusieurs) return { doute: 'Plusieurs choix sont mis en évidence : cochez le bon.' };
  return vus.size ? { i: [...vus][0] } : {};
}

/** Ce qui reste à faire sur une question, après les corrections de l'examinateur. */
export const estPrete = (q: QuestionExamen): boolean => !!q.enonce.trim() && q.points > 0 && q.secondes >= 10 && (q.type === 'libre' || (q.type === 'calcul' ? Number.isFinite(q.reponse)
  : q.bonne !== undefined && q.bonne < (q.choix?.length ?? 0) && (q.choix?.length ?? 0) >= 2 && q.choix!.every((c) => c.trim()) && new Set(q.choix!.map((c) => c.trim().toLowerCase())).size === q.choix!.length));
