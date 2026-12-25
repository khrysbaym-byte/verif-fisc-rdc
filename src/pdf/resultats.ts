import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/** Caractères absents de la police PDF standard remplacés par leur équivalent. */
export const san = (s: string) => s.replace(/[\u202f\u00a0\u2009]/g, ' ').replace(/[’‘]/g, "'").replace(/[–—−]/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/…/g, '...').replace(/→/g, '->').replace(/[^\u0000-\u00ff]/g, '');

export interface Releve { titre: string; infos: [string, string][]; tableaux: { titre: string; entetes: string[]; lignes: string[][] }[]; note?: string }

/** Relevé de résultats d'examen (candidat ou classe entière). */
export function relevePDF(r: Releve): Blob {
  const doc = new jsPDF();
  const M = 14;
  doc.setFillColor(29, 53, 87).rect(0, 0, 210, 20, 'F');
  doc.setTextColor(255).setFontSize(14).text('VERIF-FISC RDC', M, 13);
  doc.setTextColor(20, 33, 61).setFontSize(15);
  const t = doc.splitTextToSize(san(r.titre), 182) as string[];
  doc.text(t, M, 31);
  let y = 31 + t.length * 6;
  autoTable(doc, { startY: y, margin: { left: M, right: M }, theme: 'plain', styles: { fontSize: 10, cellPadding: 1.2 }, body: r.infos.map((l) => l.map(san)), columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } } });
  const bas = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  for (const tab of r.tableaux) {
    y = bas() + 9;
    if (y > 265) { doc.addPage(); y = 20; }
    doc.setFontSize(12).text(san(tab.titre), M, y);
    autoTable(doc, { startY: y + 3, margin: { left: M, right: M }, styles: { fontSize: 8.5, cellPadding: 1.6 }, headStyles: { fillColor: [29, 53, 87] }, head: [tab.entetes.map(san)], body: tab.lignes.map((l) => l.map(san)) });
  }
  if (r.note) { y = bas() + 8; if (y > 275) { doc.addPage(); y = 20; } doc.setFontSize(8).text(doc.splitTextToSize(san(r.note), 182) as string[], M, y); }
  return doc.output('blob');
}
