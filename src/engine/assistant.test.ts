import { describe, expect, it } from 'vitest';
import { comprendre, dureeAssistant, libelleDemande, PRECIS, PRETES, repondre, type Contexte, type Demande } from './assistant';
import { actes, AVIS_REDRESSEMENT, finDuDelai, jj } from './agenda';
import { nouveauDossier } from '../state/store';

const sur = (q: string) => { const c = comprendre(q); return c && 'demande' in c ? c.demande : null; };
const choix = (q: string) => { const c = comprendre(q); return c && 'choix' in c ? c.choix : null; };
const ctx = (x: Partial<Contexte> = {}): Contexte => ({ d: nouveauDossier(), a: { conseils: [], points: [], notifie: false }, pret: false, detection: { ecarts: [], sans: [], impossibles: [] }, ouverts: [], echeances: [], faites: new Set(), ajouts: [], total: 0, jour: '2026-12-28', ...x });

describe('assistant : comprendre', () => {
  it('toutes les questions proposées sont comprises, pour chaque acte de l’agenda', () => {
    for (const x of PRETES) expect(sur(libelleDemande(x)), libelleDemande(x)).toEqual(x);
    for (const a of actes()) {
      const q = libelleDemande({ t: 'delai', de: a.de }), c = comprendre(q);
      const l: Demande[] = !c ? [] : 'demande' in c ? [c.demande] : c.choix;
      expect(l.some((x) => x.t === 'delai' && x.de === a.de), q).toBe(true);
    }
  });
  it.each([
    ['que manque t il', 'manque'], ['Quelles pièces manquent ?', 'manque'], ['le dossier est il complet ou incomplet', 'manque'], ['que reste-t-il à faire avant l’avis', 'manque'],
    ['quoi faire maintenant', 'faire'], ['Quelle est la prochaine étape ?', 'faire'], ['où en est ce dossier', 'faire'], ['par quoi commencer', 'faire'],
    ['mes echeances', 'echeances'], ['prochaines dates limites du dossier', 'echeances'], ['qu’est-ce qui est en retard', 'echeances'],
    ['les écarts', 'ecarts'], ['écarts à expliquer', 'ecarts'], ['montant total à payer', 'montant'], ['combien doit le contribuable ?', 'montant'], ['total des redressements', 'montant'],
  ])('%s', (q, t) => expect(sur(q)).toEqual({ t }));
  it.each([
    ['delai amr', 'Réception de l’AMR'], ['Combien de jours pour payer après l’avis de mise en recouvrement ?', 'Réception de l’AMR'], ['délai de réponse à l’avis de redressement', AVIS_REDRESSEMENT],
    ['délai après le comandement', 'Signification du commandement'], ['quel délai pour la mise en demeure', 'Réception de la mise en demeure'], ['délai pour déposer une réclamation', 'Déclaration ou réception de l’AMR'],
    ['délai de réponse à la réclamation', 'Réception de la réclamation'], ['délai ATD', 'Réception de l’avis à tiers détenteurs par le tiers'], ['durée du contrôle', 'Première intervention'], ['délai pour répondre aux observations', 'Réception des observations'],
  ])('%s', (q, de) => expect(sur(q)).toEqual({ t: 'delai', de }));
  it('question ambiguë ou mot inattendu : un choix, pas une réponse', () => {
    for (const q of ['délai réclamation', 'délai de saisie', 'AMR', 'quel délai', 'délai de l’AMR pour les douanes', 'que manque-t-il à la loi de finances', 'montant du salaire minimum']) { expect(sur(q), q).toBeNull(); expect(choix(q)?.length, q).toBeGreaterThan(0); }
  });
  it.each(['Le gérant est-il honnête ?', 'bonjour', '', '???', 'quel temps fait-il à Kinshasa', 'taux de la TVA', 'qui est le président', 'quel délai pour construire une maison'])('refuse : %s', (q) => expect(comprendre(q)).toBeNull());
});

describe('assistant : répondre', () => {
  it('délais et articles identiques à ceux des procédures', () => {
    for (const a of actes()) {
      const r = repondre({ t: 'delai', de: a.de }, ctx());
      expect(r.lignes).toHaveLength(a.delais.length);
      a.delais.forEach((x, i) => { expect(r.lignes[i].t).toContain(dureeAssistant(x)); expect(r.lignes[i].bases!.length).toBeGreaterThan(0); for (const b of r.lignes[i].bases!) expect(x.bases).toContain(b); });
    }
    for (const k of Object.keys(PRECIS)) expect(actes().some((a) => a.delais.some((x) => x.cle === k)), k).toBe(true);
    const r = repondre({ t: 'delai', de: 'Réception de l’AMR' }, ctx());
    expect(r.lignes.map((l) => [l.t.split(' : ')[0], l.bases])).toEqual([['15 jours', ['Loi 004/2003 art. 60']], ['3 mois', ['Loi 004/2003 art. 104']]]);
    expect(r.notes.join()).toMatch(/pas dans le dossier/);
  });
  it('date de l’acte connue : date limite calculée, celle de ce dossier seulement', () => {
    const d = nouveauDossier(), x = actes().find((a) => a.de === 'Réception de l’AMR')!.delais[0], aj = (dossier: string, depart: string) => ({ ...x, id: '1', creeLe: '', dossier, depart });
    const f = jj(finDuDelai('2026-12-01', 15, 'j', '').date);
    expect(repondre({ t: 'delai', de: x.de }, ctx({ d, ajouts: [aj(d.id, '2026-12-01'), aj('autre', '2026-12-20')] })).lignes[0].d).toBe(`Dans ce dossier : jusqu’au ${f}`);
    expect(repondre({ t: 'delai', de: x.de }, ctx({ d, ajouts: [aj('autre', '2026-12-20')] })).lignes[0].d).toBeUndefined();
    const r = repondre({ t: 'delai', de: AVIS_REDRESSEMENT }, ctx({ d: { ...d, notification: '2026-12-01' } }));
    expect(r.lignes[0].d).toMatch(/jusqu’au/); expect(r.notes.join()).toMatch(/date de notification/);
  });
  it('dossier vide : ne dit jamais que tout est bon', () => {
    expect(repondre({ t: 'ecarts' }, ctx()).titre).toBe('Aucune comparaison possible');
    expect(repondre({ t: 'manque' }, ctx()).notes.join()).toMatch(/relisez/);
    expect(repondre({ t: 'montant' }, ctx()).titre).toBe('Aucun redressement saisi');
    expect(repondre({ t: 'echeances' }, ctx()).titre).toMatch(/Aucune échéance/);
  });
  it('avis notifié : les manques d’avant l’avis ne sont plus demandés', () => expect(repondre({ t: 'manque' }, ctx({ a: { conseils: [], points: [], notifie: true } })).titre).toMatch(/déjà notifié/));
});
