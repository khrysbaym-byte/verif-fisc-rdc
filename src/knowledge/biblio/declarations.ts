// Modèles de déclarations. « formulaire » : la structure suit l'imprimé officiel de la DGI. « preparation » : aucun
// imprimé vierge officiel n'a été trouvé, la feuille suit la loi et le formulaire de la DGI prévaut.
// Les exemples sont fictifs ; tous les totaux sont calculés par les moteurs de l'application.
import type { ImpotBib, Service } from './catalogue';
import { TAUX } from '../rates';
import { r2 } from '../../engine/num';
import { calculIPR } from '../../engine/ipr';
import { irppAnnuel } from '../../engine/irpp';

export type Valeurs = Record<string, string>;
export type Lire = (cle: string) => number;
type Calc = (g: Lire) => number;
export interface ChampD { k: string; l: string; ex?: string; num?: boolean }
export interface ColD { k: string; l: string }
/** Cellule : true = à remplir, fonction = calculée, texte = imprimé ; absente = grisée. */
export interface LigneD { n: string; l: string; c: Record<string, true | Calc | string>; fort?: boolean }
export interface ColT { k: string; l: string; num?: boolean; total?: boolean; calc?: (g: (col: string) => number, decl: Lire) => number }
export type Section =
  | { t: string; champs: ChampD[] }
  | { t: string; cols: ColD[]; lignes: LigneD[] }
  | { t: string; table: string; colonnes: ColT[]; nb: number }
  | { t: string; texte: string[] };
export interface Declaration {
  id: string; titre: string; court: string; impots: ImpotBib[]; services: Service[]; nature: 'formulaire' | 'preparation'; code?: string;
  periode: string; echeance: string; vigueur: string; bases: string[]; source: string; sections: Section[]; exemple: Valeurs; conseils: string[]; url?: string;
}
const T = (id: string) => { const t = TAUX.find((x) => x.id === id); if (!t) throw new Error('Taux inconnu : ' + id); return t.valeur; };
const pc = (x: number) => (x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %';
const A = (n: string) => `Loi 004/2003 art. ${n}`;
const NS = 'https://dgi.gouv.cd/wp-content/uploads/2025/10/';

const ident = (x: ChampD[] = []): Section => ({ t: 'I. Identification du redevable', champs: [
  { k: 'nom', l: 'Nom ou raison sociale', ex: 'SOCIÉTÉ EXEMPLE SARL' }, { k: 'sigle', l: 'Sigle', ex: 'EXEMPLE' }, { k: 'nif', l: 'Numéro Impôt', ex: 'A0000000X' },
  { k: 'adresse', l: 'Adresse physique', ex: 'Avenue Exemple n° 1, Gombe, Kinshasa' }, { k: 'tel', l: 'Téléphone', ex: '000 000 000' }, { k: 'mail', l: 'Adresse e-mail', ex: 'contact@exemple.cd' }, ...x] });
const entete = (periode: string, ex: string): Section => ({ t: 'Déclaration', champs: [{ k: 'service', l: 'Service', ex: 'Centre des Impôts' }, { k: 'periode', l: periode, ex }] });
const paiement: Section = { t: 'Mode de paiement', champs: [{ k: 'mode', l: 'Virement, chèque certifié ou autre', ex: 'Virement' }, { k: 'banque', l: 'Banque', ex: 'BANQUE EXEMPLE SA' }, { k: 'refpaie', l: 'Référence du paiement', ex: 'OV 0001' }] };
const signature: Section = { t: 'Signature', champs: [{ k: 'lieudate', l: 'Fait à, le', ex: 'Kinshasa, le ……………' }, { k: 'signataire', l: 'Nom et qualité du signataire', ex: 'Le gérant' }] };
const reserve: Section = { t: 'Réservé à l’Administration', texte: ['Date de réception, numéro de dépôt, quittance et cachet : à ne pas remplir.'] };
const fin = [paiement, signature, reserve];

// ------------------------------------------------------------------ TVA (NS 01/215/2025)
const n16 = T('tva.taux'), n8 = T('tva.r8');
const opTva = (n: string, l: string, t: number): LigneD => ({ n, l, c: { a: true, b: (g) => r2(g('a' + n) * t) } });
const TVA: Declaration = {
  id: 'tva', titre: 'Déclaration mensuelle de la taxe sur la valeur ajoutée', court: 'TVA mensuelle', impots: ['TVA'], services: ['tva', 'assiette'], nature: 'formulaire', periode: 'Chaque mois', echeance: 'Le 15 du mois suivant', vigueur: 'Formulaire diffusé en 2025',
  bases: ['O.-L. 10/001 art. 60', 'LF 25/060 art. 48', 'LFR 26/032 art. 13'], source: 'Note de service n° 01/215/2025', url: NS + 'Note-de-Service-N°-01-215-DGI-DG-CR-GM-2025.pdf',
  conseils: ['Déposez la déclaration même sans opération, avec la mention « Néant ».', 'Joignez l’annexe I pour les opérations exonérées et l’annexe IX pour le chiffre d’affaires par point de vente.',
    'Le formulaire imprime seulement les taux de 16 %, 8 % et 0 %. Les taux de 5 % et de 1 %, en vigueur en 2026, n’ont pas de ligne : demandez à votre service où les inscrire.',
    'Sur l’imprimé, certains renvois de lignes sont décalés d’un numéro. Ici, les calculs suivent les libellés : 35 = 33 − 34 et 38 = 32 + 36 + 37.'],
  sections: [entete('Mois et année', 'Septembre 2026'), ident(),
    { t: 'II. Opérations réalisées', cols: [{ k: 'a', l: 'Chiffre d’affaires encaissé ou facturé (a)' }, { k: 'b', l: 'TVA collectée (b)' }], lignes: [
      opTva('1', 'Livraisons de biens à 16 %', n16), opTva('2', 'Prestations de services à 16 %', n16), opTva('3', 'Livraisons de biens à soi-même à 16 %', n16), opTva('4', 'Prestations de services à soi-même à 16 %', n16), opTva('5', 'Marchés publics à financement extérieur à 16 %', n16), opTva('6', 'Importations des entreprises minières à 16 %', n16),
      opTva('7', 'Livraisons de biens à 8 %', n8), opTva('8', 'Prestations de services à 8 %', n8), opTva('9', 'Livraisons de biens à soi-même à 8 %', n8), opTva('10', 'Prestations de services à soi-même à 8 %', n8), opTva('11', 'Marchés publics à financement extérieur à 8 %', n8), opTva('12', 'Importations des entreprises minières à 8 %', n8),
      { n: '13', l: 'Exportations et opérations assimilées à 0 %', c: { a: true, b: () => 0 } }, { n: '14', l: 'Opérations exonérées', c: { a: true } }, { n: '15', l: 'Opérations non imposables', c: { a: true } },
      { n: '16', l: 'Total', fort: true, c: { a: (g) => { let s = 0; for (let i = 1; i <= 15; i++) s += g('a' + i); return r2(s); }, b: (g) => { let s = 0; for (let i = 1; i <= 13; i++) s += g('b' + i); return r2(s); } } }] },
    { t: 'III. Opérations des prestataires non établis en RDC', cols: [{ k: 'c', l: 'Montant (c)' }, { k: 'd', l: 'TVA à 16 % (d)' }], lignes: [{ n: '17', l: 'Prestations reçues de non-établis', c: { c: true, d: (g) => r2(g('c17') * n16) } }] },
    { t: 'IV. Déductions', cols: [{ k: 'e', l: 'Importations (e)' }, { k: 'f', l: 'Achats locaux (f)' }, { k: 'g', l: 'Total (g)' }], lignes: [
      ...([['18', 'Immobilisations'], ['19', 'Marchandises'], ['20', 'Matières premières'], ['21', 'Autres biens et services']] as const).map(([n, l]): LigneD => ({ n, l, c: { e: true, f: true, g: (g) => r2(g('e' + n) + g('f' + n)) } })),
      { n: '22', l: 'Total de la TVA supportée', fort: true, c: { e: (g) => r2(g('e18') + g('e19') + g('e20') + g('e21')), f: (g) => r2(g('f18') + g('f19') + g('f20') + g('f21')), g: (g) => r2(g('e22') + g('f22')) } },
      { n: '23', l: 'Pourcentage de déduction (%)', c: { g: true } }, { n: '24', l: 'TVA déductible du mois', c: { g: (g) => r2(g('g22') * g('g23') / 100) } }, { n: '25', l: 'Report du crédit du mois précédent', c: { g: true } }, { n: '26', l: 'Total de la TVA déductible', fort: true, c: { g: (g) => r2(g('g24') + g('g25')) } }] },
    { t: 'V. Régularisations', cols: [{ k: 'h', l: 'Montant (h)' }], lignes: [{ n: '27', l: 'Reversement de TVA', c: { h: true } }, { n: '28', l: 'Complément de déductions', c: { h: true } }, { n: '29', l: 'TVA retenue à la source par les entreprises minières', c: { h: true } }, { n: '30', l: 'Récupération de TVA sur marchés publics', c: { h: true } }, { n: '31', l: 'Correction du crédit de TVA reportable', c: { h: true } }] },
    { t: 'VI. Calcul de l’impôt', cols: [{ k: 'i', l: 'Montant (i)' }], lignes: [
      { n: '32', l: 'TVA nette à verser', c: { i: (g) => Math.max(0, solde(g)) } }, { n: '33', l: 'Crédit de TVA', c: { i: (g) => Math.max(0, -solde(g)) } }, { n: '34', l: 'Remboursement de crédit demandé', c: { i: true } }, { n: '35', l: 'Crédit de TVA reportable (33 − 34)', c: { i: (g) => r2(g('i33') - g('i34')) } },
      { n: '36', l: 'TVA sur marchés publics à financement extérieur (5 + 11)', c: { i: (g) => r2(g('b5') + g('b11')) } }, { n: '37', l: 'TVA pour compte de tiers', c: { i: true } }, { n: '38', l: 'Montant à payer (32 + 36 + 37)', fort: true, c: { i: (g) => r2(g('i32') + g('i36') + g('i37')) } }] }, ...fin],
  exemple: { a1: '50000000', a2: '20000000', a7: '10000000', a13: '5000000', a14: '2000000', c17: '3000000', e19: '3200000', f18: '1600000', f19: '2400000', f21: '480000', g23: '100', g25: '500000' },
};
/** Ligne 32 ou 33 : TVA collectée + non-établis + reversements − marchés publics − déductions − compléments − retenues. */
function solde(g: Lire): number { return r2(g('b16') + g('d17') + g('h27') + g('h30') - g('b5') - g('b11') - g('g26') - g('h28') - g('h29')); }

const ANNEXES: Declaration[] = [
  { ...base('tva1', 'Annexe I à la déclaration de TVA : opérations exonérées', 'TVA, annexe I', ['TVA'], ['tva', 'assiette']), source: 'Note de service n° 01/215/2021', url: NS + 'note-tva.pdf', periode: 'Chaque mois', echeance: 'Avec la déclaration de TVA', bases: ['O.-L. 10/001 art. 15', 'O.-L. 10/001 art. 60'], vigueur: 'Annexe diffusée en 2021',
    conseils: ['Indiquez pour chaque ligne l’article qui prévoit l’exonération.', 'Le total doit être égal à la ligne 14 de la déclaration.'],
    sections: [entete('Mois et année', 'Septembre 2026'), ident(), { t: 'Détail des opérations exonérées', table: 't', nb: 14, colonnes: [{ k: 'des', l: 'Désignation (bien ou service)' }, { k: 'val', l: 'Valeur en FC', num: true, total: true }, { k: 'base', l: 'Base de l’exonération' }] }, signature],
    exemple: { 't.1.des': 'Bien exonéré (exemple)', 't.1.val': '1500000', 't.1.base': 'Article de loi applicable', 't.2.des': 'Service exonéré (exemple)', 't.2.val': '500000', 't.2.base': 'Article de loi applicable' } },
  { ...base('tva2', 'Annexe II à la déclaration de TVA : retenue à la source', 'TVA, annexe II', ['TVA'], ['tva', 'assiette']), source: 'Note de service n° 01/215/2021', url: NS + 'note-tva.pdf', periode: 'Chaque mois', echeance: 'Avec la déclaration de TVA', bases: ['O.-L. 10/001 art. 60'], vigueur: 'Annexe diffusée en 2021',
    conseils: ['À remplir seulement par l’entreprise publique ou l’établissement public.', 'Le total de la TVA doit être égal à la ligne 29 de la déclaration.'],
    sections: [entete('Mois et année', 'Septembre 2026'), ident(), { t: 'Détail de la retenue à la source', table: 't', nb: 10, colonnes: [{ k: 'nif', l: 'Numéro Impôt de l’entreprise minière' }, { k: 'nom', l: 'Dénomination sociale' }, { k: 'fac', l: 'Facture n°' }, { k: 'date', l: 'Date' }, { k: 'ttc', l: 'Montant TTC', num: true, total: true }, { k: 'tva', l: 'TVA', num: true, total: true, calc: (g) => r2(g('ttc') * n16 / (1 + n16)) }] }, signature],
    exemple: { 't.1.nif': 'A0000001X', 't.1.nom': 'MINE EXEMPLE SA', 't.1.fac': 'F-001', 't.1.date': '10/09/2026', 't.1.ttc': '11600000' } },
  { ...base('tva9', 'Annexe IX à la déclaration de TVA : chiffre d’affaires par province et point de vente', 'TVA, annexe IX', ['TVA'], ['tva', 'assiette']), source: 'Note de service n° 01/240/2024', url: NS + 'NOTE-DE-SERVICE-N°01-240-3.pdf', periode: 'Chaque mois', echeance: 'Avec la déclaration de TVA', bases: ['O.-L. 10/001 art. 60'], vigueur: 'Annexe diffusée en 2024',
    conseils: ['Le total des points de vente doit être égal au total de la déclaration.'],
    sections: [entete('Mois et année', 'Septembre 2026'), ident(), { t: 'Détail du chiffre d’affaires', table: 't', nb: 15, colonnes: [{ k: 'prov', l: 'Province' }, { k: 'pt', l: 'Point de vente' }, { k: 'imp', l: 'Imposable (1)', num: true, total: true }, { k: 'exo', l: 'Exonéré (2)', num: true, total: true }, { k: 'non', l: 'Non imposable (3)', num: true, total: true }, { k: 'tot', l: 'Total (1 + 2 + 3)', num: true, total: true, calc: (g) => r2(g('imp') + g('exo') + g('non')) }, { k: 'tva', l: 'TVA collectée', num: true, total: true }] }, signature],
    exemple: { 't.1.prov': 'Kinshasa', 't.1.pt': 'Magasin 1', 't.1.imp': '45000000', 't.1.exo': '2000000', 't.1.tva': '7200000', 't.2.prov': 'Haut-Katanga', 't.2.pt': 'Magasin 2', 't.2.imp': '25000000', 't.2.tva': '4000000' } },
  { ...base('tvaass', 'Déclaration d’assujettissement à la TVA', 'Assujettissement TVA', ['TVA'], ['tva', 'assiette']), source: 'Formulaire publié par la DGI', url: 'https://dgi.gouv.cd/wp-content/uploads/2025/09/declaration_d_assujetissement_tva.pdf', periode: 'Une seule fois', echeance: 'Le 15 du mois qui suit le franchissement du seuil ou le début d’activité', bases: ['O.-L. 10/001 art. 57'], vigueur: 'Formulaire publié par la DGI',
    conseils: ['Joignez la preuve du chiffre d’affaires : plan de trésorerie prévisionnel ou récapitulatif des opérations.', 'Entreprise existante : chiffre d’affaires cumulé. Entreprise nouvelle : montant prévu pour l’année.'],
    sections: [ident([{ k: 'franch', l: 'Mois de franchissement du seuil', ex: 'Septembre 2026' }, { k: 'debut', l: 'Date de début d’activité', ex: '01/02/2025' }]), { t: 'II. Nature des opérations', champs: [{ k: 'liv', l: 'Livraison de biens (X)', ex: 'X' }, { k: 'pres', l: 'Prestation de services (X)', ex: '' }, { k: 'exp', l: 'Exportation (X)', ex: '' }] }, { t: 'III. Chiffre d’affaires', champs: [{ k: 'caex', l: 'Entreprise existante (FC)', ex: '95000000', num: true }, { k: 'canv', l: 'Entreprise nouvelle (FC)', ex: '', num: true }] }, signature, reserve], exemple: {} },
];
function base(id: string, titre: string, court: string, impots: ImpotBib[], services: Service[]): Pick<Declaration, 'id' | 'titre' | 'court' | 'impots' | 'services' | 'nature'> { return { id, titre, court, impots, services, nature: 'formulaire' }; }
const prep = (id: string, titre: string, court: string, impots: ImpotBib[], code?: string) => ({ id, titre, court, impots, services: ['assiette'] as Service[], nature: 'preparation' as const, ...(code ? { code } : {}) });

// ------------------------------------------------------------------ Impôts annuels
const L = (n: string, l: string, c: true | Calc, fort = false): LigneD => ({ n, l, c: { m: c }, fort });
const M: ColD[] = [{ k: 'm', l: 'Montant (FC)' }];
const isT = T('is.taux'), isMin = T('is.minimum');
const NOFORM = 'Aucun formulaire vierge officiel n’a été trouvé pour cet impôt de 2026. Cette feuille prépare les chiffres ; le formulaire de la DGI prévaut.';
const ANNUELS: Declaration[] = [
  { ...prep('is', 'Impôt sur les sociétés : feuille de préparation', 'IS annuel', ['IS']), periode: 'Chaque année', echeance: 'Le 30 avril de l’année suivante', vigueur: 'Exercices ouverts à partir de 2026', bases: [A('12'), 'LF 25/060 art. 18', 'Loi 23/053 art. 56', 'Loi 23/053 art. 57', 'LF 25/060 art. 31'], source: 'Loi n° 23/053 et loi de finances n° 25/060',
    conseils: [NOFORM, 'L’impôt ne peut pas être inférieur à 1 % du chiffre d’affaires déclaré.', 'Joignez les états financiers et les annexes. Le procès-verbal d’assemblée se dépose dans les dix jours de sa tenue (art. 13 bis).'],
    sections: [entete('Exercice', '2026'), ident(), { t: 'II. Résultat fiscal', cols: M, lignes: [L('1', 'Chiffre d’affaires hors taxes', true), L('2', 'Résultat comptable avant impôt (négatif si perte)', true), L('3', 'Réintégrations : charges non déductibles', true), L('4', 'Déductions : produits non imposables', true), L('5', 'Résultat avant déficits (2 + 3 − 4)', (g) => r2(g('m2') + g('m3') - g('m4')), true), L('6', 'Déficits antérieurs reportables utilisés', true), L('7', 'Bénéfice imposable', (g) => Math.max(0, r2(g('m5') - g('m6'))), true)] },
      { t: 'III. Calcul de l’impôt', cols: M, lignes: [L('8', `Impôt au taux de ${pc(isT)}`, (g) => r2(g('m7') * isT)), L('9', `Minimum : ${pc(isMin)} du chiffre d’affaires`, (g) => r2(g('m1') * isMin)), L('10', 'Impôt dû (le plus élevé des deux)', (g) => Math.max(g('m8'), g('m9')), true), L('11', 'Acomptes provisionnels versés', true), L('12', 'Solde à payer', (g) => Math.max(0, r2(g('m10') - g('m11'))), true), L('13', 'Trop-perçu', (g) => Math.max(0, r2(g('m11') - g('m10'))))] }, ...fin],
    exemple: { m1: '800000000', m2: '90000000', m3: '14000000', m4: '4000000', m6: '10000000', m11: '16000000' } },
  { ...prep('irppreel', 'IRPP, régime réel : feuille de préparation', 'IRPP réel annuel', ['IRPP']), periode: 'Chaque année', echeance: 'Le 30 avril de l’année suivante', vigueur: 'Revenus à partir de 2026', bases: ['Loi 23/053 art. 118', 'Loi 23/053 art. 122', 'Loi 23/053 art. 123', 'LF 25/060 art. 31'], source: 'Loi n° 23/053',
    conseils: [NOFORM, 'Le revenu est arrondi au millier inférieur. L’impôt ne dépasse pas 30 % du revenu imposable.', 'La réduction de 2 % par personne à charge s’applique à neuf personnes au plus.'],
    sections: [entete('Année', '2026'), ident(), { t: 'II. Revenu imposable', cols: M, lignes: [L('1', 'Chiffre d’affaires ou recettes hors taxes', true), L('2', 'Charges déductibles', true), L('3', 'Bénéfice fiscal (1 − 2)', (g) => Math.max(0, r2(g('m1') - g('m2'))), true), L('4', 'Déficits et charges déductibles du revenu global', true), L('5', 'Revenu net global', (g) => Math.max(0, r2(g('m3') - g('m4'))), true), L('6', 'Nombre de personnes à charge', true)] },
      { t: 'III. Calcul de l’impôt', cols: M, lignes: [L('7', 'Impôt au barème, plafonné à 30 %', (g) => irppAnnuel(g('m5'), 0).impot118), L('8', 'Réduction pour personnes à charge', (g) => irppAnnuel(g('m5'), g('m6')).reduction), L('9', `Minimum : ${pc(T('irpp.minimum'))} du chiffre d’affaires`, (g) => r2(g('m1') * T('irpp.minimum'))), L('10', 'Impôt dû', (g) => Math.max(irppAnnuel(g('m5'), g('m6')).impot, g('m9')), true), L('11', 'Acomptes et retenues à la source', true), L('12', 'Solde à payer', (g) => Math.max(0, r2(g('m10') - g('m11'))), true)] }, ...fin],
    exemple: { nom: 'Contribuable Exemple', m1: '350000000', m2: '300000000', m4: '2000000', m6: '3', m11: '6000000' } },
  { ...prep('irpppe', 'IRPP, petites entreprises : feuille de préparation', 'Petite entreprise', ['IRPP']), periode: 'Chaque année', echeance: '60 % au 31 janvier, 40 % au 30 avril', vigueur: 'À partir de 2026', bases: ['Loi 23/053 art. 109', 'Loi 23/053 art. 127', 'Loi 23/052 art. 57 quater'], source: 'Lois n° 23/052 et 23/053',
    conseils: [NOFORM, 'Régime ouvert de 25 000 001 à 300 000 000 FC de chiffre d’affaires hors taxes.', 'En cas d’activité mixte, le taux suit l’activité principale.'],
    sections: [entete('Année', '2026'), ident(), { t: 'II. Calcul de l’impôt', cols: M, lignes: [L('1', 'Chiffre d’affaires, activité principale de vente', true), L('2', 'Chiffre d’affaires, activité principale de services', true), L('3', `Impôt : ${pc(T('irpp.pe.vente'))} de la ligne 1`, (g) => r2(g('m1') * T('irpp.pe.vente'))), L('4', `Impôt : ${pc(T('irpp.pe.service'))} de la ligne 2`, (g) => r2(g('m2') * T('irpp.pe.service'))), L('5', 'Impôt dû', (g) => r2(g('m3') + g('m4')), true), L('6', '1re quotité, au 31 janvier (60 %)', (g) => r2(g('m5') * T('irpp.pe.quotite1'))), L('7', '2e quotité, au 30 avril (40 %)', (g) => r2(g('m5') - g('m6')))] }, ...fin],
    exemple: { nom: 'ÉTABLISSEMENT EXEMPLE', m1: '120000000' } },
  { ...prep('irppmicro', 'IRPP, micro-entreprises : feuille de préparation', 'Micro-entreprise', ['IRPP']), periode: 'Chaque année', echeance: 'Le 30 avril', vigueur: 'À partir de 2026', bases: ['Loi 23/053 art. 107', 'Loi 23/053 art. 128'], source: 'Loi n° 23/053 et document DGI sur l’IS et l’IRPP',
    conseils: [NOFORM, 'Régime ouvert jusqu’à 25 000 000 FC de chiffre d’affaires.', 'Le forfait est fixé par arrêté : 30 USD selon le document de la DGI. L’arrêté lui-même n’a pas été lu.'],
    sections: [entete('Année', '2026'), ident(), { t: 'II. Calcul de l’impôt', cols: M, lignes: [L('1', 'Chiffre d’affaires de l’année', true), L('2', 'Taux de change officiel (FC pour 1 USD)', true), L('3', 'Forfait : 30 USD convertis', (g) => r2(g('m2') * T('irpp.micro')), true)] }, ...fin],
    exemple: { nom: 'ATELIER EXEMPLE', m1: '18000000', m2: '2500' } },
  { ...base('acompte', 'Bordereau de versement d’acompte provisionnel', 'Acompte provisionnel', ['IS', 'IRPP'], ['assiette', 'recouvrement']), source: 'Note de service n° 01/062/2022, taux mis à jour', url: NS + '20220412133854.pdf', periode: 'Trois fois par an', echeance: '25 juillet, 25 septembre et 25 novembre', vigueur: 'Échéances et taux de 2026', bases: [A('57'), 'LF 25/060 art. 31', A('98 bis')],
    conseils: ['Le bordereau de 2022 imprime 20 % pour le deuxième acompte. La loi de 2026 prévoit 30 %, 30 % et 20 %.', 'Un acompte non versé entraîne une amende de 50 % de son montant.', 'La base comprend l’impôt déclaré l’année précédente et les suppléments établis par l’Administration, même contestés.'],
    sections: [entete('Acompte et exercice', '1er acompte, exercice 2026'), ident(), { t: 'II. Calcul des acomptes', cols: M, lignes: [L('1', 'Impôt déclaré de l’exercice précédent', true), L('2', 'Suppléments établis par l’Administration', true), L('3', 'Base des acomptes (1 + 2)', (g) => r2(g('m1') + g('m2')), true), L('4', `1er acompte, au 25 juillet (${pc(T('is.acompte1'))})`, (g) => r2(g('m3') * T('is.acompte1'))), L('5', `2e acompte, au 25 septembre (${pc(T('is.acompte2'))})`, (g) => r2(g('m3') * T('is.acompte2'))), L('6', `3e acompte, au 25 novembre (${pc(T('is.acompte3'))})`, (g) => r2(g('m3') * T('is.acompte3')))] }, ...fin],
    exemple: { m1: '27000000', m2: '3000000' } },
  { ...base('ibp', 'Déclaration de l’impôt sur les bénéfices et profits, grandes et moyennes entreprises', 'IBP (avant 2026)', ['IBP'], ['assiette']), source: 'Note de service n° 01/163/2024', url: NS + 'DGI-1.pdf', periode: 'Chaque année', echeance: 'Le 30 avril de l’année suivante', vigueur: 'Exercices jusqu’à 2025', bases: [A('12'), A('13')],
    conseils: ['Feuille du droit commun. Avant 2026, une entreprise de moins de 80 millions FC de chiffre d’affaires suit le régime des petites ou des micro-entreprises, sauf option écrite (art. 2 à 11 O.-L. n° 13/006).', 'La loi fixe le minimum à 1 % du chiffre d’affaires déclaré (art. 92 O.-L. n° 69/009) ; l’imprimé le calcule sur le total des produits. Si l’activité a commencé dans l’année, il se compte par douzième.', 'Pour les exercices ouverts à partir de 2026, utilisez la feuille de l’impôt sur les sociétés.', 'Les produits de la ligne 1 correspondent aux comptes 70, 71, 72, 75, 77, 78 et 81.'],
    sections: [entete('Exercice', '2025'), ident(), { t: 'II. Régime fiscal', champs: [{ k: 'regime', l: 'Régime', ex: 'Droit commun' }] }, { t: 'III. Calcul de l’impôt', cols: M, lignes: [L('1', 'Total des produits', true), L('2', 'Résultat fiscal (négatif si déficit)', true), L('3', `Impôt dû : ${pc(T('ibp.taux'))}, au moins 1/100 de la ligne 1`, (g) => Math.max(r2(Math.max(0, g('m2')) * T('ibp.taux')), r2(g('m1') / 100)), true), L('4', 'Acomptes provisionnels versés', true), L('5', 'Solde à payer', (g) => Math.max(0, r2(g('m3') - g('m4'))), true), L('6', 'Trop-perçu', (g) => Math.max(0, r2(g('m4') - g('m3'))))] }, ...fin],
    exemple: { m1: '600000000', m2: '75000000', m4: '18000000' } },
];

// ------------------------------------------------------------------ Salaires
const salIrpp = (net: number, p: number) => r2(irppAnnuel(net * 12, p).impot / 12);
const inpp = (n: number) => (n > 300 ? T('inpp.4') : n > 50 ? T('inpp.3') : T('inpp.2'));
const dmu = (n: string, l: string, ipr: true | Calc, iere = false): LigneD => ({ n, l, c: { nb: true, brut: true, net: true, ipr, ...(iere ? { ier: (g: Lire) => r2(g('brut' + n) * T('iere.taux')) } : {}), tot: (g) => r2(g('ipr' + n) + g('ier' + n)) } });
const SALAIRES: Declaration[] = [
  { ...prep('irppsal', 'IRPP sur les salaires : feuille de préparation mensuelle', 'Salaires (2026)', ['IRPP'], 'IRPPDR1'), periode: 'Chaque mois', echeance: 'Le 15 du mois suivant', vigueur: 'Salaires à partir de janvier 2026', bases: ['Loi 23/053 art. 118', 'Loi 23/053 art. 119', 'Loi 23/053 art. 123', 'Loi 23/052 art. 18'], source: 'Loi n° 23/053 ; code du formulaire : communiqué n° 01/048/2026', url: 'https://dgi.gouv.cd/wp-content/uploads/2026/11/Eche-15-nov.pdf',
    conseils: ['La déclaration se fait en ligne (DGE, CDI et certains CIS) ou sur le formulaire sécurisé de la DGI. Cette feuille prépare les montants.', 'Calcul : revenu net du mois × 12, barème annuel, réduction familiale, puis ÷ 12.', 'La déclaration annuelle des salaires se dépose au plus tard le 31 mars (art. 22 ter).'],
    sections: [entete('Mois et année', 'Octobre 2026'), ident(), { t: 'II. Calcul par salarié', table: 't', nb: 12, colonnes: [{ k: 'ref', l: 'Salarié' }, { k: 'brut', l: 'Brut imposable', num: true, total: true }, { k: 'cot', l: 'Cotisations déductibles', num: true, total: true }, { k: 'net', l: 'Revenu net', num: true, total: true, calc: (g) => Math.max(0, r2(g('brut') - g('cot'))) }, { k: 'pers', l: 'Personnes à charge', num: true }, { k: 'irpp', l: 'IRPP retenu', num: true, total: true, calc: (g) => salIrpp(g('net'), g('pers')) }] }, ...fin],
    exemple: { 't.1.ref': 'Salarié 1', 't.1.brut': '1200000', 't.1.cot': '60000', 't.1.pers': '2', 't.2.ref': 'Salarié 2', 't.2.brut': '2500000', 't.2.cot': '125000', 't.2.pers': '4', 't.3.ref': 'Salarié 3', 't.3.brut': '6000000', 't.3.cot': '300000', 't.3.pers': '0' } },
  { ...base('dmu', 'Déclaration mensuelle unique : IPR, IERE, ONEM, INPP et CNSS', 'DMU (modèle 2015)', ['IPR'], ['assiette']), source: 'Modèle de l’arrêté interministériel du 12/05/2015', periode: 'Chaque mois', echeance: 'Le 15 du mois suivant', vigueur: 'Partie impôt : salaires avant 2026', bases: [A('17')],
    conseils: ['Depuis 2026, l’impôt sur les salaires est l’IRPP : utilisez la feuille « Salaires (2026) » pour cette partie.', 'Depuis l’échéance de décembre 2026, le Fonds de solidarité de santé rejoint le guichet unique, d’abord pour la DGE et le CDI de Kinshasa. Son taux n’est pas dans le communiqué.', 'Pour les salariés imposables au barème, reportez l’impôt calculé salarié par salarié.', 'Les taux affichés sont ceux imprimés sur le modèle de 2015.', 'IPR : retirez d’abord la part CNSS du salarié (5 % depuis 2019, décret n° 18/041), puis 2 % de l’impôt par personne à charge, 9 au plus (art. 89 O.-L. n° 69/009). Le montant ne descend pas sous 2 000 FC par mois, 2 500 FC en 2024 et 2025.', 'ONEM : la presse annonce 0,5 % depuis août 2025 au lieu de 0,2 %. INPP : une hausse est annoncée pour 2026. Je n’ai pas lu ces arrêtés ; vérifiez le taux du mois auprès de l’organisme.'],
    sections: [entete('Mois et année', 'Décembre 2025'), ident([{ k: 'forme', l: 'Forme juridique', ex: 'SARL' }, { k: 'secteur', l: 'Secteur d’activité', ex: 'Commerce' }, { k: 'idnat', l: 'Identification nationale', ex: '00-000-X00000X' }, { k: 'rccm', l: 'RCCM', ex: 'CD/KIN/RCCM/00-X-00000' }, { k: 'aff', l: 'Affiliations CNSS, INPP, ONEM', ex: 'Numéros à compléter' }]),
      { t: 'A. I. IPR et IERE', cols: [{ k: 'nb', l: 'Nombre' }, { k: 'brut', l: 'Rémunérations brutes' }, { k: 'net', l: 'Rémunérations nettes' }, { k: 'ipr', l: 'IPR' }, { k: 'ier', l: 'IERE' }, { k: 'tot', l: 'Total' }], lignes: [
        { n: '1', l: 'Nationaux non imposables', c: { nb: true, brut: true, net: true } }, dmu('2', 'Nationaux imposables', true), { n: '3', l: 'Expatriés non imposables', c: { nb: true, brut: true, net: true } }, dmu('4', `Expatriés imposables (IERE ${pc(T('iere.taux'))})`, true, true), dmu('5', 'Associés actifs', true), dmu('6', 'Exploitant individuel', true),
        dmu('7', `Personnel occasionnel (${pc(T('ipr.occasionnel'))})`, (g) => r2(g('net7') * T('ipr.occasionnel'))), dmu('8', `Fin de contrat, nationaux (${pc(T('ipr.fincontrat'))})`, (g) => r2(g('net8') * T('ipr.fincontrat'))), dmu('9', `Fin de contrat, expatriés (${pc(T('ipr.fincontrat'))})`, (g) => r2(g('net9') * T('ipr.fincontrat'))),
        { n: '10', l: 'Total', fort: true, c: Object.fromEntries(['nb', 'brut', 'net', 'ipr', 'ier', 'tot'].map((k) => [k, ((g) => { let s = 0; for (let i = 1; i <= 9; i++) s += g(k + i); return r2(s); }) as Calc])) }] },
      { t: 'A. II à IV. Cotisations', cols: [{ k: 'm', l: 'Montant (FC)' }], lignes: [L('11', 'Rémunérations soumises à cotisation', true), L('12', 'Effectif de l’entreprise', true), L('13', `ONEM (${pc(T('onem'))})`, (g) => r2(g('m11') * T('onem'))), L('14', 'INPP, entreprise privée (3 % jusqu’à 50, 2 % de 51 à 300, 1 % au-delà)', (g) => r2(g('m11') * inpp(g('m12')))), L('15', `CNSS, pensions (${pc(T('cnss.pension'))})`, (g) => r2(g('m11') * T('cnss.pension'))), L('16', `CNSS, prestations aux familles (${pc(T('cnss.pf'))})`, (g) => r2(g('m11') * T('cnss.pf'))), L('17', `CNSS, risques professionnels (${pc(T('cnss.rp'))})`, (g) => r2(g('m11') * T('cnss.rp'))), L('18', 'Total général (impôts et cotisations)', (g) => r2(g('tot10') + g('m13') + g('m14') + g('m15') + g('m16') + g('m17')), true)] }, ...fin],
    exemple: { nb2: '10', brut2: '15000000', net2: '14250000', ipr2: String(r2(calculIPR(1425000).impot * 10)), nb4: '1', brut4: '8000000', net4: '7600000', ipr4: String(calculIPR(7600000).impot), nb7: '2', brut7: '600000', net7: '600000', m11: '23600000', m12: '13' } },
  { ...base('iprtrim', 'Quotité trimestrielle de l’IPR : personnel domestique et micro-entreprises', 'IPR trimestriel', ['IPR'], ['assiette']), source: 'Note de service n° 01/0169/2017', url: NS + 'note169.pdf', periode: 'Chaque trimestre', echeance: 'Le 15 du mois qui suit le trimestre', vigueur: 'Salaires avant 2026', bases: ['Arrêté 015/2017'],
    conseils: ['Les montants de 6 et 9 USD sont imprimés sur le formulaire. Ils correspondent aux forfaits annuels de 24 et 36 USD de l’A.M. n° 020 du 12/08/2017, art. 1er.', 'Je n’ai pas trouvé de texte qui maintient ces forfaits après l’entrée en vigueur de l’IRPP en 2026.'],
    sections: [entete('Année et trimestre', '2025, 4e trimestre'), ident(), { t: 'II. Calcul de l’impôt', cols: [{ k: 'a', l: 'Nombre d’employés (a)' }, { k: 'b', l: 'Taux forfaitaire (b)' }, { k: 'c', l: 'Taux de conversion (c)' }, { k: 'd', l: 'IPR en FC' }], lignes: [{ n: '1', l: 'Salariés domestiques', c: { a: true, b: '6 USD', c: true, d: (g) => r2(g('a1') * 6 * g('c1')) } }, { n: '2', l: 'Salariés des micro-entreprises', c: { a: true, b: '9 USD', c: true, d: (g) => r2(g('a2') * 9 * g('c2')) } }, { n: '3', l: 'Montant total à payer', fort: true, c: { d: (g) => r2(g('d1') + g('d2')) } }] }, ...fin],
    exemple: { a1: '2', c1: '2500', a2: '1', c2: '2500' } },
  { ...base('iprrecap', 'Déclaration récapitulative annuelle de l’IPR d’un salarié', 'IPR annuel du salarié', ['IPR'], ['assiette']), source: 'Formulaire publié par la DGI', url: 'https://dgi.gouv.cd/wp-content/uploads/2025/09/declaration-ipr.pdf', periode: 'Chaque année', echeance: 'À confirmer auprès du service', vigueur: 'Salaires avant 2026', bases: ['LF 23/056 art. 24'],
    conseils: ['Personnes à charge : situation au 1er janvier, 9 au plus, 2 % de réduction chacune (art. 89 à 91 O.-L. n° 69/009).', 'L’imprimé ne porte pas de date limite. La récapitulation annuelle de l’employeur, elle, était due au 15 février (art. 24 LF n° 23/056).', 'Le formulaire officiel prévoit trois employeurs. Ce modèle regroupe les douze mois d’un employeur : utilisez une feuille par employeur.', 'L’IPR à reporter est celui retenu chaque mois par l’employeur.'],
    sections: [entete('Exercice', '2025'), { t: 'I. Identification de l’employé', champs: [{ k: 'nom', l: 'Nom, post-nom et prénom', ex: 'Employé Exemple' }, { k: 'nif', l: 'Numéro Impôt', ex: 'A0000000X' }, { k: 'nat', l: 'Nationalité', ex: 'Congolaise' }, { k: 'piece', l: 'Pièce d’identité et numéro', ex: 'Carte d’identité n° 0000' }, { k: 'adresse', l: 'Adresse de résidence', ex: 'Avenue Exemple n° 1, Kinshasa' }, { k: 'charge', l: 'Personnes à charge', ex: '2' }, { k: 'emploi', l: 'Emploi principal', ex: 'Comptable' }] },
      { t: 'II. Employeur', champs: [{ k: 'enom', l: 'Employeur', ex: 'SOCIÉTÉ EXEMPLE SARL' }, { k: 'enif', l: 'Numéro Impôt', ex: 'A0000001X' }, { k: 'eadr', l: 'Adresse de l’employeur', ex: 'Avenue Exemple n° 2, Kinshasa' }] },
      { t: 'IV. Rémunérations perçues par mois', cols: [{ k: 'a', l: 'Brutes' }, { k: 'b', l: 'Nettes' }, { k: 'c', l: 'IPR' }], lignes: [...['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'].map((l, i): LigneD => ({ n: String(i + 1), l, c: { a: true, b: true, c: true } })), { n: '13', l: 'Total', fort: true, c: Object.fromEntries(['a', 'b', 'c'].map((k) => [k, ((g) => { let s = 0; for (let i = 1; i <= 12; i++) s += g(k + i); return r2(s); }) as Calc])) }] }, signature, reserve],
    exemple: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [['a' + (i + 1), '1500000'], ['b' + (i + 1), '1425000'], ['c' + (i + 1), String(calculIPR(1425000).impot)]]).flat()) },
];

// ------------------------------------------------------------------ Retenues et prélèvements 2026
const COM = 'https://dgi.gouv.cd/wp-content/uploads/2026/11/Eche-15-nov.pdf';
const retenue = (id: string, code: string, titre: string, court: string, impots: ImpotBib[], tauxId: string, benef: string, nature: string, bases: string[], ex: [string, string, string][], conseils: string[]): Declaration => {
  const t = T(tauxId);
  return { ...prep(id, titre + ' : feuille de préparation', court, impots, code), periode: 'Chaque mois', echeance: 'Le 15 du mois suivant', vigueur: 'À partir de 2026', bases, source: 'Loi n° 23/053 ; code du formulaire : communiqué n° 01/048/2026', url: COM,
    conseils: ['La DGI met les « formulaires sécurisés » à disposition sur son site et reçoit la télédéclaration. Cette feuille prépare les montants.', ...conseils],
    sections: [entete('Mois et année', 'Octobre 2026'), ident(), { t: 'II. Détail des sommes payées', table: 't', nb: 10, colonnes: [{ k: 'ben', l: benef }, { k: 'nat', l: nature }, { k: 'brut', l: 'Montant brut (FC)', num: true, total: true }, { k: 'imp', l: `Retenue (${pc(t)})`, num: true, total: true, calc: (g) => r2(g('brut') * t) }] }, ...fin],
    exemple: Object.fromEntries(ex.flatMap(([a, b, c], i) => [[`t.${i + 1}.ben`, a], [`t.${i + 1}.nat`, b], [`t.${i + 1}.brut`, c]])) };
};
const RETENUES: Declaration[] = [
  retenue('rcm', 'IRPPDR3', 'IRPP sur les revenus de capitaux mobiliers', 'Capitaux mobiliers', ['IRPP'], 'irpp.rcm', 'Bénéficiaire', 'Nature (dividende, intérêt…)', ['Loi 23/053 art. 120', 'Loi 23/052 art. 18 bis'], [['Associé Exemple', 'Dividende', '20000000'], ['Prêteur Exemple', 'Intérêts', '3000000']], ['Le régime mère-fille et les exonérations se vérifient avant de remplir la feuille.']),
  retenue('pv', 'IRPPDR4', 'IRPP sur les plus-values', 'Plus-values', ['IRPP'], 'irpp.pv', 'Cédant', 'Bien ou titre cédé', ['Loi 23/053 art. 120', 'Loi 23/052 art. 18 ter'], [['Cédant Exemple', 'Plus-value sur parts sociales', '12000000']], ['La colonne « montant » reçoit la plus-value déjà calculée, et non le prix de vente.', 'Les plus-values immobilières se calculent dans l’onglet Calculs.']),
  retenue('pnr', 'PS1', 'Prélèvement sur les prestataires de services non-résidents', 'Prestataires non-résidents', ['IS'], 'pnr.taux', 'Prestataire non-résident', 'Service facturé', ['Loi 23/053 art. 144', 'Loi 23/052 art. 22 bis'], [['Prestataire Exemple Ltd', 'Conseil', '25000000']], ['L’assiette est le montant brut des factures.', 'Assistance technique : depuis le 07/08/2026, un autre article la classe parmi les revenus passifs à 20 %. Demandez la position de la DGI.']),
  retenue('rcmnr', 'DPCM1', 'Prélèvement sur les revenus versés à des non-résidents', 'Capitaux, non-résidents', ['IS', 'IRPP'], 'rcmnr.taux', 'Bénéficiaire à l’étranger', 'Nature du revenu', ['LF 25/060 art. 39', 'LFR 26/032 art. 18'], [['Actionnaire Exemple Inc.', 'Dividende', '40000000']], ['Une convention fiscale peut prévoir un taux plus bas.']),
  retenue('expat', 'DPE1', 'Prélèvement exceptionnel sur les rémunérations des expatriés', 'Expatriés', ['IRPP'], 'expat.taux', 'Salarié expatrié', 'Fonction', ['Loi 23/053 art. 148', 'Loi 23/052 art. 19'], [['Expatrié 1', 'Directeur technique', '15000000']], ['Le prélèvement est à la charge de l’employeur.', 'Entreprises minières : l’article 244 bis du Code minier prévoit un taux réduit pendant les dix premières années.']),
];

// ------------------------------------------------------------------ Relevés
const RELEVES: Declaration[] = [
  { ...prep('clients', 'Liste annuelle des clients', 'Liste des clients', ['Tous']), periode: 'Chaque année', echeance: 'Le 31 mars', vigueur: 'Depuis 2025', bases: ['LF 24/011 art. 41'], source: 'Article 47 bis de la Loi n° 004/2003',
    conseils: ['Pour les fabricants, les importateurs et les ventes en gros ou en demi-gros.', 'Les colonnes sont celles exigées par la loi. Le dépôt en support numérique est accepté.'],
    sections: [entete('Année', '2026'), ident(), { t: 'Clients', table: 't', nb: 14, colonnes: [{ k: 'nom', l: 'Identité' }, { k: 'adr', l: 'Adresse et boîte postale' }, { k: 'nif', l: 'Numéro Impôt' }, { k: 'ht', l: 'Achats hors taxes', num: true, total: true }, { k: 'tva', l: 'TVA facturée', num: true, total: true }] }, signature],
    exemple: { 't.1.nom': 'CLIENT EXEMPLE 1', 't.1.adr': 'Kinshasa, Limete', 't.1.nif': 'A0000002X', 't.1.ht': '30000000', 't.1.tva': '4800000', 't.2.nom': 'CLIENT EXEMPLE 2', 't.2.adr': 'Matadi', 't.2.nif': 'A0000003X', 't.2.ht': '12000000', 't.2.tva': '1920000' } },
  { ...prep('fournisseurs', 'Liste annuelle des fournisseurs', 'Liste des fournisseurs', ['Tous']), periode: 'Chaque année', echeance: 'Le 31 mars', vigueur: 'Depuis 2026', bases: ['LF 25/060 art. 30'], source: 'Article 47 ter de la Loi n° 004/2003',
    conseils: ['Pour toute personne soumise à l’IS ou à l’IRPP, même exonérée.', 'Les colonnes sont celles exigées par la loi.'],
    sections: [entete('Année', '2026'), ident(), { t: 'Fournisseurs', table: 't', nb: 14, colonnes: [{ k: 'nom', l: 'Identité' }, { k: 'adr', l: 'Adresse et boîte postale' }, { k: 'nif', l: 'Numéro Impôt' }, { k: 'ht', l: 'Montant hors taxes', num: true, total: true }, { k: 'tva', l: 'TVA', num: true, total: true }, { k: 'ttc', l: 'Montant TTC payé', num: true, total: true, calc: (g) => r2(g('ht') + g('tva')) }] }, signature],
    exemple: { 't.1.nom': 'FOURNISSEUR EXEMPLE 1', 't.1.adr': 'Kinshasa, Gombe', 't.1.nif': 'A0000004X', 't.1.ht': '18000000', 't.1.tva': '2880000' } },
  { ...prep('tiers', 'Relevé trimestriel des sommes versées à des tiers', 'Relevé trimestriel', ['Tous']), periode: 'Chaque trimestre', echeance: 'Dans les 10 jours qui suivent le trimestre', vigueur: 'Depuis 2025', bases: ['LF 24/011 art. 40'], source: 'Article 47 de la Loi n° 004/2003',
    conseils: ['Pour les provinces, entités décentralisées, services et établissements publics, entreprises publiques et associations.', 'Les salaires n’y figurent pas. L’Administration fixe le modèle officiel : je ne l’ai pas trouvé.'],
    sections: [entete('Trimestre et année', '3e trimestre 2026'), ident(), { t: 'Sommes versées', table: 't', nb: 14, colonnes: [{ k: 'nom', l: 'Bénéficiaire et adresse' }, { k: 'nif', l: 'Numéro Impôt' }, { k: 'nat', l: 'Nature' }, { k: 'date', l: 'Date' }, { k: 'mt', l: 'Montant (FC)', num: true, total: true }] }, signature],
    exemple: { 't.1.nom': 'ENTREPRISE EXEMPLE, Kinshasa', 't.1.nif': 'A0000005X', 't.1.nat': 'Travaux', 't.1.date': '12/08/2026', 't.1.mt': '45000000' } },
];

export const DECLARATIONS: Declaration[] = [TVA, ...ANNEXES, ...ANNUELS, ...SALAIRES, ...RETENUES, ...RELEVES];

// ------------------------------------------------------------------ Calcul
export const nombre = (s: string | undefined): number => { const x = Number(String(s ?? '').replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
export const lignesTable = (d: Declaration) => d.sections.filter((s): s is Extract<Section, { table: string }> => 'table' in s);

/** Lecteur de valeurs : une cellule calculée suit sa formule, les autres viennent de la saisie. */
export function lecteur(d: Declaration, v: Valeurs): Lire {
  const formules = new Map<string, () => number>();
  const g: Lire = (k) => { const f = formules.get(k); return f ? f() : nombre(v[k]); };
  for (const s of d.sections) {
    if ('lignes' in s) for (const l of s.lignes) for (const [c, x] of Object.entries(l.c)) if (typeof x === 'function') formules.set(c + l.n, () => x(g));
    if ('table' in s) for (const c of s.colonnes) {
      if (c.calc) for (let i = 1; i <= s.nb; i++) formules.set(`${s.table}.${i}.${c.k}`, () => c.calc!((x) => g(`${s.table}.${i}.${x}`), g));
      if (c.total) formules.set(`${s.table}.tot.${c.k}`, () => { let t = 0; for (let i = 1; i <= s.nb; i++) t += g(`${s.table}.${i}.${c.k}`); return r2(t); });
    }
  }
  return g;
}
/** Valeurs de l'exemple : identification fictive, puis chiffres de la déclaration. */
export function exempleDe(d: Declaration): Valeurs {
  const v: Valeurs = {};
  for (const s of d.sections) if ('champs' in s) for (const c of s.champs) if (c.ex) v[c.k] = c.ex;
  return { ...v, ...d.exemple };
}
/** La ligne d'un tableau contient-elle une saisie ? Une ligne vide n'affiche pas ses zéros calculés. */
export const ligneRemplie = (s: Extract<Section, { table: string }>, i: number, v: Valeurs) => s.colonnes.some((c) => !c.calc && (v[`${s.table}.${i}.${c.k}`] ?? '').trim());
