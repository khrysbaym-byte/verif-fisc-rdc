// Contrôle guidé d'un titulaire minier (régime du Code minier 2018). Procédure : droit commun (art. 224 CM).
// Le contenu du contrôle diffère du droit commun : redevance, profits excédentaires, provisions,
// amortissement linéaire, R&D, retenues propres, et repères de recoupement (modélisation ITIE 2026, non normatifs).
import { r2, fmt } from './num';
import { redevanceMiniere, superprofits, penaliteDOV, CATEGORIES_REDEVANCE, type CategorieRedevance } from './minier';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise, type Champ,
  n, s, b, controlePieces, verdict, manquantes, SOURCES_TEXTES,
} from './controle';

const VCB: { id: string; cat: CategorieRedevance }[] = CATEGORIES_REDEVANCE.filter((c) => c.taux > 0).map((c) => ({ id: 'vcb.' + c.id, cat: c.id }));
const STABILITE_FIN = '2023-03-09'; // art. 276 a : 5 ans à compter de l'entrée en vigueur de la Loi 18/001 (9/03/2018)

const CHAMPS: Champ[] = [
  { id: 'devise', libelle: 'Monnaie des montants saisis', type: 'choix', groupe: 'declaration', options: [{ v: 'USD', l: 'USD' }, { v: 'FC', l: 'FC' }] },
  { id: 'deposee', libelle: 'Déclaration IBP souscrite', type: 'bool', groupe: 'declaration', requis: true },
  { id: 'titreAnterieur', libelle: 'Droit d’exploitation existant au 9/03/2018 (stabilité art. 276 a)', type: 'bool', groupe: 'declaration', textes: ['CM.276'] },
  ...VCB.map((x): Champ => {
    const c = CATEGORIES_REDEVANCE.find((k) => k.id === x.cat)!;
    return { id: x.id, libelle: `Valeur commerciale brute – ${c.libelle} (art. 241 ${c.lettre}, ${fmt(c.taux * 100, 1)} %)`, type: 'montant', groupe: 'comptabilite', textes: ['CM.240', 'CM.241'] };
  }),
  { id: 'redevancePayee', libelle: 'Redevance minière effectivement versée (notes de perception)', type: 'montant', groupe: 'comptabilite', textes: ['CM.255'] },
  { id: 'redevanceDeduite', libelle: 'Redevance déduite du résultat fiscal (IBP)', type: 'montant', groupe: 'comptabilite', textes: ['CM.255'] },
  { id: 'joursDOV', libelle: 'Retard de dépôt des déclarations d’origine et de vente (jours cumulés)', type: 'nombre', groupe: 'controle', textes: ['RM.523'] },
  { id: 'ca', libelle: 'Chiffre d’affaires de l’exercice', type: 'montant', groupe: 'comptabilite', requis: true },
  { id: 'prixEtude', libelle: 'Prix de vente moyen de l’étude de faisabilité', type: 'montant', groupe: 'comptabilite', textes: ['CM.251bis', 'RM.530bis'] },
  { id: 'prixMoyen', libelle: 'Prix de vente moyen effectif de l’exercice', type: 'montant', groupe: 'comptabilite', textes: ['RM.530bis'] },
  { id: 'ebeEtude', libelle: 'EBE prévu par l’étude pour l’exercice', type: 'montant', groupe: 'comptabilite', textes: ['RM.530bis'] },
  { id: 'ebeExercice', libelle: 'EBE effectif de l’exercice', type: 'montant', groupe: 'comptabilite', textes: ['RM.530bis'] },
  { id: 'spDeclare', libelle: 'Impôt spécial sur les profits excédentaires déclaré', type: 'montant', groupe: 'declaration', textes: ['CM.251bis'] },
  { id: 'dotGisement', libelle: 'Dotation à la provision pour reconstitution de gisement', type: 'montant', groupe: 'comptabilite', textes: ['CM.257'] },
  { id: 'dotRehab', libelle: 'Dotation à la provision pour réhabilitation du site', type: 'montant', groupe: 'comptabilite', textes: ['CM.258'] },
  { id: 'surete', libelle: 'Provision ou sûreté financière environnementale constituée (RM art. 410)', type: 'montant', groupe: 'comptabilite', textes: ['CM.258', 'RM.410'] },
  { id: 'dotCom', libelle: 'Dotation pour développement communautaire', type: 'montant', groupe: 'comptabilite', textes: ['CM.258bis'] },
  { id: 'excedentDegressif', libelle: 'Supplément d’amortissement résultant d’un mode non linéaire', type: 'montant', groupe: 'controle', textes: ['CM.249'] },
  { id: 'rdTotal', libelle: 'Dépenses de R&D actualisées à amortir (hors immobilisations)', type: 'montant', groupe: 'comptabilite', textes: ['CM.252'] },
  { id: 'rdDeduit', libelle: 'R&D déduite sur l’exercice', type: 'montant', groupe: 'comptabilite', textes: ['CM.252'] },
  { id: 'dividendes', libelle: 'Dividendes et distributions versés aux actionnaires', type: 'montant', groupe: 'comptabilite', textes: ['CM.246'] },
  { id: 'imRetenu', libelle: 'Impôt mobilier retenu sur ces distributions', type: 'montant', groupe: 'declaration', textes: ['CM.246'] },
  { id: 'prestNR', libelle: 'Prestations de services payées à des non-résidents (montant brut)', type: 'montant', groupe: 'comptabilite', textes: ['CM.246bis'] },
  { id: 'retenueNR', libelle: 'Impôt retenu sur ces prestations', type: 'montant', groupe: 'declaration', textes: ['CM.246bis'] },
  { id: 'interetsAffilies', libelle: 'Intérêts d’emprunts étrangers versés à des affiliés hors pleine concurrence (traités comme exonérés)', type: 'montant', groupe: 'controle', textes: ['CM.246'] },
  // Repères de recoupement (modélisation fiscale ITIE de février 2026) : signalements, pas des règles légales
  { id: 'r.volumes', libelle: 'Repère : écart de volumes exportés / produits supérieur à 5 % entre sources', type: 'bool', groupe: 'controle' },
  { id: 'r.teneur', libelle: 'Repère : teneurs déclarées non concordantes avec les analyses de laboratoire', type: 'bool', groupe: 'controle' },
  { id: 'r.prix', libelle: 'Repère : prix ou taux de paiement inférieurs aux références de marché', type: 'bool', groupe: 'controle' },
  { id: 'r.affilies', libelle: 'Repère : commissions, transports ou services facturés par des affiliés', type: 'bool', groupe: 'controle' },
  { id: 'r.cessions', libelle: 'Repère : cession d’actifs, de titres ou de parts sociales durant l’exercice', type: 'bool', groupe: 'controle' },
];

const PIECES: PieceRequise[] = [
  { id: 'min.etude', libelle: 'Étude de faisabilité déposée à l’Administration des impôts', textes: ['RM.530bis'] },
  { id: 'min.redevance', libelle: 'Notes de débit et de perception de la redevance minière', textes: ['CM.241', 'CM.255'] },
  { id: 'min.dov', libelle: 'Déclarations d’origine et de vente des produits marchands', textes: ['RM.523'] },
  { id: 'min.surete', libelle: 'Justificatif de la sûreté financière de réhabilitation', textes: ['RM.410'], condition: (v) => n(v, 'dotRehab') > 0, conditionLibelle: 'provision pour réhabilitation dotée' },
  { id: 'min.recherche', libelle: 'Justificatifs d’emploi de la provision pour reconstitution de gisement en recherches', textes: ['CM.257'], condition: (v) => n(v, 'dotGisement') > 0, conditionLibelle: 'provision pour reconstitution dotée' },
  { id: 'min.affilies', libelle: 'Contrats et preuves de pleine concurrence des opérations avec les affiliés', textes: ['CM.246'], condition: (v) => b(v, 'r.affilies') || n(v, 'interetsAffilies') > 0, conditionLibelle: 'opérations avec des affiliés' },
];

export const MODULE_MINIER: Module = {
  id: 'MINIER', impot: 'MINIER', libelle: 'Titulaire minier – contrôle spécifique (Code minier 2018)', regime: 'commun', periodicite: 'annuel',
  resume: 'Procédure de droit commun (art. 224) ; contenu propre aux mines : redevance (art. 240-242, 255), profits excédentaires (art. 251 bis ; RM 530 bis), provisions (art. 257, 258, 258 bis), amortissement linéaire (art. 249), R&D (art. 252), retenues (art. 246, 246 bis), déclarations d’origine et de vente (RM 523), repères de recoupement.',
  textes: ['CM.220', 'CM.224', 'CM.276', 'CM.240', 'CM.241', 'CM.242', 'CM.255', 'CM.251bis', 'RM.530bis', 'CM.257', 'CM.258', 'CM.258bis', 'CM.249', 'CM.252', 'CM.246', 'CM.246bis', 'RM.523'],
  champs: CHAMPS, pieces: PIECES,
  calculer: (v: Valeurs, ctx: Contexte) => {
    const etapes: Etape[] = [];
    const m: Manquement[] = [];
    const chefs: ChefPropose[] = [];
    const dev = s(v, 'devise') || 'USD';
    const M = (x: number) => `${fmt(x, 2)} ${dev}`;
    const P = (x: number) => `${fmt(x * 100, 2)} %`;
    const fin = /^\d{4}$/.test(ctx.periode) ? `${ctx.periode}-12-31` : `${ctx.periode}-28`;
    const reint: { l: string; x: number; t: string[] }[] = [];

    // 1. Régime applicable
    etapes.push({ libelle: 'Régime fiscal exclusif et exhaustif (titre IX du Code minier) ; procédure de droit commun', resultat: 'art. 220 et 224', textes: ['CM.220', 'CM.224'] });
    if (b(v, 'titreAnterieur')) {
      const couvert = fin < STABILITE_FIN;
      etapes.push({ libelle: `Garantie de stabilité (5 ans à compter du 09/03/2018) : ${couvert ? 'en cours pour cet exercice' : 'expirée le 09/03/2023 pour cet exercice'}`, resultat: couvert ? 'stabilité' : 'expirée', textes: ['CM.276'] });
    }
    m.push({ id: 'min.articulation', gravite: 'information', libelle: 'Articulation Code minier / Loi n° 23/053', faits: 'La Loi n° 23/053 (art. 152) abroge des textes auxquels renvoie le Code minier (art. 244 bis, 247 bis), qui pose un régime exclusif (art. 220) et une stabilité (art. 276).', droit: 'Point signalé sans trancher : les deux lectures sont à apprécier par le service avant redressement.', textes: ['CM.220', 'CM.276'], consequence: 'Aucun montant calculé sur ce point.' });

    // 2. Redevance minière
    let redev = 0;
    for (const x of VCB) {
      const vcb = n(v, x.id);
      if (!vcb) continue;
      const r = redevanceMiniere(vcb, x.cat);
      redev += r.montant;
      etapes.push({ libelle: `Redevance – ${r.categorie.libelle}`, formule: 'VCB × taux (art. 241)', valeurs: `${M(vcb)} × ${P(r.taux)}`, resultat: r.montant, unite: '', textes: ['CM.240', 'CM.241'] });
    }
    redev = r2(redev);
    if (redev) etapes.push({ libelle: 'Redevance minière due', resultat: redev, unite: '', textes: ['CM.241'] });
    const payee = n(v, 'redevancePayee'), deduite = n(v, 'redevanceDeduite');
    if (redev && payee < redev - 0.5) {
      m.push({ id: 'min.redev.insuff', gravite: 'information', libelle: 'Redevance minière versée inférieure à la redevance calculée',
        faits: `Redevance calculée : ${M(redev)} ; versée : ${M(payee)} ; écart : ${M(r2(redev - payee))}.`,
        droit: `Redevance due à la sortie du produit marchand (art. 240-241) ; recouvrement selon les textes des recettes non fiscales (art. 241 bis). Répartition : art. 242 (50/25/15/10) ou décret n° 23/32 (44/23/14/11/8).`,
        textes: ['CM.240', 'CM.241', 'CM.242'], consequence: 'À transmettre au service d’assiette et de recouvrement de la redevance.' });
    }
    if (deduite > payee + 0.5) reint.push({ l: 'Redevance déduite au-delà de la redevance versée (art. 255)', x: r2(deduite - payee), t: ['CM.255'] });
    const jours = n(v, 'joursDOV');
    if (jours > 0) {
      const pen = penaliteDOV(jours, ctx.taux('min.dov.penalite'));
      m.push({ id: 'min.dov', gravite: 'information', libelle: 'Déclarations d’origine et de vente déposées en retard', faits: `${jours} jour(s) de retard cumulés.`, droit: 'RM art. 523 : déclaration deux jours avant la sortie ; pénalité de 1 000 USD par jour de retard.', textes: ['RM.523'], consequence: `Pénalité : ${fmt(pen, 0)} USD (relève de l’administration des Mines).` });
    }

    // 3. Profits excédentaires
    if (n(v, 'prixEtude') > 0) {
      const sp = superprofits({ ebeExercice: n(v, 'ebeExercice'), ebeEtude: n(v, 'ebeEtude'), prixMoyen: n(v, 'prixMoyen'), prixEtude: n(v, 'prixEtude') }, { seuil: ctx.taux('min.sp.seuil'), taux: ctx.taux('min.sp.taux') });
      etapes.push({ libelle: 'Hausse du prix moyen par rapport à l’étude de faisabilité', formule: 'prix effectif / prix de l’étude − 1', valeurs: `${M(n(v, 'prixMoyen'))} / ${M(n(v, 'prixEtude'))} − 1`, resultat: r2(sp.ecartPrix * 100), unite: '%', textes: ['CM.251bis', 'RM.530bis'], alerte: sp.applicable });
      etapes.push({ libelle: 'Impôt spécial sur les profits excédentaires', formule: sp.applicable ? '(EBE exercice − EBE étude × 1,25) × 50 %' : 'hausse ≤ 25 % : non applicable', valeurs: sp.applicable ? `(${M(n(v, 'ebeExercice'))} − ${M(n(v, 'ebeEtude'))} × 1,25) × 50 %` : undefined, resultat: sp.impot, unite: '', textes: ['CM.251bis', 'RM.530bis'] });
      const ecart = r2(sp.impot - n(v, 'spDeclare'));
      if (ecart > 0.5) {
        m.push({ id: 'min.sp', gravite: 'majeur', libelle: 'Impôt spécial sur les profits excédentaires insuffisant ou non déclaré',
          faits: `Impôt calculé : ${M(sp.impot)} ; déclaré : ${M(n(v, 'spDeclare'))}.`, droit: 'Art. 251 bis CM et RM art. 530 bis : assiette = EBE de l’exercice − EBE de l’étude × 1,25 si la hausse des prix dépasse 25 % ; taux 50 % ; ni R&D ni déficits antérieurs. Redressement selon la procédure de droit commun (art. 224 ; Loi 004/2003 art. 36-37, 89).',
          textes: ['CM.251bis', 'RM.530bis', 'L004.36', 'L004.89'], consequence: `Droits éludés : ${M(ecart)}.`, montantDroits: ecart, procedure: 'contradictoire' });
        chefs.push({ impot: 'Profits excédentaires', exercice: ctx.periode, libelle: `Impôt spécial sur les profits excédentaires ${ctx.periode}`, faits: `Hausse des prix de ${P(sp.ecartPrix)} ; assiette ${M(sp.assiette)}.`, droit: SOURCES_TEXTES(['CM.251bis', 'RM.530bis', 'L004.36', 'L004.89']), conclusion: `Supplément de ${M(ecart)}.`, montant: ecart, procedure: 'contradictoire' });
      }
    }

    // 4. Provisions et dotations
    const ca = n(v, 'ca');
    const tg = fin >= '2018-03-09' ? ctx.taux('min.prov.gisement.ca') : null;
    if (tg !== null) {
      const pg = r2(ca * tg);
      etapes.push({ libelle: 'Plafond de la provision pour reconstitution de gisement', formule: 'CA × 0,5 %', valeurs: `${M(ca)} × ${P(tg)}`, resultat: pg, unite: '', textes: ['CM.257'] });
      if (n(v, 'dotGisement') > pg + 0.5) reint.push({ l: 'Provision pour reconstitution de gisement au-delà de 0,5 % du CA (art. 257)', x: r2(n(v, 'dotGisement') - pg), t: ['CM.257'] });
    } else {
      etapes.push({ libelle: 'Exercice antérieur au 9/03/2018 : plafond de la rédaction de 2002 (5 % du bénéfice imposable) – utiliser le calculateur « Provisions minières »', resultat: '—', textes: [] });
    }
    const prb = r2(ca * ctx.taux('min.prov.ca'));
    const pr = r2(Math.max(0, prb - n(v, 'surete')));
    etapes.push({ libelle: 'Plafond de la provision pour réhabilitation après déduction de la sûreté environnementale', formule: 'CA × 0,5 % − sûreté', valeurs: `${M(prb)} − ${M(n(v, 'surete'))}`, resultat: pr, unite: '', textes: ['CM.258', 'RM.410'] });
    if (n(v, 'dotRehab') > pr + 0.5) reint.push({ l: 'Provision pour réhabilitation au-delà du plafond (art. 258 al. 2 et 4)', x: r2(n(v, 'dotRehab') - pr), t: ['CM.258', 'RM.410'] });
    const mc = r2(ca * ctx.taux('min.prov.communautaire'));
    etapes.push({ libelle: 'Dotation communautaire minimale (0,3 % du CA)', resultat: mc, unite: '', textes: ['CM.258bis'] });
    if (n(v, 'dotCom') < mc - 0.5) m.push({ id: 'min.dotcom', gravite: 'information', libelle: 'Dotation pour développement communautaire inférieure au minimum', faits: `Dotation : ${M(n(v, 'dotCom'))} ; minimum : ${M(mc)}.`, droit: 'Art. 258 bis : au moins 0,3 % du chiffre d’affaires.', textes: ['CM.258bis'], consequence: 'Obligation à signaler (sans incidence directe sur la base imposable).' });

    // 5. Amortissements et R&D
    if (n(v, 'excedentDegressif') > 0) reint.push({ l: 'Supplément d’amortissement non linéaire (art. 249)', x: n(v, 'excedentDegressif'), t: ['CM.249'] });
    const rdMax = r2(n(v, 'rdTotal') * 0.5);
    if (n(v, 'rdTotal') > 0) etapes.push({ libelle: 'R&D déductible sur l’exercice (50 % l’an sur 2 exercices)', formule: 'R&D × 50 %', valeurs: `${M(n(v, 'rdTotal'))} × 50 %`, resultat: rdMax, unite: '', textes: ['CM.252'] });
    if (n(v, 'rdTotal') > 0 && n(v, 'rdDeduit') > rdMax + 0.5) reint.push({ l: 'R&D déduite au-delà de 50 % (art. 252)', x: r2(n(v, 'rdDeduit') - rdMax), t: ['CM.252'] });

    // 6. Réintégrations et IBP
    for (const x of reint) etapes.push({ libelle: 'Réintégration : ' + x.l, resultat: x.x, unite: '', textes: x.t, alerte: true });
    const totR = r2(reint.reduce((t, x) => t + x.x, 0));
    if (totR > 0) {
      const tIbp = ctx.taux('min.ibp');
      const ibp = r2(totR * tIbp);
      etapes.push({ libelle: 'IBP supplémentaire indicatif sur les réintégrations', formule: 'réintégrations × 30 %', valeurs: `${M(totR)} × ${P(tIbp)}`, resultat: ibp, unite: '', textes: ['CM.247'] });
      m.push({ id: 'min.reint', gravite: 'majeur', libelle: 'Charges déduites au-delà des limites du Code minier', faits: reint.map((x) => `${x.l} : ${M(x.x)}`).join(' ; ') + '.', droit: `Réintégrations fondées sur ${SOURCES_TEXTES([...new Set(reint.flatMap((x) => x.t))])} ; IBP au taux de 30 % (art. 247) ; procédure de droit commun (art. 224).`, textes: [...new Set(reint.flatMap((x) => x.t)), 'CM.247', 'L004.36'], consequence: `Base à réintégrer : ${M(totR)} ; IBP indicatif : ${M(ibp)} (avant imputation éventuelle des pertes dans l’ordre de RM art. 530).`, montantDroits: ibp, procedure: 'contradictoire' });
      chefs.push({ impot: 'IBP minier', exercice: ctx.periode, libelle: `Réintégrations IBP (Code minier) ${ctx.periode}`, faits: reint.map((x) => `${x.l} : ${M(x.x)}`).join(' ; '), droit: SOURCES_TEXTES([...new Set(reint.flatMap((x) => x.t)), 'CM.247']), conclusion: `Réintégration de ${M(totR)} ; IBP supplémentaire indicatif ${M(ibp)}.`, montant: ibp, procedure: 'contradictoire' });
    }

    // 7. Retenues propres au régime minier
    const ret = (id: string, base: number, taux: number, retenu: number, lib: string, textes: string[]) => {
      if (!base) return;
      const du = r2(base * taux);
      etapes.push({ libelle: lib, formule: `base × ${P(taux)}`, valeurs: `${M(base)} × ${P(taux)}`, resultat: du, unite: '', textes });
      if (du - retenu > 0.5) {
        m.push({ id, gravite: 'majeur', libelle: `${lib} : insuffisance de retenue`, faits: `Dû : ${M(du)} ; retenu : ${M(retenu)}.`, droit: `${SOURCES_TEXTES(textes)} ; procédure de droit commun (art. 224).`, textes: [...textes, 'L004.36', 'L004.89'], consequence: `Droits éludés : ${M(r2(du - retenu))}.`, montantDroits: r2(du - retenu), procedure: 'contradictoire' });
        chefs.push({ impot: lib, exercice: ctx.periode, libelle: `${lib} ${ctx.periode}`, faits: `Base ${M(base)} ; dû ${M(du)} ; retenu ${M(retenu)}.`, droit: SOURCES_TEXTES(textes), conclusion: `Supplément de ${M(r2(du - retenu))}.`, montant: r2(du - retenu), procedure: 'contradictoire' });
      }
    };
    ret('min.im', n(v, 'dividendes'), ctx.taux('min.im.dividendes'), n(v, 'imRetenu'), 'Impôt mobilier sur dividendes (10 %)', ['CM.246']);
    ret('min.pnr', n(v, 'prestNR'), ctx.taux('min.pnr'), n(v, 'retenueNR'), 'Impôt sur prestations de non-résidents (14 %)', ['CM.246bis']);
    if (n(v, 'interetsAffilies') > 0) m.push({ id: 'min.int.affilies', gravite: 'mineur', libelle: 'Intérêts versés à des affiliés hors pleine concurrence', faits: `Intérêts concernés : ${M(n(v, 'interetsAffilies'))}.`, droit: 'Art. 246 a : l’exonération d’impôt mobilier des intérêts versés à des affiliés n’est acquise que si taux et conditions sont de pleine concurrence.', textes: ['CM.246'], consequence: 'Exonération à remettre en cause : impôt mobilier de droit commun à calculer (taux de droit commun applicable à l’exercice).' });

    // 8. Repères de recoupement (non normatifs)
    const REP: [string, string][] = [['r.volumes', 'volumes'], ['r.teneur', 'teneurs'], ['r.prix', 'prix et taux de paiement'], ['r.affilies', 'opérations avec les affiliés'], ['r.cessions', 'cessions d’actifs ou de titres']];
    for (const [k, l] of REP) if (b(v, k)) m.push({ id: 'rep:' + k, gravite: 'information', libelle: `Repère de recoupement : ${l}`, faits: 'Signalé par l’agent lors du contrôle.', droit: 'Repère de contrôle issu de la modélisation fiscale ITIE (février 2026) : ce n’est pas une règle légale. À recouper avec les déclarations d’origine et de vente, les analyses de laboratoire, les données d’exportation et les données ITIE.', textes: [], consequence: 'Investigation à mener avant tout redressement.' });

    controlePieces(PIECES, v, ctx, m, etapes);
    const manq = manquantes(CHAMPS, v);
    return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs,
      synthese: [{ libelle: 'Redevance calculée', montant: redev }, { libelle: 'Réintégrations IBP', montant: totR }, ...chefs.map((c) => ({ libelle: c.libelle, montant: c.montant }))] };
  },
};
