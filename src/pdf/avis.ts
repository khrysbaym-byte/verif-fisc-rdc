import { controlesDe } from '../features/Copilote';
import { aRefaire, tauxSignales } from '../state/fiabilite';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Dossier, Parametres } from '../state/store';
import type { calculerAvis } from '../engine/avis';
import { IMPOTS } from '../engine/avis';
import { CAUSES_TAXATION_OFFICE } from '../engine/procedure';
import { fmt, pctCourt } from '../engine/num';
import { ajouterJours, ajouterMois } from '../engine/dates';
import { taux, agentCourant, nomAgent } from '../state/store';

type Res = ReturnType<typeof calculerAvis>;
const dt = (s: string) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '……………'); // sans fuseau horaire : la date écrite est la date saisie
const de = (s: string) => (/^[aeiouyh]/i.test(s) ? 'd’' : 'de ') + s;
const v = (s?: string) => (s && s.trim() ? s : '……………');

/** Génère l'avis de redressement (annexe 1) ou l'avis rectificatif (annexe 2) en PDF, localement. */
export async function genererAvisPDF(d: Dossier, res: Res, mode: 'redressement' | 'rectificatif', params: Parametres): Promise<Blob> {
  const rect = mode === 'rectificatif';
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  // Les polices standard du PDF (WinAnsi) n'ont pas le signe moins typographique ni l'espace fine : on les remplace.
  const san = (x: unknown): any => (typeof x === 'string' ? x.replace(/\u2212/g, '-').replace(/[\u202f\u2009]/g, ' ') : Array.isArray(x) ? x.map(san) : x);
  const texteOrig = doc.text.bind(doc);
  (doc as any).text = (t: unknown, ...a: unknown[]) => (texteOrig as any)(san(t), ...a);
  const splitOrig = doc.splitTextToSize.bind(doc);
  (doc as any).splitTextToSize = (t: unknown, ...a: unknown[]) => (splitOrig as any)(san(t), ...a);
  const W = 210, M = 18, LW = W - 2 * M;
  let y = 20;
  const ensure = (h: number) => {
    if (y + h > 280) {
      doc.addPage();
      y = 20;
    }
  };
  const para = (t: string, opts: { bold?: boolean; size?: number; indent?: number } = {}) => {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setFontSize(opts.size ?? 10);
    const lines = doc.splitTextToSize(t, LW - (opts.indent ?? 0));
    for (const l of lines) {
      ensure(5);
      doc.text(l, M + (opts.indent ?? 0), y);
      y += 4.8;
    }
    y += 1.5;
  };
  const titre = (t: string) => { y += 2; para(t, { bold: true, size: 11 }); };

  // En-tête
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(`Objet : ${rect ? 'Avis rectificatif' : 'Avis de redressement'}${d.avisNumero ? ' n° ' + d.avisNumero : ''}`, M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  const dest = [`A ${v(d.nom)}${d.sigle ? ' (' + d.sigle + ')' : ''}`, `N° impôt : ${v(d.numeroImpot)}`, `Sise ${v(d.adresse)}`, `A ${v(d.ville)}`];
  dest.forEach((l, i) => doc.text(doc.splitTextToSize(l, 80)[0], W - M - 80, y + i * 5));
  y += 26;
  para('Messieurs,');
  if (!rect) {
    para(`En exécution de l’Ordre de vérification n° ${v(d.ordreRef)} du ${dt(d.ordreDate)} de ${v(d.ordreAutorite)} et de l’avis de vérification n° ${v(d.avisRef)} du ${dt(d.avisDate)}, réceptionné par votre société le ${dt(d.avisRecu)}, vous avez fait l’objet d’une vérification de comptabilité du ${dt(d.debutVerif)} au ${dt(d.finVerif)}.`);
    para(`Ce contrôle a concerné la période du ${dt(d.periodeDebut)} au ${dt(d.periodeFin)} et les impôts ou taxes suivants : ${d.impotsControles.join(', ') || '……………'}.`);
    para(`La première intervention a eu lieu le ${dt(d.premiereIntervention)} au siège de la société et en présence de ${v(d.responsable)} et de ${v(d.conseil)}, respectivement ${v(d.responsableQualite)} et ${v(d.conseilQualite)}.`);
    para(`Par le présent avis de redressement, nous avons l’honneur de porter à votre connaissance les conclusions du contrôle fiscal qui reprennent les différents points ayant fait l’objet d’échanges et discussions lors des opérations de vérification ainsi qu’à l’occasion de la séance de synthèse du ${dt(d.syntheseDate)} en présence de ${v(d.synthesePresents)}.`);
  } else {
    para(`Faisant suite à votre lettre n° ${v(d.reponseContribuable.ref)} du ${dt(d.reponseContribuable.date)} en réponse à l’avis de redressement n° ${v(d.avisNumero)} du ${dt(d.notification)} ; après examen attentif des observations formulées et conformément aux dispositions de l’article 38 de la loi n° 004/2003 du 13 mars 2003 portant réforme des procédures fiscales, j’ai l’honneur de vous informer que votre situation fiscale est rectifiée de la manière suivante.`);
  }

  // A. Motivations
  titre('A. DES MOTIVATIONS');
  titre('I. PROCÉDURES');
  const parProc = (p: 'contradictoire' | 'office') => {
    const g = new Map<string, Set<string>>();
    for (const c of d.chefs.filter((x) => x.procedure === p)) g.set(c.impot, (g.get(c.impot) ?? new Set()).add(c.exercice));
    return [...g].map(([i, ex]) => `${i} (exercice(s) ${[...ex].join(', ')})`).join(' ; ');
  };
  const pc = parProc('contradictoire'), po = parProc('office');
  if (pc) para(`Les rectifications en matière ${de(pc)} sont effectuées selon la procédure de redressement contradictoire prévue à l’article 37 de la loi n° 004/2003.`);
  if (po) {
    para(`Les rectifications en matière ${de(po)} sont effectuées selon la procédure de taxation d’office. En effet, l’application de cette procédure se justifie, au regard de l’article 41 de la loi n° 004/2003, du fait de (rayer les mentions inutiles) :`);
    CAUSES_TAXATION_OFFICE.forEach((c) => para('- ' + c + ' ;', { indent: 6 }));
  }
  let n = 2;
  const romains = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  for (const imp of IMPOTS) {
    const cs = d.chefs.filter((c) => c.impot === imp.id);
    if (!cs.length) continue;
    titre(`${romains[n++] ?? n}. ${imp.libelle.toUpperCase()}`);
    for (const c of cs) {
      para(`${c.libelle} — exercice ${c.exercice}`, { bold: true });
      if (rect) para('Redressement initial', { bold: true, size: 9 });
      if (c.faits) para(c.faits);
      if (c.droit) para(c.droit);
      if (c.conclusion) para(c.conclusion);
      if (rect) {
        para('Observations formulées (position du contribuable)', { bold: true, size: 9 });
        para(v(c.observation));
        para('Position de l’Administration', { bold: true, size: 9 });
        para(v(c.positionAdmin));
        para('Conclusion', { bold: true, size: 9 });
        const issue = c.issue === 'abandonne' ? 'Le chef de redressement est abandonné.' : c.issue === 'partiel' ? `Le chef de redressement est maintenu partiellement à ${fmt(c.montantRectifie ?? c.montant)} FC au lieu de ${fmt(c.montant)} FC.` : 'Le chef de redressement est maintenu.';
        para(issue);
      }
    }
  }
  // Pénalités
  titre(`${romains[n++] ?? n}. PÉNALITÉS`);
  para('Les pénalités d’assiette sanctionnent le défaut des déclarations au regard des délais légaux, les déclarations inexactes, incomplètes ou fausses. Les taux sont ceux prévus à l’article 89 de la loi n° 004/2003 portant réforme des procédures fiscales.');
  const pen = (p: 'contradictoire' | 'office', r: boolean) => [...new Set(d.chefs.filter((c) => c.procedure === p && c.recidive === r && (!rect || c.issue !== 'abandonne')).map((c) => `${c.impot} ${c.exercice}`))].join(', ');
  const t = (id: string) => pctCourt(taux(params, id));
  if (pen('contradictoire', false)) para(`Les suppléments d’impôt redressés selon la procédure contradictoire en matière ${de(pen('contradictoire', false))} seront assortis d’une majoration de ${t('pen.contradictoire')}.`);
  if (pen('contradictoire', true)) para(`Les suppléments d’impôt redressés selon la procédure contradictoire en matière ${de(pen('contradictoire', true))} seront assortis d’une majoration de ${t('pen.contradictoire.recidive')} dans la mesure où les infractions retenues vous ont déjà été sanctionnées dans un délai de deux ans (impôts annuels) ou de six mois (impôts mensuels).`);
  if (pen('office', false)) para(`Les suppléments d’impôt taxés d’office en matière ${de(pen('office', false))} seront assortis d’une majoration de ${t('pen.office')}.`);
  if (pen('office', true)) para(`Les suppléments d’impôt taxés d’office en matière ${de(pen('office', true))} seront assortis d’une majoration de ${t('pen.office.recidive')} dans la mesure où les infractions retenues vous ont déjà été sanctionnées dans un délai de deux ans (impôts annuels) ou de six mois (impôts mensuels).`);
  para(`Intérêt de retard : au regard de l’article 89 de la loi n° 004/2003, l’intérêt de retard est décompté du premier jour du mois qui suit le mois au cours duquel l’impôt aurait dû être payé et s’arrête au dernier jour du mois de la notification du dernier acte de procédure de contrôle. Son taux est de ${t('int.retard')} par mois de retard, plafonné à ${t('int.retard.plafond')}.`);
  ensure(30);
  autoTable(doc, {
    startY: y, margin: { left: M, right: M }, styles: { fontSize: 8 }, headStyles: { fillColor: [40, 60, 90] },
    head: [['N°', 'Impôt', 'Exercice', 'Point de départ', 'Point d’arrivée', 'Mois', 'Taux', 'Taux à appliquer']],
    body: res.groupes.map((g, i) => {
      const e = d.paramsGroupes[g.cle]?.echeance;
      let dep = '—';
      if (e) dep = dt(ajouterMois(e.slice(0, 7) + '-01', 1));
      let arr = '—';
      if (d.notification) arr = dt(ajouterJours(ajouterMois(d.notification.slice(0, 7) + '-01', 1), -1));
      return [i + 1, g.impot, g.exercice, dep, arr, g.mois, t('int.retard'), pctCourt(g.tauxInteret)];
    }),
  });
  y = (doc as any).lastAutoTable.finalY + 6;

  // B. Conséquences financières
  titre('B. CONSÉQUENCES FINANCIÈRES');
  const pt = taux(params, 'pen.part.tresor');
  for (const g of res.groupes) {
    ensure(40);
    autoTable(doc, {
      startY: y, margin: { left: M, right: M }, styles: { fontSize: 8 }, headStyles: { fillColor: [40, 60, 90] }, columnStyles: { 1: { halign: 'right', cellWidth: 40 } },
      head: [[`${g.impot} — exercice ${g.exercice}`, 'Montant (FC)']],
      body: [
        ...g.detail.map((l) => [l.libelle, fmt(l.montant)]),
        ['Supplément (principal)', fmt(g.principal)],
        ['Pénalités d’assiette (art. 89 Loi n° 004/2003)', fmt(g.penalitesAssiette)],
        [`Intérêts de retard ${pctCourt(g.tauxInteret)} (art. 89 Loi n° 004/2003)`, fmt(g.interets)],
        [`   dont ${pctCourt(pt)} Trésor public`, fmt(g.penalites * pt)],
        [`   dont ${pctCourt(1 - pt)} DGI`, fmt(g.penalites - g.penalites * pt)],
        [`Sous-total ${g.impot} à payer`, fmt(g.total)],
      ],
    });
    y = (doc as any).lastAutoTable.finalY + 5;
  }
  ensure(40);
  titre('TABLEAU RÉCAPITULATIF DES IMPOSITIONS ET PÉNALITÉS');
  autoTable(doc, {
    startY: y, margin: { left: M, right: M }, styles: { fontSize: 8 }, headStyles: { fillColor: [40, 60, 90] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    head: [['Nature d’impôt', 'Principal', 'Pénalités', `Trésor (principal + ${pctCourt(pt)} pén.)`, `DGI (${pctCourt(1 - pt)} pén.)`, 'Total']],
    body: [...res.recap.rows.map((r) => [r.impot, fmt(r.principal), fmt(r.penalites), fmt(r.tresor), fmt(r.dgi), fmt(r.total)]),
      ['TOTAL', fmt(res.recap.total.principal), fmt(res.recap.total.penalites), fmt(res.recap.total.tresor), fmt(res.recap.total.dgi), fmt(res.recap.total.total)]],
  });
  y = (doc as any).lastAutoTable.finalY + 6;
  para(`En exécution du Décret n° 017/2003 du 02 mars 2003 et de l’arrêté ministériel n° 025/CAB/MIN/FIN/98 du 27 mai 1998, le paiement des cotisations ainsi établies doit impérativement s’effectuer au profit :`);
  para(`- du compte n° ${v(d.comptesPaiement.tresor)} en ce qui concerne le montant revenant au Trésor public, soit : ${fmt(res.recap.total.tresor)} FC ;`, { indent: 6 });
  para(`- du compte Prime de contentieux n° ${v(d.comptesPaiement.primeCDF)} CDF ou ${v(d.comptesPaiement.primeUSD)} USD de la ${v(d.comptesPaiement.service)} à ${v(d.comptesPaiement.banque)}, soit : ${fmt(res.recap.total.dgi)} FC.`, { indent: 6 });
  if (!rect) para('L’article 37 de la Loi n° 004/2003 du 13 mars 2003 portant réforme des procédures fiscales vous reconnaît le droit de présenter vos observations motivées dans les vingt (20) jours qui suivent la réception de la présente. Passé ce délai, les présentes impositions seront mises en recouvrement.');
  para('Veuillez agréer, Messieurs, l’expression de nos sentiments distingués.');
  ensure(30);
  y += 4;
  doc.setFontSize(10);
  doc.text('Le Vérificateur Polyvalent des Impôts,', W - M - 75, y);
  const ag = agentCourant();
  doc.text(v(d.verificateur || nomAgent(ag)), W - M - 75, y + 14);
  doc.text(v(d.grade || ag.grade) + (ag.matricule ? ' — matricule ' + ag.matricule : ''), W - M - 75, y + 19);
  doc.text('VISA / Chef hiérarchique', M, y + 8);
  doc.text('VISA / Autorité compétente', M, y + 22);
  // Note de travail : jamais un taux modifié ou un calcul périmé sans le dire.
  const notes = [...aRefaire(d, controlesDe(d, params)), ...tauxSignales(d, params)];
  if (notes.length) {
    y += 34; ensure(20 + 9 * notes.length);
    para('NOTE POUR LE VÉRIFICATEUR (à régler, puis à retirer avant la notification)', { bold: true, size: 9 });
    notes.forEach((x) => para('- ' + x, { size: 9 }));
  }
  // pagination
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`Page ${i} sur ${pages}`, W - M, 290, { align: 'right' });
    doc.text('Projet généré par VÉRIF-FISC RDC — à relire et viser avant notification', M, 290);
  }
  return doc.output('blob');
}
