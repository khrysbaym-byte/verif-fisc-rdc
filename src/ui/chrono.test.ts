import { describe, expect, it } from 'vitest';
import { DUREE_QUESTION, mmss, restantes } from './Chrono';
import { SEUIL_SON, signalPour } from './son';
import { lienMail, mailValide } from '../features/entrainement/envoi';

describe('Chrono, son et mail', () => {
  it('1 min 30 par question, compte juste après une veille', () => {
    expect(DUREE_QUESTION).toBe(90); expect(mmss(90)).toBe('01:30');
    const fin = 1_000_000 + 90_000;
    expect(restantes(fin, 1_000_000)).toBe(90); expect(restantes(fin, 1_000_000 + 80_001)).toBe(10);
    expect(restantes(fin, 1_000_000 + 600_000)).toBe(0); // téléphone resté dix minutes en veille
  });
  it('son dès 10 s, plus aigu à 3 s, signal à zéro', () => {
    expect(SEUIL_SON).toBe(10);
    expect([60, 11, 10, 4, 3, 1, 0].map(signalPour)).toEqual([null, null, 'tic', 'tic', 'aigu', 'aigu', 'fin']);
  });
  it('mail : adresse contrôlée, aucun ajout d’en-tête possible, corps limité', () => {
    expect(mailValide('a.b@exemple.cd')).toBe(true);
    for (const m of ['a@b', 'a b@c.cd', 'a@b.cd,x@y.cd', 'a@b.cd?bcc=x@y.cd']) expect(mailValide(m)).toBe(false);
    const l = lienMail('a@b.cd', 'Résultats & notes', Array.from({ length: 200 }, (_, i) => `Ligne ${i} é`));
    expect(l).toContain('subject=R%C3%A9sultats%20%26%20notes'); expect(l.length).toBeLessThan(1900); expect(decodeURIComponent(l)).toContain('voir le relevé PDF');
  });
});
