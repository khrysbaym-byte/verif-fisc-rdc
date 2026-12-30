// Rapport de vérification (ou de contrôle sur pièces) motivé, avec feuilles de travail normalisées.
// Structure établie d'après la Note de service n° 101 (le modèle officiel de son annexe 1 n'a pas été fourni).
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Dossier, Parametres, Agent } from '../state/store';
import { taux, tauxAvis, nomAgent } from '../state/store';
import { calculerAvis } from '../engine/avis';
import { controlerProcedure } from '../engine/procedure';
import { moduleParId } from '../engine/modules';
import { executer } from '../features/dossier/Controle';
import { controlesDe } from '../features/Copilote';
import { aRefaire, tauxSignales } from '../state/fiabilite';
import { texte } from '../knowledge/textes';
import { fmt } from '../engine/num';
import type { Resultat } from '../engine/controle';

const dt = (s: string) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '……………'); // sans fuseau horaire : la date écrite est la date saisie
const v = (s?: string) => (s && s.trim() ? s : '……………');
const cit = (ids?: string[]) => (ids ?? []).map((id) => { const t = texte(id); return t ? `art. ${t.art} ${t.loi}` : id; }).join(' ; ');
const LIB_TYPE: Record<Dossier['typeControle'], string> = { csp: 'contrôle sur pièces', general: 'vérification générale de comptabilité', ponctuel: 'vérification ponctuelle', inopine: 'vérification inopinée', contre: 'contre-vérification' };

export async function genererRapportPDF(d: Dossier, params: Parametres, agent: Agent, opts: { conclusion: string; dateRapport: string }): Promise<Blob> {
  const csp = d.typeControle === 'csp';
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const san = (x: unknown): any => (typeof x === 'string' ? x.replace(/−/g, '-').replace(/[  ]/g, ' ').replace(/[‰]/g, ' pour mille').replace(/[≤]/g, '<=').replace(/[≥]/g, '>=').replace(/[→]/g, '->').replace(/[⛔⚠️ℹ️✓]/gu, '') : Array.isArray(x) ? x.map(san) : x);
  const texteOrig = doc.text.bind(doc);
  (doc as any).text = (t: unknown, ...a: unknown[]) => (texteOrig as any)(san(t), ...a);
  const splitOrig = doc.splitTextToSize.bind(doc);
  (doc as any).splitTextToSize = (t: unknown, ...a: unknown[]) => (splitOrig as any)(san(t), ...a);
  const W = 210, M = 16, LW = W - 2 * M;
  let y = 18;
  const ensure = (h: number) => { if (y + h > 282) { doc.addPage(); y = 18; } };
  const para = (t: string, o: { bold?: boolean; size?: number; indent?: number } = {}) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
    doc.setFontSize(o.size ?? 9.5);
    for (const l of doc.splitTextToSize(t, LW - (o.indent ?? 0))) { ensure(5); doc.text(l, M + (o.indent ?? 0), y); y += 4.5; }
    y += 1.2;
  };
  const titre = (t: string) => { y += 2; ensure(12); para(t, { bold: true, size: 11 }); };
  const table = (head: string[][], body: (string | number)[][], col?: Record<number, object>) => {
    ensure(20);
    autoTable(doc, { startY: y, margin: { left: M, right: M }, styles: { fontSize: 7.5, cellPadding: 1.4 }, headStyles: { fillColor: [29, 53, 87] }, head, body: san(body), columnStyles: col as never });
    y = (doc as any).lastAutoTable.finalY + 4;
  };
  const verif = nomAgent(agent) || d.verificateur;
  const controles = Object.values(d.controles).sort((a, b) => (a.periode + a.module).localeCompare(b.periode + b.module));
  const resultats: { titre: string; periode: string; impot: string; r: Resultat }[] = [];
  for (const c of controles) {
    const m = moduleParId(c.module);
    if (m) resultats.push({ titre: m.libelle, periode: c.periode, impot: m.impot, r: executer(m, c.periode, c.valeurs, d, params) });
  }

  // En-tête
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  doc.text('RÉPUBLIQUE DÉMOCRATIQUE DU CONGO', M, y); y += 5;
  doc.text('DIRECTION GÉNÉRALE DES IMPÔTS', M, y); y += 5;
  doc.setFont('helvetica', 'normal');
  if (agent.service) { doc.text(agent.service, M, y); y += 5; }
  if (agent.brigade) { doc.text('Brigade : ' + agent.brigade, M, y); y += 5; }
  y += 4;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
  doc.text(csp ? 'RAPPORT DE CONTRÔLE SUR PIÈCES' : 'RAPPORT DE VÉRIFICATION', W / 2, y, { align: 'center' }); y += 6;
  doc.setFontSize(9); doc.setFont('helvetica', 'italic');
  doc.text(san('Structure établie d’après la Note de service n° 101 ; le modèle officiel (annexe 1) n’a pas été fourni.'), W / 2, y, { align: 'center' }); y += 8;

  titre('I. IDENTIFICATION');
  table([['Contribuable', '']], [
    ['Dénomination', v(d.nom) + (d.sigle ? ` (${d.sigle})` : '')], ['NIF', v(d.numeroImpot)], ['RCCM', v(d.contribuable.rccm)], ['Identification nationale', v(d.contribuable.idNat)],
    ['Forme juridique', v(d.formeJuridique)], ['Adresse', `${v(d.adresse)}, ${v(d.ville)}`], ['Activité', v(d.activite)],
    ['Catégorie / service gestionnaire', `${v(d.contribuable.taille)} / ${v(d.contribuable.centre)}`], ['Représentant', v(d.contribuable.representant || d.responsable)],
  ], { 0: { cellWidth: 55 } });
  table([['Équipe de contrôle', '']], [
    ['Vérificateur', `${v(verif)}${agent.grade ? ', ' + agent.grade : ''}${agent.matricule ? ' (matricule ' + agent.matricule + ')' : ''}`],
    ['Fonction', v(agent.fonction)], ['Chef de brigade', v(agent.chefBrigade)],
  ], { 0: { cellWidth: 55 } });

  titre('II. MANDAT ET OBJET DU CONTRÔLE');
  para(`Nature : ${LIB_TYPE[d.typeControle]}. Période : du ${dt(d.periodeDebut)} au ${dt(d.periodeFin)}. Impôts : ${d.impotsControles.join(', ') || '……………'}.`);
  if (!csp) para(`Ordre de vérification n° ${v(d.ordreRef)} du ${dt(d.ordreDate)} (${v(d.ordreAutorite)}) ; avis de vérification n° ${v(d.avisRef)} du ${dt(d.avisDate)}, reçu le ${dt(d.avisRecu)} ; première intervention le ${dt(d.premiereIntervention)} ; opérations du ${dt(d.debutVerif)} au ${dt(d.finVerif)}.`);
  para(`Base légale : ${cit(csp ? ['L004.36', 'L004.37', 'L004.52'] : ['L004.28', 'L004.30', 'L004.36', 'L004.37'])}.`);

  titre('III. DÉROULEMENT ET CONFORMITÉ DE LA PROCÉDURE');
  const constats = controlerProcedure({ ...d, avisRecuContribuable: undefined }, { avis: taux(params, 'proc.delai.avis'), inopineMois: taux(params, 'proc.inopine.periode'), rappelAns: taux(params, 'proc.rappel'), observations: taux(params, 'proc.delai.observations') });
  if (constats.length) table([['Niveau', 'Constat', 'Source']], constats.map((c) => [c.niveau, c.texte, c.source]), { 0: { cellWidth: 18 }, 2: { cellWidth: 45 } });
  else para('Aucune anomalie de procédure détectée sur les dates saisies.');

  titre('IV. PIÈCES EXAMINÉES ET PIÈCES MANQUANTES');
  if (d.pieces.length) table([['Pièce', 'Rattachement', 'Période']], d.pieces.map((p) => [p.nom, p.exigence || 'autre', p.periode || '—']));
  else para('Aucune pièce chargée dans l’application.');
  const manqPieces = resultats.flatMap((x) => x.r.manquements.filter((m) => m.id.startsWith('piece:')).map((m) => [`${x.impot} ${x.periode}`, m.libelle.replace('Pièce manquante : ', ''), cit(m.textes)]));
  if (manqPieces.length) table([['Déclaration', 'Pièce manquante', 'Base']], manqPieces);

  titre('V. CONSTATATIONS PAR IMPÔT');
  if (!resultats.length) para('Aucun contrôle guidé n’a été saisi dans le dossier.');
  resultats.forEach((x, i) => {
    para(`${i + 1}. ${x.titre} — période ${x.periode}`, { bold: true, size: 10 });
    para(`Verdict : ${x.r.verdict.libelle}. ${x.r.verdict.motivation}${x.r.verdict.textes.length ? ` (${cit(x.r.verdict.textes)})` : ""}`);
    if (x.r.manquantes.length) para(`Données non fournies : ${x.r.manquantes.join(' ; ')}.`, { indent: 4 });
    for (const m of x.r.manquements) {
      para(`${m.gravite === 'majeur' ? 'Manquement' : m.gravite === 'mineur' ? 'Observation' : 'Information'} : ${m.libelle}`, { bold: true, indent: 4 });
      para(`Faits : ${m.faits}`, { indent: 8 });
      para(`Droit : ${m.droit}${m.textes.length && !m.droit.includes(cit(m.textes)) ? ' (' + cit(m.textes) + ')' : ''}`, { indent: 8 });
      para(`Conséquence : ${m.consequence}`, { indent: 8 });
    }
    if (!x.r.manquements.length) para(x.r.verdict.libelle === 'Période non couverte' ? 'Période non contrôlée : aucun constat.' : 'Aucun manquement relevé.', { indent: 4 });
    table([['Synthèse', x.r.synthese[0]?.unite ? `Montant (${x.r.synthese[0].unite})` : 'Montant (FC)']], x.r.synthese.map((s) => [s.libelle, fmt(s.montant)]), { 1: { halign: 'right', cellWidth: 40 } });
  });

  titre('VI. CONSÉQUENCES FINANCIÈRES');
  if (d.chefs.length) {
    const res = calculerAvis(d.chefs, d.paramsGroupes, d.notification, tauxAvis(params));
    table([['Impôt', 'Principal', 'Pénalités et intérêts', 'Total']], [...res.recap.rows.map((r) => [r.impot, fmt(r.principal), fmt(r.penalites), fmt(r.total)]), ['TOTAL', fmt(res.recap.total.principal), fmt(res.recap.total.penalites), fmt(res.recap.total.total)]], { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } });
    para(`Pénalités et intérêts selon ${cit(['L004.89'])} ; date de notification retenue : ${dt(d.notification)}. Détail dans le projet d’avis de redressement joint.`);
  } else para('Aucun chef de redressement retenu.');

  const notes = [...aRefaire(d, controlesDe(d, params)), ...tauxSignales(d, params)];
  if (notes.length) { para('Taux et calculs à vérifier avant de signer', { bold: true }); notes.forEach((x) => para('- ' + x, { indent: 4 })); }

  titre('VII. CONCLUSION');
  const codes = new Set(resultats.map((x) => x.r.verdict.code));
  const auto = codes.has('taxation_office') ? 'Le contrôle conduit à une taxation d’office pour au moins un impôt (art. 41 et 42 Loi 004/2003).'
    : codes.has('redressement') ? 'Le contrôle conduit à des redressements selon la procédure contradictoire (art. 36 et 37 Loi 004/2003).'
    : codes.has('incomplet') ? 'Le contrôle n’est pas achevé : des données requises manquent.'
    : resultats.length ? 'Aucune insuffisance n’est constatée ; un avis de non-lieu est notifié (art. 37 Loi 004/2003).' : '';
  if (auto) para(auto);
  if (opts.conclusion.trim()) para(opts.conclusion);
  para('Pièces jointes : projet d’avis motivé, plan d’intervention (liste des points de contrôle), feuilles de travail normalisées ci-après, procès-verbaux de constat le cas échéant (NS 101).');
  ensure(40); y += 4;
  doc.setFontSize(9.5);
  doc.text(`Fait à ${v(d.ville.split(',')[0])}, le ${dt(opts.dateRapport)}`, M, y); y += 8;
  doc.text('Le vérificateur', W - M - 70, y); doc.text('Visa du chef de brigade', M, y); y += 14;
  doc.text(v(verif), W - M - 70, y); doc.text(v(agent.chefBrigade), M, y); y += 5;
  if (agent.grade) doc.text(agent.grade, W - M - 70, y);

  // Feuilles de travail normalisées
  resultats.forEach((x, i) => {
    doc.addPage(); y = 14;
    autoTable(doc, {
      startY: y, margin: { left: M, right: M }, styles: { fontSize: 8, cellPadding: 1.4 }, theme: 'grid',
      body: san([
        ['Contribuable', `${v(d.nom)} — NIF ${v(d.numeroImpot)}`, 'Feuille n°', String(i + 1)],
        ['Exercice / période', x.periode, 'Date', dt(opts.dateRapport)],
        ['Titre', `Calcul ${x.titre}`, 'Vérificateur', v(verif)],
        ['Chef de brigade', v(agent.chefBrigade), '', ''],
      ]),
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 32 }, 2: { fontStyle: 'bold', cellWidth: 24 } },
    });
    y = (doc as any).lastAutoTable.finalY + 4;
    para('FEUILLE DE TRAVAIL NORMALISÉE (NS 101, annexe II)', { bold: true, size: 10 });
    table([['#', 'Étape', 'Formule / valeurs', 'Résultat', 'Base légale']], x.r.etapes.map((e, k) => [k + 1, e.libelle, [e.formule, e.valeurs].filter(Boolean).join('\n'), typeof e.resultat === 'number' ? fmt(e.resultat) : String(e.resultat), cit(e.textes)]), { 0: { cellWidth: 7 }, 3: { halign: 'right', cellWidth: 26 }, 4: { cellWidth: 34 } });
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(7.5); doc.setFont('helvetica', 'normal');
    doc.text(`Page ${i} sur ${pages}`, W - M, 291, { align: 'right' });
    doc.text(san('Projet généré par VÉRIF-FISC RDC — à relire, compléter et viser avant transmission'), M, 291);
  }
  return doc.output('blob');
}
