// Contrôle guidé IS (Loi 23/053, exercices à partir de 2026) et IBP (OL 69/009, exercices antérieurs).
import { r2 } from './num';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type Champ, type PieceRequise,
  n, s, b, lignes, ln, F, P, arrondi150, controleDelais, controlePieces, verdict, manquantes, aujourdhui, fr, jourOuvrableSuivant,
} from './controle';

const COLS_REINT = [
  { id: 'libelle', libelle: 'Libellé', type: 'texte' as const },
  { id: 'montant', libelle: 'Montant (FC)', type: 'montant' as const },
  { id: 'article', libelle: 'Article / motif', type: 'texte' as const },
];
const COLS_PERTES = [
  { id: 'exercice', libelle: 'Exercice déficitaire (AAAA)', type: 'nombre' as const },
  { id: 'montant', libelle: 'Perte restant à reporter (FC)', type: 'montant' as const },
];

function champsBenefice(is: boolean): Champ[] {
  const c: Champ[] = [
    { id: 'deposee', libelle: 'Déclaration souscrite', type: 'bool', groupe: 'declaration', requis: true },
    { id: 'dateDepot', libelle: 'Date de dépôt de la déclaration', type: 'date', groupe: 'declaration' },
    { id: 'apresMiseEnDemeure', libelle: 'Déposée après la mise en demeure (relance) ?', type: 'bool', groupe: 'declaration' },
    { id: 'beneficeDeclare', libelle: 'Bénéfice imposable déclaré (après pertes)', type: 'montant', groupe: 'declaration' },
    { id: 'impotDeclare', libelle: `${is ? 'IS' : 'IBP'} déclaré (y compris minimum)`, type: 'montant', groupe: 'declaration', requis: true },
    { id: 'caDeclare', libelle: 'Chiffre d’affaires déclaré (HT)', type: 'montant', groupe: 'declaration', requis: true, aide: is ? 'Base du minimum de 1 % (art. 57).' : 'Compte 70 (formulaire IBP).' },
    { id: 'soldePaye', libelle: 'Montant payé au dépôt (solde)', type: 'montant', groupe: 'declaration' },
    { id: 'datePaiement', libelle: 'Date de paiement du solde', type: 'date', groupe: 'declaration' },
    { id: 'resultatComptable', libelle: 'Résultat comptable avant impôt (compte de résultat)', type: 'montant', groupe: 'comptabilite', requis: true },
    { id: 'caComptable', libelle: 'Chiffre d’affaires HT selon la comptabilité', type: 'montant', groupe: 'comptabilite', requis: true },
    { id: 'reintegrations', libelle: 'Autres réintégrations (charges non déductibles, produits omis…)', type: 'table', groupe: 'controle', colonnes: COLS_REINT },
    { id: 'deductions', libelle: 'Déductions (produits non imposables justifiés…)', type: 'table', groupe: 'controle', colonnes: COLS_REINT },
    { id: 'pertes', libelle: 'Pertes antérieures reportables', type: 'table', groupe: 'comptabilite', colonnes: COLS_PERTES },
  ];
  if (is) {
    c.push(
      { id: 'dons', libelle: 'Versements à des organismes d’utilité publique, Fonds social, sport (art. 44)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.44'] },
      { id: 'cadeaux', libelle: 'Cadeaux et objets publicitaires (art. 49, 1°)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.49'] },
      { id: 'representation', libelle: 'Frais de représentation (art. 49, 2°)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.49'] },
      { id: 'communication', libelle: 'Frais de communication hors internet (art. 49, 7°)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.49'] },
      { id: 'redevancesLiees', libelle: 'Redevances versées à des entités liées (art. 43)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.43'] },
      { id: 'interetsLies', libelle: 'Intérêts versés à des entités liées (art. 42)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.42'] },
      { id: 'resultatRetraite', libelle: 'Résultat retraité (art. 42 : résultat des activités ordinaires + intérêts, IS, provisions et amortissements déductibles)', type: 'montant', groupe: 'comptabilite' },
      { id: 'entitesLiees', libelle: 'Entreprise dépendante d’un groupe étranger (prix de transfert)', type: 'bool', groupe: 'controle', textes: ['L23052.24ter', 'L23053.53'] },
      { id: 'exemption', libelle: 'Exemption ou exonération d’IS invoquée par le contribuable', type: 'bool', groupe: 'controle', aide: 'Cas listés dans Guide › Notions essentielles IS-IRPP : État et organismes publics, coopératives agricoles, ASBL, ONG, enseignement technique, GIE, transport international sous réciprocité.' },
      { id: 'comptaInformatisee', libelle: 'Comptabilité tenue au moyen d’un système informatisé', type: 'bool', groupe: 'controle', textes: ['LFR26032.11'] },
      { id: 'impotReference', libelle: 'IS de l’exercice précédent + suppléments (base des acomptes, art. 57 bis)', type: 'montant', groupe: 'controle', textes: ['LF25060.31'] },
      { id: 'acompte1', libelle: '1er acompte versé', type: 'montant', groupe: 'declaration' },
      { id: 'dateAcompte1', libelle: 'Date du 1er acompte', type: 'date', groupe: 'declaration' },
      { id: 'acompte2', libelle: '2e acompte versé', type: 'montant', groupe: 'declaration' },
      { id: 'dateAcompte2', libelle: 'Date du 2e acompte', type: 'date', groupe: 'declaration' },
      { id: 'acompte3', libelle: '3e acompte versé', type: 'montant', groupe: 'declaration' },
      { id: 'dateAcompte3', libelle: 'Date du 3e acompte', type: 'date', groupe: 'declaration' },
    );
  } else {
    c.push({ id: 'acomptesVerses', libelle: 'Acomptes IBP versés pendant l’exercice', type: 'montant', groupe: 'declaration' });
  }
  return c;
}

const PIECES_IS: PieceRequise[] = [
  { id: 'is.bilan', libelle: 'Bilan', textes: ['L23052.13'], sanction: 'Absence d’annexe à la déclaration : l’art. 93 prévoit 100 000 FC par annexe (200 000 FC en récidive) pour l’impôt sur les bénéfices et profits ; application à l’IS à confirmer.' },
  { id: 'is.cr', libelle: 'Compte de résultat', textes: ['L23052.13'] },
  { id: 'is.tft', libelle: 'Tableau des flux de trésorerie', textes: ['L23052.13'] },
  { id: 'is.tvcp', libelle: 'Tableau de variation des capitaux propres', textes: ['L23052.13'] },
  { id: 'is.notes', libelle: 'Notes annexes (Acte uniforme révisé du 26/01/2017)', textes: ['L23052.13'] },
  { id: 'is.contreseing', libelle: 'Contreseing du conseil ou du comptable', textes: ['L23052.13'] },
  { id: 'is.certif', libelle: 'Certification des états financiers par un expert-comptable inscrit à l’ONEC', textes: ['L004.14'], sanction: 'Sous peine de rejet des états financiers (art. 14).' },
  { id: 'is.ventes', libelle: 'Relevé récapitulatif des ventes à des « commerçants » ou « fabricants »', textes: ['L23052.13'] },
  { id: 'is.dons', libelle: 'Relevé des versements (montants, dates, bénéficiaires)', textes: ['L23053.44'], condition: (v) => n(v, 'dons') > 0, conditionLibelle: 'dons déduits' },
  { id: 'is.tp', libelle: 'Déclaration annuelle des prix de transfert, par voie électronique, dans le délai de la déclaration IS', textes: ['LF25060.26', 'LF25060.25'], condition: (v) => b(v, 'entitesLiees'), conditionLibelle: 'entreprise liée à des entreprises situées hors de RDC et soumise à l’obligation documentaire (CA HT ou actif brut ≥ 10 milliards FC, art. 24 bis)', sanction: 'Amende de 100 000 000 FC (art. 93 bis, modifié par l’art. 34 LF n° 25/060).' },
  { id: 'is.pvag', libelle: 'Procès-verbal de l’Assemblée générale ordinaire approuvant les états financiers (dépôt dans les dix jours)', textes: ['LF25060.19'] },
  { id: 'is.paiement', libelle: 'Formulaire de déclaration daté et signé, accompagné de l’attestation de paiement délivrée par la banque', textes: [], sources: [{ doc: 'ISIRPP', loc: 'p. 2' }, { doc: 'DEPLIANT_IS' }] },
  { id: 'is.exemption', libelle: 'Statuts et justificatif de l’exemption ou de l’exonération invoquée', textes: [], sources: [{ doc: 'ISIRPP', loc: 'p. 3-4' }], condition: (v) => b(v, 'exemption'), conditionLibelle: 'exemption ou exonération invoquée' },
  { id: 'is.fichiers', libelle: 'Copie des fichiers des écritures comptables sous forme dématérialisée (vérifications à partir du 07/08/2026)', textes: ['LFR26032.11'], condition: (v) => b(v, 'comptaInformatisee'), conditionLibelle: 'comptabilité informatisée' },
];
const PIECES_IBP: PieceRequise[] = [
  { id: 'ibp.ef', libelle: 'États financiers (bilan, compte de résultat, TFT, notes)', textes: ['L004.13'], sanction: 'Absence d’annexes : 100 000 FC par annexe, 200 000 FC en récidive (art. 93).' },
  { id: 'ibp.certif', libelle: 'Certification des états financiers (expert-comptable ONEC)', textes: ['L004.14'], sanction: 'Sous peine de rejet des états financiers (art. 14).' },
];

function calculer(is: boolean) {
  return (v: Valeurs, ctx: Contexte) => {
    const etapes: Etape[] = [];
    const m: Manquement[] = [];
    const chefs: ChefPropose[] = [];
    const ex = ctx.periode.slice(0, 4);
    const an = Number(ex);
    const imp = is ? 'IS' : 'IBP';
    const taux = ctx.taux(is ? 'is.taux' : 'ibp.taux');
    const tauxMin = ctx.taux(is ? 'is.minimum' : 'ibp.minimum');
    const RC = n(v, 'resultatComptable');
    const CA = n(v, 'caComptable') || n(v, 'caDeclare');

    etapes.push({ libelle: 'Résultat comptable avant impôt', resultat: RC, unite: 'FC', textes: is ? ['L23053.9'] : [] });
    // Réintégrations légales (IS)
    let reintLegales = 0;
    if (is) {
      const rq = (lib: string, montant: number, formule: string, valeurs: string, textes: string[]) => {
        const x = r2(Math.max(0, montant));
        etapes.push({ libelle: lib, formule, valeurs, resultat: x, unite: 'FC', textes, alerte: x > 0 });
        reintLegales += x;
        return x;
      };
      const avantDons = RC + n(v, 'dons');
      if (n(v, 'dons') > 0) {
        if (avantDons <= 0) rq('Dons : réintégration totale (résultat avant déduction non positif)', n(v, 'dons'), 'dons × 100 %', F(n(v, 'dons')), ['L23053.44']);
        else rq('Dons : excédent sur 0,5 % du CA', n(v, 'dons') - CA * ctx.taux('is.dons'), 'dons − 0,5 % × CA', `${F(n(v, 'dons'))} − ${P(ctx.taux('is.dons'))} × ${F(CA)}`, ['L23053.44']);
      }
      if (n(v, 'cadeaux') > 0) rq('Cadeaux et objets publicitaires : excédent sur 2 ‰ du CA HT', n(v, 'cadeaux') - CA * ctx.taux('is.cadeaux'), 'cadeaux − 2 ‰ × CA HT', `${F(n(v, 'cadeaux'))} − ${P(ctx.taux('is.cadeaux'))} × ${F(CA)}`, ['L23053.49']);
      if (n(v, 'representation') > 0) rq('Frais de représentation : part non déductible (40 %)', n(v, 'representation') * (1 - ctx.taux('is.representation')), 'frais × (1 − 60 %)', `${F(n(v, 'representation'))} × ${P(1 - ctx.taux('is.representation'))}`, ['L23053.49']);
      if (n(v, 'communication') > 0) rq('Frais de communication (hors internet) : part non déductible (50 %)', n(v, 'communication') * (1 - ctx.taux('is.communication')), 'frais × (1 − 50 %)', `${F(n(v, 'communication'))} × ${P(1 - ctx.taux('is.communication'))}`, ['L23053.49']);
      if (n(v, 'redevancesLiees') > 0) rq('Redevances à des entités liées : excédent sur 3,5 % du CA HT', n(v, 'redevancesLiees') - CA * ctx.taux('is.redevances'), 'redevances − 3,5 % × CA HT', `${F(n(v, 'redevancesLiees'))} − ${P(ctx.taux('is.redevances'))} × ${F(CA)}`, ['L23053.43']);
      if (n(v, 'interetsLies') > 0) {
        if (!n(v, 'resultatRetraite')) etapes.push({ libelle: 'Intérêts versés à des entités liées : résultat retraité non saisi, plafond de 15 % non vérifiable', resultat: '—', textes: ['L23053.42'], alerte: true });
        else rq('Intérêts à des entités liées : excédent sur 15 % du résultat retraité', n(v, 'interetsLies') - n(v, 'resultatRetraite') * ctx.taux('is.int.liees'), 'intérêts − 15 % × résultat retraité', `${F(n(v, 'interetsLies'))} − 15 % × ${F(n(v, 'resultatRetraite'))}`, ['L23053.42']);
      }
    }
    const autres = lignes(v, 'reintegrations').reduce((t, l) => t + ln(l, 'montant'), 0);
    const ded = lignes(v, 'deductions').reduce((t, l) => t + ln(l, 'montant'), 0);
    for (const l of lignes(v, 'reintegrations')) etapes.push({ libelle: `Réintégration : ${l.libelle || '—'}${l.article ? ` (${l.article})` : ''}`, resultat: ln(l, 'montant'), unite: 'FC', textes: is ? ['L23053.20'] : [] });
    for (const l of lignes(v, 'deductions')) etapes.push({ libelle: `Déduction : ${l.libelle || '—'}${l.article ? ` (${l.article})` : ''}`, resultat: -ln(l, 'montant'), unite: 'FC' });
    const avantPertes = r2(RC + reintLegales + autres - ded);
    etapes.push({ libelle: 'Résultat fiscal avant imputation des pertes', formule: 'résultat comptable + réintégrations − déductions', valeurs: `${F(RC)} + ${F(reintLegales + autres)} − ${F(ded)}`, resultat: avantPertes, unite: 'FC' });

    // Pertes
    let imputation = 0;
    const pertes = lignes(v, 'pertes');
    if (avantPertes > 0 && pertes.length) {
      if (is) {
        const duree = ctx.taux('is.pertes.duree');
        let reste = avantPertes;
        for (const p of [...pertes].sort((a, c) => ln(a, 'exercice') - ln(c, 'exercice'))) {
          const e = ln(p, 'exercice');
          const ok = e < an && an - e <= duree;
          const x = ok ? Math.min(reste, ln(p, 'montant')) : 0;
          etapes.push({ libelle: `Perte ${e || '?'} : ${ok ? 'imputable' : `non imputable (au-delà du ${duree}e exercice suivant)`}`, resultat: -r2(x), unite: 'FC', textes: ['L23053.51'], alerte: !ok });
          reste -= x; imputation += x;
        }
      } else {
        const total = pertes.reduce((t, p) => t + ln(p, 'montant'), 0);
        const plafond = ctx.taux('ibp.pertes');
        imputation = Math.min(total, avantPertes * plafond);
        etapes.push({ libelle: 'Imputation des pertes (plafond en % du bénéfice fiscal)', formule: 'min(pertes, bénéfice × 60 %)', valeurs: `min(${F(total)}, ${F(avantPertes)} × ${P(plafond)})`, resultat: -r2(imputation), unite: 'FC', sources: [{ doc: 'SP2', loc: 'chap. 11' }] });
      }
    }
    const bni = r2(Math.max(0, avantPertes - imputation));
    etapes.push({ libelle: 'Bénéfice net imposable', formule: 'max(0, résultat fiscal − pertes imputées)', resultat: bni, unite: 'FC' });
    const impTaux = bni * taux;
    etapes.push({ libelle: `${imp} au taux de ${P(taux)}`, formule: 'bénéfice net imposable × taux', valeurs: `${F(bni)} × ${P(taux)}`, resultat: r2(impTaux), unite: 'FC', textes: is ? ['L23053.56'] : [], sources: is ? [] : [{ doc: 'FORM_IBP' }] });
    const caMin = is ? n(v, 'caDeclare') || CA : CA;
    const minimum = caMin * tauxMin;
    etapes.push({ libelle: 'Impôt minimum', formule: `${P(tauxMin)} × chiffre d’affaires${is ? ' déclaré' : ''}`, valeurs: `${P(tauxMin)} × ${F(caMin)}`, resultat: r2(minimum), unite: 'FC', textes: is ? ['L23053.57'] : [], sources: is ? [] : [{ doc: 'FORM_IBP' }] });
    let du = Math.max(impTaux, minimum);
    if (is) {
      const arr = arrondi150(du);
      etapes.push({ libelle: `${imp} dû (le plus élevé), arrondi (art. 150)`, formule: 'max(impôt au taux, minimum) arrondi à la centaine', valeurs: `max(${F(impTaux)}, ${F(minimum)})`, resultat: arr, unite: 'FC', textes: ['L23053.150'] });
      du = arr;
    } else {
      du = r2(du);
      etapes.push({ libelle: `${imp} dû (le plus élevé)`, resultat: du, unite: 'FC' });
    }

    // Acomptes (IS)
    let acomptes = 0;
    if (is) {
      const ref = n(v, 'impotReference');
      // Art. 57 bis modifié par l'art. 31 LF n° 25/060 : au plus tard le 25/07, 25/09 et 25/11 ;
      // jour non ouvrable (samedi, dimanche) : report au premier jour ouvrable suivant (art. 110 bis).
      // Les jours fériés ne sont pas connus de l'application.
      const legales = [`${an}-07-25`, `${an}-09-25`, `${an}-11-25`];
      const limites = legales.map(jourOuvrableSuivant);
      const noms = ['25 juillet', '25 septembre', '25 novembre'];
      const t3 = [ctx.taux('is.acompte1'), ctx.taux('is.acompte2'), ctx.taux('is.acompte3')];
      for (let i = 0; i < 3; i++) {
        const verse = n(v, 'acompte' + (i + 1));
        const date = s(v, 'dateAcompte' + (i + 1));
        acomptes += verse;
        const attendu = r2(ref * t3[i]);
        const report = limites[i] !== legales[i] ? ` (jour non ouvrable : reporté au ${fr(limites[i])}, art. 110 bis)` : '';
        etapes.push({ libelle: `${['1er', '2e', '3e'][i]} acompte : ${P(t3[i])} de l’impôt de référence, au plus tard le ${noms[i]} ${an}${report}`, formule: `${P(t3[i])} × impôt de référence`, valeurs: `${P(t3[i])} × ${F(ref)}`, resultat: attendu, unite: 'FC', textes: ['LF25060.31', ...(report ? ['L004.110bis'] : [])] });
        if (ref > 0 && verse + 0.5 < attendu) m.push({ id: 'acompte' + (i + 1), gravite: 'majeur', libelle: `${i + 1}e acompte insuffisant ou non versé`, faits: `Attendu ${F(attendu)} ; versé ${F(verse)}.`, droit: 'Les acomptes provisionnels représentent 30 %, 30 % et 20 % de l’impôt de l’exercice précédent augmenté des suppléments (art. 57 bis Loi 004/2003, modifié par l’art. 31 LF n° 25/060).', textes: ['LF25060.31'], consequence: `Insuffisance de ${F(attendu - verse)}. La sanction applicable au retard d’acompte n’est pas fixée par les textes lus (l’art. 91 vise les impôts déclarés ou mis en recouvrement) : à apprécier.` });
        if (verse > 0 && date && date > limites[i]) m.push({ id: 'acompte-date' + (i + 1), gravite: 'mineur', libelle: `${i + 1}e acompte versé tardivement`, faits: `Versé le ${fr(date)} ; date limite : ${fr(limites[i])}.`, droit: 'Acompte à verser au plus tard le ' + noms[i] + ' (art. 57 bis Loi 004/2003, modifié par l’art. 31 LF n° 25/060).', textes: ['LF25060.31', ...(report ? ['L004.110bis'] : [])], consequence: 'Retard à mentionner au rapport.' });
      }
    } else acomptes = n(v, 'acomptesVerses');
    const solde = r2(du - acomptes);
    etapes.push({ libelle: 'Solde à payer au dépôt de la déclaration', formule: 'impôt dû − acomptes versés', valeurs: `${F(du)} − ${F(acomptes)}`, resultat: solde, unite: 'FC', textes: is ? ['LF25060.31'] : [] });

    const echeance = `${an + 1}-04-30`;
    const dateRef = ctx.dateControle || aujourdhui();
    controleDelais({
      impot: imp, exercice: ex, echeance, textesEcheance: is ? ['L23052.12'] : ['L004.12'], deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
      apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: n(v, 'impotDeclare'),
      droitsPayes: acomptes + n(v, 'soldePaye'), datePaiement: s(v, 'datePaiement'), dateRef, etapes, manquements: m, chefs, libelleDroits: imp,
    });
    if (n(v, 'caDeclare') && n(v, 'caComptable') && n(v, 'caComptable') > n(v, 'caDeclare') + 0.5) {
      m.push({ id: 'ca', gravite: 'majeur', libelle: 'Chiffre d’affaires minoré dans la déclaration', faits: `CA comptable ${F(n(v, 'caComptable'))} ; CA déclaré ${F(n(v, 'caDeclare'))}.`, droit: is ? 'Le bénéfice imposable comprend le résultat de l’ensemble des activités (art. 9) ; le minimum se calcule sur le CA (art. 57).' : 'Le minimum se calcule sur le CA (compte 70).', textes: is ? ['L23053.9', 'L23053.57'] : [], consequence: 'Écart à justifier ; il alimente la base reconstituée.' });
    }
    if (b(v, 'deposee') && n(v, 'beneficeDeclare') + 0.5 < bni) {
      m.push({ id: 'base', gravite: 'majeur', libelle: 'Bénéfice imposable minoré', faits: `Bénéfice déclaré ${F(n(v, 'beneficeDeclare'))} ; bénéfice net imposable reconstitué ${F(bni)}.`, droit: 'Réintégrations et limites de déduction exposées dans les étapes.', textes: is ? ['L23053.20', 'L23053.56'] : [], consequence: `Base éludée : ${F(bni - n(v, 'beneficeDeclare'))}.` });
    }
    controlePieces(is ? PIECES_IS : PIECES_IBP, v, ctx, m, etapes);
    const manq = manquantes(MODS[is ? 'IS' : 'IBP'].champs, v);
    return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [
      { libelle: `${imp} dû selon le contrôle`, montant: du }, { libelle: `${imp} déclaré`, montant: n(v, 'impotDeclare') }, { libelle: 'Écart', montant: r2(du - n(v, 'impotDeclare')) },
    ] };
  };
}

export const MODULE_IS: Module = {
  id: 'IS', impot: 'IS', libelle: 'Impôt sur les sociétés (IS)', regime: 'L23053', periodicite: 'annuel',
  resume: 'Bénéfice net imposable (art. 9 à 55) × 30 % (art. 56), minimum 1 % du CA déclaré (art. 57), acomptes 30/30/20 % et solde (art. 57 bis), déclaration au 30 avril (art. 12).',
  textes: ['L23053.9', 'L23053.20', 'L23053.51', 'L23053.56', 'L23053.57', 'LF25060.18', 'L23052.13', 'LF25060.19', 'LF25060.31'],
  champs: champsBenefice(true), pieces: PIECES_IS, calculer: calculer(true),
};
export const MODULE_IBP: Module = {
  id: 'IBP', impot: 'IBP', libelle: 'Impôt sur les bénéfices et profits (IBP, exercices avant 2026)', regime: 'OL69', periodicite: 'annuel',
  resume: 'Bénéfice imposable × 30 %, minimum 1 % du CA (compte 70), pertes imputées dans la limite de 60 % du bénéfice ; déclaration au 30 avril (art. 12 Loi 004/2003, avant 2026).',
  textes: ['L004.12', 'L004.13', 'L004.14'],
  champs: champsBenefice(false), pieces: PIECES_IBP, calculer: calculer(false),
};
const MODS = { IS: MODULE_IS, IBP: MODULE_IBP };
