// v9.1 – l'Entraînement ne répète plus les questions : toutes les combinaisons de choix sont passées en revue.
import { describe, expect, it } from 'vitest';
import { banqueFixe, definirQuestionsExternes, GABARITS } from './banque';
import { genererCas } from './gabarits';
import { compter, corriger, gabaritsPour, marqueModele, questionDuJour, tirer, type Filtre } from './tirage';
import { intitule, MATIERES, type Matiere, type Niveau, type Question, type Regime, type TypeQ } from './types';
import { enregistrerReponse, PROGRESSION_VIDE } from '../../features/progression';
import { abrege, questionsParId, tirerDossiers } from '../../features/entrainement/Session';

const NIV: (Niveau | undefined)[] = [undefined, 1, 2, 3, 4];
const REG: (Regime | undefined)[] = [undefined, 'permanent', 'avant2026', '2026'];
const TYP: (TypeQ | undefined)[] = [undefined, 'qcm', 'vraifaux', 'calcul', 'cas'];
const MAT = [undefined, ...(Object.keys(MATIERES) as Matiere[])];
const l = <T,>(x: T | undefined) => (x === undefined ? undefined : [x]);
const TOUS: Filtre[] = MAT.flatMap((m) => NIV.flatMap((n) => REG.flatMap((r) => TYP.map((t) => ({ matieres: l(m), niveaux: l(n), regimes: l(r), types: l(t) })))));
const ids = (q: Question[]) => q.map((x) => x.id);
const uniques = (q: Question[]) => new Set(ids(q)).size === q.length;
const convient = (q: Question, f: Filtre) => (!f.matieres || f.matieres.includes(q.matiere)) && (!f.niveaux || f.niveaux.includes(q.niveau)) && (!f.regimes || f.regimes.includes(q.regime)) && (!f.types || f.types.includes(q.type));

describe('v9.1 – aucune répétition, dans aucune combinaison', () => {
  it(`${TOUS.length} combinaisons matière × niveau × régime × type : série de 20 sans doublon et conforme au choix`, () => {
    for (const f of TOUS) {
      const c = compter(f);
      const s = tirer(f, 20, 77);
      const nom = JSON.stringify(f);
      expect(uniques(s), nom).toBe(true);
      expect(s.every((q) => convient(q, f)), nom).toBe(true);
      expect(s.length, nom).toBe(c.modeles ? 20 : Math.min(20, c.fixes));
    }
  });
  it('sans cas générés : le compteur affiché est exactement le nombre de questions posées', () => {
    for (const f of TOUS) {
      const g = { ...f, generes: false };
      const n = compter(g).fixes;
      expect(new Set(ids(tirer(g, 1000, 5))).size, JSON.stringify(f)).toBe(n);
    }
  });
  it('apprentissage (série continue) : s’arrête quand tout est passé, sans doublon', () => {
    for (const f of TOUS.filter((x) => !(x.types?.[0] === 'calcul'))) {
      const c = compter(f);
      if (!c.fixes) continue;
      const vus: string[] = [];
      for (let lot = 0; lot < 60; lot++) {
        const s = tirer(f, 20, lot * 7919, [], { posees: vus, continu: true });
        if (!s.length) break;
        vus.push(...ids(s));
      }
      const fixes = vus.filter((x) => !x.startsWith('g:'));
      expect(new Set(vus).size, JSON.stringify(f)).toBe(vus.length);
      expect(fixes.length, JSON.stringify(f)).toBe(c.fixes);
      expect(tirer(f, 20, 1, [], { posees: vus, continu: true })).toHaveLength(0);
    }
  });
  it('séries successives : tout le choix passe avant qu’une question revienne', () => {
    for (const f of [{ matieres: ['facture'], niveaux: [1] }, { types: ['cas'] }, { matieres: ['tva'] }, { niveaux: [1] }, {}] as Filtre[]) {
      const g = { ...f, generes: false };
      const n = compter(g).fixes;
      let p = PROGRESSION_VIDE();
      const ordre: string[] = [];
      for (let s = 0; ordre.length < n; s++) for (const q of tirer(g, 1, s * 31, p.vues)) { ordre.push(q.id); p = enregistrerReponse(p, q, true); }
      expect(new Set(ordre).size).toBe(n);
      expect(tirer(g, 1, 9, p.vues)[0].id).toBe(ordre[0]); // puis la plus ancienne
    }
  });
  it('calculs : tous les modèles passent avant qu’un modèle revienne, et il revient avec d’autres données', () => {
    for (const f of [{ types: ['calcul'] }, { matieres: ['tva'], types: ['calcul'] }, { matieres: ['is'], niveaux: [4] }] as Filtre[]) {
      const n = compter(f).modeles;
      const m = tirer(f, 200, 3).filter((q) => q.genere);
      for (let i = 0; i + n <= m.length; i += n) expect(new Set(m.slice(i, i + n).map((q) => q.genere!.gabarit)).size).toBe(n);
      expect(new Set(m.map((q) => q.id)).size).toBe(m.length);
    }
  });
  it('calculs, d’une série à l’autre : les modèles les moins récents d’abord', () => {
    let p = PROGRESSION_VIDE();
    const vus: string[] = [];
    for (let s = 0; vus.length < compter({}).modeles; s++) for (const q of tirer({ types: ['calcul'], generes: true }, 2, s, p.vues)) { if (q.genere) vus.push(q.genere.gabarit); p = enregistrerReponse(p, q, true); }
    const n = compter({}).modeles;
    expect(new Set(vus.slice(0, n)).size).toBe(n);
    expect(p.vues).toContain(marqueModele(vus[0]));
  });
  it('dossiers complets : des modèles différents dans la série', () => {
    for (let g = 0; g < 60; g++) {
      const d = tirerDossiers(3, g, {});
      expect(d).toHaveLength(3);
      expect(new Set(d.map((q) => q.genere!.gabarit)).size).toBe(3);
      expect(d.every((q) => q.etapes!.length > 0)).toBe(true);
    }
  });
});

describe('v9.1 – question du jour, défi, duel', () => {
  const jour = (n: number) => new Date(Date.UTC(2026, 11, 25) + n * 86_400_000);
  it('toute la banque passe avant qu’une question du jour revienne', () => {
    const n = banqueFixe().length;
    expect(new Set(Array.from({ length: n }, (_, k) => questionDuJour(jour(k)).id)).size).toBe(n);
    expect(questionDuJour(jour(0)).id).toBe(questionDuJour(new Date(jour(0).getTime() + 3_600_000 * 20)).id);
  });
  it('défi et duel : mêmes questions quels que soient les questions déjà vues et le compte en ligne', () => {
    const a = ids(tirer({}, 10, 42, [], { commune: true }));
    const vues = a.filter((x) => !x.startsWith('g:'));
    expect(ids(tirer({}, 10, 42, vues, { commune: true }))).toEqual(a);
    const q = questionDuJour(jour(0)).id;
    definirQuestionsExternes([{ ...banqueFixe()[0], id: 'ext:1' }]);
    try {
      expect(ids(tirer({}, 10, 42, vues, { commune: true }))).toEqual(a);
      expect(questionDuJour(jour(0)).id).toBe(q);
    } finally { definirQuestionsExternes([]); }
  });
});

describe('v9.1 – chaque question répond correctement', () => {
  const generees = gabaritsPour({}).flatMap(({ g, niveau }) => [1, 2, 3, 4, 5].map((k) => genererCas(g, niveau, k * 1234567)));
  it('toutes les questions : bonne réponse acceptée, mauvaise refusée', () => {
    for (const q of [...banqueFixe(), ...generees]) {
      if (q.choix) {
        expect(q.choix.length, q.id).toBeGreaterThanOrEqual(2);
        q.choix.forEach((_, i) => expect(corriger(q, i), `${q.id} choix ${i}`).toBe(i === q.bonne));
      } else {
        const et = q.etapes ?? [{ reponse: q.reponse!, tolerance: q.tolerance }];
        et.forEach((e, i) => {
          const k = q.etapes ? i : undefined;
          expect(Number.isFinite(e.reponse), q.id).toBe(true);
          expect(corriger(q, String(e.reponse).replace('.', ','), k), `${q.id} étape ${i}`).toBe(true);
          expect(corriger(q, String(e.reponse + (e.tolerance ?? 1) * 2 + 1), k), `${q.id} étape ${i}`).toBe(false);
        });
      }
    }
  });
  it('chaque cas généré se retrouve à l’identique (À retravailler)', () => {
    for (const q of generees) expect(questionsParId([q.id])[0]).toEqual(q);
  });
  it('dans le résultat, chaque question de la banque se distingue des autres ; aucun cas sans son problème', () => {
    const n = banqueFixe().map(intitule);
    expect(new Set(n).size).toBe(n.length);
    for (const q of banqueFixe()) expect(abrege(q)).not.toMatch(/^Quelle réponse est exacte/);
  });
  it('les 22 modèles de calcul sont tous atteignables', () => {
    expect(new Set(tirer({ types: ['calcul'] }, 200, 1).filter((q) => q.genere).map((q) => q.genere!.gabarit)).size).toBe(GABARITS.length);
  });
});
