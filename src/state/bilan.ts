// Bilan pour le chef : un résumé du mois et une page par dossier, tirés des saisies de l'agent.
// Les étapes et les montants sont ceux du jour où le bilan est établi : l'application ne garde pas l'état passé d'un dossier.
import { aRefaire, tauxSignales } from './fiabilite';
import { calculerAvis } from '../engine/avis';
import { echeanceAjout, echeancesDossier } from '../engine/agenda';
import { ETAPES } from '../engine/copilote';
import { jourLocal } from '../engine/dates';
import { aExpliquer, detecter } from '../engine/ecarts';
import { constatsDe, controlesDe, resume, type Suivi } from '../features/Copilote';
import { ecrire, lire } from '../storage/db';
import type { Agenda } from './agenda';
import { taux, tauxAvis, type Dossier, type Parametres } from './store';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const moisLisible = (m: string) => `${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
export const moisVoisin = (m: string, pas: number) => { const x = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + pas; return `${Math.floor(x / 12)}-${String((x % 12) + 1).padStart(2, '0')}`; };
const jj = (d: string) => d.split('-').reverse().join('/');
const estDate = (d?: string) => /^20\d\d-\d\d-\d\d$/.test(d ?? '');
const pl = (n: number, un: string, des: string) => `${n} ${n > 1 ? des : un}`;
const nomDe = (d: Dossier) => d.nom || '(dossier sans nom)';
const TYPES: Record<Dossier['typeControle'], string> = { csp: 'Contrôle sur pièces', general: 'Vérification générale', ponctuel: 'Vérification ponctuelle', inopine: 'Vérification inopinée', contre: 'Contre-vérification' };

export interface Echeance { date: string; quoi: string; passee: boolean }
export interface BilanDossier {
  id: string; nom: string; sous: string; type: string; etape: number; etapes: readonly string[]; ouEnEst: string;
  /** Avis daté ; sinon les redressements sont seulement proposés. */ notifie: string; rectifie: string;
  groupes: { impot: string; motif: string; principal: number; penalites: number; total: number }[]; total: number;
  /** Total de l'avis d'origine, avant tout avis rectificatif. */ totalNotifie: number;
  ecarts: { titre: string; sens: string; montant: number }[]; expliques: number;
  pieces: string[]; incomplets: number; erreurs: string[]; procedure: string[]; echeances: Echeance[];
}

export function bilanDossier({ d, s }: Suivi, params: Parametres, agenda: Agenda, jour = jourLocal()): BilanDossier {
  const t = tauxAvis(params), rect = estDate(d.rectificatifDate), avis = calculerAvis(d.chefs, d.paramsGroupes, d.notification, t, rect);
  const ecarts = detecter(d, (id) => taux(params, id)).ecarts, ouverts = aExpliquer(ecarts, d);
  const pieces = [...new Map(controlesDe(d, params).flatMap((c) => c.res.manquements.filter((m) => m.id.startsWith('piece:')).map((m) => [m.id, m.libelle.replace(/^Pièce manquante : /, '')] as const))).values()];
  const rep = d.reponseContribuable;
  const connues = [...echeancesDossier(d, agenda.ajouts), ...agenda.ajouts.filter((a) => a.dossier === d.id).map((a) => echeanceAjout(a, nomDe(d)))];
  // « faites » garde une date : on teste la présence, pas la valeur. Une échéance faite ne revient pas par le conseil du copilote.
  const ech = connues.filter((e) => !(e.id in agenda.faites)).map((e) => ({ date: e.date, quoi: e.titre }));
  if (s.conseil?.date && !connues.some((e) => e.date === s.conseil!.date)) ech.push({ date: s.conseil.date, quoi: s.conseil.titre });
  return {
    id: d.id, nom: nomDe(d), type: TYPES[d.typeControle],
    sous: [d.numeroImpot && `Numéro Impôt ${d.numeroImpot}`, TYPES[d.typeControle], estDate(d.periodeDebut) && estDate(d.periodeFin) && `du ${jj(d.periodeDebut)} au ${jj(d.periodeFin)}`, d.ville].filter(Boolean).join(' · '),
    etape: s.etape, etapes: ETAPES, ouEnEst: resume({ s } as Suivi),
    notifie: estDate(d.notification) ? d.notification : '', rectifie: rect ? d.rectificatifDate : '',
    groupes: avis.groupes.map((g) => ({ impot: `${g.impot} ${g.exercice}`, motif: g.chefs.map((c) => c.libelle || '(sans intitulé)').join(' ; '), principal: g.principal, penalites: g.penalites, total: g.total })),
    total: d.chefs.length ? avis.recap.total.total : 0,
    totalNotifie: d.chefs.length ? (rect ? calculerAvis(d.chefs, d.paramsGroupes, d.notification, t, false) : avis).recap.total.total : 0,
    ecarts: ouverts.map((e) => ({ titre: e.titre + (e.exercice ? `, ${e.exercice}` : ''), sens: e.sens, montant: e.montant })), expliques: ecarts.length - ouverts.length,
    pieces, incomplets: d.chefs.filter((c) => !c.libelle.trim() || !c.faits.trim() || !c.droit.trim() || !c.conclusion.trim() || !(c.montant > 0)).length,
    erreurs: [...constatsDe(d, params).filter((c) => c.niveau === 'erreur').map((c) => c.texte), ...aRefaire(d, controlesDe(d, params)), ...tauxSignales(d, params).filter((x) => x.includes('modifié'))],
    procedure: [
      estDate(d.avisRecu) && `Avis de vérification reçu le ${jj(d.avisRecu)}.`, estDate(d.premiereIntervention) && `Première intervention le ${jj(d.premiereIntervention)}.`,
      estDate(d.notification) && `Avis de redressement notifié le ${jj(d.notification)}.`,
      (estDate(rep?.date) || rep?.ref?.trim()) && `Réponse du contribuable ${estDate(rep.date) ? `du ${jj(rep.date)}` : 'saisie, sans date'}.`,
      rect && `Avis rectificatif daté du ${jj(d.rectificatifDate)}.`,
    ].filter(Boolean) as string[],
    echeances: ech.sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ ...e, passee: e.date < jour })),
  };
}

/** Dossiers déjà créés à la fin du mois demandé. */
export const dossiersDuMois = <T extends { d: Dossier }>(l: T[], mois: string): T[] => l.filter((x) => jourLocal(new Date(x.d.creeLe)).slice(0, 7) <= mois);

export interface BilanMois {
  mois: string; dossiers: BilanDossier[]; notifies: number; montantNotifie: number; total: number;
  echeances: (Echeance & { nom: string })[]; signaler: string[];
}
export function bilanMois(dossiers: BilanDossier[], mois: string): BilanMois {
  const n = dossiers.filter((b) => b.notifie.slice(0, 7) === mois), somme = (l: number[]) => Math.round(l.reduce((s, x) => s + x, 0) * 100) / 100;
  return {
    mois, dossiers, notifies: n.length, montantNotifie: somme(n.map((b) => b.totalNotifie)), total: somme(dossiers.map((b) => b.total)),
    echeances: dossiers.flatMap((b) => b.echeances.map((e) => ({ ...e, nom: b.nom }))).sort((a, b) => a.date.localeCompare(b.date)),
    signaler: dossiers.flatMap((b) => {
      const l = [b.rectifie.slice(0, 7) === mois && `avis rectificatif daté du ${jj(b.rectifie)}`, b.ecarts.length && pl(b.ecarts.length, 'écart à expliquer', 'écarts à expliquer'), b.pieces.length && pl(b.pieces.length, 'pièce manquante', 'pièces manquantes'),
        b.incomplets && pl(b.incomplets, 'redressement à compléter', 'redressements à compléter'), b.erreurs.length && pl(b.erreurs.length, 'erreur de procédure à corriger', 'erreurs de procédure à corriger')].filter(Boolean);
      return l.length ? [`${b.nom} : ${l.join(', ')}.`] : [];
    }),
  };
}

// ---- Message et dossiers retirés, par mois. Une seule entrée chiffrée, comprise dans la sauvegarde.
export interface SaisieMois { message?: string; exclus?: string[] }
const CLE = 'bilan';
export const lireBilans = async (): Promise<Record<string, SaisieMois>> => (await lire<Record<string, SaisieMois>>(CLE)) ?? {};
/** Écrit tout, sans relire : la clé est prise aussitôt, donc rien n'est perdu si la session se ferme juste après. */
export const garderBilans = (tout: Record<string, SaisieMois>): Promise<void> => ecrire(CLE, tout);
