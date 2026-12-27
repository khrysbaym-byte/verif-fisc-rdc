// Lettres, déclarations et procédures en fichiers : PDF, Word et Excel, fabriqués sur l'appareil.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { strToU8, zipSync } from 'fflate';
import type { LettreFaite } from '../knowledge/biblio/lettres';
import { lecteur, ligneRemplie, type Declaration, type Valeurs } from '../knowledge/biblio/declarations';
import type { Procedure } from '../knowledge/biblio/procedures';
import { chiffre } from '../ui/chiffre';

/** Les polices standard du PDF n'ont ni le signe moins typographique, ni l'espace fine, ni la flèche. */
export const san = (x: string) => x.replace(/\u2212/g, '-').replace(/[\u202f\u2009\u00a0]/g, ' ').replace(/→/g, '>').replace(/☐/g, '[ ]').replace(/[^\u0000-\u00ff\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013\u2014\u2018-\u201a\u201c-\u201e\u2020-\u2022\u2026\u2030\u2039\u203a\u20ac\u2122]/g, '');
const W = 210, H = 297;

function ecrivain(M = 20, bas = 272) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const e = { y: M };
  const place = (h: number) => { if (e.y + h > bas) { doc.addPage(); e.y = M; } };
  const para = (t: string, o: { gras?: boolean; ital?: boolean; taille?: number; x?: number; l?: number; saut?: number; centre?: boolean } = {}) => {
    const taille = o.taille ?? 10.5, pas = taille * 0.46, x = o.x ?? M, l = o.l ?? W - M - x;
    doc.setFontSize(taille);
    for (const p of san(t).split('\n')) {
      doc.setFont('helvetica', o.gras ? 'bold' : o.ital ? 'italic' : 'normal');
      if (!p.trim()) { e.y += pas * 0.6; continue; }
      for (const m of doc.splitTextToSize(p, l) as string[]) { place(pas); doc.text(m, o.centre ? W / 2 : x, e.y, o.centre ? { align: 'center' } : {}); e.y += pas; }
    }
    e.y += o.saut ?? 1.8;
  };
  const pied = (t: string) => { const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(95); doc.text(doc.splitTextToSize(san(t), W - 2 * M - 20) as string[], M, H - 13); doc.text(`${i} / ${n}`, W - M, H - 13, { align: 'right' }); doc.setTextColor(0); } };
  return { doc, e, place, para, pied, M };
}
const PIED_LETTRE = 'Modèle préparé avec VÉRIF-FISC RDC. À relire et à adapter avant signature.';

export function lettrePDF(f: LettreFaite): Blob {
  const { doc, e, para, place, pied, M } = ecrivain();
  const haut = e.y;
  para(f.gauche.join('\n'), { l: 85, gras: f.emetteur !== 'contribuable', taille: 9.5 });
  const g = e.y; e.y = haut;
  para(f.droite.join('\n'), { x: 118, taille: 9.5 });
  e.y = Math.max(g, e.y) + 4;
  if (f.dest.length) { para((f.emetteur === 'acte' ? '' : 'À ') + f.dest.join('\n'), { x: 110, saut: 5 }); }
  if (f.emetteur === 'acte') para(f.titre.toUpperCase(), { gras: true, taille: 13, centre: true, saut: 5 });
  else para('Objet : ' + f.objet, { gras: true, saut: 4 });
  for (const p of f.corps.split('\n')) para(p, { saut: p.trim() ? 1.8 : 0 });
  place(38); e.y += 8;
  para(f.signataire, { x: 115, gras: true, saut: 16 });
  para(f.nomSignataire, { x: 115 });
  pied(PIED_LETTRE); void doc; void M;
  return doc.output('blob');
}

const O = 'http://schemas.openxmlformats.org', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const ech = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function lettreWord(f: LettreFaite): Blob {
  const p = (t: string, o: { gras?: boolean; ind?: number; droite?: boolean; centre?: boolean; apres?: number; taille?: number } = {}) => t.split('\n').map((x, i, a) =>
    `<w:p><w:pPr><w:spacing w:after="${i === a.length - 1 ? o.apres ?? 120 : 0}"/>${o.ind ? `<w:ind w:left="${o.ind}"/>` : ''}${o.centre ? '<w:jc w:val="center"/>' : o.droite ? '<w:jc w:val="right"/>' : ''}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${o.gras ? '<w:b/>' : ''}<w:sz w:val="${o.taille ?? 22}"/></w:rPr><w:t xml:space="preserve">${ech(x)}</w:t></w:r></w:p>`).join('');
  const corps = [p(f.gauche.join('\n'), { gras: f.emetteur !== 'contribuable', taille: 20 }), p(f.droite.join('\n'), { droite: true, taille: 20, apres: 240 }), f.dest.length ? p('À ' + f.dest.join('\n'), { ind: 5100, apres: 300 }) : '',
    f.emetteur === 'acte' ? p(f.titre.toUpperCase(), { gras: true, centre: true, taille: 28, apres: 300 }) : p('Objet : ' + f.objet, { gras: true, apres: 240 }), ...f.corps.split('\n').map((x) => p(x)), p(f.signataire, { ind: 5400, gras: true, apres: 1000 }), p(f.nomSignataire, { ind: 5400 })].join('');
  const z = zipSync({
    '[Content_Types].xml': strToU8(`${XML}<Types xmlns="${O}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    '_rels/.rels': strToU8(`${XML}<Relationships xmlns="${O}/package/2006/relationships"><Relationship Id="rId1" Type="${O}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/document.xml': strToU8(`${XML}<w:document xmlns:w="${O}/wordprocessingml/2006/main"><w:body>${corps}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`),
  });
  return new Blob([z as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

export type Mode = 'vierge' | 'exemple' | 'remplir';
const ETAT = (d: Declaration, m: Mode) => `${d.nature === 'formulaire' ? 'Modèle établi d’après : ' : 'Feuille de préparation établie d’après : '}${d.source}. ${m === 'exemple' ? 'Exemple fictif. ' : ''}Le formulaire officiel de la DGI prévaut.`;
/** Cellules d'une déclaration, prêtes à écrire. En mode vierge, rien n'est chiffré. */
export function grille(d: Declaration, v: Valeurs, m: Mode) {
  const g = lecteur(d, v);
  return d.sections.map((s) => {
    if ('texte' in s) return { t: s.t, texte: s.texte };
    if ('champs' in s) return { t: s.t, champs: s.champs.map((c) => [c.l, m === 'vierge' ? '' : c.num && v[c.k] ? chiffre(g(c.k)) : v[c.k] ?? ''] as [string, string]) };
    if ('lignes' in s) return { t: s.t, tete: ['N°', 'Libellé', ...s.cols.map((c) => c.l)], corps: s.lignes.map((l) => ({ fort: !!l.fort, c: [l.n, l.l, ...s.cols.map((c) => { const x = l.c[c.k], k = c.k + l.n; return x === undefined ? null : typeof x === 'string' ? x : m === 'vierge' || (x === true && !(v[k] ?? '').trim()) ? '' : chiffre(g(k)); })] })) };
    const n = Array.from({ length: s.nb }, (_, i) => i + 1).filter((i) => m === 'vierge' || ligneRemplie(s, i, v)), tot = s.colonnes.some((c) => c.total);
    return { t: s.t, tete: ['N°', ...s.colonnes.map((c) => c.l)], corps: [
      ...n.map((i) => ({ fort: false, c: [String(i), ...s.colonnes.map((c) => { const k = `${s.table}.${i}.${c.k}`; return m === 'vierge' ? '' : c.num ? (c.calc || (v[k] ?? '').trim() ? chiffre(g(k)) : '') : v[k] ?? ''; })] as (string | null)[] })),
      ...(tot ? [{ fort: true, c: ['', ...s.colonnes.map((c, i) => (c.total ? (m === 'vierge' ? '' : chiffre(g(`${s.table}.tot.${c.k}`))) : i === 0 ? 'Total' : null))] as (string | null)[] }] : [])] };
  });
}
export function declarationPDF(d: Declaration, v: Valeurs, m: Mode): Blob {
  const { doc, e, para, place, pied, M } = ecrivain(15);
  para(d.titre, { gras: true, taille: 13, centre: true });
  para(`${d.periode}. Échéance : ${d.echeance}. ${d.vigueur}.`, { taille: 8.5, centre: true, saut: 3 });
  for (const s of grille(d, v, m)) {
    place(20); doc.setTextColor(23, 72, 153); para(s.t, { gras: true, taille: 10.5, saut: 0.6 }); doc.setTextColor(0);
    if (s.texte) { para(s.texte.join('\n'), { taille: 9, ital: true, saut: 3 }); continue; }
    const champs = !!s.champs, corps = s.champs ? s.champs.map(([a, b]) => ({ fort: false, c: [a, b] as (string | null)[] })) : s.corps!;
    const prem = champs ? 1 : s.tete![1] === 'Libellé' ? 2 : 1;
    autoTable(doc, {
      startY: e.y - 3, margin: { left: M, right: M, bottom: 24 }, theme: 'grid', ...(champs ? {} : { head: [s.tete!.map(san)] }), rowPageBreak: 'avoid', showHead: 'everyPage',
      body: corps.map((l) => l.c.map((x, i) => ({ content: x === null ? '' : san(x), styles: { fillColor: x === null ? [226, 229, 235] : l.fort ? [230, 239, 251] : [255, 255, 255], fontStyle: l.fort || (champs && i === 0) ? 'bold' : 'normal', halign: !champs && i >= prem && x && /^-?[\d ,.\u202f\u00a0]+$/.test(x) ? 'right' : 'left' } as never }))),
      styles: { fontSize: (s.tete?.length ?? 0) > 6 ? 7 : 8.2, cellPadding: 1.3, lineColor: [150, 160, 180], textColor: [20, 28, 45], minCellHeight: 5.6, overflow: 'linebreak' }, headStyles: { fillColor: [23, 72, 153], textColor: 255 }, columnStyles: { 0: { cellWidth: champs ? 62 : 9 } },
    });
    e.y = ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY ?? e.y) + 5.5;
  }
  if (m === 'exemple') { const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(170, 30, 25); doc.text('EXEMPLE FICTIF', W - M, 9, { align: 'right' }); doc.setTextColor(0); } }
  pied(ETAT(d, m));
  return doc.output('blob');
}
export async function declarationExcel(d: Declaration, v: Valeurs, m: Mode): Promise<Blob> {
  const { default: write } = await import('write-excel-file/browser');
  const B = { fontWeight: 'bold' }, C = { wrap: true, borderStyle: 'thin', borderColor: '#9AA5BC' }, nb = (x: string) => /^-?[\d\s\u202f\u00a0]+(,\d+)?$/.test(x);
  const val = (x: string | null, fort: boolean, i: number) => (x === null ? { value: '', ...C, backgroundColor: '#E2E5EB' } : i && nb(x) ? { value: Number(x.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')), type: Number, format: '#,##0.##', ...C, ...(fort ? B : {}) } : { value: x, ...C, ...(fort ? B : {}) });
  const data: unknown[][] = [[{ value: d.titre, ...B, fontSize: 14 }], [{ value: ETAT(d, m) }], []];
  for (const s of grille(d, v, m)) {
    data.push([{ value: s.t, ...B, color: '#174899' }]);
    if (s.texte) data.push(...s.texte.map((x) => [{ value: x }]));
    else if (s.champs) data.push(...s.champs.map(([a, b]) => [{ value: '', ...C }, { value: a, ...C, ...B }, { value: b, ...C }]));
    else { data.push(s.tete!.map((x) => ({ value: x, ...C, ...B, backgroundColor: '#DCE9F7' }))); data.push(...s.corps!.map((l) => l.c.map((x, i) => val(x, l.fort, i)))); }
    data.push([]);
  }
  return write([{ sheet: 'Déclaration', data, columns: [8, 46, 22, 22, 22, 22, 22, 22].map((width) => ({ width })) }] as never).toBlob();
}

export function procedurePDF(p: Procedure, dates: Record<string, string> = {}): Blob {
  const { doc, para, place, pied } = ecrivain(18);
  para(p.titre, { gras: true, taille: 14 });
  para(p.quand, { ital: true, saut: 4 });
  p.etapes.forEach((x, i) => {
    place(24); doc.setTextColor(23, 72, 153); para(`${i + 1}. ${x.t}`, { gras: true, taille: 11.5, saut: 0.8 }); doc.setTextColor(0);
    para('Qui : ' + x.qui, { taille: 9.5, saut: 0.8 });
    for (const q of x.quoi) para('• ' + q, { x: 22, taille: 10, saut: 0.8 });
    if (x.delai) para('Délai : ' + x.delai, { gras: true, taille: 9.8, saut: 0.8 });
    if (dates[i]) para(dates[i], { taille: 9.8, saut: 0.8 });
    if (x.attention) para('Attention : ' + x.attention, { ital: true, taille: 9.5, saut: 0.8 });
    para('Base légale : ' + x.bases.join(' ; '), { taille: 8.8, saut: 4 });
  });
  if (p.note) para(p.note, { ital: true, taille: 9.5 });
  pied('VÉRIF-FISC RDC. Aide-mémoire : le texte de loi en vigueur à la date des faits prévaut.');
  return doc.output('blob');
}
