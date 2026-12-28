// Bilan pour le chef : résumé du mois et page d'un dossier. Présentation libre : aucun modèle officiel n'a été fourni.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmt } from '../engine/num';
import { moisLisible, type BilanDossier, type BilanMois } from '../state/bilan';
import { san } from './documents';

const W = 210, M = 15, L = W - 2 * M, BAS = 276, BLEU: [number, number, number] = [29, 53, 87];
const jj = (d: string) => d.split('-').reverse().join('/');
const F = (v: number) => fmt(v, Number.isInteger(v) ? 0 : 2);
export interface Sections { etape: boolean; redressements: boolean; ecarts: boolean; reste: boolean }

function feuille(genre: string, titre: string, sous: string[], jour: string) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 18;
  const police = (t: number, gras = false, c: [number, number, number] = [20, 33, 61]) => { doc.setFont('helvetica', gras ? 'bold' : 'normal'); doc.setFontSize(t); doc.setTextColor(...c); };
  const place = (h: number) => { if (y + h > BAS) { doc.addPage(); y = 18; } };
  const texte = (t: string, taille: number, o: { gras?: boolean; x?: number; l?: number; c?: [number, number, number] } = {}) => {
    police(taille, o.gras, o.c); const pas = taille * 0.46;
    for (const p of doc.splitTextToSize(san(t), o.l ?? L - (o.x ?? 0)) as string[]) { place(pas); police(taille, o.gras, o.c); doc.text(p, M + (o.x ?? 0), y); y += pas; }
  };
  police(9, false, [85, 85, 85]); doc.text(san(genre), M, y); doc.text(san(`Établi le ${jj(jour)}`), W - M, y, { align: 'right' }); y += 9;
  texte(titre, 18, { gras: true }); y += 0.5; for (const s of sous) texte(s, 10, { c: [68, 68, 68] });
  const f = {
    texte, avancer: (h: number) => { y += h; },
    cases: (l: [string, string][]) => {
      const w = (L - 3 * (l.length - 1)) / l.length; place(20); y += 2;
      l.forEach(([a, b], i) => {
        const x = M + i * (w + 3); doc.setDrawColor(201, 211, 227); doc.roundedRect(x, y, w, 17, 1.8, 1.8);
        let t = 13; police(t, true); while (t > 7 && doc.getTextWidth(san(a)) > w - 6) police(--t, true);
        doc.text(san(a), x + 3, y + 7); police(8, false, [85, 85, 85]); doc.text((doc.splitTextToSize(san(b), w - 5) as string[]).slice(0, 2), x + 3, y + 11.5);
      });
      y += 19;
    },
    etapes: (l: readonly string[], n: number) => {
      const w = (L - 2 * (l.length - 1)) / l.length; y += 1;
      l.forEach((t, i) => {
        const x = M + i * (w + 2); if (i < n) doc.setFillColor(207, 230, 214); else if (i === n) doc.setFillColor(...BLEU); else doc.setFillColor(230, 236, 245);
        doc.roundedRect(x, y, w, 8, 1.4, 1.4, 'F'); police(8.5, i === n, i === n ? [255, 255, 255] : undefined); doc.text(san(`${i + 1}. ${t}`), x + w / 2, y + 5.2, { align: 'center' });
      });
      y += 10;
    },
    titre: (t: string) => { place(20); y += 6; texte(t, 11.5, { gras: true, c: BLEU }); doc.setDrawColor(...BLEU); doc.setLineWidth(0.5); doc.line(M, y - 2.6, W - M, y - 2.6); doc.setLineWidth(0.2); y += 2.4; },
    table: (tete: string[], corps: string[][], droite: number[] = [], largeurs: Record<number, number> = {}, dernierGras = false) => {
      autoTable(doc, {
        startY: y, margin: { left: M, right: M, top: 18, bottom: 297 - BAS }, theme: 'plain', styles: { fontSize: 9, cellPadding: { top: 1.7, bottom: 1.7, left: 2, right: 2 }, textColor: [20, 33, 61], lineColor: [216, 223, 234], lineWidth: { bottom: 0.2 } },
        headStyles: { fillColor: BLEU, textColor: 255, fontSize: 8.5 }, head: [tete.map((t, i) => ({ content: san(t), styles: { halign: droite.includes(i) ? 'right' : 'left' } }))], body: corps.map((r) => r.map(san)), rowPageBreak: 'avoid',
        columnStyles: Object.fromEntries(tete.map((_, i) => [i, { halign: droite.includes(i) ? 'right' as const : 'left' as const, ...(largeurs[i] ? { cellWidth: largeurs[i] } : {}) }])),
        didParseCell: (c) => { if (dernierGras && c.section === 'body' && c.row.index === corps.length - 1) c.cell.styles.fontStyle = 'bold'; if (c.section === 'body' && /, passée$/.test(String(c.cell.raw))) { c.cell.styles.fontStyle = 'bold'; c.cell.styles.textColor = [166, 27, 27]; } },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3;
    },
    puces: (l: string[]) => { for (const t of l) { place(5); police(10); doc.text('\u2022', M + 1, y); texte(t, 10, { x: 5 }); y += 0.9; } },
    fin: (message: string) => {
      f.titre('Message de l’agent'); f.texte(message.trim() || 'Aucun message.', 10); place(16); y += 9; police(10);
      doc.text(san('L’agent : ______________________'), M, y); doc.text(san('Vu par le chef, le : ______________________'), W - M, y, { align: 'right' });
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        doc.setPage(i); doc.setDrawColor(201, 211, 227); doc.line(M, 281, W - M, 281); police(7.5, false, [85, 85, 85]);
        doc.text(doc.splitTextToSize(san(`Document interne, couvert par le secret professionnel. Établi avec VÉRIF-FISC RDC à partir des saisies de l’agent, au ${jj(jour)} ; ce n’est pas un modèle officiel. Page ${i} sur ${n}`), L) as string[], M, 285);
      }
      return doc.output('blob');
    },
  };
  return f;
}
const dateDe = (e: { date: string; passee: boolean }) => jj(e.date) + (e.passee ? ', passée' : '');

export function bilanMoisPDF(b: BilanMois, o: { agent: string; message: string; jour: string }): Blob {
  const m = moisLisible(b.mois), n = b.dossiers.length;
  const f = feuille('Bilan du mois', m[0].toUpperCase() + m.slice(1), [[o.agent, `${n} dossier${n > 1 ? 's' : ''}`].filter(Boolean).join(' · ')], o.jour);
  f.cases([[String(n), n > 1 ? 'dossiers suivis' : 'dossier suivi'], [String(b.notifies), b.notifies > 1 ? 'avis notifiés ce mois' : 'avis notifié ce mois'], [F(b.montantNotifie), 'FC notifiés ce mois'], [F(b.total), 'FC, total des dossiers']]);
  f.titre('Les dossiers');
  if (n) f.table(['Dossier', 'Contrôle', 'Où il en est', 'Redressements (FC)'], [...b.dossiers.map((x) => [x.nom, x.type, x.ouEnEst, x.total ? F(x.total) : 'aucun']), ['Total', '', '', F(b.total)]], [3], { 0: 48, 1: 35, 3: 36 }, true); else f.texte('Aucun dossier.', 10);
  f.titre('Échéances');
  if (b.echeances.length) f.table(['Date', 'Dossier', 'À faire'], b.echeances.map((e) => [dateDe(e), e.nom, e.quoi]), [], { 0: 38, 1: 55 }); else f.texte('Aucune échéance enregistrée.', 10);
  if (b.signaler.length) { f.titre('Points à signaler'); f.puces(b.signaler); }
  return f.fin(o.message);
}

export function bilanDossierPDF(b: BilanDossier, o: { agent: string; message: string; jour: string; sections: Sections }): Blob {
  const f = feuille('Bilan de dossier', b.nom, [b.sous, o.agent && `Vérificateur : ${o.agent}`].filter(Boolean) as string[], o.jour), s = o.sections, p = b.echeances.find((e) => !e.passee) ?? b.echeances.at(-1);
  if (s.etape) f.etapes(b.etapes, b.etape);
  const c: [string, string][] = [];
  if (s.redressements) c.push([`${F(b.total)} FC`, b.rectifie ? 'total après avis rectificatif' : b.notifie ? 'total notifié, pénalités comprises' : 'total proposé, pas encore notifié']);
  if (s.ecarts) c.push([String(b.ecarts.length), b.ecarts.length > 1 ? 'écarts à expliquer' : 'écart à expliquer']);
  if (s.etape) c.push([p ? jj(p.date) : 'Aucune', p ? (p.passee ? 'échéance passée : ' : '') + p.quoi : 'échéance enregistrée']);
  if (c.length) f.cases(c);
  if (s.etape) { f.titre('Où en est le dossier'); f.texte(b.ouEnEst + '.', 10); }
  if (s.redressements) {
    f.titre('Redressements');
    if (b.groupes.length) f.table(['Impôt et exercice', 'Motif', 'Principal', 'Pénalités', 'Total (FC)'], [...b.groupes.map((g) => [g.impot, g.motif, F(g.principal), F(g.penalites), F(g.total)]), ...(b.groupes.length > 1 ? [['Total', '', F(b.groupes.reduce((x, g) => x + g.principal, 0)), F(b.groupes.reduce((x, g) => x + g.penalites, 0)), F(b.total)]] : [])], [2, 3, 4], { 0: 34, 2: 28, 3: 28, 4: 30 }, b.groupes.length > 1); else f.texte('Aucun redressement.', 10);
  }
  if (s.ecarts) {
    f.titre('Écarts qui restent à expliquer');
    if (b.ecarts.length) f.table(['Comparaison', 'Constat', 'Montant (FC)'], b.ecarts.map((e) => [e.titre, e.sens, F(e.montant)]), [2], { 2: 34 }); else f.texte('Aucun écart relevé, ou tous sont traités.', 10);
    if (b.expliques) f.texte(b.expliques > 1 ? `${b.expliques} autres écarts sont déjà traités.` : '1 autre écart est déjà traité.', 10);
  }
  if (s.etape && b.procedure.length) { f.titre('Procédure'); f.puces([...b.procedure, ...b.echeances.map((e) => `Échéance du ${jj(e.date)}${e.passee ? ' (passée)' : ''} : ${e.quoi}.`)]); }
  const reste = [b.pieces.length && `${b.pieces.length > 1 ? 'Pièces manquantes' : 'Pièce manquante'} : ${b.pieces.join(' ; ')}.`, b.incomplets && `${b.incomplets > 1 ? `${b.incomplets} redressements sont incomplets` : '1 redressement est incomplet'}.`, ...b.erreurs.map((e) => `Procédure à corriger : ${e}`)].filter(Boolean) as string[];
  if (s.reste) { f.titre('Pièces et points qui restent'); if (reste.length) f.puces(reste); else f.texte('Rien à signaler.', 10); }
  return f.fin(o.message);
}
