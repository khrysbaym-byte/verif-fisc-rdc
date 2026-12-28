// Copilote : où en est un dossier, quoi faire maintenant, ce qui manque avant l'avis.
// Règles pures, tirées des données saisies. Rien n'est supposé : une date absente donne une question, pas une conclusion.
import type { Dossier } from '../state/store';
import { AVIS_REDRESSEMENT, finDuDelai, jj, joursEntre, type Ajout } from './agenda';
import { IMPOTS } from './avis';
import { renseigne, type Module, type Resultat } from './controle';
import { ajouterJours, jourOuvrableSuivant } from './dates';
import { francs, signature, type Ecart } from './ecarts';
import type { Demande } from './assistant';
import type { Constat } from './procedure';

export const ETAPES = ['Préparer', 'Contrôler', 'Notifier', 'Répondre', 'Recouvrer'] as const;
export type OngletDossier = 'ident' | 'pieces' | 'controle' | 'proc' | 'chefs' | 'avis' | 'ecarts' | 'balance' | 'assistant';
/** Où mène un bouton : un onglet du dossier (et un contrôle précis), ou une lettre de la bibliothèque. */
export type Cible = { onglet: OngletDossier; module?: string; periode?: string; reponse?: boolean; /** Redressement à ouvrir. */ chef?: string; /** Question à reposer à l'assistant. */ demande?: Demande } | { lettre: string; pieces?: string[]; champs?: Record<string, string> };
export interface Bouton { l: string; vers: Cible }
export interface Conseil {
  /** Règle et situation : un conseil masqué revient si la situation change. */ cle: string;
  regle: string; etape: number;
  /** 0 : en retard ; 1 : proche ou à corriger ; 2 : à faire ; 3 : prêt ou pour information. */ urgence: 0 | 1 | 2 | 3;
  titre: string; raison: string; bases: string[]; /** Source sans article consultable. */ source?: string;
  action: Bouton; date?: string;
  /** Bouton « c'est fait », quand l'application ne peut pas le savoir seule. */ fait?: string;
  /** Rien à faire aujourd'hui : visible dans le dossier, pas à l'accueil. */ attente?: boolean;
  /** Tant qu'il n'est pas traité, la suite n'est pas proposée, même s'il est masqué. */ bloque?: boolean;
}
export interface Point { id: string; grave: boolean; texte: string; detail: string; bouton: Bouton }
export interface ControleFait { module: Module; periode: string; res: Resultat }
export interface Analyse { conseils: Conseil[]; points: Point[]; notifie: boolean }

const A = (n: string) => `Loi 004/2003 art. ${n}`;
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const periodeLisible = (p: string) => (/^\d{4}-\d{2}$/.test(p) ? `${MOIS[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}` : p);
const pl = (n: number, un: string, des: string) => (n > 1 ? `${n} ${des}` : `1 ${un}`);
const estDate = (d: unknown): d is string => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d);
const plein = (s?: string) => !!s?.trim();
const cleChef = (c: { impot: string; exercice: string; libelle: string }) => [c.impot, c.exercice, c.libelle].join('|');
const liste = (l: string[], max = 3) => (l.length > max ? `${l.slice(0, max).join(', ')} et ${l.length - max} autre${l.length - max > 1 ? 's' : ''}` : l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] ?? '');

/** Contrôle réellement commencé : au moins une donnée saisie. */
export const commence = (valeurs: Record<string, unknown>) => Object.keys(valeurs).some((k) => renseigne(valeurs as never, k));

export function analyser(d: Dossier, controles: ControleFait[], constats: Constat[], jour: string, total: number, ajouts: Ajout[] = [], ecarts: Ecart[] = []): Analyse {
  const conseils: Conseil[] = [], points: Point[] = [];
  const dire = (regle: string, situation: string, c: Omit<Conseil, 'cle' | 'regle'>) => conseils.push({ ...c, regle, cle: `${d.id}|${regle}|${situation}` });
  const rep = d.reponseContribuable ?? { ref: '', date: '' };
  const amr = (situation: string, raison: string) => dire('amr', situation, {
    etape: 4, urgence: 2, titre: 'Faire établir l’avis de mise en recouvrement', raison: raison + ' L’AMR est signé par le Receveur.', bases: [A('58'), A('59')],
    action: { l: 'Préparer l’AMR', vers: { lettre: 'amr' } }, fait: 'AMR établi',
  });

  // ---------------------------------------------------------------- Après l'avis
  if (estDate(d.rectificatifDate)) {
    if (total > 0) amr(d.rectificatifDate, `L’avis rectificatif est daté du ${jj(d.rectificatifDate)} et un montant reste dû.`);
    return { conseils, points, notifie: true };
  }
  if (estDate(d.notification)) {
    if (!d.chefs.length) {
      dire('avis-vide', d.notification, { etape: 2, urgence: 1, titre: 'Compléter les redressements notifiés', raison: `Un avis est daté du ${jj(d.notification)}, mais aucun redressement n’est saisi. S’il s’agit d’un non-lieu, masquez ce conseil.`, bases: [A('37')], action: { l: 'Ouvrir les redressements', vers: { onglet: 'chefs' } } });
      return { conseils, points, notifie: true };
    }
    if (d.chefs.every((c) => c.procedure === 'office')) {
      amr(d.notification, 'La taxation d’office ne donne pas le délai de réponse de 20 jours (art. 42).');
      conseils.at(-1)!.bases.unshift(A('42'));
      return { conseils, points, notifie: true };
    }
    const saisir: Bouton = { l: 'Saisir la réponse', vers: { onglet: 'avis', reponse: true } };
    if (plein(rep.ref) || estDate(rep.date)) {
      const fin = estDate(rep.date) ? finDuDelai(rep.date, 30, 'j', '').date : undefined, n = fin ? joursEntre(jour, fin) : 99;
      dire('observations', `${rep.ref}|${rep.date}`, {
        etape: 3, urgence: n < 0 ? 0 : n <= 7 ? 1 : 2, date: fin, titre: 'Répondre aux observations du contribuable', bloque: true,
        raison: fin ? `Le délai de 30 jours, compté depuis la lettre du ${jj(rep.date)}, ${n < 0 ? 'est passé depuis' : 'se termine'} le ${jj(fin)}.` : 'Une réponse est saisie sans date : ajoutez-la pour calculer le délai de 30 jours.',
        bases: [A('38')], action: { l: 'Étudier la réponse', vers: { onglet: 'avis', reponse: true } }, fait: 'Redressements maintenus, lettre envoyée',
      });
      amr(`${rep.ref}|${rep.date}`, 'La réponse aux observations est envoyée et les redressements sont maintenus.');
    } else {
      const recu = ajouts.filter((a) => a.dossier === d.id && a.de === AVIS_REDRESSEMENT).map((a) => a.depart).sort().at(-1);
      const fin = finDuDelai(recu ?? d.notification, 20, 'j', '').date;
      if (jour <= fin) {
        dire('attente', fin, { etape: 3, urgence: 3, attente: true, bloque: true, date: fin, titre: 'Attendre la réponse du contribuable', raison: `Il peut répondre jusqu’au ${jj(fin)} (20 jours depuis ${recu ? 'la réception' : 'la notification'} de l’avis). Si une réponse arrive, saisissez-la.`, bases: [A('37')], action: saisir });
      } else {
        dire('sans-reponse', fin, { etape: 3, urgence: 0, bloque: true, date: fin, titre: 'Vérifier si le contribuable a répondu', raison: `Le délai de 20 jours est passé depuis le ${jj(fin)}, et aucune réponse n’est saisie. Sans réponse, le silence vaut acceptation.`, bases: [A('37')], action: saisir, fait: 'Aucune réponse reçue' });
        amr(fin, 'Vous avez indiqué qu’aucune réponse n’est arrivée dans le délai.');
      }
    }
    return { conseils, points, notifie: true };
  }

  // ---------------------------------------------------------------- Avant l'avis
  const vides = [!plein(d.nom) && 'le nom', !plein(d.numeroImpot) && 'le Numéro Impôt', !(estDate(d.periodeDebut) && estDate(d.periodeFin)) && 'la période contrôlée', !d.impotsControles.length && 'les impôts contrôlés'].filter(Boolean) as string[];
  const ouvrirIdent: Bouton = { l: 'Compléter', vers: { onglet: 'ident' } };
  if (vides.length) {
    dire('ident', vides.join(), { etape: 0, urgence: 2, titre: 'Compléter l’identification', raison: `Il manque ${liste(vides, 4)}.`, bases: [], source: 'données du dossier', action: ouvrirIdent });
    points.push({ id: 'ident', grave: true, texte: 'Identification incomplète', detail: `Manque : ${liste(vides, 4)}`, bouton: ouvrirIdent });
  }

  const enCours = controles.length > 0 || d.chefs.length > 0 || Object.values(d.checklist).some((x) => x?.etat);
  if (d.typeControle !== 'csp' && d.typeControle !== 'inopine') {
    if (!estDate(d.avisRecu)) {
      points.push({ id: 'avisrecu', grave: false, texte: 'Date de réception de l’avis de vérification', detail: 'Elle sert à vérifier le délai de 8 jours', bouton: { l: 'Saisir', vers: { onglet: 'ident' } } });
      if (!enCours) {
        const envoye = estDate(d.avisDate);
        dire('avisverif', d.avisDate, envoye
          ? { etape: 0, urgence: 2, titre: 'Saisir la réception de l’avis de vérification', raison: `L’avis est daté du ${jj(d.avisDate)}. Sa date de réception donne le premier jour possible d’intervention.`, bases: [A('30')], action: { l: 'Saisir la date', vers: { onglet: 'ident' } } }
          : { etape: 0, urgence: 2, titre: 'Envoyer l’avis de vérification', raison: 'Aucun avis n’est saisi. Il doit arriver au moins 8 jours avant la première intervention.', bases: [A('30')], action: { l: 'Préparer l’avis', vers: { lettre: 'avisverif' } } });
      }
    } else if (!estDate(d.premiereIntervention)) {
      points.push({ id: 'intervention', grave: false, texte: 'Date de la première intervention', detail: `Avis reçu le ${jj(d.avisRecu)}`, bouton: { l: 'Saisir', vers: { onglet: 'ident' } } });
      if (!enCours) {
        const des = jourOuvrableSuivant(ajouterJours(finDuDelai(d.avisRecu, 8, 'j', '').date, 1)), n = joursEntre(jour, des);
        dire('intervention', d.avisRecu, { etape: 0, urgence: n <= 0 ? 2 : 3, attente: n > 7, date: des, titre: 'Préparer la première intervention', raison: `L’avis de vérification a été reçu le ${jj(d.avisRecu)}. Vous pouvez intervenir ${n <= 0 ? 'depuis le' : 'à partir du'} ${jj(des)}.`, bases: [A('30')], action: { l: 'Saisir l’intervention', vers: { onglet: 'ident' } } });
      }
    }
  }

  if (!controles.length && !d.chefs.length) dire('commencer', d.impotsControles.join(), { etape: 1, urgence: 2, titre: 'Commencer le contrôle', raison: d.impotsControles.length ? `Aucune déclaration n’est encore contrôlée. Impôts prévus : ${liste(d.impotsControles, 5)}.` : 'Aucune déclaration n’est encore contrôlée.', bases: [], source: 'données du dossier', action: { l: 'Ouvrir le contrôle guidé', vers: { onglet: 'controle' } } });

  if (ecarts.length) {
    const e = ecarts[0], b: Bouton = { l: 'Voir les écarts', vers: { onglet: 'ecarts' } };
    dire('ecarts', ecarts.map((x) => x.cle + signature(x)).join(), { etape: 1, urgence: 2, titre: `Expliquer ${pl(ecarts.length, 'écart', 'écarts')}`, raison: `${ecarts.length > 1 ? 'Le plus grand' : 'À vérifier'} : ${e.titre}, ${francs(e.montant)} FC${e.exercice ? `, exercice ${e.exercice}` : ''}. Un écart n’est pas une fraude.`, bases: [], source: e.source, action: b, fait: 'Explications demandées' });
    points.push({ id: 'ecarts', grave: false, texte: pl(ecarts.length, 'écart à expliquer', 'écarts à expliquer'), detail: e.titre, bouton: { ...b, l: 'Voir' } });
  }

  const pieces = new Map<string, { nom: string; ou: string[]; textes: boolean; impot: string }>();
  const aReprendre: { c: Resultat['chefs'][number]; x: ControleFait }[] = [];
  for (const x of controles) {
    const nom = `${x.module.impot}, ${periodeLisible(x.periode)}`, vers: Cible = { onglet: 'controle', module: x.module.id, periode: x.periode };
    if (x.res.manquantes.length) {
      const m = x.res.manquantes, l: Bouton = { l: 'Compléter', vers };
      dire('donnees', `${x.module.id}|${x.periode}|${m.join()}`, { etape: 1, urgence: 2, titre: `Terminer le contrôle : ${nom}`, raison: `Il manque ${pl(m.length, 'donnée', 'données')} : ${liste(m)}.`, bases: [], source: 'données du contrôle guidé', action: { l: 'Compléter', vers } });
      points.push({ id: `donnees|${x.module.id}|${x.periode}`, grave: true, texte: pl(m.length, 'donnée à saisir', 'données à saisir'), detail: nom, bouton: l });
    }
    for (const m of x.res.manquements) if (m.id.startsWith('piece:')) {
      const p = pieces.get(m.id) ?? { nom: m.libelle.replace(/^Pièce manquante : /, ''), ou: [], textes: m.textes.length > 0, impot: x.module.impot };
      p.ou.push(nom); pieces.set(m.id, p);
    }
    for (const c of x.res.chefs) if (!c.aConvertir) {
      const deja = d.chefs.find((y) => cleChef(y) === cleChef(c));
      if (!deja || deja.montant !== c.montant) aReprendre.push({ c, x });
    }
  }
  if (pieces.size) {
    const p = [...pieces.values()], impots = [...new Set(p.map((x) => x.impot))], noms = p.map((x) => x.nom);
    dire('pieces', [...pieces.keys()].sort().join(), { etape: 1, urgence: 2, titre: `Demander ${pl(p.length, 'pièce', 'pièces')} : ${liste(impots)}`, raison: `Non reçu : ${liste(noms, 2)}. Le contribuable a 20 jours pour répondre à la demande.`, bases: [A('52')], action: { l: 'Préparer la lettre', vers: { lettre: 'demandepieces', pieces: noms } }, fait: 'Demande envoyée' });
    for (const [id, x] of pieces) points.push({ id, grave: false, texte: x.nom, detail: liste(x.ou, 2), bouton: { l: 'Ajouter', vers: { onglet: 'pieces' } } });
  }
  if (aReprendre.length) {
    const { x } = aReprendre[0], vers: Cible = { onglet: 'controle', module: x.module.id, periode: x.periode };
    dire('reprendre', aReprendre.map(({ c }) => cleChef(c) + c.montant).join(), { etape: 1, urgence: 2, titre: `Reprendre ${pl(aReprendre.length, 'redressement proposé', 'redressements proposés')}`, raison: `Le contrôle guidé propose : ${liste(aReprendre.map(({ c }) => `${c.impot} ${periodeLisible(c.exercice)}, ${c.libelle}`), 2)}. Ces montants ne sont pas encore dans l’avis. Vous décidez de les retenir ou non.`, bases: [A('36')], action: { l: 'Voir le contrôle', vers } });
    points.push({ id: 'reprendre', grave: false, texte: `${pl(aReprendre.length, 'redressement proposé', 'redressements proposés')}, à reprendre ou à écarter`, detail: liste([...new Set(aReprendre.map(({ x: y }) => `${y.module.impot}, ${periodeLisible(y.periode)}`))], 2), bouton: { l: 'Voir', vers } });
  }
  if (controles.length) {
    const vus = new Set([...controles.map((x) => x.module.impot), ...d.chefs.map((c) => c.impot as string)]);
    const reste = d.impotsControles.filter((i) => !vus.has(i) && !(vus.has('MINIER') && IMPOTS.find((x) => x.id === i)?.minier));
    if (reste.length) {
      dire('impots', reste.join(), { etape: 1, urgence: 2, titre: `Contrôler aussi : ${liste(reste)}`, raison: `${reste.length > 1 ? 'Ces impôts sont prévus' : 'Cet impôt est prévu'} dans le dossier, sans contrôle ni redressement saisi.`, bases: [], source: 'données du dossier', action: { l: 'Ouvrir le contrôle guidé', vers: { onglet: 'controle' } } });
      points.push({ id: 'impots', grave: false, texte: `Pas encore de contrôle : ${liste(reste)}`, detail: 'Impôts prévus dans le dossier', bouton: { l: 'Ouvrir', vers: { onglet: 'controle' } } });
    }
  }

  const incomplets = d.chefs.filter((c) => !plein(c.libelle) || !plein(c.faits) || !plein(c.droit) || !plein(c.conclusion) || !(c.montant > 0));
  if (incomplets.length) {
    const manque = (c: (typeof incomplets)[number]) => liste([!plein(c.libelle) && 'l’intitulé', !plein(c.faits) && 'les faits', !plein(c.droit) && 'le droit', !plein(c.conclusion) && 'la conclusion', !(c.montant > 0) && 'le montant'].filter(Boolean) as string[], 5);
    const b: Bouton = { l: 'Compléter', vers: { onglet: 'chefs' } };
    dire('motifs', incomplets.map((c) => c.id + manque(c)).join(), { etape: 2, urgence: 1, titre: `Compléter ${pl(incomplets.length, 'redressement', 'redressements')}`, raison: `${incomplets[0].impot} ${incomplets[0].exercice} : il manque ${manque(incomplets[0])}. L’avis doit être chiffré et indiquer les motifs.`, bases: [A('36')], action: b });
    for (const c of incomplets) points.push({ id: 'chef|' + c.id, grave: true, texte: `Redressement ${c.impot} ${c.exercice} incomplet`, detail: `Manque : ${manque(c)}`, bouton: b });
  }
  const erreurs = constats.filter((c) => c.niveau === 'erreur');
  if (erreurs.length) {
    const b: Bouton = { l: 'Vérifier', vers: { onglet: 'proc' } };
    dire('procedure', erreurs.map((c) => c.texte).join(), { etape: 2, urgence: 1, titre: 'Corriger la procédure', raison: erreurs[0].texte + (erreurs.length > 1 ? ` (et ${erreurs.length - 1} autre${erreurs.length > 2 ? 's' : ''})` : ''), bases: [], source: erreurs[0].source, action: b });
    erreurs.forEach((c, i) => points.push({ id: 'proc|' + i, grave: true, texte: c.texte, detail: c.source, bouton: b }));
  }

  if (d.chefs.length && !incomplets.length) {
    dire('pret', d.chefs.map((c) => c.id + c.montant).join(), { etape: 2, urgence: 3, titre: 'Préparer l’avis de redressement', raison: `${pl(d.chefs.length, 'redressement chiffré et motivé', 'redressements chiffrés et motivés')}. Relisez l’avis avant de le faire signer.`, bases: [A('36'), A('37')], action: { l: 'Ouvrir l’avis', vers: { onglet: 'avis' } } });
  } else if (!d.chefs.length && controles.length) {
    if (controles.every((x) => x.res.verdict.code === 'conforme')) dire('nonlieu', controles.map((x) => x.module.id + x.periode).join(), { etape: 2, urgence: 3, titre: 'Préparer l’avis de non-lieu', raison: 'Les contrôles saisis ne relèvent aucune insuffisance. Le résultat est notifié même s’il n’y a rien à redresser.', bases: [A('37')], action: { l: 'Préparer l’avis', vers: { lettre: 'nonlieu' } }, fait: 'Non-lieu notifié' });
    else dire('conclure', controles.map((x) => x.module.id + x.periode + x.res.verdict.code).join(), { etape: 2, urgence: 2, titre: 'Conclure le contrôle', raison: 'Relisez les constats : notifiez un redressement, ou un non-lieu s’il n’y a rien à redresser.', bases: [A('37')], action: { l: 'Voir les constats', vers: { onglet: 'controle' } } });
  }
  return { conseils, points, notifie: false };
}

export type Marques = Record<string, 'fait' | 'masque'>;
/** Le conseil à montrer maintenant, l'étape en cours, et ce que l'agent a masqué. */
export function situation(a: Analyse, m: Marques = {}): { conseil?: Conseil; etape: number; masques: Conseil[]; pret: boolean } {
  const masques = a.conseils.filter((c) => m[c.cle]);
  let conseil: Conseil | undefined, etape = 0;
  for (const c of a.conseils) {
    etape = c.etape;
    if (!m[c.cle]) { conseil = c; break; }
    if (m[c.cle] === 'masque' && c.bloque) break;
  }
  if (!a.conseils.length) etape = a.notifie ? 4 : 0;
  return { conseil, etape, masques, pret: conseil?.regle === 'pret' && !a.points.length };
}
/** Conseils du jour : un par dossier, le plus urgent en premier. */
export function trier<T extends { conseil: Conseil }>(l: T[]): T[] {
  return l.filter((x) => !x.conseil.attente).sort((x, y) => x.conseil.urgence - y.conseil.urgence || (x.conseil.date ?? '9').localeCompare(y.conseil.date ?? '9'));
}
