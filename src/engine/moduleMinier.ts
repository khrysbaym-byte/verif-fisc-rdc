// Contrôle guidé d'un titulaire minier (régime du Code minier 2018). Procédure : droit commun (art. 224 CM).
// Le contenu du contrôle diffère du droit commun : redevance, profits excédentaires, provisions,
// amortissement linéaire, R&D, retenues propres, et repères de recoupement (modélisation ITIE 2026, non normatifs).
import { r2, fmt } from './num';
import { redevanceMiniere, superprofits, penaliteDOV, CATEGORIES_REDEVANCE, type CategorieRedevance } from './minier';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise, type Champ,
  n, s, b, ouiNon, renseigne, lignes, ln, controlePieces, echeanceReportee, alerteFerie, aujourdhui, verdict, manquantes, SOURCES_TEXTES,
} from './controle';

const VCB: { id: string; cat: CategorieRedevance }[] = CATEGORIES_REDEVANCE.filter((c) => c.taux > 0).map((c) => ({ id: 'vcb.' + c.id, cat: c.id }));
const STABILITE_FIN = '2023-03-09'; // art. 276 a : 5 ans à compter de l'entrée en vigueur de la Loi 18/001 (9/03/2018)

const CHAMPS: Champ[] = [
  { id: 'devise', libelle: 'Monnaie des montants saisis', type: 'choix', groupe: 'declaration', options: [{ v: 'USD', l: 'USD' }, { v: 'FC', l: 'FC' }] },
  { id: 'change', libelle: 'Taux de change USD → FC (pour porter les suppléments dans l’avis, établi en FC)', type: 'nombre', groupe: 'controle', aide: 'Inutile si les montants sont saisis en FC. Taux officiel à la date retenue par le service.' },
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
  // Compléments (art. 232, 238, 244 bis, 250-251, 253, 253 bis, 254, 256 CM ; RM 527 bis, 529 bis, 530)
  { id: 'benefAvantPertes', libelle: 'Bénéfice fiscal de l’exercice après amortissement de l’exercice, avant imputation des pertes', type: 'montant', groupe: 'comptabilite', textes: ['RM.530'] },
  { id: 'pertesMin', libelle: 'Exercices déficitaires antérieurs (déficit ordinaire et amortissements réputés différés)', type: 'table', groupe: 'comptabilite', textes: ['CM.250', 'CM.251', 'RM.530'],
    colonnes: [{ id: 'annee', libelle: 'Exercice', type: 'nombre' }, { id: 'ordinaire', libelle: 'Déficit ordinaire restant', type: 'montant' }, { id: 'differe', libelle: 'Amortissements réputés différés restants', type: 'montant' }] },
  { id: 'pertesImputees', libelle: 'Pertes et amortissements différés imputés dans la déclaration', type: 'montant', groupe: 'declaration', textes: ['RM.530'] },
  { id: 'repriseActivites', libelle: 'Reprise ou transfert de tout ou partie des activités d’une autre entreprise', type: 'bool', groupe: 'controle', textes: ['RM.530'] },
  { id: 'optionDroitCommunPertes', libelle: 'Le titulaire applique intégralement le droit commun du report déficitaire', type: 'bool', groupe: 'controle', textes: ['RM.530'] },
  { id: 'interetsEtranger', libelle: 'Intérêts d’emprunts extérieurs payés à l’étranger et déduits', type: 'montant', groupe: 'comptabilite', textes: ['CM.254'] },
  { id: 'empruntProjet', libelle: 'Ces emprunts ont été effectivement destinés au projet minier', type: 'bool', groupe: 'controle', textes: ['CM.254'] },
  { id: 'tauxEmprunt', libelle: 'Taux d’intérêt effectif des emprunts extérieurs', type: 'taux', groupe: 'comptabilite', textes: ['CM.254'] },
  { id: 'tauxMoyenPays', libelle: 'Moyenne annuelle des taux effectifs du pays du prêteur (données BCC)', type: 'taux', groupe: 'controle', textes: ['CM.254'] },
  { id: 'servicesAffilies', libelle: 'Rémunérations de services versées à des affiliés étrangers et déduites', type: 'montant', groupe: 'comptabilite', textes: ['CM.256'] },
  { id: 's256.qualite', libelle: 'Art. 256 a) : qualité du service clairement démontrée', type: 'bool', groupe: 'controle', textes: ['CM.256'] },
  { id: 's256.nonLocal', libelle: 'Art. 256 b) : service ne pouvant être rendu sur le territoire national', type: 'bool', groupe: 'controle', textes: ['CM.256'] },
  { id: 's256.valeur', libelle: 'Art. 256 c) : rémunération égale à la valeur réelle du service', type: 'bool', groupe: 'controle', textes: ['CM.256'] },
  { id: 's256.privilegie', libelle: 'Art. 256 d) : bénéficiaire établi dans un territoire à fiscalité privilégiée', type: 'bool', groupe: 'controle', textes: ['CM.256'] },
  { id: 'cessionTitrePrix', libelle: 'Prix total de cession d’un titre minier', type: 'montant', groupe: 'comptabilite', textes: ['CM.253'] },
  { id: 'cessionTitreAffilie', libelle: 'Cession du titre à une entité affiliée', type: 'bool', groupe: 'controle', textes: ['CM.253'] },
  { id: 'cessionTitrePC', libelle: 'Prix de pleine concurrence du titre cédé (si cession entre affiliés)', type: 'montant', groupe: 'controle', textes: ['CM.253'] },
  { id: 'titreAcquisTiers', libelle: 'Titre acquis d’une autre personne que celle ayant engagé les dépenses de recherche', type: 'bool', groupe: 'controle', textes: ['CM.253'] },
  { id: 'cessionTitreCout', libelle: 'Coût d’acquisition du titre (si acquis d’un tiers)', type: 'montant', groupe: 'comptabilite', textes: ['CM.253'] },
  { id: 'cessionTitreRDNA', libelle: 'Dépenses de R&D non amorties afférentes au titre', type: 'montant', groupe: 'comptabilite', textes: ['CM.253'] },
  { id: 'cessionTitrePVD', libelle: 'Plus-value de cession du titre comprise dans le résultat déclaré', type: 'montant', groupe: 'declaration', textes: ['CM.253'] },
  { id: 'actionsPrix', libelle: 'Cession d’actions ou parts sociales du titulaire : prix de cession', type: 'montant', groupe: 'controle', textes: ['CM.253bis', 'RM.529bis'] },
  { id: 'actionsValeurReelle', libelle: 'Valeur réelle des actifs représentatifs des titres cédés', type: 'montant', groupe: 'controle', textes: ['RM.529bis'] },
  { id: 'actionsVNC', libelle: 'Valeur nette comptable des titres cédés', type: 'montant', groupe: 'controle', textes: ['CM.253bis'] },
  { id: 'actionsQuotite', libelle: 'Actifs de la filiale congolaise / actifs totaux (si plusieurs juridictions)', type: 'taux', groupe: 'controle', textes: ['RM.529bis'] },
  { id: 'actionsNominal', libelle: 'Valeur nominale des titres cédés', type: 'montant', groupe: 'controle', textes: ['RM.527bis'] },
  { id: 'actionsDroitsPayes', libelle: 'Droits proportionnels payés sur la cession', type: 'montant', groupe: 'controle', textes: ['RM.527bis'] },
  { id: 'remExpat', libelle: 'Rémunérations brutes versées au personnel expatrié', type: 'montant', groupe: 'comptabilite', textes: ['CM.244bis'] },
  { id: 'anneeProjet', libelle: 'Année du projet (1 = première année)', type: 'nombre', groupe: 'controle', textes: ['CM.244bis'] },
  { id: 'impotExpatVerse', libelle: 'Impôt exceptionnel sur les rémunérations des expatriés versé', type: 'montant', groupe: 'declaration', textes: ['CM.244bis'] },
  { id: 'superficieHa', libelle: 'Superficie du titre (hectares)', type: 'nombre', groupe: 'controle', textes: ['CM.238'] },
  { id: 'typeTitre', libelle: 'Nature du titre', type: 'choix', groupe: 'controle', options: [{ v: 'PE', l: 'Droit minier d’exploitation' }, { v: 'PR', l: 'Permis de recherches' }], textes: ['CM.238'] },
  { id: 'anneeTitre', libelle: 'Année de validité du titre (1, 2, 3, 4 et plus)', type: 'nombre', groupe: 'controle', textes: ['CM.238', 'CM.232'] },
  { id: 'taxeSuperficiePayee', libelle: 'Taxe de superficie payée (équivalent USD)', type: 'montant', groupe: 'controle', textes: ['CM.238'] },
  { id: 'importsEquipement', libelle: 'Biens d’équipement miniers importés (valeur en douane)', type: 'montant', groupe: 'controle', textes: ['CM.232'] },
  { id: 'phaseImport', libelle: 'Phase lors de l’importation', type: 'choix', groupe: 'controle', options: [{ v: 'avant', l: 'Avant l’exploitation effective' }, { v: 'trois', l: 'Exploitation, jusqu’à la fin de la 3e année de production' }, { v: 'apres', l: 'Au-delà' }], textes: ['CM.232'] },
  { id: 'droitsEntreePayes', libelle: 'Droits d’entrée payés sur ces biens', type: 'montant', groupe: 'controle', textes: ['CM.232'] },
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
  { id: 'min.emprunts', libelle: 'Contrats d’emprunts extérieurs, affectation au projet et taux moyens BCC du pays du prêteur', textes: ['CM.254'], condition: (v) => n(v, 'interetsEtranger') > 0, conditionLibelle: 'intérêts payés à l’étranger' },
  { id: 'min.services', libelle: 'Preuves de la quadruple condition des services rendus par des affiliés étrangers', textes: ['CM.256'], condition: (v) => n(v, 'servicesAffilies') > 0, conditionLibelle: 'services d’affiliés étrangers' },
  { id: 'min.cession', libelle: 'Acte de cession, évaluation de pleine concurrence et justificatifs du coût ou des dépenses de R&D', textes: ['CM.253', 'CM.253bis'], condition: (v) => n(v, 'cessionTitrePrix') > 0 || n(v, 'actionsPrix') > 0, conditionLibelle: 'cession d’un titre ou de titres sociaux' },
  { id: 'min.affilies', libelle: 'Contrats et preuves de pleine concurrence des opérations avec les affiliés', textes: ['CM.246'], condition: (v) => b(v, 'r.affilies') || n(v, 'interetsAffilies') > 0, conditionLibelle: 'opérations avec des affiliés' },
];

export const MODULE_MINIER: Module = {
  id: 'MINIER', impot: 'MINIER', libelle: 'Titulaire minier – contrôle spécifique (Code minier 2018)', regime: 'commun', periodicite: 'annuel',
  resume: 'Procédure de droit commun (art. 224) ; contenu propre aux mines : redevance (art. 240-242, 255), profits excédentaires (art. 251 bis ; RM 530 bis), provisions (art. 257, 258, 258 bis), amortissement linéaire (art. 249), R&D (art. 252), retenues (art. 246, 246 bis), déclarations d’origine et de vente (RM 523), repères de recoupement.',
  textes: ['CM.220', 'CM.224', 'CM.276', 'CM.240', 'CM.241', 'CM.242', 'CM.255', 'CM.251bis', 'RM.530bis', 'CM.257', 'CM.258', 'CM.258bis', 'CM.249', 'CM.252', 'CM.246', 'CM.246bis', 'RM.523', 'CM.250', 'CM.251', 'RM.530', 'CM.253', 'CM.253bis', 'RM.529bis', 'RM.527bis', 'CM.254', 'CM.256', 'CM.244bis', 'CM.238', 'CM.232'],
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
    if (ouiNon(v, 'deposee') === false) {
      const lim = echeanceReportee(`${Number(ctx.periode.slice(0, 4)) + 1}-04-30`);
      if ((ctx.dateControle || aujourdhui()) > lim) m.push({ id: 'non-depot', gravite: 'majeur', libelle: 'Défaut de déclaration IBP', faits: `Aucune déclaration IBP souscrite pour l’exercice ${ctx.periode} (échéance ${lim.split('-').reverse().join('/')}).${alerteFerie(lim) ? ' ' + alerteFerie(lim) + '.' : ''}`, droit: 'Procédure de droit commun (art. 224 du Code minier) : relance valant mise en demeure (art. 5 Loi 004/2003), puis taxation d’office (art. 41-42), majoration de 50 % (100 % en récidive) et intérêt de 2 % par mois plafonné à 50 % (art. 89).', textes: ['CM.224', 'L004.5', 'L004.41', 'L004.42', 'L004.89'], consequence: 'Bases à reconstituer d’office.', procedure: 'office' });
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
    if (n(v, 'rdDeduit') > 0 && !renseigne(v, 'rdTotal')) etapes.push({ libelle: 'R&D déduite, mais total des dépenses à amortir non saisi : plafond de 50 % l’an non vérifiable', resultat: 'à compléter', textes: ['CM.252'], alerte: true });
    if (renseigne(v, 'rdTotal') && n(v, 'rdDeduit') > rdMax + 0.5) reint.push({ l: 'R&D déduite au-delà de 50 % (art. 252)', x: r2(n(v, 'rdDeduit') - rdMax), t: ['CM.252'] });

    // 5 bis. Charges financières et services (art. 254, 256) ; plus-value de titre minier (art. 253)
    const ie = n(v, 'interetsEtranger');
    if (ie > 0) {
      const tE = n(v, 'tauxEmprunt'), tM = n(v, 'tauxMoyenPays');
      const projet = b(v, 'empruntProjet');
      const depasse = tM > 0 && tE > tM + 1e-9;
      etapes.push({ libelle: 'Intérêts payés à l’étranger : conditions de l’art. 254', formule: 'emprunt affecté au projet ; taux ≤ moyenne du pays du prêteur', valeurs: `affecté : ${projet ? 'oui' : 'non'} ; taux ${tE ? P(tE) : '—'} / moyenne ${tM ? P(tM) : 'non renseignée'}`, resultat: !projet || depasse ? 'non déductibles' : tM ? 'déductibles' : 'à compléter', textes: ['CM.254'], alerte: !projet || depasse });
      if (!projet || depasse) {
        reint.push({ l: `Intérêts d’emprunts extérieurs non déductibles (art. 254 : ${!projet ? 'emprunt non affecté au projet' : 'taux supérieur à la moyenne du pays du prêteur'})`, x: ie, t: ['CM.254'] });
        if (projet && depasse) etapes.push({ libelle: 'Pour information : part des intérêts correspondant au seul excédent de taux', formule: 'intérêts × (1 − moyenne / taux)', valeurs: `${M(ie)} × (1 − ${P(tM)} / ${P(tE)})`, resultat: r2(ie * (1 - tM / tE)), unite: '', textes: ['CM.254'] });
      }
    }
    const sa = n(v, 'servicesAffilies');
    if (sa > 0) {
      const manque = [!b(v, 's256.qualite') && 'a) qualité non démontrée', !b(v, 's256.nonLocal') && 'b) service réalisable en RDC', !b(v, 's256.valeur') && 'c) rémunération supérieure à la valeur réelle', b(v, 's256.privilegie') && 'd) bénéficiaire en territoire à fiscalité privilégiée'].filter(Boolean) as string[];
      etapes.push({ libelle: 'Services rendus par des affiliés étrangers : quadruple condition de l’art. 256', resultat: manque.length ? `${manque.length} condition(s) non remplie(s)` : 'remplies', textes: ['CM.256'], alerte: manque.length > 0 });
      if (manque.length) reint.push({ l: `Services d’affiliés étrangers non admis (art. 256 : ${manque.join(' ; ')})`, x: sa, t: ['CM.256'] });
    }
    const pxT = n(v, 'cessionTitrePrix');
    if (pxT > 0) {
      const retenu = b(v, 'cessionTitreAffilie') ? Math.max(pxT, n(v, 'cessionTitrePC')) : pxT;
      const baseT = b(v, 'titreAcquisTiers') ? n(v, 'cessionTitreCout') : n(v, 'cessionTitreRDNA');
      const pv = r2(retenu - baseT);
      etapes.push({ libelle: `Plus-value de cession du titre minier (${b(v, 'titreAcquisTiers') ? 'prix − coût d’acquisition' : 'prix − R&D non amortie'})`, formule: b(v, 'cessionTitreAffilie') ? 'max(prix, pleine concurrence) − base' : 'prix − base', valeurs: `${M(retenu)} − ${M(baseT)}`, resultat: pv, unite: '', textes: ['CM.253'], alerte: pv > n(v, 'cessionTitrePVD') + 0.5 });
      if (pv > n(v, 'cessionTitrePVD') + 0.5) reint.push({ l: 'Plus-value de cession du titre minier non comprise dans le résultat (art. 253)', x: r2(pv - n(v, 'cessionTitrePVD')), t: ['CM.253'] });
    }

    // 5 ter. Imputation des pertes (RM art. 530 ; art. 250-251)
    const B = n(v, 'benefAvantPertes');
    const pl = lignes(v, 'pertesMin');
    if ((pl.length || n(v, 'pertesImputees') > 0) && !b(v, 'optionDroitCommunPertes')) {
      const N = Number(String(ctx.periode).slice(0, 4));
      const tri = [...pl].sort((a, c) => ln(a, 'annee') - ln(c, 'annee'));
      let reste = Math.max(0, B), ord = 0, perime = 0;
      for (const l of tri) {
        const d = ln(l, 'ordinaire');
        if (N - ln(l, 'annee') > 5) { perime += d; continue; }
        const u = Math.min(reste, d); ord += u; reste -= u;
      }
      const totDiff = tri.reduce((t, l) => t + ln(l, 'differe'), 0);
      const diff = b(v, 'repriseActivites') ? 0 : Math.min(reste, totDiff);
      const admis = r2(ord + diff);
      etapes.push({ libelle: 'Imputation : 1) amortissement de l’exercice (déjà déduit) ; 2) déficits ordinaires des 5 exercices antérieurs, du plus ancien ; 3) amortissements réputés différés sans limite', formule: 'min(bénéfice, déficits ≤ 5 ans) + min(solde, amortissements différés)', valeurs: `${M(r2(ord))} + ${M(r2(diff))}`, resultat: admis, unite: '', textes: ['RM.530', 'CM.250', 'CM.251'] });
      if (perime > 0) etapes.push({ libelle: 'Déficits ordinaires de plus de 5 exercices : non imputables', resultat: r2(perime), unite: '', textes: ['CM.251'], alerte: true });
      if (b(v, 'repriseActivites') && totDiff > 0) etapes.push({ libelle: 'Reprise ou transfert d’activités : le report illimité des amortissements différés cesse (RM 530)', resultat: r2(totDiff), unite: '', textes: ['RM.530'], alerte: true });
      const imp = n(v, 'pertesImputees');
      if (imp > admis + 0.5) reint.push({ l: 'Pertes imputées au-delà de l’ordre et des délais (RM 530 ; art. 250-251)', x: r2(imp - admis), t: ['RM.530', 'CM.251'] });
      const solde = r2(tri.filter((l) => N - ln(l, 'annee') <= 5).reduce((t, l) => t + ln(l, 'ordinaire'), 0) - ord + (b(v, 'repriseActivites') ? 0 : totDiff - diff));
      if (solde > 0) etapes.push({ libelle: 'Pour information : pertes encore imputables (à opposer aux réintégrations dans le même ordre)', resultat: solde, unite: '', textes: ['RM.530'] });
    } else if (b(v, 'optionDroitCommunPertes')) {
      etapes.push({ libelle: 'Report déficitaire : le titulaire applique intégralement le droit commun (RM 530, dernier alinéa) – utiliser les règles IS/IBP', resultat: 'droit commun', textes: ['RM.530'] });
    }

    // 6. Réintégrations et IBP
    for (const x of reint) etapes.push({ libelle: 'Réintégration : ' + x.l, resultat: x.x, unite: '', textes: x.t, alerte: true });
    const totR = r2(reint.reduce((t, x) => t + x.x, 0));
    if (totR > 0) {
      const tIbp = ctx.taux('min.ibp');
      const ibp = r2(totR * tIbp);
      etapes.push({ libelle: 'IBP supplémentaire indicatif sur les réintégrations', formule: 'réintégrations × 30 %', valeurs: `${M(totR)} × ${P(tIbp)}`, resultat: ibp, unite: '', textes: ['CM.247'] });
      m.push({ id: 'min.reint', gravite: 'majeur', libelle: 'Charges déduites au-delà des limites du Code minier', faits: reint.map((x) => `${x.l} : ${M(x.x)}`).join(' ; ') + '.', droit: `Réintégrations fondées sur ${SOURCES_TEXTES([...new Set(reint.flatMap((x) => x.t))])} ; IBP au taux de 30 % (art. 247) ; procédure de droit commun (art. 224).`, textes: [...new Set(reint.flatMap((x) => x.t)), 'CM.247', 'L004.36'], consequence: `Base à réintégrer : ${M(totR)} ; IBP indicatif : ${M(ibp)} (avant imputation éventuelle des pertes dans l’ordre de RM art. 530).`, montantDroits: ibp, procedure: 'contradictoire' });
      chefs.push({ impot: 'IBP minier', exercice: ctx.periode, libelle: `Réintégrations IBP (Code minier) ${ctx.periode}`, faits: reint.map((x) => `${x.l} : ${M(x.x)}`).join(' ; '), droit: SOURCES_TEXTES([...new Set(reint.flatMap((x) => x.t)), 'CM.247']), conclusion: `Réintégration de ${M(totR)} ; IBP supplémentaire indicatif ${M(ibp)}.`, montant: ibp, procedure: 'contradictoire', echeance: echeanceReportee(`${Number(ctx.periode.slice(0, 4)) + 1}-04-30`) });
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

    // 7 bis. Impôt sur les rémunérations des expatriés (art. 244 bis), cession d’actions (art. 253 bis ; RM 527 bis, 529 bis)
    const re = n(v, 'remExpat');
    if (re > 0) {
      const an = Math.max(1, n(v, 'anneeProjet') || 1);
      const tDC = ctx.taux(Number(String(ctx.periode).slice(0, 4)) >= 2026 ? 'expat.taux' : 'iere.taux');
      const t = an <= 10 ? r2(tDC / 2 * 10000) / 10000 : tDC;
      etapes.push({ libelle: `Taux applicable aux rémunérations des expatriés : ${an <= 10 ? 'moitié du droit commun (10 premières années du projet)' : 'droit commun'}`, formule: an <= 10 ? 'taux de droit commun ÷ 2' : 'taux de droit commun', valeurs: `${P(tDC)}${an <= 10 ? ' ÷ 2' : ''}`, resultat: r2(t * 100), unite: '%', textes: ['CM.244bis'] });
      ret('min.expat', re, t, n(v, 'impotExpatVerse'), `Impôt sur les rémunérations des expatriés (${fmt(t * 100, 2)} %)`, ['CM.244bis']);
    }
    const pa = n(v, 'actionsPrix');
    if (pa > 0) {
      const prixR = Math.max(pa, n(v, 'actionsValeurReelle'));
      const q = n(v, 'actionsQuotite') > 0 ? n(v, 'actionsQuotite') : 1;
      const pv = r2((prixR - n(v, 'actionsVNC')) * q);
      etapes.push({ libelle: 'Plus-value de cession d’actions ou de parts sociales du titulaire', formule: '(max(prix, valeur réelle) − VNC) × quotité des actifs congolais', valeurs: `(${M(prixR)} − ${M(n(v, 'actionsVNC'))}) × ${P(q)}`, resultat: Math.max(0, pv), unite: '', textes: ['CM.253bis', 'RM.529bis'] });
      m.push({ id: 'min.pv.actions', gravite: 'information', libelle: 'Cession d’actions ou de parts sociales d’un titulaire minier', faits: `Base de la plus-value : ${M(Math.max(0, pv))}.`, droit: 'Art. 253 bis CM et RM art. 529 bis : retenue à la source par le cessionnaire à l’encaissement ; prix au moins égal à la valeur réelle des actifs ; moins-values non déductibles. Le taux et les modalités relèvent d’un texte réglementaire non fourni : l’application calcule la base sans chiffrer l’impôt.', textes: ['CM.253bis', 'RM.529bis'], consequence: 'Vérifier la retenue opérée par le cessionnaire au taux du texte réglementaire applicable.' });
      const nom = n(v, 'actionsNominal');
      if (nom > 0) {
        const dr = r2(nom * ctx.taux('min.cession.droits'));
        etapes.push({ libelle: 'Droits proportionnels sur la cession (1 % de la valeur nominale, à charge du cessionnaire)', formule: 'nominal × 1 %', valeurs: `${M(nom)} × 1 %`, resultat: dr, unite: '', textes: ['RM.527bis'] });
        if (dr - n(v, 'actionsDroitsPayes') > 0.5) m.push({ id: 'min.cession.droits', gravite: 'information', libelle: 'Droits proportionnels de cession insuffisamment payés', faits: `Dus : ${M(dr)} ; payés : ${M(n(v, 'actionsDroitsPayes'))}.`, droit: 'RM art. 527 bis : 1 % de la valeur nominale, payable dans les 8 jours de la note de perception, au profit du Trésor public.', textes: ['RM.527bis'], consequence: `Écart : ${M(r2(dr - n(v, 'actionsDroitsPayes')))} (à transmettre au service ordonnateur).` });
      }
    }

    // 7 ter. Recoupements hors IBP : taxe de superficie (art. 238), droits d’entrée (art. 232)
    const ha = n(v, 'superficieHa');
    if (ha > 0) {
      const an = Math.min(4, Math.max(1, n(v, 'anneeTitre') || 1));
      const tt = s(v, 'typeTitre') === 'PR' ? 'pr' : 'pe';
      const tx = ctx.taux(`min.sup.${tt}${an}`);
      const du = r2(ha * tx);
      etapes.push({ libelle: `Taxe de superficie (${tt === 'pr' ? 'Permis de recherches' : 'droit d’exploitation'}, ${an >= 4 ? '4e année et suivantes' : an + 'e année'})`, formule: 'hectares × taux USD/ha', valeurs: `${fmt(ha, 0)} ha × ${fmt(tx, 2)} USD`, resultat: du, unite: '', textes: ['CM.238'] });
      etapes.push({ libelle: 'Taxes environnementales dues par le titulaire (art. 238 bis : déboisement, implantation, rémunératoire annuelle, pollution des installations classées 1A) – taux fixés par arrêtés interministériels, hors calcul', resultat: 'à recouper', textes: ['CM.238bis'], sources: [{ doc: 'OL23007' }] });
      if (du - n(v, 'taxeSuperficiePayee') > 0.5) m.push({ id: 'min.superficie', gravite: 'information', libelle: 'Taxe de superficie payée inférieure au montant calculé', faits: `Calculée : ${fmt(du, 2)} USD ; payée : ${fmt(n(v, 'taxeSuperficiePayee'), 2)} USD.`, droit: 'Art. 238 CM : taux en francs congolais équivalents aux montants en USD par hectare.', textes: ['CM.238'], consequence: 'Recoupement à transmettre au service compétent pour la perception de cette taxe.' });
    }
    const imp = n(v, 'importsEquipement');
    if (imp > 0) {
      const ph = s(v, 'phaseImport') || 'avant';
      const fini = n(v, 'anneeTitre') >= 6;
      const tx = ph === 'avant' ? ctx.taux('min.de.avant') : ph === 'trois' ? ctx.taux('min.de.exploit') : null;
      etapes.push({ libelle: `Droits d’entrée préférentiels : ${fini ? 'régime préférentiel terminé (6e année après l’octroi du titre)' : tx === null ? 'au-delà de la 3e année de production : droit commun' : P(tx)}`, resultat: fini || tx === null ? 'droit commun' : r2(imp * tx), unite: fini || tx === null ? undefined : '', textes: ['CM.232'], sources: [{ doc: 'CDOUANES' }] });
      if (!fini && tx !== null && r2(imp * tx) - n(v, 'droitsEntreePayes') > 0.5) m.push({ id: 'min.droits.entree', gravite: 'information', libelle: 'Droits d’entrée payés inférieurs au taux préférentiel', faits: `Attendus : ${M(r2(imp * tx))} ; payés : ${M(n(v, 'droitsEntreePayes'))}.`, droit: 'Art. 232 CM (biens figurant sur la liste de l’art. 225). Code des douanes (OL n° 10/002) pour la procédure.', textes: ['CM.232'], consequence: 'Recoupement à transmettre à l’administration des douanes.' });
      if ((fini || tx === null) && n(v, 'droitsEntreePayes') < imp * ctx.taux('min.de.exploit') - 0.5) m.push({ id: 'min.droits.entree', gravite: 'information', libelle: 'Droits d’entrée à vérifier : le régime préférentiel ne s’applique plus', faits: `Droits payés : ${M(n(v, 'droitsEntreePayes'))} sur ${M(imp)}.`, droit: 'Art. 232 CM : fin du régime préférentiel à partir de la 6e année suivant l’octroi du titre, ou au-delà de la 3e année de production ; droit commun du tarif douanier.', textes: ['CM.232'], consequence: 'Recoupement à transmettre à l’administration des douanes.' });
    }

    // 8. Repères de recoupement (non normatifs)
    const REP: [string, string][] = [['r.volumes', 'volumes'], ['r.teneur', 'teneurs'], ['r.prix', 'prix et taux de paiement'], ['r.affilies', 'opérations avec les affiliés'], ['r.cessions', 'cessions d’actifs ou de titres']];
    for (const [k, l] of REP) if (b(v, k)) m.push({ id: 'rep:' + k, gravite: 'information', libelle: `Repère de recoupement : ${l}`, faits: 'Signalé par l’agent lors du contrôle.', droit: 'Repère de contrôle issu de la modélisation fiscale ITIE (février 2026) : ce n’est pas une règle légale. À recouper avec les déclarations d’origine et de vente, les analyses de laboratoire, les données d’exportation et les données ITIE.', textes: [], consequence: 'Investigation à mener avant tout redressement.' });

    // L'avis est établi en francs congolais : les suppléments en devise sont convertis, jamais mélangés.
    const syntheseChefs = chefs.map((c) => ({ libelle: c.libelle, montant: c.montant }));
    if (dev !== 'FC' && chefs.length) {
      const tc = n(v, 'change');
      for (const c of chefs) {
        if (tc > 0) {
          const fc = r2(c.montant * tc);
          c.conclusion += ` Soit ${fmt(fc, 2)} FC au taux de ${fmt(tc, 2)} FC pour 1 ${dev}.`;
          c.montant = fc;
        } else c.aConvertir = dev;
      }
      etapes.push(tc > 0 ? { libelle: 'Conversion des suppléments en FC pour l’avis', formule: 'supplément × taux de change', valeurs: `1 ${dev} = ${fmt(tc, 2)} FC`, resultat: r2(chefs.reduce((t, c) => t + c.montant, 0)), unite: 'FC' }
        : { libelle: 'Taux de change non saisi : les suppléments en devise ne peuvent pas être portés dans l’avis, établi en FC', resultat: 'à compléter', alerte: true });
    }

    controlePieces(PIECES, v, ctx, m, etapes);
    const manq = manquantes(CHAMPS, v);
    return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs,
      synthese: [{ libelle: 'Redevance calculée', montant: redev }, { libelle: 'Réintégrations IBP', montant: totR }, ...syntheseChefs].map((x) => ({ ...x, unite: dev })) };
  },
};
