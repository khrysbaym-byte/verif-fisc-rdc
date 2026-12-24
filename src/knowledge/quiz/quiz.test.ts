import { describe, expect, it } from 'vitest';
import { banqueFixe, GABARITS, QUESTIONS_CORRIGES } from './banque';
import { genererCas, tx } from './gabarits';
import { corriger, tirer, graineDuJour, graineDuel, parseReponse, compter } from './tirage';
import { CAS } from '../entrainement';
import { DOCS } from '../sources';
import { MATIERES, type Niveau } from './types';
import { rapprochementPrestations, caParStructurePrix } from '../../engine/ca';
import { redevanceMiniere, repartitionRedevance, superprofits, plafondsMiniers } from '../../engine/minier';
import { PROGRESSION_VIDE, enregistrerReponse, niveauJoueur, serie, pointsFaibles, courbe, enregistrerSession } from '../../features/progression';

describe('Banque de questions', () => {
  const b = banqueFixe();
  it('identifiants uniques', () => {
    expect(new Set(b.map((q) => q.id)).size).toBe(b.length);
  });
  it('chaque question a une matière, un niveau, une fiche source et une correction', () => {
    for (const q of b) {
      expect(MATIERES[q.matiere], q.id).toBeTruthy();
      expect([1, 2, 3, 4]).toContain(q.niveau);
      expect(q.fiche.source.doc, q.id).toBeTruthy();
      expect(DOCS[q.fiche.source.doc as keyof typeof DOCS], `${q.id} → ${q.fiche.source.doc}`).toBeTruthy();
      expect(q.correction.length + (q.etapes?.length ?? 0), q.id).toBeGreaterThan(0);
      if (q.choix) {
        expect(q.bonne, q.id).toBeGreaterThanOrEqual(0);
        expect(q.bonne!, q.id).toBeLessThan(q.choix.length);
        expect(new Set(q.choix).size, q.id).toBe(q.choix.length);
      }
    }
  });
  it('les 11 cas des corrigés sont repris sans modification de leurs réponses', () => {
    expect(QUESTIONS_CORRIGES).toHaveLength(CAS.length);
    for (const c of CAS) expect(QUESTIONS_CORRIGES.find((q) => q.id === 'cas:' + c.id)!.reponse).toBe(c.reponse);
  });
  it('les 4 niveaux sont représentés et la fiscalité minière est couverte', () => {
    for (const n of [1, 2, 3, 4]) expect(b.some((q) => q.niveau === n)).toBe(true);
    expect(b.filter((q) => q.matiere === 'minier').length).toBeGreaterThanOrEqual(25);
    expect(b.filter((q) => q.type === 'cas').length).toBeGreaterThanOrEqual(10);
  });
});

describe('Recalcul des corrigés par les moteurs', () => {
  it('série A q. 1 : discordance 1 350 000', () => {
    const lg = rapprochementPrestations({ A: 4_000_000, taux: 0.16, D: 3_800_000, E: 3_400_000, F: 970_000, G: 2_500_000, I: 4_500_000, J: 720_000 });
    expect(lg.find((x) => x.code === 'L')!.valeur).toBe(1_350_000);
  });
  it('série D : CA éludé 14 978 189 719,36', () => {
    const lg = caParStructurePrix({ A: 5_863_159_229, B: 135_684_740.95, C: 1_032_621_499.70, E: 5.3261, G: 58_462_725.70, H: 1_749_864_045.20, I: 1.2201, caDeclare: 15_230_505_539 });
    expect(Math.abs(lg[lg.length - 1].valeur - 14_978_189_719.36)).toBeLessThan(1);
  });
  it('mines : exemples construits sur les articles', () => {
    expect(redevanceMiniere(2_000_000, 'strategiques').montant).toBe(200_000);
    const rep = repartitionRedevance(200_000);
    expect(rep.loi.map((x) => x.montant)).toEqual([100_000, 50_000, 30_000, 20_000]);
    expect(rep.decret.map((x) => x.montant)).toEqual([88_000, 46_000, 28_000, 22_000, 16_000]);
    expect(superprofits({ ebeExercice: 9_000_000, ebeEtude: 5_000_000, prixMoyen: 132, prixEtude: 100 })).toMatchObject({ applicable: true, assiette: 2_750_000, impot: 1_375_000 });
    expect(superprofits({ ebeExercice: 9_000_000, ebeEtude: 5_000_000, prixMoyen: 125, prixEtude: 100 }).impot).toBe(0);
    expect(plafondsMiniers({ ca: 200_000_000, sureteEnvironnementale: 400_000 })).toMatchObject({ gisement: 1_000_000, rehab: 600_000, communautaireMin: 600_000 });
  });
});

describe('Gabarits de cas aléatoires', () => {
  it('300 tirages par gabarit et par niveau : réponses finies, cohérentes et reproductibles', () => {
    for (const g of GABARITS) {
      for (const n of g.niveaux) {
        for (let s = 1; s <= 300; s++) {
          const q = genererCas(g, n as Niveau, s * 7919);
          const reps = q.etapes ? q.etapes.map((e) => e.reponse) : [q.reponse!];
          for (const r of reps) expect(Number.isFinite(r), `${g.id}/${n}/${s}`).toBe(true);
          expect(q.enonce.length).toBeGreaterThan(20);
          if (q.formule) for (const l of q.formule.lettres) expect(l.base.length, `${g.id} ${l.lettre}`).toBeGreaterThan(0);
        }
        const a = genererCas(g, n as Niveau, 42), b2 = genererCas(g, n as Niveau, 42);
        expect(a.enonce).toBe(b2.enonce);
      }
    }
  }, 120_000);
  it('recalcul indépendant : rapprochement TVA/IBP (H = C + D − E − F + G ; L = H − K)', () => {
    const g = GABARITS.find((x) => x.id === 'tva.rapprochement')!;
    for (let s = 1; s <= 200; s++) {
      const q = genererCas(g, 3, s);
      const v = Object.fromEntries(q.formule!.lettres.map((l) => [l.lettre, l.valeur]));
      const H = v.A * 1.16 + v.D - v.E - v.F + v.G;
      const K = v.I + v.I * 0.16;
      expect(Math.abs(H - K - q.reponse!)).toBeLessThan(0.02);
    }
  });
  it('recalcul indépendant : superprofits et redevance', () => {
    for (let s = 1; s <= 200; s++) {
      const q = genererCas(GABARITS.find((x) => x.id === 'min.superprofits')!, 4, s);
      const v = Object.fromEntries(q.formule!.lettres.map((l) => [l.lettre, l.valeur]));
      const attendu = v.Pm / v.Pe - 1 > 0.25 ? Math.max(0, v.EBEx - v.EBEe * 1.25) * 0.5 : 0;
      expect(Math.abs(attendu - q.reponse!)).toBeLessThan(0.02);
      const r = genererCas(GABARITS.find((x) => x.id === 'min.redevance')!, 2, s);
      const w = Object.fromEntries(r.formule!.lettres.map((l) => [l.lettre, l.valeur]));
      expect(Math.abs(w.VCB * w.t - r.reponse!)).toBeLessThan(0.02);
    }
  });
  it('recalcul indépendant : intérêt de retard plafonné à 50 % (expert)', () => {
    const g = GABARITS.find((x) => x.id === 'interet')!;
    let plafonnes = 0;
    for (let s = 1; s <= 200; s++) {
      const q = genererCas(g, 4, s);
      const v = Object.fromEntries(q.formule!.lettres.map((l) => [l.lettre, l.valeur]));
      expect(Math.abs(v.P * Math.min(v.n * 0.02, 0.5) - q.reponse!)).toBeLessThan(0.02);
      if (v.n * 0.02 > 0.5) plafonnes++;
    }
    expect(plafonnes).toBeGreaterThan(0);
  });
  it('IS 2026 expert : la perte de 2022 n’est jamais imputée en 2026 (art. 51)', () => {
    const g = GABARITS.find((x) => x.id === 'is.controle')!;
    for (let s = 1; s <= 50; s++) {
      const q = genererCas(g, 4, s);
      expect(q.etapes!.length).toBe(2);
      expect(q.etapes![1].reponse).toBeGreaterThanOrEqual(0);
      expect(q.etapes![0].correction.some((c) => c.startsWith('Perte 2022 : non imputable'))).toBe(true);
    }
    expect(tx('is.taux')).toBe(0.3);
  });
  it('la difficulté croît : plus d’étapes et de données au niveau expert', () => {
    const g = GABARITS.find((x) => x.id === 'tva.rapprochement')!;
    const q3 = genererCas(g, 3, 5), q4 = genererCas(g, 4, 5);
    expect(q3.etapes).toBeUndefined();
    expect(q4.etapes!.length).toBe(2);
    expect(q4.enonce.length).toBeGreaterThan(q3.enonce.length);
    const n1 = genererCas(GABARITS.find((x) => x.id === 'tva.base')!, 1, 9);
    expect(n1.reponse! % 1).toBe(0);
  });
});

describe('Tirage et correction', () => {
  it('même graine, même série (défi du jour, duel)', () => {
    const a = tirer({}, 10, graineDuJour(new Date('2026-12-24'))).map((q) => q.id);
    const b = tirer({}, 10, graineDuJour(new Date('2026-12-24'))).map((q) => q.id);
    expect(a).toEqual(b);
    expect(graineDuel('ab12')).toBe(graineDuel(' AB12 '));
  });
  it('sans répétition dans une série tant que la banque le permet', () => {
    const ids = tirer({ generes: false }, 50, 123).map((q) => q.id);
    expect(new Set(ids).size).toBe(50);
  });
  it('filtres matière / niveau', () => {
    const qs = tirer({ matieres: ['minier'], niveaux: [3] }, 20, 77);
    expect(qs.every((q) => q.matiere === 'minier' && q.niveau === 3)).toBe(true);
    expect(compter({ matieres: ['minier'] }).gabarits).toBeGreaterThan(0);
  });
  it('correction : tolérance ±1 et formats de saisie', () => {
    const q = QUESTIONS_CORRIGES.find((x) => x.id === 'cas:a1')!;
    expect(corriger(q, '1 350 000')).toBe(true);
    expect(corriger(q, '1.350.000')).toBe(true);
    expect(corriger(q, '1350000,5')).toBe(true);
    expect(corriger(q, '1 349 990')).toBe(false);
    expect(Number.isNaN(parseReponse(''))).toBe(true);
  });
});

describe('Progression', () => {
  it('points = 10 × niveau ; niveaux ; série ; points faibles ; courbe', () => {
    const q = QUESTIONS_CORRIGES[0];
    let p = PROGRESSION_VIDE();
    p = enregistrerReponse(p, q, true, new Date('2026-12-23T10:00:00Z'));
    p = enregistrerReponse(p, q, false, new Date('2026-12-24T10:00:00Z'));
    p = enregistrerReponse(p, q, false, new Date('2026-12-24T10:00:00Z'));
    expect(p.points).toBe(10 * q.niveau);
    expect(serie(p, new Date('2026-12-24T12:00:00Z'))).toBe(2);
    expect(pointsFaibles(p)[0]).toMatchObject({ matiere: q.matiere, niveau: q.niveau });
    expect(niveauJoueur(0).nom).toBe('Initié fiscal');
    expect(niveauJoueur(650).nom).toBe('Expert fiscal');
    expect(niveauJoueur(1001).nom).toBe('Maître fiscal');
    p = enregistrerSession(p, { date: '2026-12-24T10:00:00Z', mode: 'examen', titre: 'x', total: 20, bonnes: 15, points: 100, note20: 15 });
    const c = courbe(p, 'jour', 3, new Date('2026-12-24T12:00:00Z'));
    expect(c).toHaveLength(3);
    expect(c[2]).toMatchObject({ points: 100, note: 15 });
  });
});

describe('Formules lettre par lettre', () => {
  it('chaque question de calcul (corrigés et gabarits) a sa formule pour chaque étape', () => {
    for (const q of QUESTIONS_CORRIGES) expect(q.formule, q.id).toBeTruthy();
    for (const g of GABARITS) for (const n of g.niveaux) {
      const q = genererCas(g, n as Niveau, 3);
      if (q.etapes) for (const e of q.etapes) expect(e.formule, `${g.id}/${n}`).toBeTruthy();
      else expect(q.formule, `${g.id}/${n}`).toBeTruthy();
    }
  });
});
