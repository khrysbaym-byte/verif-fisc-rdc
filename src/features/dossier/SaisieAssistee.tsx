import { useEffect, useRef, useState } from 'react';
import type { Valeurs } from '../../engine/controle';
import { periodeLisible } from '../../engine/copilote';
import { francs as enFrancs } from '../../engine/ecarts';
import { aideCase, AUTRES, CASES, NOMS, PRINCIPALES, remplacements, verifierTVA, type CaseTVA, type SaisieTVA } from '../../engine/saisieTVA';
import { PDF_POSSIBLE } from '../../state/lireDocument';
import { confirmer } from '../../ui/dialogue';
import { Alerte, ChampNombre, ChoixFichier } from '../../ui/kit';
import { ouvrirPdf, type Pdf } from '../biblio/Visionneuse';

/** Espaces insécables : un montant n'est jamais coupé en fin de ligne. */
const francs = (v: number) => enFrancs(v).replace(/\s/g, '\u00a0'), lie = (t: string) => t.replace(/ ([:;?!])/g, '\u00a0$1');
const MAX = 30 * 1024 * 1024, PIXELS = 12e6;
const ACCEPTE = 'image/*' + (PDF_POSSIBLE ? ',.pdf,application/pdf' : '');
const estPdf = async (f: File) => new TextDecoder('latin1').decode(await f.slice(0, 1024).arrayBuffer()).includes('%PDF-');

/** Déclaration affichée pendant la saisie. Gardée en mémoire seulement : ni enregistrée, ni envoyée. */
function Document({ f, zoom, setZoom }: { f: File; zoom: number; setZoom: (z: number) => void }) {
  const [err, setErr] = useState(''), [pret, setPret] = useState(false), [page, setPage] = useState(1), [pages, setPages] = useState(1), [tour, setTour] = useState(0);
  const [source, setSource] = useState<Pdf | HTMLImageElement | null>(null);
  const toile = useRef<HTMLCanvasElement>(null), cadre = useRef<HTMLDivElement>(null), milieu = useRef({ x: 0.8, y: 0 });
  useEffect(() => {
    let fini = false, url = '', pdf: Pdf | null = null; const c = toile.current;
    void (async () => {
      try {
        if (f.size > MAX) throw new Error('Ce fichier dépasse 30 Mo.');
        if (await estPdf(f)) {
          if (!PDF_POSSIBLE) throw new Error('Cette version en un seul fichier ne lit pas les PDF. Prenez une photo de la déclaration.');
          pdf = await ouvrirPdf(new Uint8Array(await f.arrayBuffer())).catch((e) => { throw new Error((e as Error)?.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : 'Ce PDF ne peut pas être affiché.'); });
          if (fini) { void pdf.loadingTask.destroy(); return; }
          setPages(pdf.numPages); setSource(pdf); return;
        }
        url = URL.createObjectURL(f); const i = new Image(); i.src = url;
        await i.decode().catch(() => { throw new Error(/hei[cf]/i.test(f.type + f.name) ? 'Cet appareil n’affiche pas les photos HEIC de l’iPhone. Utilisez une photo JPEG ou un PDF.' : 'Ce fichier ne s’affiche pas. Choisissez une photo (JPEG, PNG) ou un PDF.'); });
        if (!fini) setSource(i);
      } catch (e) { if (!fini) setErr((e as Error).message); }
    })();
    return () => { fini = true; if (url) URL.revokeObjectURL(url); void pdf?.loadingTask.destroy(); if (c) c.width = c.height = 0; };
  }, [f]);
  useEffect(() => {
    if (!source) return;
    let fini = false, tache: { cancel: () => void } | null = null;
    void (async () => {
      const c = document.createElement('canvas'), g = c.getContext('2d')!;
      try {
        if (source instanceof HTMLImageElement) {
          const l = source.naturalWidth || 1, h = source.naturalHeight || 1, e = Math.min(1, Math.sqrt(PIXELS / (l * h))), couche = tour % 2 === 1;
          c.width = Math.round((couche ? h : l) * e); c.height = Math.round((couche ? l : h) * e);
          g.translate(c.width / 2, c.height / 2); g.rotate((tour * Math.PI) / 2); g.drawImage(source, (-l * e) / 2, (-h * e) / 2, l * e, h * e);
        } else {
          const p = await source.getPage(page); if (fini) return;
          const rotation = (p.rotate + tour * 90) % 360, nat = p.getViewport({ scale: 1, rotation }), vp = p.getViewport({ scale: Math.min(2200 / nat.width, Math.sqrt(PIXELS / (nat.width * nat.height))), rotation });
          c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          const r = p.render({ canvas: c, canvasContext: g, viewport: vp }); tache = r; await r.promise; p.cleanup();
        }
        const t = toile.current; if (fini || !t) return;
        t.width = c.width; t.height = c.height; t.getContext('2d')!.drawImage(c, 0, 0); setPret(true);
      } catch (e) { if (!fini && (e as Error)?.name !== 'RenderingCancelledException') setErr('Cette page ne peut pas être affichée.'); } finally { c.width = c.height = 0; }
    })();
    return () => { fini = true; tache?.cancel(); };
  }, [source, page, tour]);
  // Le zoom garde au centre l'endroit regardé.
  useEffect(() => { const c = cadre.current; if (c) { c.scrollLeft = milieu.current.x * c.scrollWidth - c.clientWidth / 2; c.scrollTop = milieu.current.y * c.scrollHeight - c.clientHeight / 2; } }, [zoom, pret]);
  const noter = () => { const c = cadre.current!; milieu.current = { x: (c.scrollLeft + c.clientWidth / 2) / c.scrollWidth, y: (c.scrollTop + c.clientHeight / 2) / c.scrollHeight }; };
  if (err) return <Alerte niveau="erreur">{err}</Alerte>;
  return (
    <div className="sa-p">
      <div className="sa-v" ref={cadre} onScroll={noter} tabIndex={0} aria-label="Déclaration, à faire glisser"><canvas ref={toile} role="img" aria-label={`Déclaration, page ${page}`} style={{ width: `${zoom * 100}%` }} /></div>
      {!pret && <p className="sa-w" role="status">Ouverture du document…</p>}
      <div className="sa-z">
        <button type="button" aria-label="Réduire" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))}>−</button>
        <button type="button" aria-label="Agrandir" disabled={zoom >= 4} onClick={() => setZoom(Math.min(4, zoom + 0.5))}>+</button>
        <button type="button" aria-label="Tourner" onClick={() => setTour((tour + 1) % 4)}>⟳</button>
        {pages > 1 && <><button type="button" aria-label="Page précédente" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button><span>{page} / {pages}</span><button type="button" aria-label="Page suivante" disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button></>}
      </div>
    </div>
  );
}

type Etape = 'document' | CaseTVA | 'question' | 'autres' | 'calcul' | 'remplacer';
export function SaisieAssistee({ periode, avant, onFin, onQuitter }: { periode: string; avant: Valeurs; onFin: (s: SaisieTVA) => void; onQuitter: () => void }) {
  const [f, setF] = useState<File | null>(null), [zoom, setZoom] = useState(1), [etape, setEtape] = useState<Etape>('document');
  const [s, setS] = useState<SaisieTVA>({}), [vues, setVues] = useState(false), [retour, setRetour] = useState(false);
  const panneau = useRef<HTMLDivElement>(null), haut = useRef<HTMLElement>(null);
  const i = PRINCIPALES.indexOf(etape as CaseTVA), poser = (k: CaseTVA, v?: number) => setS((x) => ({ ...x, [k]: v }));
  useEffect(() => { haut.current?.scrollIntoView({ block: 'start' }); if (i >= 0) panneau.current?.querySelector('input')?.focus({ preventScroll: true }); }, [etape, i, f]);
  const suite = () => { if (retour) { setRetour(false); setEtape('calcul'); } else setEtape(PRINCIPALES[i + 1] ?? (vues ? 'autres' : 'question')); };
  const quitter = async () => { if (CASES.every((k) => s[k] === undefined) || await confirmer('Quitter sans enregistrer les montants saisis ?', 'Quitter')) onQuitter(); };
  const corriger = (k: CaseTVA) => { if (PRINCIPALES.includes(k)) { setRetour(true); setEtape(k); } else setEtape('autres'); };
  const v = verifierTVA(s), change = remplacements(avant, s), finir = () => onFin(Object.fromEntries(CASES.map((k) => [k, s[k]])) as SaisieTVA);
  const enregistrer = () => (change.length ? setEtape('remplacer') : finir());
  const m = (x?: number) => (x === undefined ? 'vide' : francs(x));
  const signe = (x: number) => (x > 0 ? '+' : '−');

  const choix = <label className={'btn' + (f ? '' : ' primary')}>{f ? 'Changer de photo ou de PDF' : PDF_POSSIBLE ? '📎 Choisir une photo ou un PDF' : '📎 Choisir une photo'}<ChoixFichier accept={ACCEPTE} onFichiers={([x]) => { setF(x); setZoom(1); }} /></label>;
  const barre = <div className="sa-b" aria-hidden="true">{PRINCIPALES.map((k, n) => <i key={k} className={i < 0 || n <= i ? 'f' : ''} />)}</div>;
  let corps;
  if (etape === 'document') corps = <>
    <h2>TVA, {periodeLisible(periode)}</h2><p className="n">Gardez la déclaration sous les yeux pendant la saisie. C’est vous qui lisez, l’application vous guide : cela marche aussi avec l’écriture à la main.</p>
    <div className="cp-b">{f && <button type="button" className="btn primary" onClick={() => { setZoom(2); setEtape('b9'); }}>Commencer la saisie</button>}{choix}</div>
    <p className="n">Le document n’est ni envoyé ni enregistré. Il est effacé de la mémoire à la fin.</p>
  </>;
  else if (i >= 0) {
    const k = etape as CaseTVA;
    corps = <form key={k} onSubmit={(e) => { e.preventDefault(); if (s[k] !== undefined) suite(); }}>
      {barre}<h2>{i + 1} sur 3 : {NOMS[k]}</h2><p className="n">{lie(aideCase(k))}</p>
      <ChampNombre label={NOMS[k]} value={s[k]} onChange={(x) => poser(k, x)} />
      <div className="cp-b"><button className="btn primary" disabled={s[k] === undefined}>Suivant</button><button type="button" className="btn" onClick={() => { poser(k); suite(); }}>Cette ligne est vide</button></div>
    </form>;
  } else if (etape === 'question') corps = <>
    {barre}<h2>D’autres lignes sont-elles remplies ?</h2><p className="n">Elles comptent dans le calcul de la TVA à verser.</p>
    <ul className="sa-l">{AUTRES.map((k) => <li key={k}><span>{NOMS[k]}<small>{lie(aideCase(k))}</small></span></li>)}</ul>
    <div className="cp-b"><button type="button" className="btn primary" onClick={() => { setS((x) => Object.fromEntries(PRINCIPALES.map((k) => [k, x[k]]))); setEtape('calcul'); }}>Non, aucune</button><button type="button" className="btn" onClick={() => { setVues(true); setEtape('autres'); }}>Oui, les saisir</button></div>
  </>;
  else if (etape === 'autres') corps = <form onSubmit={(e) => { e.preventDefault(); setEtape('calcul'); }}>
    <h2>Autres lignes</h2><p className="n">Laissez vide une ligne qui n’est pas remplie.</p>
    {AUTRES.map((k) => <div key={k} className="sa-c"><b>{NOMS[k]}</b><p className="n">{lie(aideCase(k))}</p><ChampNombre label={NOMS[k]} value={s[k]} onChange={(x) => poser(k, x)} /></div>)}
    <div className="cp-b"><button className="btn primary">Vérifier le calcul</button></div>
  </form>;
  else if (etape === 'remplacer') corps = <>
    <h2>Remplacer les montants du dossier ?</h2><p className="n">Des montants différents sont déjà saisis pour {periodeLisible(periode)}.</p>
    <ul className="sa-l">{change.map((x) => <li key={x.k}><span>{NOMS[x.k]}<small>Dans le dossier : {m(x.avant)}</small></span><b>{m(x.apres)}</b></li>)}</ul>
    <div className="cp-b"><button type="button" className="btn primary" onClick={finir}>Remplacer</button><button type="button" className="btn" onClick={() => setEtape('calcul')}>Revenir</button></div>
  </>;
  else {
    const ecart = v.etat === 'ecart', lignes = CASES.filter((k) => PRINCIPALES.includes(k) || s[k] !== undefined);
    const formule = v.calcul.map((x, n) => (n || x.signe < 0 ? `${signe(x.signe)} ` : '') + francs(x.v)).join(' ') + ` = ${v.solde < 0 ? '−' : ''}${francs(Math.abs(v.solde))}`;
    corps = <>
      <h2>{v.etat === 'vide' ? 'Aucun montant saisi' : ecart ? 'Le calcul ne tombe pas juste' : v.etat === 'credit' ? 'Déclaration en crédit de TVA' : 'Le calcul est juste'}</h2>
      {v.etat !== 'vide' && <p className={ecart ? 'sa-a' : 'sa-a ok'}>{formule}.{' '}
        {ecart ? (v.solde < 0 ? `C’est un crédit, mais ${m(s.declare)} est saisi à verser.` : `Mais la TVA à verser saisie est ${s.declare === undefined ? 'vide' : `de ${m(s.declare)}`}. Écart : ${francs(v.ecart)}\u00a0FC.`)
          : v.etat === 'credit' ? `Crédit de ${francs(v.credit)}\u00a0FC, rien à verser.` : 'Ce résultat correspond à la TVA à verser.'}</p>}
      {v.tropDemande && <p className="sa-a">Le remboursement demandé ({m(s.i24)}) dépasse le crédit calculé ({francs(v.credit)}).</p>}
      <ul className="sa-l">{lignes.map((k) => <li key={k} className={ecart ? 'o' : ''}><span>{NOMS[k]}</span><button type="button" aria-label={`Corriger : ${NOMS[k]}`} onClick={() => corriger(k)}>{m(s[k])}</button></li>)}</ul>
      <p className="n">{ecart ? 'Un montant est à revoir, ou une autre ligne est remplie. Touchez un montant pour le comparer avec le document. Si la déclaration contient elle-même l’erreur, gardez les chiffres déclarés.' : 'Touchez un montant pour le corriger.'}</p>
      <div className="cp-b">
        {v.etat !== 'vide' && <button type="button" className={'btn' + (ecart ? '' : ' primary')} onClick={enregistrer}>{ecart ? 'C’est bien ce qui est déclaré : enregistrer' : 'Enregistrer dans le dossier'}</button>}
        <button type="button" className={'btn' + (ecart || v.etat === 'vide' ? ' primary' : '')} onClick={() => { setVues(true); setEtape('autres'); }}>Voir les autres lignes</button>
      </div>
    </>;
  }
  return (
    <section className="cp sa" ref={haut} aria-label="Saisie assistée">
      <div className={f ? 'sa-d' : ''}>{f && <Document key={f.name + f.size + f.lastModified} f={f} zoom={zoom} setZoom={setZoom} />}<div ref={panneau}>{corps}</div></div>
      <button type="button" className="cp-m" onClick={() => void quitter()}>Quitter la saisie assistée</button>
    </section>
  );
}
