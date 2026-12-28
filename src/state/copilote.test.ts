import 'fake-indexeddb/auto';
import code from '../knowledge/plein/ci2023.json?raw';
import { beforeEach, describe, expect, it } from 'vitest';
import { analyser, commence, periodeLisible, situation, trier, type Conseil, type ControleFait } from '../engine/copilote';
import { AVIS_REDRESSEMENT } from '../engine/agenda';
import { MODULES_CONTROLE, moduleParId } from '../engine/modules';
import { analyserDossier, resume, suivre } from '../features/Copilote';
import { LETTRES } from '../knowledge/biblio/lettres';
import { chercher, entreesDeBase, indexer } from '../knowledge/recherche';
import { creerProfil, exporterSauvegarde, importerSauvegarde, ouvrirProfil, toutEffacer, verrouiller } from '../storage/db';
import { lireMarques, marquerConseil, reafficher } from './copilote';
import { nouveauDossier, PARAM_DEFAUT, type Dossier } from './store';

const J = '2026-12-28';
const chef = (x: object = {}) => ({ id: 'c1', impot: 'TVA', exercice: '2026-11', libelle: 'TVA non déclarée', faits: 'f', droit: 'd', conclusion: 'c', nature: 'impot', montant: 1000, procedure: 'contradictoire', recidive: false, ...x }) as Dossier['chefs'][number];
const dos = (x: Partial<Dossier> = {}): Dossier => ({ ...nouveauDossier(), id: 'D', nom: 'SOCIÉTÉ EXEMPLE', numeroImpot: 'A0000000X', periodeDebut: '2026-01-01', periodeFin: '2026-12-31', impotsControles: ['TVA'], avisDate: '2026-11-02', avisRecu: '2026-11-02', premiereIntervention: '2026-11-20', ...x });
const tva = moduleParId('TVA')!;
const res = (x: object = {}) => ({ etapes: [], manquements: [], manquantes: [], chefs: [], synthese: [], verdict: { code: 'conforme', libelle: '', motivation: '', textes: [] }, ...x }) as unknown as ControleFait['res'];
const ctl = (x: object = {}, periode = '2026-11'): ControleFait => ({ module: tva, periode, res: res(x) });
const piece = (id: string, l: string) => ({ id: 'piece:' + id, gravite: 'mineur', libelle: 'Pièce manquante : ' + l, faits: '', droit: '', textes: ['L004.52'], consequence: '' });
const an = (d: Dossier, c: ControleFait[] = [], constats: Parameters<typeof analyser>[2] = [], total = 1000, jour = J) => analyser(d, c, constats, jour, total);
const regles = (a: { conseils: Conseil[] }) => a.conseils.map((c) => c.regle);
const un = (a: { conseils: Conseil[] }, r: string) => a.conseils.find((c) => c.regle === r)!;

describe('Copilote : préparer', () => {
  it('identification incomplète, puis complète', () => {
    const a = an(dos({ nom: ' ', numeroImpot: '' }));
    expect(regles(a)[0]).toBe('ident'); expect(un(a, 'ident').raison).toBe('Il manque le nom et le Numéro Impôt.');
    expect(regles(an(dos()))).not.toContain('ident');
  });
  it('avis de vérification : à envoyer, à dater, puis intervention après 8 jours', () => {
    expect(un(an(dos({ avisDate: '', avisRecu: '', premiereIntervention: '' })), 'avisverif').action.vers).toEqual({ lettre: 'avisverif' });
    expect(un(an(dos({ avisRecu: '', premiereIntervention: '' })), 'avisverif').action.vers).toEqual({ onglet: 'ident' });
    const c = un(an(dos({ avisRecu: '2026-12-18', premiereIntervention: '' })), 'intervention');
    expect(c.date).toBe('2026-12-29'); expect(c.raison).toContain('à partir du 29/12/2026'); expect(c.attente).toBe(false);
    expect(un(an(dos({ avisRecu: '2026-12-28', premiereIntervention: '' })), 'intervention').attente).toBe(true);
    // Fin des 8 jours un vendredi : l'intervention attend le lundi.
    expect(un(an(dos({ avisRecu: '2026-12-17', premiereIntervention: '' })), 'intervention').date).toBe('2026-12-28');
    expect(regles(an(dos()))).not.toContain('intervention');
  });
  it('contrôle sur pièces et contrôle inopiné : pas de conseil sur les 8 jours', () => {
    for (const typeControle of ['csp', 'inopine'] as const) {
      const a = an(dos({ typeControle, avisDate: '', avisRecu: '', premiereIntervention: '' }));
      expect(regles(a)).toEqual(['commencer']); expect(a.points).toEqual([]);
    }
  });
});

describe('Copilote : contrôler', () => {
  it('commencer, seulement sans contrôle ni redressement', () => {
    expect(regles(an(dos()))).toEqual(['commencer']);
    expect(regles(an(dos(), [ctl()]))).not.toContain('commencer'); expect(regles(an(dos({ chefs: [chef()] })))).not.toContain('commencer');
  });
  it('un contrôle ouvert sans rien saisir n’est pas commencé', () => {
    expect(commence({})).toBe(false); expect(commence({ a: '', b: [], c: undefined })).toBe(false); expect(commence({ a: 0 })).toBe(true); expect(commence({ a: false })).toBe(true);
  });
  it('données manquantes : le bon contrôle s’ouvre', () => {
    const c = un(an(dos(), [ctl({ manquantes: ['Base TVA'] })]), 'donnees');
    expect(c.titre).toBe('Terminer le contrôle : TVA, novembre 2026'); expect(c.action.vers).toEqual({ onglet: 'controle', module: 'TVA', periode: '2026-11' });
  });
  it('pièces : comptées une fois pour plusieurs mois, transmises à la lettre', () => {
    const m = [piece('v', 'Factures de vente'), piece('a', 'Factures d’achat')], a = an(dos(), [ctl({ manquements: m }), ctl({ manquements: m }, '2026-12')]);
    expect(un(a, 'pieces').titre).toBe('Demander 2 pièces : TVA'); expect(un(a, 'pieces').action.vers).toEqual({ lettre: 'demandepieces', pieces: ['Factures de vente', 'Factures d’achat'] });
    expect(a.points.filter((p) => p.id.startsWith('piece:')).map((p) => p.detail)).toEqual(['TVA, novembre 2026 et TVA, décembre 2026', 'TVA, novembre 2026 et TVA, décembre 2026']);
  });
  it('redressement proposé : à reprendre, sauf s’il l’est déjà au même montant ou s’il est en devise', () => {
    const c = { impot: 'TVA', exercice: '2026-11', libelle: 'TVA non déclarée', faits: 'f', droit: 'd', conclusion: 'c', montant: 1000, procedure: 'contradictoire' };
    expect(regles(an(dos(), [ctl({ chefs: [c] })]))).toContain('reprendre');
    expect(regles(an(dos({ chefs: [chef()] }), [ctl({ chefs: [c] })]))).toEqual(['pret']);
    expect(regles(an(dos({ chefs: [chef({ montant: 900 })] }), [ctl({ chefs: [c] })]))).toContain('reprendre');
    expect(regles(an(dos({ chefs: [chef()] }), [ctl({ chefs: [{ ...c, libelle: 'autre', aConvertir: 'USD' }] })]))).toEqual(['pret']);
  });
  it('impôts prévus sans contrôle', () => {
    expect(un(an(dos({ impotsControles: ['TVA', 'IPR'] }), [ctl()]), 'impots').titre).toBe('Contrôler aussi : IPR');
    expect(regles(an(dos(), [ctl()]))).not.toContain('impots');
  });
});

describe('Copilote : notifier', () => {
  it('redressement incomplet : dit ce qui manque', () => {
    for (const [k, t] of [['faits', 'les faits'], ['droit', 'le droit'], ['conclusion', 'la conclusion'], ['libelle', 'l’intitulé']]) expect(un(an(dos({ chefs: [chef({ [k]: ' ' })] })), 'motifs').raison).toContain(t);
    expect(un(an(dos({ chefs: [chef({ montant: 0 })] })), 'motifs').raison).toContain('le montant');
    expect(regles(an(dos({ chefs: [chef()] })))).toEqual(['pret']);
  });
  it('erreur de procédure : bloque « tout est prêt »', () => {
    const a = an(dos({ chefs: [chef()] }), [], [{ niveau: 'erreur', texte: 'Période trop longue.', source: 'NS 101' }, { niveau: 'info', texte: 'x', source: '' }]);
    expect(un(a, 'procedure').source).toBe('NS 101'); expect(situation(a).conseil!.regle).toBe('procedure');
    expect(situation(a, { [un(a, 'procedure').cle]: 'masque' }).pret).toBe(false);
  });
  it('tout est prêt', () => { const s = situation(an(dos({ chefs: [chef()] }), [ctl()])); expect(s.pret).toBe(true); expect(s.etape).toBe(2); });
  it('sans anomalie : non-lieu ; sinon, conclure', () => {
    expect(regles(an(dos(), [ctl()]))).toEqual(['nonlieu']);
    expect(regles(an(dos(), [ctl({ verdict: { code: 'penalites' } })]))).toEqual(['conclure']);
  });
});

describe('Copilote : répondre et recouvrer', () => {
  const n = (x: Partial<Dossier> = {}) => dos({ chefs: [chef()], notification: '2026-12-01', ...x });
  it('délai de 20 jours : attendre, puis vérifier ; jamais « accepté » d’office', () => {
    const att = an(n({ notification: '2026-12-15' })); expect(regles(att)).toEqual(['attente']); expect(un(att, 'attente').attente).toBe(true);
    expect(regles(an(n(), [], [], 1000, '2026-12-21'))).toEqual(['attente']); expect(regles(an(n(), [], [], 1000, '2026-12-22'))[0]).toBe('sans-reponse');
    const a = an(n()), c = un(a, 'sans-reponse'); expect(c.date).toBe('2026-12-21'); expect(c.urgence).toBe(0);
    expect(situation(a).conseil).toBe(c); expect(situation(a, { [c.cle]: 'masque' }).conseil).toBeUndefined(); expect(situation(a, { [c.cle]: 'fait' }).conseil!.regle).toBe('amr');
  });
  it('vraie date de réception donnée dans l’agenda', () => {
    const aj = [{ id: '1', dossier: 'D', de: AVIS_REDRESSEMENT, n: 20, u: 'j', titre: '', bases: [], depart: '2026-12-15', creeLe: '' }] as never;
    expect(analyser(n(), [], [], J, 1000, aj).conseils[0].regle).toBe('attente');
  });
  it('réponse reçue : 30 jours, puis AMR si les redressements sont maintenus', () => {
    const a = an(n({ reponseContribuable: { ref: '12', date: '2026-12-10' } })); expect(regles(a)).toEqual(['observations', 'amr']);
    expect(un(a, 'observations').date).toBe('2027-01-11'); expect(un(a, 'observations').urgence).toBe(2);
    expect(un(an(n({ reponseContribuable: { ref: '', date: '2026-11-10' } })), 'observations').urgence).toBe(0);
    expect(un(an(n({ reponseContribuable: { ref: '12', date: '' } })), 'observations').date).toBeUndefined();
  });
  it('avis rectificatif : AMR s’il reste un montant', () => {
    expect(regles(an(n({ rectificatifDate: '2026-12-20' })))).toEqual(['amr']);
    const z = an(n({ rectificatifDate: '2026-12-20' }), [], [], 0); expect(z.conseils).toEqual([]); expect(situation(z).etape).toBe(4);
  });
  it('taxation d’office : pas de délai de 20 jours', () => {
    const a = an(n({ chefs: [chef({ procedure: 'office' })] })); expect(regles(a)).toEqual(['amr']); expect(a.conseils[0].bases).toContain('Loi 004/2003 art. 42');
    expect(regles(an(n({ chefs: [chef({ procedure: 'office' }), chef({ id: 'c2' })] })))[0]).toBe('sans-reponse');
  });
  it('avis daté sans redressement', () => expect(regles(an(n({ chefs: [] })))).toEqual(['avis-vide']));
});

describe('Copilote : ensemble', () => {
  it('ordre du jour : retard, puis à corriger, puis à faire ; les attentes sont écartées', () => {
    const c = (urgence: number, date?: string, attente?: boolean) => ({ conseil: { urgence, date, attente, cle: `${urgence}${date}` } as Conseil });
    expect(trier([c(3), c(2), c(0, '2026-12-21'), c(1), c(0, '2026-12-01'), c(3, '2027-01-01', true)]).map((x) => x.conseil.cle)).toEqual(['02026-12-01', '02026-12-21', '1undefined', '2undefined', '3undefined']);
  });
  it('un conseil masqué revient quand la situation change', () => {
    const a = an(dos({ impotsControles: ['TVA', 'IPR'] }), [ctl()]), m = { [un(a, 'impots').cle]: 'masque' as const };
    expect(situation(a, m).conseil!.regle).toBe('nonlieu'); expect(situation(an(dos({ impotsControles: ['TVA', 'IPR', 'IM'] }), [ctl()]), m).conseil!.regle).toBe('impots');
  });
  it('dossier vide, ancien dossier et tous les modules, avec les vrais calculs', () => {
    expect(situation(analyserDossier(nouveauDossier(), PARAM_DEFAUT)).conseil!.regle).toBe('ident');
    expect(resume(suivre(nouveauDossier(), PARAM_DEFAUT, [], {}))).toBe('Étape 1 sur 5 : compléter l’identification');
    const { reponseContribuable: _r, ...vieux } = dos({ notification: '2026-12-01', chefs: [chef()] }); expect(() => analyserDossier(vieux as Dossier, PARAM_DEFAUT)).not.toThrow();
    for (const m of MODULES_CONTROLE) {
      const p = m.periodicite === 'mensuel' ? '2026-03' : '2026', k = m.champs.find((c) => c.type === 'montant')!.id;
      const a = analyserDossier(dos({ controles: { x: { module: m.id, periode: p, valeurs: { [k]: 5 }, maj: '' } } }), PARAM_DEFAUT);
      expect(a.conseils.length).toBeGreaterThan(0); expect(JSON.stringify(a)).not.toMatch(/undefined|NaN|null/);
    }
  });
  it('chaque lettre existe et chaque article s’ouvre dans la recherche', () => {
    const tous = [an(dos({ avisDate: '', avisRecu: '', premiereIntervention: '' })), an(dos(), [ctl({ manquements: [piece('v', 'x')] })]), an(dos(), [ctl()]), an(dos({ chefs: [chef()] })), ...[{}, { reponseContribuable: { ref: '1', date: J } }, { chefs: [chef({ procedure: 'office' })] }].map((x) => an(dos({ chefs: [chef()], notification: '2026-12-01', ...x })))].flatMap((a) => a.conseils);
    for (const c of tous) if ('lettre' in c.action.vers) { const id = c.action.vers.lettre; expect(LETTRES.some((l) => l.id === id)).toBe(true); }
    const index = indexer(entreesDeBase()); for (const b of new Set(tous.flatMap((c) => c.bases))) expect(chercher(b, index, 1).length > 0 || code.includes(`Article ${b.split('art. ')[1]} :`), b).toBe(true);
    for (const c of tous) expect(c.bases.length > 0 || !!c.source).toBe(true);
  });
  it('périodes lisibles', () => { expect(periodeLisible('2026-08')).toBe('août 2026'); expect(periodeLisible('2026')).toBe('2026'); });
});

describe('Copilote : marques chiffrées', () => {
  beforeEach(async () => { await toutEffacer(); });
  it('masquer, réafficher un dossier, sauvegarder', async () => {
    const p = await creerProfil('A', '123456'); expect(await lireMarques()).toEqual({});
    await Promise.all([marquerConseil('A|x|1', 'masque'), marquerConseil('B|y|1', 'fait')]);
    expect(await lireMarques()).toEqual({ 'A|x|1': 'masque', 'B|y|1': 'fait' }); expect(await reafficher('A')).toEqual({ 'B|y|1': 'fait' });
    verrouiller(); await ouvrirProfil(p, '123456'); expect(await lireMarques()).toEqual({ 'B|y|1': 'fait' });
    const t = await (await exporterSauvegarde('motdepasse')).text(); expect(t).not.toContain('B|y');
    await toutEffacer(); await creerProfil('B', '999999'); await importerSauvegarde(t, 'motdepasse'); expect(await lireMarques()).toEqual({ 'B|y|1': 'fait' });
  });
});
