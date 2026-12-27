// Dessins animés du décor : carte des 26 provinces en relief et barre d'onglets lumineuse (canvas, sans bibliothèque).
import { CARTE } from './carte';
import { CHEFS_LIEUX } from '../../knowledge/villes';
import type { PointVille } from '../../state/synthese';

type Pt = [number, number];
export type Theme = 'tableau' | 'jour' | 'nuit';
export interface CouleursCarte { f: string[]; gr: string; om: string; so: string; co: string[]; d: number[]; l: number[]; tr: string; ar: string; v: string }
export interface CouleursBarre { a: string; b: string; on: string; fi: string; co: string; lu: string; li: number; pt: string }

const SOMBRE: CouleursCarte = { f: ['#0d2a6e', '#0a1c45', '#071433'], gr: 'rgba(120,170,255,.10)', om: 'rgba(0,149,201,.75)', so: '#061230', co: ['#0a2f74', '#0c3a8c', '#1049a4', '#1558b8'], d: [23, 84, 178], l: [23, 172, 226], tr: '190,225,255', ar: '255,242,75', v: '10,28,69' };
const CLAIR: CouleursCarte = { f: ['#ffffff', '#eaf2fd', '#dce9fa'], gr: 'rgba(23,72,153,.09)', om: 'rgba(23,72,153,.35)', so: '#b9cdea', co: ['#0d3273', '#103c88', '#13459a', '#1650ac'], d: [29, 95, 196], l: [0, 168, 226], tr: '225,240,255', ar: '255,214,30', v: '244,248,254' };
export const CARTES: Record<Theme, CouleursCarte> = { tableau: SOMBRE, nuit: SOMBRE, jour: CLAIR };
const B_SOMBRE: CouleursBarre = { a: '#0e2659', b: '#081838', on: 'rgba(90,170,235,.5)', fi: '#0fb0ea', co: '#e8fbff', lu: '20,170,235', li: 0.62, pt: '255,242,75' };
const B_CLAIR: CouleursBarre = { a: '#ffffff', b: '#ffffff', on: 'rgba(23,72,153,.45)', fi: '#0095c9', co: '#e3f7ff', lu: '0,149,201', li: 0.34, pt: '240,178,0' };
export const BARRES: Record<Theme, CouleursBarre> = { tableau: B_SOMBRE, nuit: B_SOMBRE, jour: B_CLAIR };

const borne = (v: number) => Math.max(0, Math.min(1, v));
export const doux = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
function cadre(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}

const PROVINCES = CARTE.map(([nom, r], i) => ({ nom, r: r as Pt[], my: r.reduce((s, q) => s + q[1] / r.length, 0), i })).sort((a, b) => b.my - a.my);
const lieu = (v: string): Pt => { const l = CHEFS_LIEUX.find((c) => c.ville === v)!; return [l.lon, l.lat]; };
const KIN = lieu('Kinshasa');
const RELAIS = ['Matadi', 'Mbandaka', 'Kisangani', 'Goma', 'Kananga', 'Lubumbashi'].map(lieu);

export interface EtatCarte {
  /** Largeur et hauteur du canvas, en pixels CSS. */ W: number; H: number;
  /** Zone utile de la carte, sous le texte : haut et bas. */ haut: number; bas: number;
  /** 0 : carte centrée sous le texte ; 1 : petite carte à droite du titre. */ cote: number;
  t: number; penche: number; /** Fond seul, sans la carte. */ nu?: boolean;
  /** Villes à étiqueter (tableau de bord) et leur apparition, de 0 à 1. */ villes: PointVille[]; va: number;
}

export function dessinerCarte(cv: HTMLCanvasElement, C: CouleursCarte, s: EtatCarte) {
  const x = cv.getContext('2d'); if (!x) return;
  const { W, H, t: T, cote: f } = s, k = cv.width / W;
  x.setTransform(k, 0, 0, k, 0, 0); x.globalAlpha = 1;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.f[0]); g.addColorStop(0.5, C.f[1]); g.addColorStop(1, C.f[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Sol quadrillé en perspective.
  x.strokeStyle = C.gr; x.lineWidth = 1; x.beginPath();
  const n = Math.ceil(W / 74) + 2;
  for (let i = -n; i <= n; i++) { x.moveTo(W / 2 + i * 34, 0); x.lineTo(W / 2 + i * 74, H); }
  for (let j = 0; j < 9; j++) { const y = ((j + T * 0.18) % 9) / 9; x.moveTo(0, y * y * H); x.lineTo(W, y * y * H); }
  x.stroke();
  if (s.nu) return;
  const L = (a: number, b: number) => a + (b - a) * f;
  const zone = Math.max(40, s.bas - s.haut);
  const eC = Math.min((W * 0.86) / 19.4, zone / 18.6, 26), eD = Math.min(W * 0.4, 190, (s.bas - 28) * 1.05) / 19.4;
  const E = L(eC, eD), ox = L(W * 0.5, W - (W > 700 ? 170 : 10) - 9.7 * eD), oy = L(s.haut + zone * 0.445, s.bas * 0.55) + 2, ya = Math.sin(T * 0.35) * 0.16 + s.penche * 0.3, ti = 0.8;
  const P = (a: number, b: number, z = 0): Pt => {
    const X = a - 21.75, Y = -(b + 4.05), u = X * Math.cos(ya) - Y * Math.sin(ya) * 0.55, v = X * Math.sin(ya) * 0.55 + Y * Math.cos(ya), pe = 1 + v * 0.012;
    return [ox + u * E * pe, oy + v * E * ti * pe - z];
  };
  const tracer = (r: Pt[], z: number) => { x.beginPath(); r.forEach((q, i) => { const c = P(q[0], q[1], z); if (i) x.lineTo(c[0], c[1]); else x.moveTo(c[0], c[1]); }); x.closePath(); };
  const on = PROVINCES.map((p, i) => { const c = (T * 1.25 - i * 0.42) % 11, a = c > 0 && c < 2.4 ? Math.sin((c / 2.4) * Math.PI) : 0, en = borne(T * 1.6 - i * 0.055); return { p, a, en, z: (4 + a * 9) * en - (1 - en) * 50 }; });
  x.save(); x.shadowColor = C.om; x.shadowBlur = 22 * k; x.fillStyle = C.so; for (const o of on) { x.globalAlpha = o.en; tracer(o.p.r, -9); x.fill(); } x.restore();
  for (let l = 0; l < 4; l++) for (const o of on) { x.globalAlpha = o.en; x.fillStyle = C.co[l]; tracer(o.p.r, o.z - 9 + l * 2.4); x.fill(); }
  for (const o of on) {
    x.globalAlpha = o.en; tracer(o.p.r, o.z);
    x.fillStyle = `rgb(${C.d.map((v, j) => Math.round(v + (C.l[j] - v) * o.a)).join()})`; x.fill();
    x.strokeStyle = `rgba(${C.tr},${0.42 + 0.5 * o.a})`; x.lineWidth = 0.9; x.stroke();
  }
  // Lumières qui partent de Kinshasa.
  const K = P(KIN[0], KIN[1], 9); x.globalAlpha = borne(T - 1.6); x.lineCap = 'round';
  RELAIS.forEach((r, i) => {
    const B = P(r[0], r[1], 9), mx = (K[0] + B[0]) / 2, my = (K[1] + B[1]) / 2 - Math.hypot(B[0] - K[0], B[1] - K[1]) * 0.34 - 10;
    const q = (z: number): Pt => [(1 - z) ** 2 * K[0] + 2 * z * (1 - z) * mx + z * z * B[0], (1 - z) ** 2 * K[1] + 2 * z * (1 - z) * my + z * z * B[1]];
    x.strokeStyle = `rgba(${C.ar},.34)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(K[0], K[1]); x.quadraticCurveTo(mx, my, B[0], B[1]); x.stroke();
    const c = (T * 0.42 + i * 0.21) % 1.25; x.strokeStyle = `rgb(${C.ar})`; x.lineWidth = 2.6; x.beginPath();
    for (let j = 0; j <= 8; j++) { const v = q(borne(c - 0.2 + j * 0.025)); if (j) x.lineTo(v[0], v[1]); else x.moveTo(v[0], v[1]); } x.stroke();
    if (c > 1) { const z = (c - 1) * 4; x.strokeStyle = `rgba(${C.ar},${1 - z})`; x.lineWidth = 1.6; x.beginPath(); x.ellipse(B[0], B[1], 3 + z * 15, (3 + z * 15) * ti, 0, 0, 7); x.stroke(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(B[0], B[1], 2.7, 0, 7); x.fill();
  });
  const b = (T * 0.7) % 1; x.strokeStyle = `rgba(${C.ar},${1 - b})`; x.lineWidth = 2; x.beginPath(); x.ellipse(K[0], K[1], 5 + b * 20, (5 + b * 20) * ti, 0, 0, 7); x.stroke();
  x.fillStyle = `rgb(${C.ar})`; x.beginPath(); x.arc(K[0], K[1], 4.6, 0, 7); x.fill(); x.globalAlpha = 1;
  // Voiles sous les textes.
  if (f > 0.02) { const l = Math.min(W * 0.62, W - 200), v = x.createLinearGradient(0, 0, l, 0); v.addColorStop(0, `rgba(${C.v},${0.95 * f})`); v.addColorStop(0.55, `rgba(${C.v},${0.8 * f})`); v.addColorStop(1, `rgba(${C.v},0)`); x.fillStyle = v; x.fillRect(0, 0, l, H); }
  const v = x.createLinearGradient(0, 0, 0, 130); v.addColorStop(0, `rgba(${C.v},.8)`); v.addColorStop(1, `rgba(${C.v},0)`); x.fillStyle = v; x.fillRect(0, 0, W, 130);
  if (s.va > 0.05 && f < 0.5) etiquettes(x, s, P, E);
}

/** Nombre de dossiers par ville : étiquettes sans chevauchement ; les villes qui n'ont pas la place gardent leur point lumineux. */
function etiquettes(x: CanvasRenderingContext2D, s: EtatCarte, P: (a: number, b: number, z?: number) => Pt, E: number) {
  x.font = "700 13px 'Cooper Hewitt', Arial, sans-serif"; x.textBaseline = 'middle';
  const poses: number[][] = [], libre = (r: number[]) => r[1] > s.haut - 12 && r[1] + r[3] < s.bas + 6 && poses.every((q) => r[0] > q[0] + q[2] + 4 || r[0] + r[2] + 4 < q[0] || r[1] > q[1] + q[3] + 4 || r[1] + r[3] + 4 < q[1]);
  s.villes.forEach((v, i) => {
    const q = P(v.lon, v.lat, 9), a = borne(s.va * 2 - i * 0.18);
    x.globalAlpha = a; x.fillStyle = '#fff24b'; x.beginPath(); x.arc(q[0], q[1], 4.2, 0, 7); x.fill();
    const d = `${v.n} dossier${v.n > 1 ? 's' : ''}`, n = v.ville + '  ', w = x.measureText(n + d).width + 20, h = 26;
    // Position fixe (calculée sans le balancement) : l'étiquette ne saute pas d'une place à l'autre.
    const ex = s.W * 0.5 + (v.lon - 21.75) * E, ey = q[1];
    const place = ([[-0.15, -40], [-0.85, -40], [-0.15, 16], [-0.85, 16], [-0.5, -68], [-0.5, 42]] as Pt[]).map(([u, dy]) => [Math.max(8, Math.min(s.W - w - 8, ex + u * w)), ey + dy, w, h]).find(libre);
    if (!place) return;
    poses.push(place);
    const [X, Y] = place, bas = Y < q[1];
    x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(Math.max(X + 8, Math.min(X + w - 8, q[0])), bas ? Y + h : Y); x.stroke();
    x.fillStyle = '#fff'; cadre(x, X, Y, w, h, 8); x.fill(); x.fillStyle = '#13203a'; x.fillText(n, X + 10, Y + h / 2 + 1); x.fillStyle = '#174899'; x.fillText(d, X + 10 + x.measureText(n).width, Y + h / 2 + 1);
  });
  x.globalAlpha = 1;
}

export interface EtatBarre { W: number; H: number; de: number; vers: number; p: number; t: number }
/** Barre d'onglets : la ligne ondule, la lumière court de l'onglet quitté à l'onglet choisi. */
export function dessinerBarre(cv: HTMLCanvasElement, C: CouleursBarre, s: EtatBarre) {
  const x = cv.getContext('2d'); if (!x) return;
  const { W, H, p, t } = s, k = cv.width / W, pas = (W - 8) / 6, c = (i: number) => 4 + (i + 0.5) * pas, a = c(s.de), b = c(s.vers), fixe = s.de === s.vers || p >= 1;
  x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.shadowColor = 'transparent';
  const Y = (u: number) => 19 + 3.6 * Math.sin(u * 0.034 + t * 1.1) + 2.2 * Math.sin(u * 0.071 - t * 0.8);
  const g = x.createLinearGradient(0, 16, 0, H); g.addColorStop(0, C.a); g.addColorStop(1, C.b); x.fillStyle = g;
  x.beginPath(); x.moveTo(0, H); x.lineTo(0, Y(0)); for (let u = 0; u <= W + 5; u += 5) x.lineTo(u, Y(u)); x.lineTo(W, H); x.fill();
  const ligne = (d: number, f: number, w: number, co: string) => { x.strokeStyle = co; x.lineWidth = w; x.beginPath(); for (let u = d; u <= f + 0.1; u += 3) if (u === d) x.moveTo(u, Y(u)); else x.lineTo(u, Y(u)); x.stroke(); };
  x.lineCap = 'round'; ligne(0, W, 1.6, C.on);
  const e = doux(borne(p / 0.7)), q0 = doux(borne((p - 0.22) / 0.7)), tete = a + (b - a) * e, q = a + (b - a) * q0;
  x.shadowColor = C.fi; x.shadowBlur = 14 * k; ligne(Math.min(tete, q) - 17, Math.max(tete, q) + 17, 5, C.fi);
  x.shadowBlur = 5 * k; ligne(Math.min(tete, q) - 15, Math.max(tete, q) + 15, 2, C.co); x.shadowColor = 'transparent';
  const lu = fixe ? 1 : borne((p - 0.45) / 0.4), R = x.createRadialGradient(b, 22, 2, b, 32, 46);
  R.addColorStop(0, `rgba(${C.lu},${C.li * lu})`); R.addColorStop(1, `rgba(${C.lu},0)`); x.fillStyle = R;
  x.beginPath(); x.moveTo(b - 17, 21); x.lineTo(b + 17, 21); x.lineTo(b + 36, H); x.lineTo(b - 36, H); x.fill();
  for (let i = 0; i < 7; i++) { const z = (t * 0.55 + i / 7) % 1; x.fillStyle = `rgba(${C.pt},${lu * (1 - z) * 0.9})`; x.beginPath(); x.arc(b + Math.sin(i * 2.4 + t) * (9 + z * 13), 26 + z * 52, 1.5, 0, 7); x.fill(); }
  if (p < 0.75 && s.de !== s.vers) { x.fillStyle = x.shadowColor = `rgb(${C.pt})`; x.shadowBlur = 16 * k; x.beginPath(); x.arc(tete, Y(tete), 5, 0, 7); x.fill(); x.shadowColor = 'transparent'; }
}
