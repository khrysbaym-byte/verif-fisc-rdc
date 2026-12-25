import { describe, expect, it } from 'vitest';
import { chargerPlein, chercher, chercherProches, entreesDeBase, evolution, indexer, lireReference, passage, surligner, suggerer } from './recherche';

const base = entreesDeBase();
const idx = indexer(base);
const top = (q: string, n = 3) => chercher(q, idx, n).map((r) => `${r.e.loi ?? ''}|${r.e.art ?? ''}|${r.e.titre}`);

describe('Recherche – références', () => {
  it('lit les numéros d’article et les lois', () => {
    expect(lireReference('art. 43 bis').art).toBe('43bis');
    expect(lireReference('Article 1er')).toMatchObject({ art: '1' });
    expect(lireReference('57 bis').art).toBe('57bis');
    const r = lireReference('Loi 23/053 art. 76');
    expect(r.art).toBe('76'); expect(r.loi!.test('Loi n° 23/053')).toBe(true);
  });
  it('« Loi 23/053 art. 76 » donne le régime mère-fille', () => { expect(top('Loi 23/053 art. 76', 1)[0]).toContain('mère-fille'); });
  it('signale qu’un ancien article a été modifié', () => {
    expect(evolution('Loi n° 004/2003', '57 bis').some((t) => t.loi.includes('25/060'))).toBe(true);
    expect(evolution('O.-L. n° 10/001', '35').length).toBeGreaterThanOrEqual(2);
  });
});

describe('Recherche – questions en langage courant (le bon texte dans les 3 premiers)', () => {
  const cas: [string, RegExp][] = [
    ['Quel est le taux de l’IS ?', /IS – taux|56\|/],
    ['Quand déclarer l’impôt sur les sociétés ?', /où et comment déclarer|Déclaration IS/],
    ['Quelles sont les dates des acomptes provisionnels ?', /[Aa]compte/],
    ['Quel est le délai pour faire une réclamation ?', /\|104\||Réclamation/],
    ['Quelle est la redevance minière du cobalt ?', /[Rr]edevance/],
    ['prélèvement sur les prestataires non-résidents', /non-résidents/],
    ['Combien de temps pour répondre à un avis de redressement ?', /contradictoire|\|37/],
    ['pénalité en cas de taxation d’office', /office|\|89\|/],
    ['facture normalisée obligatoire', /[Ff]acture/],
    ['documentation des prix de transfert', /prix de transfert/i],
    ['report des pertes', /[Rr]eport|[Pp]erte/],
    ['comment calculer l’IPR d’un salarié marié', /IPR|charge/],
    ['Les dons sont-ils déductibles ?', /Libéralités|dons/],
  ];
  for (const [q, r] of cas) it(q, () => { const t = top(q); expect(t.some((x) => r.test(x)), t.join('\n')).toBe(true); });
  it('ne trouve rien quand rien ne correspond', () => {
    for (const q of ['recette du poulet moambe', 'horaires des vols pour Lisbonne', 'zzzz']) { expect(chercher(q, idx)).toHaveLength(0); expect(chercherProches(q, idx)).toHaveLength(0); }
  });
});

describe('Recherche – textes intégraux', () => {
  it('Code des impôts : 688 pages, articles à la bonne page', async () => {
    const c = await chargerPlein('CI2023');
    expect(c.pages).toHaveLength(688);
    const i = indexer(c.entrees);
    const a = chercher('art. 43 bis A', i).map((r) => r.e);
    expect(a.some((e) => e.page === 86 && /69\/009/.test(e.loi!))).toBe(true);
    const b = c.entrees.find((e) => e.art === '67' && /004\/2003/.test(e.loi!))!;
    expect(b.page).toBe(456); expect(b.texte).toContain('soixante-douze heures');
    // L’article continue sur la page suivante.
    expect(c.entrees.find((e) => e.art === '72' && e.page === 458)!.texte).toContain('Tribunal administratif');
    expect(chercher('avis à tiers détenteur banque délai', i, 3).some((r) => r.e.page === 456)).toBe(true);
  });
  it('Code minier et Règlement minier', async () => {
    const cm = await chargerPlein('CM2018'), rm = await chargerPlein('RM2018');
    expect(cm.entrees.find((e) => e.art === '241')!.texte).toContain('substances');
    expect(cm.sommaire.length).toBeGreaterThan(20);
    expect(rm.entrees.some((e) => e.art === '526')).toBe(true);
  });
  it('passage et surlignage gardent le texte exact', () => {
    const e = base.find((x) => x.art === '104')!;
    const p = passage(e, 'délai de réclamation');
    expect(surligner(p, 'réclamations').some((x) => x.m)).toBe(true);
    expect(surligner(p, 'réclamations').map((x) => x.t).join('')).toBe(p);
    expect(suggerer('prix transf', base).length).toBeGreaterThan(0);
  });
});
