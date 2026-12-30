// Détecteur d'écarts : compare les chiffres déjà saisis dans un dossier (contrôle guidé, balance).
// Un écart est un point à expliquer, jamais une conclusion. Sans donnée complète, la comparaison est dite impossible : rien n'est estimé.
import type { Dossier } from '../state/store';
import { controlerBalance, soldePrefixe } from './balance';
import { rapprochementLivraisons } from './ca';
import { lignes, ln, n, ouiNon, renseigne, type Valeurs } from './controle';
import { fmt, r2 } from './num';

export type IdEcart = 'ca-tva' | 'ca-balance' | 'salaires' | 'tva-443' | 'caisse' | 'balance';
export interface Cote { l: string; v: number }
export interface LigneCalcul { l: string; v: number }
export interface Ecart {
  /** Comparaison, exercice et compte : identifie l'écart dans le suivi. */ cle: string;
  id: IdEcart; exercice: string; titre: string; montant: number;
  /** Part du chiffre déclaré ; absente pour une anomalie de la balance. */ part?: number;
  anomalie: boolean; sens: string; phrase: string;
  cotes: Cote[]; calcul: LigneCalcul[]; pistes: string[];
  bases: string[]; source: string; note?: string;
  impot: string; /** Absent : pas de redressement à proposer. */ chef?: { libelle: string; nature: 'base' | 'impot' };
  faits: string; pieces: string[];
}
export interface Impossible { id: IdEcart; exercice: string; titre: string; motif: string; vers: { onglet: 'controle' | 'balance'; module?: string; periode?: string } }
export interface Suivi { etat: 'explique' | 'redresse'; sig: string; note?: string; chef?: string; date: string }
export interface EtatEcarts { suivi?: Record<string, Suivi>; exonere?: Record<string, number> }
export interface Detection { ecarts: Ecart[]; sans: { id: IdEcart; exercice: string; titre: string }[]; impossibles: Impossible[] }

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DOUZE = MOIS.map((_, i) => String(i + 1).padStart(2, '0'));
export const TITRES: Record<IdEcart, string> = {
  'ca-tva': 'Chiffre d’affaires : {i} et TVA', 'ca-balance': 'Chiffre d’affaires : balance et {i}', salaires: 'Salaires : comptabilité et {i}',
  'tva-443': 'TVA collectée : balance et déclarations', caisse: 'Caisse négative', balance: 'Balance déséquilibrée',
};
/** Arrondis au franc de chaque déclaration : rien d'autre n'est toléré. */
const ARRONDI_AN = 1, ARRONDI_12 = 12;
export const francs = (v: number) => fmt(v, Number.isInteger(r2(v)) ? 0 : 2);
const etDe = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]);

/** Exercice de la balance : saisi, sinon l'année du dossier quand il n'en couvre qu'une. */
export function exerciceBalance(d: Pick<Dossier, 'balance' | 'periodeDebut' | 'periodeFin'>): string {
  const a = d.periodeDebut?.slice(0, 4), b = d.periodeFin?.slice(0, 4), x = d.balance?.exercice ?? (a === b ? a : '');
  return /^20\d\d$/.test(x ?? '') ? x! : '';
}

export function detecter(d: Dossier, taux: (id: string) => number): Detection {
  const ecarts: Ecart[] = [], sans: Detection['sans'] = [], impossibles: Impossible[] = [];
  const val = (module: string, periode: string): Valeurs | undefined => Object.values(d.controles).find((c) => c.module === module && c.periode === periode)?.valeurs;
  const comptes = d.balance?.comptes, exB = comptes ? exerciceBalance(d) : '';
  const annees = new Set<string>(exB ? [exB] : []);
  for (const c of Object.values(d.controles)) if (['IBP', 'IS'].includes(c.module) && /^\d{4}$/.test(c.periode) && Object.keys(c.valeurs).some((k) => renseigne(c.valeurs, k))) annees.add(c.periode);

  const comparer = (e: Omit<Ecart, 'cle' | 'montant' | 'part' | 'anomalie'>, diff: number, tolere: number, declare: number) => {
    const m = r2(Math.abs(diff));
    if (m <= tolere) sans.push({ id: e.id, exercice: e.exercice, titre: e.titre });
    else ecarts.push({ ...e, cle: `${e.id}|${e.exercice}`, montant: m, part: declare > 0 ? m / declare : undefined, anomalie: false });
  };
  const manque = (l: string[]) => (l.length === 12 ? 'aucun des 12 mois n’est saisi' : `il manque ${etDe(l.map((m) => MOIS[Number(m) - 1]))}`);

  for (const an of [...annees].sort()) {
    const is = an >= '2026', benef = is ? 'IS' : 'IBP', sal = is ? 'IRPP-SAL' : 'IPR', impSal = is ? 'IRPP' : 'IPR';
    const t = (id: IdEcart) => TITRES[id].replace('{i}', id === 'salaires' ? impSal : benef);
    const imp = (id: IdEcart, motif: string, vers: Impossible['vers']) => impossibles.push({ id, exercice: an, titre: t(id), motif, vers });
    const b = val(benef, an), ibp: Impossible['vers'] = { onglet: 'controle', module: benef, periode: an };
    const caOk = !!b && ouiNon(b, 'deposee') !== false && renseigne(b, 'caDeclare'), ca = b ? n(b, 'caDeclare') : 0;
    const sansCa = b && ouiNon(b, 'deposee') === false ? `la déclaration ${benef} n’est pas souscrite` : `le chiffre d’affaires déclaré à l’${benef} n’est pas saisi`;

    // TVA des 12 mois. Un mois non déclaré compte pour zéro : c'est ce que la DGI a reçu.
    const tva = DOUZE.map((m) => val('TVA', `${an}-${m}`));
    const videsT = DOUZE.filter((_, i) => { const v = tva[i]; return !v || (ouiNon(v, 'deposee') !== false && !renseigne(v, 'b9')); });
    const som = (k: string) => r2(tva.reduce((s, v) => s + (v && ouiNon(v, 'deposee') !== false ? n(v, k) : 0), 0));
    const b9 = som('b9');
    const versT: Impossible['vers'] = { onglet: 'controle', module: 'TVA', periode: `${an}-${videsT[0] ?? '01'}` };

    // ---- 1. Chiffre d'affaires IBP/IS et TVA (objectif 02.01)
    if (!caOk) imp('ca-tva', sansCa, ibp);
    else if (videsT.length) imp('ca-tva', `déclarations de TVA : ${manque(videsT)}`, versT);
    else {
      const reduits = ([['ca8', 'tva.r8'], ['ca5', 'tva.r5'], ['ca1', 'tva.r1']] as const).map(([k, id]) => ({ base: som(k), t: taux(id) })).filter((x) => x.base > 0);
      const tvaRed = r2(reduits.reduce((s, x) => s + r2(x.base * x.t), 0)), baseRed = r2(reduits.reduce((s, x) => s + x.base, 0));
      const tn = taux('tva.taux'), export0 = som('ca0'), exo = r2(d.ecarts?.exonere?.[an] ?? 0);
      if (tvaRed > b9 + ARRONDI_12) imp('ca-tva', 'la TVA collectée déclarée est inférieure à celle des ventes à taux réduit', versT);
      else {
        const base = r2((b9 - tvaRed) / tn), total = r2(base + baseRed + export0 + exo), diff = -rapprochementLivraisons(ca, total).ecart;
        const plus = diff > 0;
        const calcul: LigneCalcul[] = [{ l: 'TVA collectée déclarée, 12 mois', v: b9 }];
        if (tvaRed) calcul.push({ l: 'Moins la TVA des ventes à taux réduit', v: tvaRed });
        calcul.push({ l: `Divisée par le taux de ${fmt(tn * 100, 0)} %`, v: base });
        if (baseRed) calcul.push({ l: 'Plus les ventes à taux réduit saisies', v: baseRed });
        if (export0) calcul.push({ l: 'Plus les exportations saisies', v: export0 });
        if (exo) calcul.push({ l: 'Plus les ventes exonérées', v: exo });
        if (total !== base) calcul.push({ l: 'Ventes selon les déclarations de TVA', v: total });
        calcul.push({ l: `${plus ? 'Moins le chiffre' : 'Chiffre'} d’affaires déclaré à l’${benef}`, v: ca });
        comparer({
          id: 'ca-tva', exercice: an, titre: t('ca-tva'), sens: plus ? `La TVA déclare plus que l’${benef}` : `L’${benef} déclare plus que la TVA`,
          phrase: plus ? `de plus à la TVA qu’à l’${benef}` : `de plus à l’${benef} qu’à la TVA`,
          cotes: [{ l: 'Ventes selon les déclarations de TVA, 12 mois', v: total }, { l: `Chiffre d’affaires déclaré à l’${benef}`, v: ca }], calcul,
          pistes: plus ? ['Une vente de matériel ou d’immeuble soumise à la TVA.', 'Des avances ou des factures à cheval sur deux années.', `Des ventes oubliées dans la déclaration ${benef}.`]
            : ['Des ventes exonérées ou des exportations non indiquées ici.', 'Des factures de services pas encore encaissées.', 'Des ventes oubliées dans les déclarations de TVA.'],
          bases: [], source: 'Guide du contrôle sur place, objectif 02.01',
          note: 'Prestataire de services : la facture et son encaissement peuvent tomber sur deux années. Utilisez aussi le rapprochement TVA et bénéfices de l’onglet « Contrôle sur pièces » (cours Contrôle sur pièces, diapo 64).',
          impot: plus ? benef : 'TVA', chef: { libelle: plus ? `Écart de chiffre d’affaires entre la TVA et l’${benef}` : `Écart de chiffre d’affaires entre l’${benef} et la TVA`, nature: plus ? 'base' : 'impot' },
          faits: `Exercice ${an}. Ventes selon les déclarations de TVA des 12 mois : ${francs(total)} FC. Chiffre d’affaires déclaré à l’${benef} : ${francs(ca)} FC. Écart à expliquer : ${francs(r2(Math.abs(diff)))} FC.`,
          pieces: ['Détail du chiffre d’affaires par mois', 'Journal des ventes et factures correspondantes'],
        }, diff, r2(ARRONDI_12 / 2 / tn) + ARRONDI_AN, ca);
      }
    }

    if (!comptes || exB !== an) continue;
    const versB: Impossible['vers'] = { onglet: 'balance' };

    // ---- 2. Chiffre d'affaires de la balance (compte 70) et déclaré
    const c70 = r2(-soldePrefixe(comptes, ['70']));
    if (!caOk) imp('ca-balance', sansCa, ibp);
    else if (c70 === 0) imp('ca-balance', 'le compte 70 est absent de la balance, ou déjà soldé', versB);
    else {
      const diff = r2(c70 - ca), plus = diff > 0;
      comparer({
        id: 'ca-balance', exercice: an, titre: t('ca-balance'), sens: plus ? 'La balance dépasse la déclaration' : 'La déclaration dépasse la balance', phrase: plus ? 'de plus dans la balance que dans la déclaration' : 'de plus dans la déclaration que dans la balance',
        cotes: [{ l: 'Balance, comptes 70', v: c70 }, { l: `Chiffre d’affaires déclaré à l’${benef}`, v: ca }], calcul: [{ l: 'Solde créditeur des comptes 70', v: c70 }, { l: `Chiffre d’affaires déclaré à l’${benef}`, v: ca }],
        pistes: ['Une balance provisoire, avant les dernières écritures.', 'Des rabais ou des avoirs classés autrement.', 'Des ventes comptabilisées, mais non déclarées.'],
        bases: [], source: `Rapprochement du contrôle guidé ${benef}`, impot: benef, chef: { libelle: 'Écart de chiffre d’affaires entre la balance et la déclaration', nature: 'base' },
        faits: `Exercice ${an}. Chiffre d’affaires de la balance (comptes 70) : ${francs(c70)} FC. Chiffre d’affaires déclaré à l’${benef} : ${francs(ca)} FC. Écart à expliquer : ${francs(Math.abs(diff))} FC.`,
        pieces: ['Grand livre des comptes 70', 'Compte de résultat de l’exercice'],
      }, diff, ARRONDI_AN, ca);
    }

    // ---- 3. Salaires : comptes 661 à 663 et contrôles IPR/IRPP (objectif 04.01, art. 26)
    const mois = DOUZE.map((m) => val(sal, `${an}-${m}`)), videsS = DOUZE.filter((_, i) => !mois[i] || !lignes(mois[i]!, 'salaries').some((l) => ln(l, 'brut') > 0));
    const c66 = soldePrefixe(comptes, ['661', '662', '663']);
    if (c66 === 0) imp('salaires', comptes.some((c) => c.compte.startsWith('66')) ? 'la balance ne détaille pas les comptes 661, 662 et 663 (le compte 66 comprend aussi les charges sociales)' : 'aucun compte de salaires (661 à 663) dans la balance', versB);
    else if (videsS.length) imp('salaires', `salaires du mois (${impSal}) : ${manque(videsS)}`, { onglet: 'controle', module: sal, periode: `${an}-${videsS[0]}` });
    else {
      const dec = r2(mois.reduce((s, v) => s + lignes(v!, 'salaries').reduce((x, l) => x + ln(l, 'brut') + ln(l, 'logement') + ln(l, 'transportExcedent'), 0), 0)), diff = r2(c66 - dec), plus = diff > 0;
      comparer({
        id: 'salaires', exercice: an, titre: t('salaires'), sens: plus ? 'La comptabilité dépasse les contrôles' : 'Les contrôles dépassent la comptabilité', phrase: plus ? `de plus en comptabilité que dans les contrôles ${impSal}` : `de plus dans les contrôles ${impSal} qu’en comptabilité`,
        cotes: [{ l: 'Balance, comptes 661, 662 et 663', v: c66 }, { l: `Rémunérations saisies dans les contrôles ${impSal}, 12 mois`, v: dec }],
        calcul: [['661', 'Salaires, personnel national'], ['662', 'Salaires, personnel non national'], ['663', 'Indemnités (logement, transport…)']].map(([c, l]) => ({ l: `${c} ${l}`, v: soldePrefixe(comptes, [c]) })).filter((x) => x.v !== 0).concat({ l: `Rémunérations saisies, ${impSal}`, v: dec }),
        pistes: ['Des indemnités non imposables, comme le transport au tarif exonéré.', 'Des congés ou des primes comptabilisés, mais payés l’année suivante.', 'Des salariés ou des avantages absents des déclarations.'],
        bases: ['Loi 004/2003 art. 26'], source: 'Guide du contrôle sur place, objectif 04.01', note: 'Les charges sociales (compte 664) ne sont pas comptées.',
        impot: impSal, chef: { libelle: 'Écart entre les salaires comptabilisés et déclarés', nature: 'impot' },
        faits: `Exercice ${an}. Salaires comptabilisés (comptes 661, 662 et 663) : ${francs(c66)} FC. Rémunérations retenues pour l’${impSal} sur 12 mois : ${francs(dec)} FC. Écart à expliquer : ${francs(Math.abs(diff))} FC.`,
        pieces: ['Livre de paie de l’exercice', 'Grand livre des comptes 661, 662 et 663'],
      }, diff, ARRONDI_12, dec);
    }

    // ---- 4. TVA collectée : crédits du compte 443 et déclarations (objectif 02.17)
    const cr443 = r2(-soldePrefixe(comptes.map((c) => ({ ...c, mvD: 0 })), ['443'], 'mv'));
    if (cr443 === 0) imp('tva-443', 'aucun montant crédité au compte 443 dans la balance', versB);
    else if (videsT.length) imp('tva-443', `déclarations de TVA : ${manque(videsT)}`, versT);
    else {
      const diff = r2(cr443 - b9), plus = diff > 0;
      comparer({
        id: 'tva-443', exercice: an, titre: t('tva-443'), sens: plus ? 'La balance dépasse les déclarations' : 'Les déclarations dépassent la balance', phrase: plus ? 'de plus dans la balance que dans les déclarations' : 'de plus dans les déclarations que dans la balance',
        cotes: [{ l: 'Balance, crédits de l’année au compte 443', v: cr443 }, { l: 'TVA collectée déclarée, 12 mois', v: b9 }], calcul: [{ l: 'Montants crédités au compte 443', v: cr443 }, { l: 'TVA collectée déclarée, 12 mois', v: b9 }],
        pistes: ['Des factures annulées ou des avoirs, inscrits au débit du compte 443.', 'Des factures de services pas encore encaissées.', 'Une TVA facturée, mais non déclarée.'],
        bases: [], source: 'Guide du contrôle sur place, objectif 02.17', note: 'Le solde du compte 443 peut être remis à zéro à chaque déclaration : ce sont donc les crédits de l’année qui sont comparés.',
        impot: 'TVA', chef: { libelle: 'Écart entre la TVA comptabilisée et déclarée', nature: 'impot' },
        faits: `Exercice ${an}. TVA créditée au compte 443 : ${francs(cr443)} FC. TVA collectée déclarée sur 12 mois : ${francs(b9)} FC. Écart à expliquer : ${francs(Math.abs(diff))} FC.`,
        pieces: ['Grand livre du compte 443', 'Journal des ventes'],
      }, diff, ARRONDI_12, b9);
    }
  }

  // ---- 5 et 6. Anomalies de la balance, même sans exercice connu
  if (comptes) {
    const an = exB, benef = an >= '2026' ? 'IS' : 'IBP', quand = an ? `Exercice ${an}. ` : '';
    const { totaux: x, anomalies } = controlerBalance(comptes);
    const caisses = [...new Set(anomalies.filter((a) => a.compte?.startsWith('57') && a.source.includes('08.10')).map((a) => a.compte!))];
    if (!caisses.length && comptes.some((c) => c.compte.startsWith('57'))) sans.push({ id: 'caisse', exercice: an, titre: 'Caisse jamais négative à l’ouverture ni à la clôture' });
    for (const num of caisses) {
      const c = comptes.find((y) => y.compte === num)!, cloture = c.sfC > 0, m = r2(cloture ? c.sfC : c.siC), q = cloture ? 'à la clôture' : 'à l’ouverture';
      ecarts.push({
        cle: `caisse|${an}|${num}`, id: 'caisse', exercice: an, titre: TITRES.caisse, montant: m, anomalie: true, sens: `Compte ${num} créditeur ${q}`, phrase: `de solde créditeur ${q}, compte ${num}`,
        cotes: [], calcul: [{ l: `Solde créditeur du compte ${num} ${q}`, v: m }],
        pistes: ['Une recette encaissée, mais non enregistrée.', 'Une dépense enregistrée deux fois ou à une mauvaise date.', 'Un virement entre banque et caisse mal classé.'],
        bases: [], source: 'Guide du contrôle sur place, objectif 08.10', note: 'Une caisse contient de l’argent ou rien : son solde ne peut pas être créditeur.',
        impot: benef, chef: { libelle: `Solde de caisse créditeur, compte ${num}`, nature: 'base' }, faits: `${quand}Le compte de caisse ${num} présente un solde créditeur de ${francs(m)} FC ${q}.`, pieces: ['Livre de caisse et pièces de caisse'],
      });
    }
    const diffs = [['des soldes d’ouverture', x.siD, x.siC], ['des mouvements', x.mvD, x.mvC], ['des soldes de clôture', x.sfD, x.sfC]] as const, faux = diffs.filter(([, a, b]) => Math.abs(a - b) > 1);
    if (!faux.length) sans.push({ id: 'balance', exercice: an, titre: 'Balance équilibrée' });
    else {
      const [l, a, b] = [...faux].sort((p, q) => Math.abs(q[1] - q[2]) - Math.abs(p[1] - p[2]))[0], m = r2(Math.abs(a - b));
      ecarts.push({
        cle: `balance|${an}`, id: 'balance', exercice: an, titre: TITRES.balance, montant: m, anomalie: true, sens: `Débit et crédit ${l} différents`, phrase: `entre le débit et le crédit ${l}`,
        cotes: [{ l: `Total débit ${l}`, v: a }, { l: `Total crédit ${l}`, v: b }], calcul: faux.flatMap(([k, p, q]) => [{ l: `Débit ${k}`, v: p }, { l: `Crédit ${k}`, v: q }]),
        pistes: ['Un fichier incomplet ou mal exporté.', 'Un compte absent ou lu dans la mauvaise colonne.', 'Une écriture passée d’un seul côté.'],
        bases: [], source: 'AUOHC, art. 19', note: 'Vérifiez d’abord le fichier : tant que la balance n’est pas équilibrée, les autres comparaisons restent fragiles.',
        impot: benef, faits: `${quand}La balance présentée n’est pas équilibrée : total débit ${l} ${francs(a)} FC, total crédit ${francs(b)} FC, différence ${francs(m)} FC.`, pieces: ['Balance définitive de l’exercice', 'Grand livre'],
      });
    }
  }
  ecarts.sort((a, b) => b.montant - a.montant || a.cle.localeCompare(b.cle));
  return { ecarts, sans, impossibles };
}

/** Chiffres de l'écart : une note ou un redressement ne vaut que pour eux. */
export const signature = (e: Ecart) => [e.montant, e.sens, ...e.cotes.map((c) => c.v)].join('|');
export type EtatEcart = { etat: 'ouvert'; ancienne?: Suivi } | { etat: 'explique' | 'redresse'; suivi: Suivi };
export function etatDe(e: Ecart, d: Pick<Dossier, 'ecarts' | 'chefs'>): EtatEcart {
  const s = d.ecarts?.suivi?.[e.cle];
  if (!s) return { etat: 'ouvert' };
  if (s.etat === 'redresse' && !d.chefs.some((c) => c.id === s.chef)) return { etat: 'ouvert' };
  return s.sig === signature(e) ? { etat: s.etat, suivi: s } : { etat: 'ouvert', ancienne: s };
}
export const aExpliquer = (l: Ecart[], d: Pick<Dossier, 'ecarts' | 'chefs'>) => l.filter((e) => etatDe(e, d).etat === 'ouvert');
