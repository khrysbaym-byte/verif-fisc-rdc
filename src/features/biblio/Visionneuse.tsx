import { useEffect, useRef, useState } from 'react';
import { fichierDe, octetsDe, texteBureau, type MonDoc } from '../../state/biblio';
import { norm } from '../../knowledge/recherche';
import { Alerte } from '../../ui/kit';
import { PDF_POSSIBLE } from '../../state/lireDocument';

export type Pdf = { numPages: number; getPage: (n: number) => Promise<any>; loadingTask: { destroy: () => Promise<void> } };
export async function ouvrirPdf(u: Uint8Array): Promise<Pdf> {
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs');
  const pdf = await import('pdfjs-dist/legacy/build/pdf.min.mjs');
  // Aucun script du document n'est exécuté ; les images de scanner (JBIG2, JPEG 2000) se lisent avec les décodeurs livrés avec l'application.
  return pdf.getDocument({ data: u, useSystemFonts: true, enableXfa: false, useWasm: false, wasmUrl: new URL('pdf-decodeurs/', document.baseURI).href, verbosity: 0, stopAtErrors: false }).promise;
}

export function Visionneuse({ d }: { d: MonDoc }) {
  if (d.genre === 'pdf') return PDF_POSSIBLE ? <LecteurPdf d={d} /> : <Alerte niveau="info">Cette version en un seul fichier ne lit pas les PDF. Téléchargez le document pour l’ouvrir.</Alerte>;
  return <Autre d={d} />;
}
function Autre({ d }: { d: MonDoc }) {
  const [url, setUrl] = useState('');
  const [pages, setPages] = useState<string[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let u = '', fini = false;
    void (async () => {
      try {
        if (d.genre === 'image') { const b = await fichierDe(d); if (fini) return; if (!b) throw 0; u = URL.createObjectURL(b); setUrl(u); return; }
        const o = await octetsDe(d); if (fini) return; if (!o) throw 0;
        setPages(d.genre === 'texte' ? [new TextDecoder().decode(o)] : d.genre === 'xlsx' ? [] : texteBureau(o, d.genre));
      } catch { if (!fini) setErr('Ce document ne peut pas être affiché.'); }
    })();
    return () => { fini = true; if (u) URL.revokeObjectURL(u); };
  }, [d]);
  if (err) return <Alerte niveau="erreur">{err}</Alerte>;
  if (d.genre === 'image') return url ? <div className="visio"><img src={url} alt={d.titre} /></div> : <p className="muted">Ouverture…</p>;
  if (!pages) return <p className="muted">Ouverture…</p>;
  if (!pages.length) return <Alerte niveau="info">Un classeur Excel ne s’affiche pas ici. Téléchargez-le pour l’ouvrir.</Alerte>;
  return <>{d.genre !== 'texte' && <p className="tiny muted">Texte du document, sans les images ni la mise en page. Téléchargez-le pour le voir en entier.</p>}{pages.map((p, i) => <div key={i} className="lecteur" style={{ marginBottom: 10 }}>{pages.length > 1 && <p className="tit">{i + 1}</p>}{p.split('\n').map((l, j) => <p key={j}>{l}</p>)}</div>)}</>;
}

function LecteurPdf({ d }: { d: MonDoc }) {
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [err, setErr] = useState('');
  const [mot, setMot] = useState('');
  const [res, setRes] = useState<{ p: number; t: string }[] | null>(null);
  const [etat, setEtat] = useState('');
  const toile = useRef<HTMLCanvasElement>(null), cadre = useRef<HTMLDivElement>(null), textes = useRef<string[]>([]), vivant = useRef(true);
  useEffect(() => {
    vivant.current = true; let p: Pdf | null = null;
    void (async () => {
      try {
        const o = await octetsDe(d); if (!o) throw new Error('absent');
        p = await ouvrirPdf(o); if (!vivant.current) { void p.loadingTask.destroy(); return; }
        setPdf(p);
      } catch (e) { if (vivant.current) setErr((e as Error)?.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe. Enregistrez-en une copie sans mot de passe.' : 'Ce PDF ne peut pas être affiché ici. Téléchargez-le pour l’ouvrir.'); }
    })();
    return () => { vivant.current = false; void p?.loadingTask.destroy(); };
  }, [d]);
  useEffect(() => {
    if (!pdf || !toile.current || !cadre.current) return;
    let tache: { cancel: () => void; promise: Promise<void> } | null = null, fini = false;
    void (async () => {
      try {
        const pg = await pdf.getPage(page); if (fini) return;
        const nat = pg.getViewport({ scale: 1 }), large = cadre.current!.clientWidth * zoom, dpr = Math.min(2, window.devicePixelRatio || 1);
        // Une image trop grande échoue sur iPhone : 12 millions de points au plus.
        const e = Math.min((large * dpr) / nat.width, Math.sqrt(12e6 / (nat.width * nat.height))), vp = pg.getViewport({ scale: e }), c = document.createElement('canvas');
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        tache = pg.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }); await tache!.promise; if (fini || !toile.current) return;
        const t = toile.current; t.width = c.width; t.height = c.height; t.style.width = Math.round(large) + 'px'; t.getContext('2d')!.drawImage(c, 0, 0); t.dataset.page = String(page);
        c.width = 0; pg.cleanup();
      } catch (e) { if (!fini && (e as Error)?.name !== 'RenderingCancelledException') setErr('Cette page ne peut pas être affichée.'); }
    })();
    return () => { fini = true; tache?.cancel(); };
  }, [pdf, page, zoom]);
  if (err) return <Alerte niveau="erreur">{err}</Alerte>;
  if (!pdf) return <p className="muted" role="status">Ouverture du document…</p>;
  const n = pdf.numPages, aller = (x: number) => { setPage(Math.min(n, Math.max(1, x || 1))); cadre.current?.scrollTo(0, 0); cadre.current?.scrollIntoView({ block: 'start' }); };
  const chercher = async () => {
    const q = norm(mot.trim()); if (!q) { setRes(null); return; }
    const l: { p: number; t: string }[] = [];
    for (let i = 1; i <= n; i++) {
      if (textes.current[i] === undefined) { if (i % 10 === 1) setEtat(`Lecture de la page ${i} sur ${n}…`); const pg = await pdf.getPage(i); textes.current[i] = (await pg.getTextContent()).items.map((x: { str?: string; hasEOL?: boolean }) => (x.str ?? '') + (x.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' '); if (!vivant.current) return; }
      const t = textes.current[i], o = norm(t).indexOf(q);
      if (o >= 0 && l.length < 100) l.push({ p: i, t: (o > 50 ? '…' : '') + t.slice(Math.max(0, o - 50), o + 110) + '…' });
    }
    setEtat(''); setRes(l);
  };
  const scanne = res && !res.length && textes.current.join('').trim().length < 40 * Math.min(n, 5);
  return (
    <div className="pdfv">
      <form className="row gap" style={{ margin: '8px 0' }} onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); void chercher(); }}>
        <input className="search" enterKeyHint="search" placeholder="Chercher dans ce document" value={mot} onChange={(e) => setMot(e.target.value)} /><button className="btn primary">OK</button>
      </form>
      {etat && <p className="tiny muted" role="status">{etat}</p>}
      {scanne ? <Alerte niveau="info">Ce document est une image scannée : la recherche de mots n’y est pas possible.</Alerte> : res && !res.length ? <Alerte niveau="info">Aucune page ne contient « {mot} ».</Alerte> : null}
      {!!res?.length && <div className="som">{res.map((r) => <button key={r.p} type="button" onClick={() => { setRes(null); aller(r.p); }}><span>{r.t}</span><small>p. {r.p}</small></button>)}</div>}
      <div className="visio" ref={cadre}><canvas ref={toile} aria-label={`${d.titre}, page ${page}`} role="img" /></div>
      <div className="pager">
        <button type="button" className="btn" aria-label="Page précédente" disabled={page <= 1} onClick={() => aller(page - 1)}>←</button>
        <label className="row gap" style={{ alignItems: 'center' }}><input key={page} aria-label="Numéro de page" inputMode="numeric" defaultValue={page} onKeyDown={(e) => e.key === 'Enter' && aller(Number(e.currentTarget.value))} onBlur={(e) => Number(e.target.value) !== page && aller(Number(e.target.value))} /><span className="tiny">/ {n}</span></label>
        <button type="button" className="btn" aria-label="Réduire" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))}>−</button><button type="button" className="btn" aria-label="Agrandir" disabled={zoom >= 3} onClick={() => setZoom(Math.min(3, zoom + 0.5))}>+</button>
        <button type="button" className="btn" aria-label="Page suivante" disabled={page >= n} onClick={() => aller(page + 1)}>→</button>
      </div>
    </div>
  );
}
