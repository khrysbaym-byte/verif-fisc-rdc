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
export const ajouterJours = (d: string, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
export const ajouterMois = (d: string, n: number) => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x.toISOString().slice(0, 10);
};
const moisEntre = (a: string, b: string) => {
  const x = new Date(a), y = new Date(b);
  return (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()) + (y.getDate() >= x.getDate() ? 0 : -1);
};

export function controlerProcedure(d: DonneesProcedure, delais: { avis: number; inopineMois: number; rappelAns: number; observations: number }): Constat[] {
  const c: Constat[] = [];
  const T = d.typeControle;
  // Ponctuel : un seul impôt, pas l'IBP
  if (T === 'ponctuel') {
    if (d.impotsControles.some((i) => i === 'IBP' || i === 'IS'))
      c.push({ niveau: 'erreur', texte: 'L’IBP ne peut normalement pas faire l’objet d’un contrôle ponctuel.', source: 'Notions de contrôle fiscal, diapo 9 (art. 28)' });
    if (d.impotsControles.length > 1)
      c.push({ niveau: 'erreur', texte: 'La vérification ponctuelle porte sur un seul impôt.', source: 'Notions, diapo 9 ; NS 101 § 1.3.1' });
    if (d.periodeDebut && d.periodeFin && moisEntre(d.periodeDebut, d.periodeFin) >= 12)
      c.push({ niveau: 'erreur', texte: 'La vérification ponctuelle porte sur une période inférieure à un exercice fiscal.', source: 'Notions, diapo 9 (art. 28)' });
  }
  if (T === 'general') {
    if (d.dejaVerifieGeneral)
      c.push({ niveau: 'erreur', texte: 'La vérification générale est unique pour une période donnée : la période a déjà fait l’objet d’une vérification générale. Seule une contre-vérification (art. 45) est possible.', source: 'Notions, diapos 10 et 12' });
    if (d.periodeDebut && d.periodeFin && moisEntre(d.periodeDebut, d.periodeFin) >= 12 && d.impotsControles.length < 4)
      c.push({ niveau: 'alerte', texte: 'Pour une période supérieure à un exercice fiscal, il faut vérifier tous les impôts.', source: 'Notions, diapo 10' });
  }
  if (T === 'contre') {
    if (!d.motifArt45.trim())
      c.push({ niveau: 'erreur', texte: 'Contre-vérification : préciser le fondement de l’article 45 (décision judiciaire révélant des agissements frauduleux, ou enquête établissant les faits dénoncés).', source: 'Notions, diapo 13 (art. 45)' });
    c.push({ niveau: 'info', texte: 'Un exercice contre-vérifié est verrouillé : la contre-vérification ne se répète pas.', source: 'Notions, diapo 13' });
  }
  if (T === 'inopine') {
    if (d.periodeDebut && d.periodeFin && moisEntre(d.periodeDebut, d.periodeFin) >= delais.inopineMois)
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
  // Délai de reprise
  if (d.periodeDebut && (d.ordreDate || d.premiereIntervention)) {
    const ref = new Date(d.ordreDate || d.premiereIntervention);
    const lim = new Date(ref);
    lim.setFullYear(lim.getFullYear() - delais.rappelAns);
    if (new Date(d.periodeDebut) < lim)
      c.push({ niveau: 'alerte', texte: `Le début de la période contrôlée est antérieur de plus de ${delais.rappelAns} ans à l’ordre de vérification : vérifier le délai de reprise (droit de rappel de ${delais.rappelAns} ans).`, source: 'JJL (droit de rappel réduit de 10 à 5 ans)' });
  }
  // Après notification
  if (d.notification) {
    const recep = d.avisRecuContribuable || d.notification;
    c.push({ niveau: 'info', texte: `Procédure contradictoire : observations motivées du contribuable attendues jusqu’au ${ajouterJours(recep, delais.observations)} (${delais.observations} jours après réception, art. 37).`, source: 'Annexe 1 ; JJL (art. 37)' });
  }
  return c;
}

export const CAUSES_TAXATION_OFFICE = [
  'Absence de déclaration (ou dépôt tardif)',
  'Absence de comptabilité',
  'Défaut de remise des pièces justificatives, des renseignements demandés ou de réponse dans les délais fixés par la loi',
  'Rejet d’une comptabilité considérée comme irrégulière (ou non probante)',
  'Opposition au contrôle fiscal',
];
