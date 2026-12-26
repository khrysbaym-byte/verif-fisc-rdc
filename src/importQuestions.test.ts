import { describe, expect, it } from 'vitest';
import { depuisTableau, depuisTexte, estPrete, GRAS, lireTemps, lireValeur, SURLIGNE, type LigneDoc, type ResultatLecture } from './engine/importQuestions';
import { controler, nouvelExamen, nouvelleQuestion } from './engine/examen';

const lire = (s: string, o = {}) => depuisTexte(s.split('\n'), o);
const vue = (r: ResultatLecture) => r.questions.map((x) => ({ t: x.q.type, e: x.q.enonce, c: x.q.choix, b: x.q.bonne, r: x.q.reponse, ok: !x.manque.length && estPrete(x.q) }));
const TVA = { t: 'qcm', e: 'Quel est le taux normal ?', c: ['16 %', '18 %', '20 %'], b: 0, r: undefined, ok: true };

describe('Import : formes de questions', () => {
  it.each([
    ['1. / A.', '1. Quel est le taux normal ?\nA. 16 %\nB. 18 %\nC. 20 %\nRéponse : A'],
    ['1) / a)', '1) Quel est le taux normal ?\na) 16 %\nb) 18 %\nc) 20 %\nBonne réponse : a'],
    ['Question 1 :', 'Question 1 : Quel est le taux normal ?\nA - 16 %\nB - 18 %\nC - 20 %\nReponse: A.'],
    ['Question n° 1', 'Question n° 1\nQuel est le taux normal ?\n(A) 16 %\n(B) 18 %\n(C) 20 %\nRéponse correcte : 16 %'],
    ['Q1', 'Q1. Quel est le taux normal ?\n- 16 %\n- 18 %\n- 20 %\nRéponse : 16 %'],
    ['astérisque', '1. Quel est le taux normal ?\n*A. 16 %\nB. 18 %\nC. 20 %'],
    ['astérisque en fin', '1. Quel est le taux normal ?\nA. 16 % *\nB. 18 %\nC. 20 %'],
    ['coche', '1. Quel est le taux normal ?\nA. 16 % ✔\nB. 18 %\nC. 20 %'],
    ['cases', '1. Quel est le taux normal ?\n☑ 16 %\n☐ 18 %\n☐ 20 %'],
    ['crochets', '1. Quel est le taux normal ?\n[x] 16 %\n[ ] 18 %\n[ ] 20 %'],
    ['(bonne réponse)', '1. Quel est le taux normal ?\nA) 16 % (bonne réponse)\nB) 18 %\nC) 20 %'],
    ['une seule ligne', '1. Quel est le taux normal ? A. 16 %  B. 18 %  C. 20 %  Réponse : A'],
    ['deux par ligne', '1. Quel est le taux normal ?\nA. 16 %   B. 18 %\nC. 20 %\nRéponse : A'],
    ['corrigé en fin', '1. Quel est le taux normal ?\nA. 16 %\nB. 18 %\nC. 20 %\n\nCorrigé\n1-A'],
    ['réponse à la ligne', '1. Quel est le taux normal ?\nA. 16 %\nB. 18 %\nC. 20 %\nRéponse :\nA'],
    ['choix numérotés', 'Question 1 : Quel est le taux normal ?\n1) 16 %\n2) 18 %\n3) 20 %\nRéponse : 1'],
    ['sans numéro', 'Quel est le taux normal ?\nA. 16 %\nB. 18 %\nC. 20 %\nRéponse : A'],
  ])('%s', (_n, s) => { const r = lire(s); expect(vue(r)).toEqual([TVA]); expect(r.nonLues).toEqual([]); });

  it('corrigé groupé « 1-B, 2-C » et plusieurs questions', () => {
    const r = lire('EXAMEN DE TVA\n1. Un ?\nA. a1\nB. b1\nC. c1\n2. Deux ?\nA. a2\nB. b2\nC. c2\n3. Le délai est de 15 jours.\nVrai\nFaux\nCorrigé : 1-B, 2-C, 3-Faux');
    expect(vue(r).map((x) => [x.t, x.b, x.ok])).toEqual([['qcm', 1, true], ['qcm', 2, true], ['vraifaux', 1, true]]);
    expect(r.nonLues).toEqual(['EXAMEN DE TVA']);
  });
  it('corrigé ligne à ligne, avec nombre et explication', () => {
    const r = lire('1. Taux ?\nA. 16 %\nB. 18 %\n2. TVA sur 1 000 000 FC ?\n3. Expliquez la taxation d’office.\nRéponses\n1. A. 16 %\n2. 160 000 FC\n3. Base fixée par l’administration');
    expect(vue(r).map((x) => [x.t, x.b ?? x.r, x.ok])).toEqual([['qcm', 0, true], ['calcul', 160000, true], ['libre', undefined, true]]);
    expect(r.questions[2].q.correction).toContain('Base fixée');
  });
  it('vrai ou faux, calcul, réponse libre', () => {
    const r = lire('1. La TVA est un impôt indirect. (Vrai / Faux)\nRéponse : Vrai\n2. TVA à 16 % sur 1 000 000 FC ?\nRéponse : 160 000 FC\n3. Citez deux impôts.\n4. Le loyer est imposé. ☐ Vrai ☑ Faux\n5. L’IBP est annuel.\nRéponse : V');
    expect(vue(r).map((x) => [x.t, x.b ?? x.r, x.ok])).toEqual([['vraifaux', 0, true], ['calcul', 160000, true], ['libre', undefined, true], ['vraifaux', 1, true], ['vraifaux', 0, true]]);
  });
  it('énoncé sur plusieurs lignes, données en liste, nombres en tête de ligne', () => {
    const r = lire('1. Une société déclare :\n- Ventes : 1 000 000\n- Achats : 400 000\nCalculez la marge.\nRéponse : 600 000\n2. En 2026 une entreprise vend\n1.500.000 FC de biens. Quelle TVA ?\nRéponse : 240.000');
    expect(r.questions.length).toBe(2);
    expect(r.questions[0].q).toMatchObject({ type: 'calcul', reponse: 600000 });
    expect(r.questions[0].q.enonce).toContain('Ventes : 1 000 000');
    expect(r.questions[0].q.enonce).toContain('Calculez la marge.');
    expect(r.questions[1].q).toMatchObject({ enonce: 'En 2026 une entreprise vend 1.500.000 FC de biens. Quelle TVA ?', reponse: 240000 });
  });
  it('points, temps et explication', () => {
    const q = lire('1. Taux ? (2 points)\nA. 16 %\nB. 18 %\nRéponse : A\nTemps : 1 min 30\nExplication : art. 35').questions[0];
    expect(q.q).toMatchObject({ enonce: 'Taux ?', points: 2, secondes: 90, correction: 'art. 35' }); expect([q.pointsLus, q.tempsLu]).toEqual([true, true]);
  });
  it('gras ou surligné dans Word : seul choix mis en évidence', () => {
    const l = (t: string, m = 0): LigneDoc => ({ t, m: Array(t.length).fill(m) });
    expect(depuisTexte([l('1. Taux ?', GRAS), l('A. 16 %', GRAS), l('B. 18 %')]).questions[0].q.bonne).toBe(0);
    expect(depuisTexte([l('1. Taux ?'), l('A. 16 %', GRAS), l('B. 18 %', GRAS | SURLIGNE)]).questions[0].q.bonne).toBe(1);
    const d = depuisTexte([l('1. Taux ?'), l('A. 16 %', GRAS), l('B. 18 %', GRAS), l('C. 20 %')]).questions[0];
    expect(d.q.bonne).toBeUndefined(); expect(d.manque[0]).toMatch(/Plusieurs choix/);
  });
});

describe('Import : jamais de réponse devinée', () => {
  it.each([
    ['absente', '1. Taux ?\nA. 16 %\nB. 18 %'], ['pointillés', '1. Taux ?\nA. 16 %\nB. 18 %\nRéponse : ……'], ['deux lettres', '1. Taux ?\nA. 16 %\nB. 18 %\nRéponse : A et B'],
    ['hors choix', '1. Taux ?\nA. 16 %\nB. 18 %\nRéponse : D'], ['contradiction lettre/texte', '1. Taux ?\nA. 16 %\nB. 18 %\nRéponse : A. 18 %'],
    ['contradiction corrigé', '1. Taux ?\nA. 16 %\nB. 18 %\nRéponse : A\n2. Autre ?\nA. x\nB. y\nRéponse : A\nCorrigé : 1-B, 2-A'],
    ['deux coches', '1. Taux ?\nA. 16 % *\nB. 18 % *\nC. 20 %'], ['vrai/faux sans réponse', '1. La TVA est annuelle. Vrai / Faux'],
  ])('%s', (_n, s) => { const x = lire(s).questions[0]; expect(x.q.bonne).toBeUndefined(); expect(x.manque.length).toBeGreaterThan(0); expect(estPrete(x.q)).toBe(false); });
  it('numéros en double : le corrigé n’est pas attribué au hasard', () => {
    const r = lire('Partie I\n1. Un ?\nA. a\nB. b\n2. Deux ?\nA. a\nB. b\nPartie II\n1. Trois ?\nA. a\nB. b\nCorrigé : 1-A, 2-B');
    expect(r.questions.map((x) => x.q.bonne)).toEqual([undefined, 1, undefined]); expect(r.questions[0].avis[0]).toMatch(/2 questions/);
  });
  it('l’examen ne se valide pas tant qu’une réponse manque', () => {
    const q = lire('1. La TVA est annuelle. Vrai / Faux').questions[0].q;
    expect(q.type).toBe('vraifaux');
    expect(controler({ ...nouvelExamen(), titre: 'x', questions: [q] })).toEqual(['Question 1 : cochez la bonne réponse.']);
    expect(controler({ ...nouvelExamen(), titre: 'x', questions: [{ ...nouvelleQuestion('vraifaux'), enonce: 'x' }] })).toEqual([]);
  });
  it('doublons signalés ; texte sans question rendu tel quel', () => {
    expect(lire('1. Taux ?\nRéponse : 16\n2. Taux ?\nRéponse : 16').questions.map((x) => x.doublon)).toEqual([false, true]);
    const r = lire('Bonjour à tous.\n\nCeci est une note de service.'); expect(r.questions).toEqual([]); expect(r.nonLues.join(' ')).toContain('note de service');
    expect(lire('')).toEqual({ questions: [], nonLues: [], avertissements: [] });
  });
  it('300 questions au plus, avec avertissement', () => { const r = lire(Array.from({ length: 310 }, (_, i) => `${i + 1}. Combien font ${i} + 1 ?\nRéponse : ${i + 1}`).join('\n')); expect(r.questions.length).toBe(300); expect(r.avertissements[0]).toContain('310'); });
});

describe('Import : nombres et temps', () => {
  it('valeurs', () => {
    expect(lireValeur('160 000 FC')?.n).toBe(160000); expect(lireValeur('2,125 %')?.n).toBe(2.125); expect(lireValeur('1.350.000,50')?.n).toBe(1350000.5);
    expect(lireValeur('1 000 000 × 16 % = 160 000 FC')).toMatchObject({ n: 160000, detail: '1 000 000 × 16 % = 160 000 FC' });
    expect(lireValeur('3 mois')).toMatchObject({ n: 3, unite: 'mois' }); expect(lireValeur('art. 35')).toBeNull();
  });
  it('temps', () => { expect(['1 min 30', '1:30', '90 s', '1,5 min', '2 minutes', '90'].map((x) => lireTemps(x)?.s)).toEqual([90, 90, 90, 90, 120, 90]); expect(lireTemps('bientôt')).toBeNull(); });
  it('petit résultat : pas de tolérance de 1', () => { expect(lire('1. Taux ?\nRéponse : 16 %').questions[0].q.tolerance).toBe(0.01); });
});

describe('Import : tableaux', () => {
  const E = ['Question', 'Choix A', 'Choix B', 'Choix C', 'Bonne réponse', 'Points', 'Temps (secondes)', 'Explication'];
  it('une question par ligne', () => {
    const r = depuisTableau([['Examen TVA'], E, ['Taux normal ?', '16 %', '18 %', '20 %', 'A', 2, 60, 'art. 35'], ['TVA sur 1 000 000 ?', null, null, null, 160000, 3, null, null], ['La TVA est indirecte', null, null, null, 'Vrai'], ['Expliquez'], ['Sans réponse ?', 'x', 'y', null, null]])!;
    expect(vue(r).map((x) => [x.t, x.b ?? x.r, x.ok])).toEqual([['qcm', 0, true], ['calcul', 160000, true], ['vraifaux', 0, true], ['libre', undefined, true], ['qcm', undefined, false]]);
    expect(r.questions[0].q).toMatchObject({ points: 2, secondes: 60, correction: 'art. 35' }); expect(r.nonLues).toEqual(['Examen TVA']);
  });
  it('choix laissé vide au milieu : la lettre reste juste', () => { expect(depuisTableau([E, ['T ?', 'x', null, 'z', 'C']])!.questions[0].q).toMatchObject({ choix: ['x', 'z'], bonne: 1 }); });
  it('pourcentage transmis par Excel comme 0,16 : signalé', () => { expect(depuisTableau([E, ['T ?', 0.16, 0.18, null, 'A']])!.questions[0].avis[0]).toContain('16 %'); });
  it('sans en-tête : null', () => { expect(depuisTableau([['a', 'b'], ['c', 'd']])).toBeNull(); });
});
