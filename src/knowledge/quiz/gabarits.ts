// Gabarits de cas pratiques de calcul : les données changent à chaque tirage, la formule reste celle
// des corrigés, cours et lois fournis, et la réponse attendue est produite par les MOTEURS de l'application.
// La difficulté croît avec le niveau : nombre d'étapes, montants non ronds, données parasites, pièges légaux.
import { fmt, r2 } from '../../engine/num';
import { TAUX } from '../rates';
import { analyseDetteTVA, caParStructurePrix, rapprochementPrestations, tvaIncluse } from '../../engine/ca';
import { logementExcedent } from '../../engine/ipr';
import { ibppeLigne, imSurReintegration } from '../../engine/impots';
import { degressif, lineaire, coefficientDegressif } from '../../engine/amort';
import { interetRetard, moisRetardAssiette, tauxPenalite } from '../../engine/penalites';
import { regularisationTVA } from '../../engine/tva';
import { irppAnnuel } from '../../engine/irpp';
import { MODULE_IS } from '../../engine/is';
import { CATEGORIES_REDEVANCE, plafondsMiniers, redevanceMiniere, repartitionRedevance, superprofits } from '../../engine/minier';
import type { Contexte } from '../../engine/controle';
import { alea, choisir, entier, type Alea } from './alea';
import { GABARITS_V7 } from './gabaritsV7';
import { VALIDEE, type Etape, type Fiche, type Formule, type Lettre, type Matiere, type Niveau, type Question, type Regime } from './types';

export function tx(id: string): number {
  const t = TAUX.find((x) => x.id === id);
  if (!t) throw new Error('Taux inconnu : ' + id);
  return t.valeur;
}
const F = (x: number) => fmt(x, Number.isInteger(x) ? 0 : 2);
const P = (x: number) => fmt(x * 100, 2).replace(/,00$/, '') + ' %';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Montant aléatoire selon le niveau : ronds au niveau 1, au millier au niveau 2, à l'unité ensuite. */
function montant(r: Alea, niveau: Niveau, min: number, max: number): number {
  const pas = niveau === 1 ? 100_000 : niveau === 2 ? 1_000 : 1;
  return entier(r, Math.ceil(min / pas) * pas, Math.floor(max / pas) * pas, pas);
}
const L = (lettre: string, designation: string, valeur: number, base: string, calcul?: string): Lettre => ({ lettre, designation, valeur, base, calcul });
const fiche = (texte: string, source: Fiche['source'], article?: string, version?: string): Fiche => ({ texte, article, version, source, validee: VALIDEE });

export interface Gabarit {
  id: string;
  titre: string;
  matiere: Matiere;
  regime: Regime;
  niveaux: Niveau[];
  generer: (r: Alea, niveau: Niveau) => Omit<Question, 'id' | 'matiere' | 'regime' | 'niveau' | 'genere' | 'origine' | 'type'> & { type?: Question['type'] };
}

const BASE_TVA_TAUX = 'O.-L. n° 10/001, art. 35 (CI 2023, p. 225) ; LF 25/060 art. 46 ; LFR 26/032 art. 13';
const BASE_TVA_EXIG = 'O.-L. n° 10/001, art. 25 : exigibilité à l’encaissement pour les prestations de services (CI 2023, p. 219)';

export const GABARITS: Gabarit[] = [
  // ---------------------------------------------------------------- TVA collectée / TVA incluse
  {
    id: 'tva.base', titre: 'TVA collectée sur une opération', matiere: 'tva', regime: 'permanent', niveaux: [1, 2],
    generer: (r, niveau) => {
      const t = tx('tva.taux');
      if (niveau === 1) {
        const A = montant(r, 1, 1_000_000, 50_000_000);
        const B = r2(A * t);
        return {
          titre: 'TVA collectée', enonce: `Une société facture une prestation imposable de ${F(A)} FC hors taxe (taux normal).`,
          reponse: B, formule: { expression: 'B = A × t', lettres: [L('A', 'Prix hors taxe facturé', A, 'Énoncé'), L('t', 'Taux normal de TVA', t, BASE_TVA_TAUX), L('B', 'TVA collectée', B, 'Calcul', 'A × t')] },
          correction: [`B = ${F(A)} × ${P(t)} = ${F(B)}`], fiche: fiche('O.-L. n° 10/001 portant institution de la TVA', { doc: 'CI2023', loc: 'p. 225', art: 'art. 35' }, '35'),
        };
      }
      const A = montant(r, 2, 1_160_000, 90_000_000);
      const B = tvaIncluse(A, t);
      return {
        titre: 'TVA comprise dans un montant TTC', enonce: `Le solde débiteur du compte clients à la clôture est de ${F(A)} FC TTC. Quelle TVA contient-il (taux normal) ?`,
        reponse: B, formule: { expression: 'B = A / (1 + t) × t', lettres: [L('A', 'Solde clients TTC', A, 'Énoncé (bilan actif)'), L('t', 'Taux normal', t, BASE_TVA_TAUX), L('B', 'TVA incluse', B, 'Cours Contrôle sur pièces, diapo 65 : solde / 116 × 16', 'A / 1,16 × 0,16')] },
        correction: [`B = ${F(A)} / 116 × 16 = ${F(B)}`], fiche: fiche('Contrôle sur pièces – analyse de la dette TVA', { doc: 'CSP', loc: 'diapo 65' }),
      };
    },
  },
  // ---------------------------------------------------------------- Rapprochement CA TVA / IBP
  {
    id: 'tva.rapprochement', titre: 'Rapprochement CA TVA / CA du compte de résultat (prestataire)', matiere: 'reconstitution', regime: 'permanent', niveaux: [3, 4],
    generer: (r, niveau) => {
      const t = tx('tva.taux');
      const A = montant(r, niveau, 2_000_000, 900_000_000);
      const D = montant(r, niveau, A * 0.3, A * 1.2);
      const E = montant(r, niveau, A * 0.2, A * 1.1);
      const Fa = montant(r, niveau, A * 0.05, A * 0.4);
      const G = montant(r, niveau, A * 0.05, A * 0.7);
      const I = montant(r, niveau, A * 0.6, A * 1.3);
      const J = r2(I * t);
      const lg = rapprochementPrestations({ A, taux: t, D, E, F: Fa, G, I, J });
      const v = (c: string) => lg.find((x) => x.code === c)!.valeur;
      const Lr = v('L');
      const lettres = [
        L('A', 'CA HT du compte de résultat', A, 'Énoncé (compte de résultat)'), L('t', 'Taux normal', t, BASE_TVA_TAUX),
        L('C', 'Produits TTC', v('C'), 'Calcul', 'A × (1 + t)'), L('D', 'Clients TTC – ouverture', D, BASE_TVA_EXIG),
        L('E', 'Clients TTC – clôture', E, BASE_TVA_EXIG), L('F', 'Acomptes reçus – ouverture', Fa, BASE_TVA_EXIG),
        L('G', 'Acomptes reçus – clôture', G, BASE_TVA_EXIG), L('H', 'Encaissements théoriques TTC', v('H'), 'Calcul', 'C + D − E − F + G'),
        L('I', 'CA HT déclaré à la TVA', I, 'Déclarations TVA'), L('J', 'TVA déclarée', J, 'Calcul', 'I × t'),
        L('K', 'CA TTC déclaré', v('K'), 'Calcul', 'I + J'), L('L', 'Discordance TTC', Lr, 'Calcul', 'H − K'),
      ];
      const parasites = niveau === 4 ? ` Données sans incidence sur ce rapprochement : stock de marchandises à la clôture ${F(montant(r, 4, 1e6, 5e8))} ; capital social ${F(montant(r, 4, 1e6, 1e8))} ; fournisseurs à la clôture ${F(montant(r, 4, 1e6, 3e8))}.` : '';
      const enonce = `Prestataire de services redevable de la TVA, opérations toutes imposables. CA HT au compte de résultat : ${F(A)}. Clients TTC : ouverture ${F(D)}, clôture ${F(E)}. Acomptes reçus TTC : ouverture ${F(Fa)}, clôture ${F(G)}. CA HT déclaré à la TVA (12 mois) : ${F(I)}.${parasites}`;
      const formule: Formule = { expression: 'C = A × (1 + t) ; H = C + D − E − F + G ; K = I + J ; L = H − K', lettres };
      const correction = [`C = ${F(A)} × 1,16 = ${F(v('C'))}`, `H = ${F(v('C'))} + ${F(D)} − ${F(E)} − ${F(Fa)} + ${F(G)} = ${F(v('H'))}`, `K = ${F(I)} + ${F(J)} = ${F(v('K'))}`, `L = ${F(v('H'))} − ${F(v('K'))} = ${F(Lr)}`];
      const fi = fiche('Contrôle sur pièces – rapprochement TVA / IBP des prestations de services ; corrigé série A (Ewango), q. 1', { doc: 'CSP', loc: 'diapo 64' });
      if (niveau === 3) return { titre: 'Rapprochement CA TVA / IBP', enonce, reponse: Lr, formule, correction, fiche: fi };
      const tvaEl = tvaIncluse(Math.max(0, Lr), t);
      const etapes: Etape[] = [
        { question: 'Discordance TTC (L) ?', reponse: Lr, formule, correction },
        { question: 'TVA éludée contenue dans la discordance (si positive ; 0 sinon) ?', reponse: tvaEl, formule: { expression: 'T = max(0, L) / 116 × 16', lettres: [L('L', 'Discordance TTC (étape 1)', Lr, 'Étape 1'), L('t', 'Taux normal', t, BASE_TVA_TAUX), L('T', 'TVA incluse dans la discordance', tvaEl, 'Calcul (montant TTC : TVA incluse)', 'L / (1 + t) × t')] }, correction: [Lr > 0 ? `TVA = ${F(Lr)} / 116 × 16 = ${F(tvaEl)}` : 'Discordance négative ou nulle : pas de TVA éludée sur ce rapprochement (à analyser).'] },
      ];
      return { titre: 'Rapprochement CA TVA / IBP et TVA éludée', enonce, etapes, correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- Dette TVA
  {
    id: 'tva.dette', titre: 'Analyse de la dette TVA à la clôture', matiere: 'tva', regime: 'permanent', niveaux: [2, 3],
    generer: (r, niveau) => {
      const A = montant(r, niveau, 100_000, 80_000_000);
      const S = montant(r, niveau, 1_160_000, 400_000_000);
      const D = montant(r, niveau, A * 0.5, A * 1.5);
      const lg = analyseDetteTVA({ A, soldeClients: S, D });
      const v = (c: string) => lg.find((x) => x.code === c)!.valeur;
      const parasite = niveau === 3 ? ` Le solde clients à l’ouverture était de ${F(montant(r, 3, 1e6, 3e8))} (sans incidence).` : '';
      return {
        titre: 'Dette TVA reconstituée', enonce: `TVA nette due de décembre : ${F(A)}. Compte clients TTC à la clôture : ${F(S)}. Dette TVA comptabilisée (note 18) : ${F(D)}.${parasite} Discordance (E = C − D) ?`,
        reponse: v('E'),
        formule: { expression: 'B = S / 116 × 16 ; C = A + B ; E = C − D', lettres: [L('A', 'TVA nette due de décembre', A, 'Déclaration TVA (ligne 23)'), L('S', 'Clients TTC à la clôture', S, 'Bilan actif N'), L('B', 'TVA incluse dans les créances clients', v('B'), BASE_TVA_EXIG, 'S / 116 × 16'), L('C', 'Dette théorique TVA', v('C'), 'Calcul', 'A + B'), L('D', 'Dette TVA comptabilisée', D, 'Note 18 (IBP)'), L('E', 'Discordance', v('E'), 'Calcul', 'C − D')] },
        correction: [`B = ${F(S)} / 116 × 16 = ${F(v('B'))}`, `C = ${F(A)} + ${F(v('B'))} = ${F(v('C'))}`, `E = ${F(v('C'))} − ${F(D)} = ${F(v('E'))}`],
        fiche: fiche('Contrôle sur pièces – analyse de la dette TVA ; corrigé série A, q. 2', { doc: 'CSP', loc: 'diapo 65' }),
      };
    },
  },
  // ---------------------------------------------------------------- Régularisation TVA
  {
    id: 'tva.regul', titre: 'Régularisation de la TVA déduite sur un bien cédé', matiere: 'tva', regime: 'permanent', niveaux: [3, 4],
    generer: (r, niveau) => {
      if (niveau === 4) {
        // Expert : un bien meuble et un immeuble, dates en limite d'année, total à régulariser
        const t1 = montant(r, 4, 100_000, 30_000_000), t2 = montant(r, 4, 1_000_000, 200_000_000);
        const a1 = entier(r, 2018, 2023), a2 = entier(r, 2008, 2022);
        const d1 = `${a1}-12-${String(entier(r, 20, 31)).padStart(2, '0')}`, d2 = `${a2}-01-${String(entier(r, 2, 10)).padStart(2, '0')}`;
        const dc = `${entier(r, 2024, 2026)}-01-${String(entier(r, 2, 15)).padStart(2, '0')}`;
        const r1 = regularisationTVA(t1, 'meuble', d1, dc), r2b = regularisationTVA(t2, 'immeuble', d2, dc);
        const tot = r2(r1.montant + r2b.montant);
        const fr = (d: string) => d.split('-').reverse().join('/');
        return { titre: 'Régularisation de TVA : deux biens', enonce: `Le ${fr(dc)}, une société cède un véhicule (bien meuble) acquis le ${fr(d1)} (TVA déduite ${F(t1)}) et un entrepôt (immeuble) acquis le ${fr(d2)} (TVA déduite ${F(t2)}). Total de la TVA à régulariser ?`, reponse: tot,
          formule: { expression: 'R = T1 × (5 − n1) / 5 + T2 × (20 − n2) / 20', lettres: [L('T1', 'TVA déduite – meuble', t1, 'Énoncé'), L('n1', 'Années écoulées – meuble (fraction comptée en entier)', r1.ecoulees, 'Art. 50 loi TVA ; Annexe 1 point X'), L('T2', 'TVA déduite – immeuble', t2, 'Énoncé'), L('n2', 'Années écoulées – immeuble', r2b.ecoulees, 'Art. 50 loi TVA : 20 ans pour les immeubles'), L('R', 'TVA à régulariser', tot, 'Calcul')] },
          correction: [`Meuble : ${r1.ecoulees} année(s) écoulée(s) → ${F(r1.montant)}`, `Immeuble : ${r2b.ecoulees} année(s) écoulée(s) → ${F(r2b.montant)}`, `Total = ${F(tot)}`, 'Piège : une acquisition de fin décembre compte déjà une année écoulée.'],
          fiche: fiche('Annexe 1 – avis de redressement type, point X', { doc: 'ANX1', loc: 'point X', art: 'art. 50 O.-L. 10/001' }) };
      }
      const ttva = montant(r, 3, 100_000, 30_000_000);
      const an = entier(r, 2019, 2023);
      const mA = entier(r, 1, 12), mE = entier(r, 1, 12);
      const ecart = entier(r, 1, 4);
      const dA = `${an}-${String(mA).padStart(2, '0')}-02`;
      const dE = `${an + ecart}-${String(mE).padStart(2, '0')}-06`;
      const res = regularisationTVA(ttva, 'meuble', dA, dE);
      return {
        titre: 'Régularisation de TVA', enonce: `Matériel (bien meuble) acquis le ${dA.split('-').reverse().join('/')}, TVA déduite : ${F(ttva)}. Bien cédé le ${dE.split('-').reverse().join('/')}. TVA à régulariser ?`,
        reponse: res.montant,
        formule: { expression: 'R = T × (5 − n) / 5', lettres: [L('T', 'TVA initialement déduite', ttva, 'Énoncé'), L('n', 'Années écoulées (année ou fraction comptée en entier)', res.ecoulees, 'Annexe 1, point X ; art. 50 loi TVA'), L('5', 'Délai des biens meubles', 5, 'Art. 50 loi TVA (Contrôle sur place 2)'), L('R', 'TVA à régulariser', res.montant, 'Calcul', 'T × (5 − n) / 5')] },
        correction: [`Années écoulées : ${res.ecoulees} ; restant à courir : ${res.restantes}`, `R = ${F(ttva)} × ${res.restantes} / 5 = ${F(res.montant)}`],
        fiche: fiche('Annexe 1 – avis de redressement type, point X', { doc: 'ANX1', loc: 'point X', art: 'art. 50 O.-L. 10/001' }),
      };
    },
  },
  // ---------------------------------------------------------------- IPR : logement extra-légal
  {
    id: 'ipr.logement', titre: 'Indemnité de logement : part imposable', matiere: 'ipr', regime: 'permanent', niveaux: [1, 2, 3],
    generer: (r, niveau) => {
      const t = tx('ipr.logement');
      const base = montant(r, niveau, 500_000, 30_000_000);
      const prime = niveau === 3 ? montant(r, 3, 50_000, base * 0.4) : 0;
      const brut = base + prime;
      const log = montant(r, niveau, brut * 0.1, brut * 0.6);
      const x = logementExcedent(log, brut, t);
      const parasite = niveau === 3 ? ` Le salarié a ${entier(r, 0, 6)} enfants à charge (sans incidence sur ce calcul).` : '';
      return {
        titre: 'Logement extra-légal', enonce: `Traitement brut du mois : ${niveau === 3 ? `salaire de base ${F(base)} + prime ${F(prime)}` : F(brut)}. Indemnité de logement versée : ${F(log)}.${parasite} Montant à intégrer à la base IPR ?`,
        reponse: x,
        formule: { expression: 'X = max(0, L − B × 30 %)', lettres: [L('B', 'Traitement brut', brut, 'Énoncé'), L('L', 'Indemnité de logement', log, 'Énoncé'), L('30 %', 'Plafond exonéré', t, 'Contrôle sur place 1, chap. 3 ; Annexe 1 point V'), L('X', 'Part imposable', x, 'Calcul', 'L − B × 30 %')] },
        correction: [`Plafond = ${F(brut)} × 30 % = ${F(r2(brut * t))}`, `X = ${F(log)} − ${F(r2(brut * t))} = ${F(x)}${x === 0 ? ' (aucun excédent)' : ''}`],
        fiche: fiche('Contrôle sur place 1 – charges de personnel ; Annexe 1 point V', { doc: 'SP1', loc: 'chap. 3' }),
      };
    },
  },
  // ---------------------------------------------------------------- IBPPE
  {
    id: 'ibppe', titre: 'IBPPE sur prestation d’un non-résident (montant net transféré)', matiere: 'ibppe', regime: 'avant2026', niveaux: [2, 3],
    generer: (r, niveau) => {
      const t = tx('ibppe.taux');
      const net = montant(r, niveau, 86_000, 500_000_000);
      const decl = niveau === 3 ? montant(r, 3, net * 0.3, net * 0.9) : 0;
      const res = ibppeLigne(net, decl, t);
      const lettres = [L('N', 'Montant net transféré', net, 'Énoncé'), L('t', 'Taux IBPPE', t, 'Corrigé série A ; Annexe 1'), L('B', 'Base brute', res.brut, 'Annexe 1 : net / 86 × 100', 'N / (1 − t)')];
      if (niveau === 2) {
        const imp = r2(res.brut * t);
        return { titre: 'IBPPE', enonce: `Transfert de ${F(net)} (net) à une entreprise non établie en RDC pour des services rendus en RDC. IBPPE (14 %) dû ?`, reponse: imp, formule: { expression: 'B = N / 86 × 100 ; I = B × 14 %', lettres: [...lettres, L('I', 'IBPPE', imp, 'Calcul', 'B × t')] }, correction: [`B = ${F(net)} / 86 × 100 = ${F(res.brut)}`, `I = ${F(res.brut)} × 14 % = ${F(imp)}`], fiche: fiche('Corrigé série A (Ewango) ; Annexe 1', { doc: 'SERIE_A' }) };
      }
      return { titre: 'IBPPE éludé', enonce: `Transfert de ${F(net)} (net) à un prestataire non résident ; base déclarée à l’IBPPE : ${F(decl)}. Supplément d’IBPPE ?`, reponse: res.impot, formule: { expression: 'B = N / 86 × 100 ; S = (B − D) × 14 %', lettres: [...lettres, L('D', 'Base déclarée', decl, 'Déclaration IBPPE'), L('S', 'Supplément', res.impot, 'Calcul', '(B − D) × t')] }, correction: [`B = ${F(res.brut)} ; écart = ${F(res.ecart)}`, `S = ${F(res.ecart)} × 14 % = ${F(res.impot)}`], fiche: fiche('Annexe 1 – avis de redressement type', { doc: 'ANX1' }) };
    },
  },
  // ---------------------------------------------------------------- Amortissements
  {
    id: 'amort', titre: 'Annuité d’amortissement', matiere: 'comptabilite', regime: 'avant2026', niveaux: [1, 2, 3],
    generer: (r, niveau) => {
      const V = montant(r, niveau, 1_000_000, 900_000_000);
      if (niveau === 1) {
        const n = choisir(r, [4, 5, 8, 10]);
        const a = lineaire(V, n, 1)[0].dotation;
        return { titre: 'Amortissement linéaire', enonce: `Bien de ${F(V)} mis en service le 1er janvier, durée ${n} ans, amortissement linéaire. Annuité de la 1re année ?`, reponse: a, formule: { expression: 'a = V / n', lettres: [L('V', 'Valeur d’origine', V, 'Énoncé'), L('n', 'Durée', n, 'Énoncé'), L('a', 'Annuité', a, 'Contrôle sur place 2 (amortissements)', 'V / n')] }, correction: [`a = ${F(V)} / ${n} = ${F(a)}`], fiche: fiche('Contrôle sur place 2 – amortissements', { doc: 'SP2', loc: 'diapos 18 à 23' }) };
      }
      if (niveau === 2) {
        const n = choisir(r, [4, 5, 8, 10]);
        const m = entier(r, 2, 12);
        const a = lineaire(V, n, m)[0].dotation;
        return { titre: 'Linéaire au prorata', enonce: `Bien de ${F(V)} mis en service en ${MOIS[m - 1]}, durée ${n} ans, linéaire (départ le 1er jour du mois de mise en service). Annuité de la 1re année ?`, reponse: a, formule: { expression: 'a = V / n × (12 − m + 1) / 12', lettres: [L('V', 'Valeur', V, 'Énoncé'), L('n', 'Durée', n, 'Énoncé'), L('m', 'Mois de mise en service', m, 'Énoncé'), L('a', 'Annuité', a, 'Contrôle sur place 2, diapos 18-23', 'V / n × mois / 12')] }, correction: [`a = ${F(V)} / ${n} × ${13 - m}/12 = ${F(a)}`], fiche: fiche('Contrôle sur place 2 – amortissements', { doc: 'SP2', loc: 'diapos 18 à 23' }) };
      }
      const n = choisir(r, [4, 5, 6, 8, 10]);
      const m = entier(r, 1, 12);
      const k = entier(r, 2, 3);
      const tab = degressif(V, n, false, m);
      const c = coefficientDegressif(n)!;
      const a = tab[k - 1].dotation;
      return { titre: 'Amortissement dégressif', enonce: `Machine neuve de ${F(V)} mise en service en ${MOIS[m - 1]} de l’année 1, durée ${n} ans, dégressif (régime antérieur à 2026). Annuité de l’année ${k} ?`, reponse: a,
        formule: { expression: 'taux = 1/n × c ; année 1 au prorata ; puis VNC × taux (bascule au linéaire si plus favorable)', lettres: [L('V', 'Valeur', V, 'Énoncé'), L('n', 'Durée', n, 'Énoncé'), L('c', 'Coefficient', c, 'Contrôle sur place 2, diapo 22 : 4 ans → 2 ; 5-6 ans → 2,5 ; > 6 ans → 3'), L('a', `Annuité de l’année ${k}`, a, 'Corrigé série A (cas a4) ; art. 43 ter ICR', 'VNC × taux')] },
        correction: tab.slice(0, k).map((x) => `Année ${x.annee} : dotation ${F(x.dotation)} ; VNC ${F(x.vnc)}${x.note ? ' (' + x.note + ')' : ''}`), fiche: fiche('Contrôle sur place 2 – amortissement dégressif ; corrigé série A', { doc: 'SP2', loc: 'diapos 20 à 22' }) };
    },
  },
  // ---------------------------------------------------------------- Intérêt de retard
  {
    id: 'interet', titre: 'Intérêt de retard d’assiette', matiere: 'assiette', regime: 'permanent', niveaux: [2, 3, 4],
    generer: (r, niveau) => {
      const P0 = montant(r, niveau, 1_000_000, 3_000_000_000);
      const y = entier(r, 2019, 2023);
      const mE = entier(r, 1, 12);
      const ecartMois = niveau === 4 ? entier(r, 20, 40) : entier(r, 3, 24);
      const tot = mE - 1 + ecartMois;
      const yN = y + Math.floor(tot / 12), mN = (tot % 12) + 1;
      const ech = `${y}-${String(mE).padStart(2, '0')}-15`;
      const notif = `${yN}-${String(mN).padStart(2, '0')}-${String(entier(r, 1, 28)).padStart(2, '0')}`;
      const mois = moisRetardAssiette(ech, notif);
      const res = interetRetard(P0, mois, tx('int.retard'), tx('int.retard.plafond'));
      return {
        titre: 'Intérêt de retard', enonce: `Impôt éludé : ${F(P0)}. Échéance : ${MOIS[mE - 1]} ${y}. Notification du redressement : ${notif.split('-').reverse().join('/')}. Intérêt de retard à 2 % par mois ?`,
        reponse: res.montant,
        formule: { expression: 'n = mois du 1er jour du mois suivant l’échéance au mois de notification inclus ; I = P × min(n × 2 %, 50 %)', lettres: [L('P', 'Impôt éludé', P0, 'Énoncé'), L('n', 'Nombre de mois (chaque mois compté en entier)', mois, 'Art. 89 Loi 004/2003 ; cours Avis de redressement, diapo 21 ; corrigé série D (19 mois)'), L('2 %', 'Taux mensuel', tx('int.retard'), 'Art. 89 (CI 2023, p. 466)'), L('50 %', 'Plafond', tx('int.retard.plafond'), 'Art. 89 (CI 2023, p. 466)'), L('I', 'Intérêt de retard', res.montant, 'Calcul', 'P × taux')] },
        correction: [`n = ${mois} mois`, `Taux = ${mois} × 2 % = ${P(mois * 0.02)}${res.plafonne ? ' → plafonné à 50 %' : ''}`, `I = ${F(P0)} × ${P(res.taux)} = ${F(res.montant)}`],
        fiche: fiche('Loi n° 004/2003', { doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, '89'),
      };
    },
  },
  // ---------------------------------------------------------------- Pénalité d'assiette
  {
    id: 'penalite', titre: 'Pénalité d’assiette', matiere: 'assiette', regime: 'permanent', niveaux: [2, 3, 4],
    generer: (r, niveau) => {
      if (niveau >= 3) {
        const base = montant(r, niveau, 10_000_000, 9_000_000_000);
        const taux = choisir(r, [0.16, 0.2, 0.3] as const);
        const P0 = r2(base * taux);
        const proc = choisir(r, ['contradictoire', 'office'] as const);
        const rec = r() < 0.4;
        const t = tauxPenalite(proc, rec, { c: tx('pen.contradictoire'), cr: tx('pen.contradictoire.recidive'), o: tx('pen.office'), or: tx('pen.office.recidive') });
        const pen = r2(P0 * t);
        const lettres = [L('B', 'Base éludée', base, 'Énoncé'), L('t', 'Taux de l’impôt', taux, 'Énoncé'), L('P', 'Impôt éludé', P0, 'Calcul', 'B × t'), L('taux', 'Taux de pénalité', t, 'Art. 89 Loi 004/2003 (CI 2023, p. 466)'), L('Pén', 'Pénalité', pen, 'Calcul', 'P × taux')];
        const enonce0 = `Base éludée de ${F(base)} imposable au taux de ${P(taux)}, redressée par ${proc === 'office' ? 'taxation d’office' : 'procédure contradictoire'}, ${rec ? 'en récidive' : 'première infraction'}.`;
        if (niveau === 3) return { titre: 'Impôt éludé et pénalité', enonce: enonce0 + ` Le contribuable emploie ${entier(r, 3, 400)} salariés (sans incidence). Pénalité d’assiette ?`, reponse: pen, formule: { expression: 'P = B × t ; Pén = P × taux', lettres }, correction: [`P = ${F(base)} × ${P(taux)} = ${F(P0)}`, `Taux : ${P(t)}`, `Pén = ${F(pen)}`], fiche: fiche('Loi n° 004/2003', { doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, '89') };
        const y = entier(r, 2020, 2024), mE = entier(r, 1, 12), ec = entier(r, 6, 40);
        const tot = mE - 1 + ec; const yN = y + Math.floor(tot / 12), mN = (tot % 12) + 1;
        const ech = `${y}-${String(mE).padStart(2, '0')}-15`, notif = `${yN}-${String(mN).padStart(2, '0')}-${String(entier(r, 1, 28)).padStart(2, '0')}`;
        const mois = moisRetardAssiette(ech, notif);
        const ir = interetRetard(P0, mois, tx('int.retard'), tx('int.retard.plafond'));
        const totalDu = r2(P0 + pen + ir.montant);
        return { titre: 'Dossier : droits, pénalité et intérêts', enonce: enonce0 + ` Échéance : ${MOIS[mE - 1]} ${y} ; notification : ${notif.split('-').reverse().join('/')}.`, etapes: [
          { question: 'Impôt éludé ?', reponse: P0, formule: { expression: 'P = B × t', lettres: lettres.slice(0, 3) }, correction: [`P = ${F(base)} × ${P(taux)} = ${F(P0)}`] },
          { question: 'Pénalité d’assiette ?', reponse: pen, formule: { expression: 'Pén = P × taux', lettres: lettres.slice(2) }, correction: [`Taux : ${P(t)} ; Pén = ${F(pen)}`] },
          { question: 'Intérêt de retard (2 % par mois, plafond 50 %) ?', reponse: ir.montant, formule: { expression: 'I = P × min(n × 2 %, 50 %)', lettres: [L('P', 'Impôt éludé (étape 1)', P0, 'Étape 1'), L('n', 'Mois de retard (chaque mois compté en entier)', mois, 'Art. 89 Loi 004/2003'), L('I', 'Intérêt', ir.montant, 'Calcul')] }, correction: [`${mois} mois → ${P(ir.taux)}${ir.plafonne ? ' (plafonné à 50 %)' : ''} ; I = ${F(ir.montant)}`] },
          { question: 'Total à mettre en recouvrement ?', reponse: totalDu, formule: { expression: 'Total = P + Pén + I', lettres: [L('P', 'Étape 1', P0, 'Étape 1'), L('Pén', 'Étape 2', pen, 'Étape 2'), L('I', 'Étape 3', ir.montant, 'Étape 3'), L('Total', 'Total', totalDu, 'Calcul', 'P + Pén + I')] }, correction: [`${F(P0)} + ${F(pen)} + ${F(ir.montant)} = ${F(totalDu)}`] },
        ], correction: [], fiche: fiche('Loi n° 004/2003', { doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, '89') };
      }
      const P0 = montant(r, 2, 1_000_000, 900_000_000);
      const proc = choisir(r, ['contradictoire', 'office'] as const);
      const rec = r() < 0.5;
      const t = tauxPenalite(proc, rec, { c: tx('pen.contradictoire'), cr: tx('pen.contradictoire.recidive'), o: tx('pen.office'), or: tx('pen.office.recidive') });
      const x = r2(P0 * t);
      return { titre: 'Pénalité d’assiette', enonce: `Impôt éludé : ${F(P0)}, établi par ${proc === 'office' ? 'taxation d’office' : 'procédure contradictoire'}, ${rec ? 'en récidive' : 'première infraction'}. Pénalité d’assiette ?`, reponse: x,
        formule: { expression: 'Pén = P × taux', lettres: [L('P', 'Impôt éludé', P0, 'Énoncé'), L('taux', 'Taux de pénalité', t, 'Art. 89 Loi 004/2003 (CI 2023, p. 466) : 20 % / 40 % (contradictoire), 50 % / 100 % (office)'), L('Pén', 'Pénalité', x, 'Calcul', 'P × taux')] },
        correction: [`Taux : ${P(t)}`, `Pénalité = ${F(P0)} × ${P(t)} = ${F(x)}`], fiche: fiche('Loi n° 004/2003', { doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, '89') };
    },
  },
  // ---------------------------------------------------------------- IS 2026 : contrôle complet (moteur MODULE_IS)
  {
    id: 'is.controle', titre: 'IS 2026 : bénéfice net imposable et IS dû', matiere: 'is', regime: '2026', niveaux: [3, 4],
    generer: (r, niveau) => {
      const CA = montant(r, niveau, 500_000_000, 20_000_000_000);
      const RC = montant(r, niveau, niveau === 4 ? CA * 0.01 : -CA * 0.02, CA * 0.15);
      const dons = montant(r, niveau, CA * 0.002, CA * 0.012);
      const rep = montant(r, niveau, 1_000_000, CA * 0.01);
      const v: Record<string, unknown> = { deposee: true, impotDeclare: 0, caDeclare: CA, resultatComptable: RC, caComptable: CA, dons, representation: rep };
      const donnees = [`CA HT : ${F(CA)}`, `résultat comptable avant impôt : ${F(RC)}`, `dons à des organismes éligibles : ${F(dons)}`, `frais de représentation : ${F(rep)}`];
      if (niveau === 4) {
        const cad = montant(r, 4, 1_000_000, CA * 0.006); v.cadeaux = cad; donnees.push(`cadeaux et objets publicitaires : ${F(cad)}`);
        const com = montant(r, 4, 1_000_000, CA * 0.004); v.communication = com; donnees.push(`frais de communication hors internet : ${F(com)}`);
        const red = montant(r, 4, CA * 0.01, CA * 0.06); v.redevancesLiees = red; donnees.push(`redevances versées à une société liée : ${F(red)}`);
        const p1 = montant(r, 4, 1_000_000, CA * 0.03), p2 = montant(r, 4, 1_000_000, CA * 0.03);
        v.pertes = [{ exercice: 2022, montant: p1 }, { exercice: 2024, montant: p2 }];
        donnees.push(`pertes reportées : ${F(p1)} (exercice 2022) et ${F(p2)} (exercice 2024)`);
      }
      const ctx: Contexte = { periode: '2026', dateControle: '2027-09-15', piecesFournies: new Set(), taux: tx };
      const res = MODULE_IS.calculer(v as never, ctx);
      const et = (l: string) => res.etapes.find((e) => e.libelle.startsWith(l));
      const bni = Number(et('Bénéfice net imposable')!.resultat);
      const isDu = Number(et('IS dû')!.resultat);
      const corr = res.etapes.filter((e) => typeof e.resultat === 'number' && !e.libelle.startsWith('Solde') && !/acompte/i.test(e.libelle)).map((e) => `${e.libelle}${e.valeurs ? ' : ' + e.valeurs : ''} = ${F(Number(e.resultat) || 0)}`);
      const lettres: Lettre[] = [
        L('CA', 'Chiffre d’affaires HT', CA, 'Énoncé'), L('RC', 'Résultat comptable', RC, 'Art. 9 Loi 23/053 (bénéfice net)'),
        L('dons', 'Dons : déductibles dans la limite de 0,5 % du CA', dons, 'Art. 44 Loi 23/053 (JO p. 22)'),
        L('rep', 'Représentation : déductible à 60 %', rep, 'Art. 49, 2° Loi 23/053 (JO p. 23)'),
        ...(niveau === 4 ? [
          L('cad', 'Cadeaux : plafond 2 ‰ du CA HT', Number(v.cadeaux), 'Art. 49, 1° (JO p. 23)'),
          L('com', 'Communication hors internet : déductible à 50 %', Number(v.communication), 'Art. 49, 7° (JO p. 24)'),
          L('red', 'Redevances liées : plafond 3,5 % du CA HT', Number(v.redevancesLiees), 'Art. 43 (JO p. 22)'),
          L('pertes', 'Pertes reportables jusqu’au 3e exercice suivant', 0, 'Art. 51 Loi 23/053 : la perte 2022 n’est plus imputable en 2026'),
        ] : []),
        L('BNI', 'Bénéfice net imposable', bni, 'Calcul (moteur de contrôle IS de l’application)'),
        L('IS', 'IS dû = max(30 % × BNI, 1 % × CA), arrondi', isDu, 'Art. 56, 57 et 150 Loi 23/053'),
      ];
      const enonce = `Exercice 2026, société au régime de droit commun. ${donnees.join(' ; ')}.`;
      const formule: Formule = { expression: 'BNI = RC + réintégrations légales − pertes imputables ; IS = max(30 % × BNI, 1 % × CA) arrondi (art. 150)', lettres };
      const fi = fiche('Loi n° 23/053 relative à l’IS et à l’IRPP', { doc: 'LOI23053', loc: 'p. 22-26', art: 'art. 43, 44, 49, 51, 56, 57' }, '43 à 57', 'JO n° spécial du 29/12/2023');
      if (niveau === 3) return { titre: 'Bénéfice net imposable (IS 2026)', enonce: enonce + ' Bénéfice net imposable ?', reponse: bni, formule, correction: corr, fiche: fi };
      return { titre: 'Dossier IS 2026', enonce, etapes: [
        { question: 'Bénéfice net imposable ?', reponse: bni, formule, correction: corr },
        { question: 'IS dû (le plus élevé de l’impôt au taux et du minimum, arrondi à la centaine) ?', reponse: isDu, formule: { expression: 'IS = max(BNI × 30 %, CA × 1 %), arrondi (art. 150)', lettres: [L('BNI', 'Bénéfice net imposable (étape 1)', bni, 'Étape 1'), L('30 %', 'Taux de l’IS', tx('is.taux'), 'Art. 56 Loi 23/053'), L('CA', 'Chiffre d’affaires HT', CA, 'Énoncé'), L('1 %', 'Impôt minimum', tx('is.minimum'), 'Art. 57 Loi 23/053'), L('IS', 'IS dû', isDu, 'Art. 150 : arrondi', 'max(BNI × 30 %, CA × 1 %)')] }, correction: corr.filter((c) => /IS|minimum/i.test(c)) },
      ], correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- IRPP annuel
  {
    id: 'irpp.bareme', titre: 'IRPP annuel au barème', matiere: 'irpp', regime: '2026', niveaux: [3, 4],
    generer: (r, niveau) => {
      const R = montant(r, niveau, 3_000_000, 150_000_000);
      const pers = niveau === 4 ? entier(r, 0, 12) : entier(r, 0, 4);
      const res = irppAnnuel(R, pers);
      return { titre: 'IRPP annuel', enonce: `Revenu net imposable annuel : ${F(R)} ; personnes à charge : ${pers}. IRPP dû (barème, plafond de 30 %, réduction de 2 % par personne à charge) ?`, reponse: res.impot,
        formule: { expression: 'R arrondi au millier inférieur ; I = min(barème(R), 30 % × R) − 2 % × nb (≤ 9) × impôt jusqu’à la 3e tranche', lettres: [L('R', 'Revenu arrondi au millier inférieur', res.R, 'Art. 118 Loi 23/053 (JO p. 39)'), L('B', 'Impôt au barème plafonné', res.impot118, 'Art. 118 : 3 %, 15 %, 30 %, 40 % ; plafond 30 %'), L('nb', 'Personnes à charge retenues', Math.min(pers, 9), 'Art. 123 : 9 au maximum'), L('Réd', 'Réduction pour charges de famille', res.reduction, 'Art. 123'), L('I', 'IRPP dû', res.impot, 'Calcul', 'B − Réd')] },
        correction: [`R = ${F(res.R)}`, `Impôt au barème${res.plafonne ? ' (plafonné à 30 %)' : ''} = ${F(res.impot118)}`, `Réduction (${Math.min(pers, 9)} pers.) = ${F(res.reduction)}${pers > 9 ? ' – plafond de 9 personnes appliqué' : ''}`, `IRPP = ${F(res.impot)}`], fiche: fiche('Loi n° 23/053', { doc: 'LOI23053', loc: 'p. 39', art: 'art. 118 et 123' }, '118, 123') };
    },
  },
  // ---------------------------------------------------------------- Mines : redevance et répartition
  {
    id: 'min.redevance', titre: 'Redevance minière', matiere: 'minier', regime: 'permanent', niveaux: [1, 2, 3],
    generer: (r, niveau) => {
      const cats = CATEGORIES_REDEVANCE.filter((c) => c.taux > 0);
      const c = niveau === 1 ? choisir(r, cats.filter((x) => x.id !== 'strategiques')) : choisir(r, cats);
      const vcb = montant(r, niveau, 1_000_000, 2_000_000_000);
      const red = redevanceMiniere(vcb, c.id);
      const lettres = [L('VCB', 'Valeur commerciale brute', vcb, 'Art. 1-55 bis et 240 Code minier'), L('t', `Taux – ${c.libelle}`, red.taux, `Art. 241 ${c.lettre} Code minier`), L('R', 'Redevance', red.montant, 'Calcul', 'VCB × t')];
      const fi = fiche('Code minier (Loi n° 18/001)', { doc: 'CM2018', art: 'art. 240 à 242' }, '240 à 242', 'JO n° spécial du 3 mai 2018');
      if (niveau < 3) return { titre: 'Redevance minière', enonce: `Produit marchand : ${c.libelle.toLowerCase()}. Valeur commerciale brute : ${F(vcb)} USD. Redevance due ?`, reponse: red.montant, formule: { expression: 'R = VCB × t', lettres }, correction: [`Taux art. 241 ${c.lettre} : ${P(red.taux)}`, `R = ${F(vcb)} × ${P(red.taux)} = ${F(red.montant)} USD`], fiche: fi };
      const rep = repartitionRedevance(red.montant);
      const pcL = rep.loi[0].montant, pcD = rep.decret[0].montant;
      return { titre: 'Redevance et répartition', enonce: `Produit marchand : ${c.libelle.toLowerCase()}. Valeur commerciale brute : ${F(vcb)} USD.`, etapes: [
        { question: 'Redevance due (USD) ?', reponse: red.montant, formule: { expression: 'R = VCB × t', lettres }, correction: [`R = ${F(vcb)} × ${P(red.taux)} = ${F(red.montant)}`] },
        { question: 'Part du Pouvoir central selon l’art. 242 du Code minier (50 %) ?', reponse: pcL, formule: { expression: 'PC = R × 50 %', lettres: [L('R', 'Redevance (étape 1)', red.montant, 'Étape 1'), L('50 %', 'Quote-part du Pouvoir central', 0.5, 'Art. 242 Code minier'), L('PC', 'Part du Pouvoir central', pcL, 'Calcul', 'R × 50 %')] }, correction: [`${F(red.montant)} × 50 % = ${F(pcL)}`] },
        { question: 'Part du Pouvoir central selon le décret n° 23/32 (44 %) ?', reponse: pcD, formule: { expression: 'PC = R × 44 %', lettres: [L('R', 'Redevance (étape 1)', red.montant, 'Étape 1'), L('44 %', 'Quote-part du Pouvoir central', 0.44, 'Décret n° 23/32 du 26/08/2023 (modifie l’art. 526 du Règlement minier)'), L('PC', 'Part du Pouvoir central', pcD, 'Calcul', 'R × 44 %')] }, correction: [`${F(red.montant)} × 44 % = ${F(pcD)}`, 'Écart entre la loi et le décret : affiché sans trancher.'] },
      ], correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- Mines : superprofits
  {
    id: 'min.superprofits', titre: 'Impôt spécial sur les profits excédentaires', matiere: 'minier', regime: 'permanent', niveaux: [3, 4],
    generer: (r, niveau) => {
      const prixEtude = montant(r, 2, 5_000, 40_000);
      const hausse = niveau === 4 ? choisir(r, [0.12, 0.2, 0.24, 0.3, 0.45, 0.6]) : choisir(r, [0.3, 0.4, 0.55, 0.8]);
      const prixMoyen = Math.round(prixEtude * (1 + hausse));
      const ebeEtude = montant(r, niveau, 10_000_000, 400_000_000);
      const ebeEx = montant(r, niveau, ebeEtude * 1.1, ebeEtude * 2.5);
      const parasite = niveau === 4 ? ` Déficits antérieurs : ${F(montant(r, 4, 1e6, 1e8))} ; dépenses de R&D : ${F(montant(r, 4, 1e6, 5e7))}.` : '';
      const res = superprofits({ ebeExercice: ebeEx, ebeEtude, prixMoyen, prixEtude });
      return { titre: 'Superprofits', enonce: `Produit unique. Prix de vente moyen de l’étude de faisabilité : ${F(prixEtude)} USD/t ; prix moyen effectif : ${F(prixMoyen)} USD/t. EBE de l’étude pour l’année : ${F(ebeEtude)} ; EBE de l’exercice : ${F(ebeEx)}.${parasite} Impôt spécial dû ?`, reponse: res.impot,
        formule: { expression: 'si Pm / Pe − 1 > 25 % : A = EBEx − EBEe × 1,25 ; I = A × 50 %', lettres: [L('Pe', 'Prix de l’étude', prixEtude, 'RM art. 530 bis'), L('Pm', 'Prix moyen effectif', prixMoyen, 'RM art. 530 bis'), L('EBEe', 'EBE de l’étude', ebeEtude, 'RM art. 530 bis'), L('EBEx', 'EBE de l’exercice', ebeEx, 'Art. 251 bis CM'), L('A', 'Assiette', res.assiette, 'RM art. 530 bis (ni R&D ni déficits)', 'EBEx − EBEe × 1,25'), L('I', 'Impôt spécial', res.impot, 'Art. 251 bis : 50 %', 'A × 50 %')] },
        correction: [`Hausse du prix : ${P(r2(res.ecartPrix))} ${res.applicable ? '> 25 % : applicable' : '≤ 25 % : non applicable, impôt nul'}`, ...(res.applicable ? [`A = ${F(ebeEx)} − ${F(ebeEtude)} × 1,25 = ${F(res.assiette)}`, `I = ${F(res.assiette)} × 50 % = ${F(res.impot)}`] : []), ...(niveau === 4 ? ['Les déficits antérieurs et la R&D sont sans incidence (RM art. 530 bis).'] : [])],
        fiche: fiche('Code minier art. 251 bis ; Règlement minier art. 530 bis', { doc: 'RM2018', art: 'art. 530 bis' }, '251 bis ; RM 530 bis') };
    },
  },
  // ---------------------------------------------------------------- Mines : provision pour réhabilitation
  {
    id: 'min.provision', titre: 'Plafond de la provision pour réhabilitation du site', matiere: 'minier', regime: 'permanent', niveaux: [2, 3, 4],
    generer: (r, niveau) => {
      if (niveau === 2) {
        const ca = montant(r, 2, 10_000_000, 3_000_000_000);
        const p = plafondsMiniers({ ca, sureteEnvironnementale: 0 });
        return { titre: 'Provision pour réhabilitation', enonce: `CA de l’exercice : ${F(ca)} USD. Aucune sûreté environnementale n’est constituée. Plafond de la dotation déductible à la provision pour réhabilitation ?`, reponse: p.rehab,
          formule: { expression: 'D = CA × 0,5 %', lettres: [L('CA', 'Chiffre d’affaires', ca, 'Art. 258 al. 2'), L('0,5 %', 'Plafond', 0.005, 'Art. 258 al. 2 Code minier'), L('D', 'Plafond de dotation', p.rehab, 'Calcul', 'CA × 0,5 %')] }, correction: [`D = ${F(ca)} × 0,5 % = ${F(p.rehab)}`], fiche: fiche('Code minier art. 258', { doc: 'CM2018', art: 'art. 258' }, '258') };
      }
      if (niveau === 4) {
        const ca = montant(r, 4, 10_000_000, 3_000_000_000);
        const surete = montant(r, 4, 0, ca * 0.006);
        const dot = montant(r, 4, ca * 0.001, ca * 0.007);
        const p = plafondsMiniers({ ca, sureteEnvironnementale: surete });
        const reint = r2(Math.max(0, dot - p.rehab));
        const ibp = r2(reint * tx('min.ibp'));
        return { titre: 'Provision pour réhabilitation : redressement', enonce: `CA : ${F(ca)} USD. Sûreté financière environnementale : ${F(surete)} USD. Dotation comptabilisée : ${F(dot)} USD.`, etapes: [
          { question: 'Plafond de la dotation déductible ?', reponse: p.rehab, formule: { expression: 'D = max(0, CA × 0,5 % − S)', lettres: [L('CA', 'CA', ca, 'Art. 258 al. 2'), L('S', 'Sûreté', surete, 'Art. 258 al. 4 ; RM art. 410'), L('D', 'Plafond', p.rehab, 'Calcul', 'max(0, CA × 0,5 % − S)')] }, correction: [`CA × 0,5 % = ${F(p.rehabBrut)} ; D = ${F(p.rehab)}${p.rehab === 0 ? ' (piège : la sûreté absorbe tout le plafond)' : ''}`] },
          { question: 'Montant à réintégrer ?', reponse: reint, formule: { expression: 'Réint = max(0, dotation − D)', lettres: [L('Dot', 'Dotation comptabilisée', dot, 'Énoncé'), L('D', 'Plafond (étape 1)', p.rehab, 'Étape 1'), L('Réint', 'Réintégration', reint, 'Calcul')] }, correction: [`Réint = ${F(reint)}`] },
          { question: 'IBP supplémentaire (30 %) ?', reponse: ibp, formule: { expression: 'IBP = Réint × 30 %', lettres: [L('Réint', 'Étape 2', reint, 'Étape 2'), L('30 %', 'Taux IBP minier', tx('min.ibp'), 'Art. 247 CM'), L('IBP', 'IBP supplémentaire', ibp, 'Calcul')] }, correction: [`${F(reint)} × 30 % = ${F(ibp)}`] },
        ], correction: [], fiche: fiche('Code minier art. 247 et 258 ; RM art. 410', { doc: 'CM2018', art: 'art. 258' }, '258') };
      }
      const ca = montant(r, 3, 10_000_000, 3_000_000_000);
      const surete = montant(r, 3, 0, ca * 0.004);
      const p = plafondsMiniers({ ca, sureteEnvironnementale: surete });
      return { titre: 'Provision pour réhabilitation', enonce: `CA de l’exercice : ${F(ca)} USD. Sûreté financière de réhabilitation de l’environnement constituée : ${F(surete)} USD. Plafond de la dotation déductible ?`, reponse: p.rehab,
        formule: { expression: 'D = max(0, CA × 0,5 % − S)', lettres: [L('CA', 'Chiffre d’affaires', ca, 'Art. 258 al. 2'), L('S', 'Sûreté financière environnementale', surete, 'Art. 258 al. 4 ; RM art. 410'), L('D', 'Plafond de dotation', p.rehab, 'Calcul', 'CA × 0,5 % − S')] },
        correction: [`CA × 0,5 % = ${F(p.rehabBrut)}`, `D = ${F(p.rehabBrut)} − ${F(surete)} = ${F(p.rehab)}`], fiche: fiche('Code minier art. 258 ; RM art. 410', { doc: 'CM2018', art: 'art. 258' }, '258') };
    },
  },
  // ---------------------------------------------------------------- Reconstitution par la structure de prix : dossier complet (Expert)
  {
    id: 'dossier.structure', titre: 'Dossier : CA éludé, IM et intérêt de retard', matiere: 'reconstitution', regime: 'avant2026', niveaux: [4],
    generer: (r) => {
      const A = montant(r, 4, 500_000_000, 9_000_000_000);
      const B = montant(r, 4, A * 0.01, A * 0.1), C = montant(r, 4, A * 0.02, A * 0.2);
      const E = r2(entier(r, 150, 600) / 100), I = r2(entier(r, 105, 160) / 100);
      const G = montant(r, 4, A * 0.01, A * 0.05), H = montant(r, 4, A * 0.05, A * 0.3);
      const K = (A + B - C) * E + G - H;
      const caDeclare = montant(r, 4, K * I * 0.4, K * I * 0.85);
      const lg = caParStructurePrix({ A, B, C, E, G, H, I, caDeclare });
      const elu = lg[lg.length - 1].valeur;
      const im = imSurReintegration(elu, tx('ibp.taux'), tx('im.taux'));
      const y = entier(r, 2019, 2022);
      const notif = `${y + 1}-${String(entier(r, 2, 12)).padStart(2, '0')}-20`;
      const mois = moisRetardAssiette(`${y + 1}-01-15`, notif);
      const ir = interetRetard(im.impot, mois, tx('int.retard'), tx('int.retard.plafond'));
      return { titre: 'Dossier industriel (structure de prix)', enonce: `Exercice ${y}. Achats de matières (SYDONIA) ${F(A)} ; stock matières initial ${F(B)}, final ${F(C)} ; ratio prix de revient / matière ${P(E)} ; produits finis initial ${F(G)}, final ${F(H)} ; ratio prix de vente / prix de revient ${P(I)} ; CA déclaré ${F(caDeclare)}. IM ${y} éludé exigible en janvier ${y + 1} ; notification le ${notif.split('-').reverse().join('/')}.`, etapes: [
        { question: 'CA éludé ?', reponse: elu, formule: { expression: 'D = A + B − C ; F = D × E ; J = F + G − H ; K = J × I ; CA éludé = K − CA déclaré', lettres: lg.map((x) => L(x.code, x.libelle, x.valeur, 'Corrigé série D (Ewango) ; Contrôle sur place 1', x.formule?.split('= ')[1])) }, correction: lg.filter((x) => x.formule).map((x) => `${x.formule} = ${F(x.valeur)}`) },
        { question: 'Impôt mobilier sur le CA éludé ?', reponse: im.impot, formule: { expression: 'IM = CA éludé × (1 − 30 %) × 20 %', lettres: [L('CA éludé', 'Étape 1', elu, 'Étape 1'), L('30 %', 'Taux IBP', tx('ibp.taux'), 'Formulaire IBP'), L('20 %', 'Taux IM', tx('im.taux'), 'Art. 26 OL 69/009 ; art. 15 bis (corrigé série D)'), L('IM', 'Impôt mobilier', im.impot, 'Calcul')] }, correction: [`Base = ${F(elu)} × 70 % = ${F(im.base)}`, `IM = ${F(im.base)} × 20 % = ${F(im.impot)}`] },
        { question: 'Intérêt de retard sur l’IM ?', reponse: ir.montant, formule: { expression: 'I = IM × min(n × 2 %, 50 %)', lettres: [L('IM', 'Impôt mobilier éludé (étape 2)', im.impot, 'Étape 2'), L('n', 'Mois de retard (chaque mois compté en entier)', mois, 'Art. 89 Loi 004/2003 ; corrigé série D'), L('2 %', 'Taux mensuel', tx('int.retard'), 'Art. 89 (CI 2023, p. 466)'), L('I', 'Intérêt de retard', ir.montant, 'Calcul', 'IM × n × 2 %')] }, correction: [`${mois} mois × 2 % = ${P(ir.taux)}${ir.plafonne ? ' (plafonné)' : ''}`, `${F(im.impot)} × ${P(ir.taux)} = ${F(ir.montant)}`] },
      ], correction: [], fiche: fiche('Corrigé série D – avis de redressement complet', { doc: 'SERIE_D' }) };
    },
  },
];
GABARITS.push(...GABARITS_V7);

/** Génère une question à partir d'un gabarit, d'un niveau et d'une graine (même graine = même cas). */
export function genererCas(g: Gabarit, niveau: Niveau, graine: number): Question {
  const r = alea(graine);
  const q = g.generer(r, niveau);
  return {
    ...q,
    type: q.type ?? 'calcul',
    id: `g:${g.id}:${niveau}:${graine}`,
    matiere: g.matiere, regime: g.regime, niveau,
    tolerance: q.tolerance ?? 1,
    genere: { gabarit: g.id, graine },
    origine: 'gabarit',
  };
}
