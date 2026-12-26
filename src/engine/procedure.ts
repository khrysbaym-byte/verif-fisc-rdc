import { ajouterJours, ajouterMois, finDelaiJours, jourLocal, alerteFerie } from './dates';
// Contrôles de procédure (Loi 004/2003 telle que présentée dans les cours, NS 101, JJL).

export interface DonneesProcedure {
  typeControle: 'csp' | 'general' | 'ponctuel' | 'inopine' | 'contre';
  impotsControles: string[];
  periodeDebut: string; periodeFin: string;
  ordreDate: string; avisDate: string; avisRecu: string; premiereIntervention: string;
  dejaVerifieGeneral: boolean; motifArt45: string;
  notification: string; avisRecuContribuable?: string;
}

export interface Constat { niveau: 'erreur' | 'alerte' | 'info' | 'ok'; texte: string; source: string }

const jours = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
export { ajouterJours, ajouterMois, finDelaiMois, finDelaiJours } from './dates';
const jj = (d: string) => d.split('-').reverse().join('/');
/** La période couvre-t-elle au moins (ou plus que) n mois, dates comprises ? */
const auMoins = (debut: string, fin: string, n: number) => fin >= ajouterJours(ajouterMois(debut, n), -1);
const plusDe = (debut: string, fin: string, n: number) => fin >= ajouterMois(debut, n);
export function controlerProcedure(d: DonneesProcedure, delais: { avis: number; inopineMois: number; rappelAns: number; observations: number }): Constat[] {
  const c: Constat[] = [];
  const T = d.typeControle;
  // Ponctuel : un seul impôt, pas l'IBP
  if (T === 'ponctuel') {
    if (d.impotsControles.some((i) => i === 'IBP' || i === 'IS'))
      c.push({ niveau: 'erreur', texte: 'L’IBP (ou l’IS) ne peut normalement pas faire l’objet d’un contrôle ponctuel.', source: 'Notions de contrôle fiscal, diapo 9 (art. 28)' });
    if (d.impotsControles.length > 1)
      c.push({ niveau: 'erreur', texte: 'La vérification ponctuelle porte sur un seul impôt.', source: 'Notions, diapo 9 ; NS 101 § 1.3.1' });
    if (d.periodeDebut && d.periodeFin && auMoins(d.periodeDebut, d.periodeFin, 12))
      c.push({ niveau: 'erreur', texte: 'La vérification ponctuelle porte sur une période inférieure à un exercice fiscal.', source: 'Notions, diapo 9 (art. 28)' });
  }
  if (T === 'general') {
    if (d.dejaVerifieGeneral)
      c.push({ niveau: 'erreur', texte: 'La vérification générale est unique pour une période donnée : la période a déjà fait l’objet d’une vérification générale. Seule une contre-vérification (art. 45) est possible.', source: 'Notions, diapos 10 et 12' });
    if (d.periodeDebut && d.periodeFin && plusDe(d.periodeDebut, d.periodeFin, 12) && d.impotsControles.length < 4)
      c.push({ niveau: 'alerte', texte: 'Pour une période supérieure à un exercice fiscal, il faut vérifier tous les impôts.', source: 'Notions, diapo 10' });
  }
  if (T === 'contre') {
    if (!d.motifArt45.trim())
      c.push({ niveau: 'erreur', texte: 'Contre-vérification : préciser le fondement de l’article 45 (décision judiciaire révélant des agissements frauduleux, enquête établissant les faits dénoncés, ou documents découverts pendant l’instruction d’une plainte de l’Administration au Parquet).', source: 'Notions, diapo 13 ; art. 45, mod. art. 39 LF n° 24/011' });
    c.push({ niveau: 'info', texte: 'Un exercice contre-vérifié est verrouillé : la contre-vérification ne se répète pas.', source: 'Notions, diapo 13' });
  }
  if (T === 'inopine') {
    if (d.periodeDebut && d.periodeFin && plusDe(d.periodeDebut, d.periodeFin, delais.inopineMois))
      c.push({ niveau: 'erreur', texte: `Contrôle inopiné : la période à contrôler ne doit pas dépasser ${delais.inopineMois} mois.`, source: 'NS 101 § 1.3.2.2' });
    c.push({ niveau: 'info', texte: 'Avis de vérification remis en mains propres à la première intervention ; constatations matérielles uniquement (inventaires, relevés de prix, existence des pièces) ; procès-verbal de constat ; aucun examen critique de la comptabilité ; ne peut être transformé en vérification générale.', source: 'Notions, diapo 11 ; NS 101 § 1.3.2.3' });
  }
  // Délai de 8 jours
  if (T !== 'inopine' && T !== 'csp') {
    const ref = d.avisRecu || d.avisDate;
    if (ref && d.premiereIntervention) {
      const j = jours(ref, d.premiereIntervention);
      if (j < delais.avis)
        c.push({ niveau: 'erreur', texte: `Première intervention ${j} jour(s) après ${d.avisRecu ? 'la réception' : 'la date'} de l’avis de vérification : le délai minimal est de ${delais.avis} jours (hors contrôle inopiné).`, source: 'Notions ; NS 101 § 1.2.1.3.1 ; JJL' });
      else c.push({ niveau: 'ok', texte: `Délai de ${delais.avis} jours respecté (${j} jours).`, source: 'NS 101 § 1.2.1.3.1' });
    } else c.push({ niveau: 'info', texte: 'Saisir la date de réception de l’avis de vérification et la date de la première intervention pour contrôler le délai de 8 jours.', source: 'NS 101' });
    if (d.avisDate && d.ordreDate && d.avisDate < d.ordreDate)
      c.push({ niveau: 'erreur', texte: 'L’avis de vérification est antérieur à l’ordre de vérification.', source: 'NS 101 § 1.2.1.3.1 (le vérificateur, muni d’un ordre, adresse l’avis)' });
    c.push({ niveau: 'info', texte: 'L’avis de vérification doit informer du droit de se faire assister d’un conseil, sous peine de nullité. Report possible sur demande motivée dans les 48 heures, 15 jours au maximum.', source: 'JJL ; NS 101' });
  }
  // Dates impossibles
  if (d.periodeDebut && d.periodeFin && d.periodeFin < d.periodeDebut)
    c.push({ niveau: 'erreur', texte: 'La fin de la période contrôlée est antérieure à son début : dates à corriger.', source: 'Contrôle de saisie' });
  if (d.notification && d.premiereIntervention && d.notification < d.premiereIntervention)
    c.push({ niveau: 'erreur', texte: 'L’avis de redressement est notifié avant la première intervention : dates à corriger.', source: 'Contrôle de saisie' });
  // Droit de reprise (art. 43) : exercice en cours et quatre exercices précédents ; compté en exercices, pas de date à date
  if (d.periodeDebut) {
    const an = Number((d.ordreDate || d.premiereIntervention || d.notification || jourLocal()).slice(0, 4));
    const premier = an - (delais.rappelAns - 1);
    if (Number(d.periodeDebut.slice(0, 4)) < premier)
      c.push({ niveau: 'alerte', texte: `Droit de reprise : en ${an}, il couvre l’exercice en cours et les ${delais.rappelAns - 1} années précédentes, soit depuis ${premier}. La période contrôlée commence avant : ces exercices sont prescrits, sauf interruption du délai (notification de redressement, déclaration ou acte de reconnaissance de l’impôt), crédit de TVA dont le remboursement est demandé ou vérification d’un déficit reportable déduit.`, source: 'Art. 43 Loi 004/2003 (Code des impôts, p. 443)' });
  }
  // Après notification
  if (d.notification) {
    const recep = d.avisRecuContribuable || d.notification;
    c.push({ niveau: 'info', texte: `Procédure contradictoire : observations motivées du contribuable attendues jusqu’au ${jj(finDelaiJours(recep, delais.observations))} (${delais.observations} jours à compter du premier jour ouvrable qui suit la réception ; un dernier jour non ouvrable est reporté ; jours fériés à vérifier${alerteFerie(finDelaiJours(recep, delais.observations)) ? ' : ' + alerteFerie(finDelaiJours(recep, delais.observations)) : ''}). À calculer sur la date réelle de réception de l’avis.`, source: 'Art. 37 et 110 bis Loi 004/2003 ; annexe 1' });
  }
  return c;
}

/** Art. 41 Loi 004/2003, rédaction de l'art. 37 LF n° 24/011 (depuis le 01/01/2025). */
export const CAUSES_TAXATION_OFFICE = [
  'Absence de déclaration',
  'Absence de comptabilité',
  'Défaut de remise des pièces justificatives dans les délais fixés par la loi',
  'Rejet d’une comptabilité considérée comme irrégulière (ou non probante)',
  'Opposition au contrôle fiscal',
  'Activité occulte ou non déclarée',
  'Société étrangère sans domicile en RDC n’ayant pas désigné de représentant',
];
