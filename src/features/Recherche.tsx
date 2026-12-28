import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { DOCS } from '../knowledge/sources';
import type { Matiere } from '../knowledge/quiz/types';
import { MATIERES } from '../knowledge/quiz/types';
import { chargerPlein, chercher, chercherProches, citer, cleArt, corrigerFautes, entreesDeBase, evolution, indexer, lireReference, matiereDe, norm, passage, PLEINS, suggerer, surligner, type Entree, type Genre, type IdPlein, type Index, type Plein } from '../knowledge/recherche';
import { ecrire, lire } from '../storage/db';
import { Alerte, Tabs } from '../ui/kit';
import { docDeBase } from '../knowledge/biblio';
import { Documents, DocsTrouves } from './biblio/Documents';
import type { Vue } from './biblio/commun';
import { Internet } from './biblio/Internet';

type Onglet = 'documents' | 'question' | 'article' | 'biblio' | 'code' | 'favoris';
const GENRES: Record<Genre, { l: string; c: string }> = {
  article: { l: 'Article vérifié', c: '#1d3557' }, plein: { l: 'Texte intégral', c: '#457b9d' }, fiche: { l: 'Fiche', c: '#2a7d72' },
  taux: { l: 'Taux et délais', c: '#a8620a' }, doctrine: { l: 'Doctrine DG', c: '#6a4c93' }, document: { l: 'Document', c: '#5b6475' },
  projet: { l: 'Projet 2027, pas en vigueur', c: '#9b2226' },
};
const EXEMPLES: Record<'question' | 'article', string[]> = {
  question: ['Quel est le délai de réponse à un avis de redressement ?', 'Quelles sont les dates des acomptes provisionnels ?', 'Les dons sont-ils déductibles ?', 'Quelle est la redevance minière du cobalt ?'],
  article: ['art. 43 bis', 'Loi 23/053 art. 76', 'art. 57 bis', 'Code minier art. 241', 'facture normalisée'],
};
const TITRES: Record<'question' | 'article', string> = { question: 'Posez votre question', article: 'Trouvez un document ou un article' };
let BASE: { entrees: Entree[]; index: Index } | null = null;
const base = () => (BASE ??= (() => { const entrees = entreesDeBase(); return { entrees, index: indexer(entrees) }; })());
const INDEX_PLEIN = new Map<IdPlein, Index>();
const indexPlein = (p: Plein) => { let i = INDEX_PLEIN.get(p.id); if (!i) { i = indexer(p.entrees); INDEX_PLEIN.set(p.id, i); } return i; };

function Marque({ t, q }: { t: string; q: string }) {
  return <>{surligner(t, q).map((x, i) => (x.m ? <mark key={i}>{x.t}</mark> : x.t))}</>;
}

export function Recherche({ onEntrainer, base: demande, lettre, retour, onRetour }: { onEntrainer: (m: Matiere) => void; base?: string; lettre?: { id: string; dossier: string; pieces?: string[]; champs?: Record<string, string> }; retour?: string; onRetour?: () => void }) {
  // Base légale demandée par l'agenda : un article, ou un document du catalogue.
  const [docDemande] = useState(() => (demande ? docDeBase(demande) : undefined)), article = demande && !docDemande ? demande : '';
  const [ong, setOng] = useState<Onglet>(article ? 'article' : 'documents');
  const [saisie, setSaisie] = useState(article);
  const [q, setQ] = useState(article);
  const [focus, setFocus] = useState(false);
  const [pleins, setPleins] = useState<Partial<Record<IdPlein, Plein>>>({});
  const [panne, setPanne] = useState(false);
  const [recentes, setRecentes] = useState<string[]>([]);
  const [favoris, setFavoris] = useState<Entree[]>([]);
  const [filtre, setFiltre] = useState<Genre | ''>('');
  const [lecture, setLecture] = useState<{ id: IdPlein; page: number; q: string; art?: string; retour?: Onglet; y?: number }>({ id: 'CI2023', page: 17, q: '' });
  const [doc, setDoc] = useState<string | null>(null);
  // Écrans ouverts dans « Documents », gardés quand on passe par un article ou un texte intégral.
  const [pile, setPile] = useState<Vue[]>(lettre ? [{ v: 'accueil' }, { v: 'lettre', ...lettre }] : docDemande ? [{ v: 'accueil' }, { v: 'doc', id: docDemande }] : [{ v: 'accueil' }]);

  useEffect(() => {
    lire<string[]>('recherche.recentes').then((x) => x && setRecentes(x)).catch(() => undefined);
    lire<Entree[]>('recherche.favoris').then((x) => x && setFavoris(x)).catch(() => undefined);
    // Un texte après l'autre, sans bloquer l'affichage.
    let fini = false;
    void (async () => { for (const p of PLEINS) try { const t = await chargerPlein(p.id); if (fini) return; setPleins((x) => ({ ...x, [p.id]: t })); } catch { setPanne(true); } })();
    return () => { fini = true; };
  }, []);

  const lancer = (t: string) => {
    const v = t.trim();
    setSaisie(v); setQ(v); setFocus(false); setFiltre('');
    (document.activeElement as HTMLElement | null)?.blur();
    if (!v) return;
    const r = [v, ...recentes.filter((x) => x !== v)].slice(0, 8);
    setRecentes(r); void ecrire('recherche.recentes', r).catch(() => undefined);
  };
  const basculer = (e: Entree) => {
    const f = favoris.some((x) => x.id === e.id) ? favoris.filter((x) => x.id !== e.id) : [e, ...favoris].slice(0, 100);
    setFavoris(f); void ecrire('recherche.favoris', f).catch(() => undefined);
  };
  const lirePage = (id: IdPlein, page: number, mots = '', art?: string) => { setLecture({ id, page, art, q: mots, retour: ong === 'code' ? undefined : ong, y: window.scrollY }); setOng('code'); if (!art) window.scrollTo(0, 0); };
  const revenir = () => { const { retour, y } = lecture; if (!retour) return; setOng(retour); window.setTimeout(() => window.scrollTo(0, y ?? 0), 40); };

  const carte = (e: Entree, i: number, mots: string) => (
    <Carte key={e.id} e={e} q={mots} premiere={i === 0} favori={favoris.some((x) => x.id === e.id)} onFavori={() => basculer(e)} onEntrainer={onEntrainer}
      onLire={PLEINS.some((p) => p.id === e.doc) && e.page ? () => lirePage(e.doc as IdPlein, e.page!, mots, e.art) : undefined}
      onDoc={DOCS[e.doc] ? () => { setDoc(e.doc); setOng('biblio'); window.scrollTo(0, 0); } : undefined} onChercher={(t) => { setOng('article'); lancer(t); }} />
  );

  const attente = Object.keys(pleins).length < PLEINS.length && !panne;
  const { principaux, entiers, proches, lu } = useMemo(() => {
    const essai = (m: string) => {
      let p = chercher(m, base().index, 25);
      const t = Object.values(pleins).filter(Boolean).flatMap((x) => chercher(m, indexPlein(x!), 10)).sort((a, b) => b.score - a.score);
      let pr = false;
      if (!p.length && !t.length) { p = chercherProches(m, base().index); pr = p.length > 0; }
      // Un article déjà donné en version vérifiée n'est pas répété en texte intégral.
      const vus = new Set(p.map((r) => `${r.e.doc}:${r.e.page}:${r.e.art}`));
      return { principaux: p, entiers: t.filter((r) => !vus.has(`${r.e.doc}:${r.e.page}:${r.e.art}`)).slice(0, 15), proches: pr, lu: m };
    };
    if (!q) return { principaux: [], entiers: [], proches: false, lu: '' };
    const r = essai(q);
    if (attente || (r.principaux.length && !r.proches) || r.entiers.length) return r;
    // Rien trouvé : faute de frappe possible. Le mot réellement cherché est annoncé.
    const c = corrigerFautes(q, base().index, base().entrees);
    const r2 = c ? essai(c) : r;
    return r2.principaux.length || r2.entiers.length ? r2 : r;
  }, [q, pleins, attente]);
  const tous = [...principaux, ...entiers];
  const parGenre = tous.reduce<Partial<Record<Genre, number>>>((a, r) => ({ ...a, [r.e.genre]: (a[r.e.genre] ?? 0) + 1 }), {});
  const sugs = focus && saisie.trim() !== q ? suggerer(saisie, base().entrees) : [];

  const versDoc = (v: Vue) => { setPile([{ v: 'accueil' }, v]); setOng('documents'); window.scrollTo(0, 0); };
  return (
    <div>
      {onRetour && <button type="button" className="btn small" style={{ marginBottom: 10 }} onClick={onRetour}>← {retour}</button>}
      <Tabs value={ong} onChange={(o) => { setOng(o); setDoc(null); if (o === 'code') setLecture((l) => ({ ...l, retour: undefined })); }} tabs={[
        { v: 'documents', l: '🗂 Documents' }, { v: 'question', l: '💬 Question' }, { v: 'article', l: '📄 Article' }, { v: 'biblio', l: '📚 De A à Z' }, { v: 'code', l: '📕 Code des impôts' }, { v: 'favoris', l: `★ Favoris (${favoris.length})` }]} />

      {ong === 'documents' && <Documents pile={pile} setPile={setPile} onArticle={(b) => { setOng('article'); lancer(b); window.scrollTo(0, 0); }} onQuestion={(t) => { setOng('question'); lancer(t); window.scrollTo(0, 0); }} onPlein={(id) => lirePage(id, id === 'CI2023' ? 17 : 1)} onExtraits={(d) => { setDoc(d); setOng('biblio'); window.scrollTo(0, 0); }} />}
      {(ong === 'article' || ong === 'question' || ong === 'biblio') && pile.length > 1 && <button type="button" className="btn small" style={{ marginTop: 10 }} onClick={() => { setOng('documents'); window.scrollTo(0, 0); }}>← Revenir au document</button>}
      {(ong === 'question' || ong === 'article') && (
        <>
          <div className="rech-tete">
            <h2>{TITRES[ong]}</h2>
            <form className="rech-champ" onSubmit={(e) => { e.preventDefault(); lancer(saisie); }}>
              <span className="loupe">🔎</span>
              <input aria-label={TITRES[ong]} enterKeyHint="search" value={saisie} placeholder={ong === 'question' ? 'Ex. : délai pour réclamer ?' : 'Ex. : art. 43 bis'} onChange={(e) => setSaisie(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => window.setTimeout(() => setFocus(false), 180)} />
              {saisie && <button type="button" className="vider" aria-label="Effacer" onClick={() => { setSaisie(''); setQ(''); }}>✕</button>}
              <button className="go">OK</button>
              {sugs.length > 0 && <div className="rech-sug">{sugs.map((s) => <button type="button" key={s.id} onMouseDown={(e) => e.preventDefault()} onClick={() => lancer(s.art && s.loi ? `${s.loi.replace(/ \(.*/, '')} art. ${s.art}` : s.titre)}><span style={{ color: GENRES[s.genre].c }}>●</span><span>{s.titre}</span></button>)}</div>}
            </form>
            {!q && <div className="rech-ex">{EXEMPLES[ong].map((x) => <button key={x} onClick={() => lancer(x)}>{x}</button>)}</div>}
          </div>

          {!q && recentes.length > 0 && <><h2 className="h2">Recherches récentes</h2><div className="row gap wrap">{recentes.map((r) => <button key={r} className="chip" onClick={() => lancer(r)}>🕘 {r}</button>)}</div></>}
          {!q && <p className="tiny muted">L’application cite les textes avec leur source et leur page. Elle ne rédige pas de réponse et le dit quand elle ne trouve rien. Tout se passe sur votre appareil, sauf « Chercher sur Internet », à votre clic seulement.</p>}

          {q && tous.length > 0 && !proches && (
            <div className="row gap wrap">
              <button className={'chip' + (!filtre ? ' on' : '')} onClick={() => setFiltre('')}>Tout ({tous.length})</button>
              {(Object.keys(parGenre) as Genre[]).map((g) => <button key={g} className={'chip' + (filtre === g ? ' on' : '')} onClick={() => setFiltre(g)}>{GENRES[g].l} ({parGenre[g]})</button>)}
            </div>
          )}
          {lu !== q && <Alerte niveau="info">Rien trouvé pour « {q} ». Recherche faite avec « {lu} ».</Alerte>}
          {proches && <Alerte niveau="alerte">Aucun texte ne répond à toute votre question. Voici des textes proches, à vérifier.</Alerte>}
          {q && !tous.length && !attente && <Alerte niveau="alerte">Aucun texte de l’application ne correspond à « {q} ». Essayez d’autres mots, ou le numéro de l’article.</Alerte>}
          {principaux.filter((r) => !filtre || r.e.genre === filtre).slice(0, filtre ? 25 : 8).map((r, i) => carte(r.e, i, lu))}
          {q && !filtre && ong === 'question' && <DocsTrouves q={q} max={6} aller={versDoc} />}
          {entiers.some((r) => !filtre || filtre === 'plein') && <h2 className="h2">Dans les textes intégraux</h2>}
          {entiers.filter(() => !filtre || filtre === 'plein').slice(0, filtre ? 15 : 6).map((r) => carte(r.e, 1, lu))}
          {q && attente && <p className="tiny muted">Lecture des textes intégraux…</p>}
          {q && !attente && !filtre && <Internet q={q} absent={!tous.length || proches} aller={versDoc} />}
          {panne && <Alerte niveau="alerte">Un texte intégral n’a pas pu être chargé. Rouvrez l’onglet avec du réseau : il restera ensuite disponible hors ligne.</Alerte>}
        </>
      )}

      {ong === 'biblio' && <Bibliotheque doc={doc} setDoc={setDoc} onLire={(id) => lirePage(id, 1)} carte={carte} />}
      {ong === 'code' && <Lecteur key={lecture.id + lecture.page + lecture.q} depart={lecture} pleins={pleins} panne={panne} onRevenir={lecture.retour ? revenir : undefined} onTexte={(id) => setLecture({ id, page: id === 'CI2023' ? 17 : 1, q: '' })} />}
      {ong === 'favoris' && (favoris.length ? favoris.map((e) => carte(e, 1, '')) : <Alerte niveau="info">Touchez ☆ sur un résultat pour le garder ici.</Alerte>)}
    </div>
  );
}

function Carte({ e, q, premiere, favori, onFavori, onLire, onDoc, onEntrainer, onChercher }: { e: Entree; q: string; premiere: boolean; favori: boolean; onFavori: () => void; onLire?: () => void; onDoc?: () => void; onEntrainer: (m: Matiere) => void; onChercher: (t: string) => void }) {
  const [tout, setTout] = useState(false);
  const [copie, setCopie] = useState('');
  const extrait = useMemo(() => passage(e, q), [e, q]);
  const long = extrait.length < e.texte.length;
  const evol = useMemo(() => (e.loi && e.art ? evolution(e.loi, e.art) : []), [e]);
  const copier = async () => {
    try { await navigator.clipboard.writeText(citer(e)); setCopie('Copié'); } catch { setCopie('Copie refusée par le navigateur'); }
    window.setTimeout(() => setCopie(''), 2000);
  };
  return (
    <article className={'rech-carte' + (premiere ? ' une' : '')} style={{ '--g': GENRES[e.genre].c } as CSSProperties}>
      <div className="rech-genre">{GENRES[e.genre].l}{e.nature === 'résumé' ? ' (résumé)' : ''}</div>
      <h3><Marque t={e.titre} q={q} /></h3>
      {e.loi && <div className="tiny muted">{e.loi}</div>}
      <p><Marque t={tout ? e.texte : extrait} q={q} /></p>
      {long && <button className="btn link small" onClick={() => setTout(!tout)}>{tout ? 'Réduire' : 'Lire en entier'}</button>}
      {e.note && <Alerte niveau="alerte">{e.note}</Alerte>}
      {evol.length > 0 && <Alerte niveau="alerte">Article modifié depuis : {evol.map((t, i) => <span key={t.id}>{i ? ' ; ' : ''}<button className="btn link small" style={{ minHeight: 0, padding: 0 }} onClick={() => onChercher(`${t.loi} art. ${t.art}`)}>{t.loi}, art. {t.art}</button></span>)}.</Alerte>}
      <div className="tiny muted">📄 {e.source}</div>
      <div className="rech-outils">
        <button onClick={onFavori} aria-pressed={favori}>{favori ? '★ Favori' : '☆ Favori'}</button>
        {e.genre !== 'document' && <button onClick={copier}>{copie || '⧉ Copier la citation'}</button>}
        {onLire && <button onClick={onLire}>📖 Lire la page {e.page}</button>}
        {!onLire && onDoc && <button onClick={onDoc}>📚 Voir le document</button>}
        {e.matiere && <button onClick={() => onEntrainer(e.matiere!)}>🎯 S’entraîner : {MATIERES[e.matiere]}</button>}
      </div>
    </article>
  );
}

const FAMILLES: { v: string; l: string; re: RegExp }[] = [
  { v: 'lois', l: 'Lois et codes', re: /l[ée]gal|loi|code|journal|ohada|d[ée]cret|officiel|r[eè]glement/i },
  { v: 'cours', l: 'Cours et corrigés', re: /cours|corrig|formation|support/i },
  { v: 'dgi', l: 'DGI : guides, notes, lettres', re: /guide|note de service|doctrine|mod[eè]le|communiqu|document dgi|instruction|manuel/i },
  { v: 'form', l: 'Formulaires', re: /formulaire/i },
];
const cleTri = (t: string) => norm(t).replace(/^[^a-z0-9]+/, '');
function Bibliotheque({ doc, setDoc, onLire, carte }: { doc: string | null; setDoc: (d: string | null) => void; onLire: (id: IdPlein) => void; carte: (e: Entree, i: number, q: string) => ReactNode }) {
  const [fam, setFam] = useState('');
  const [mot, setMot] = useState('');
  const nb = useMemo(() => base().entrees.reduce<Record<string, number>>((a, e) => (e.genre === 'document' ? a : Object.values(DOCS).reduce((b, d) => { if (e.doc === d.id || e.source.includes(d.titre)) b[d.id] = (b[d.id] ?? 0) + 1; return b; }, a)), {}), []);
  const liste = useMemo(() => Object.values(DOCS).filter((d) => (!fam || FAMILLES.find((f) => f.v === fam)!.re.test(d.nature + (fam === 'lois' ? ' ' + d.titre.slice(0, 12) : ''))) && norm(d.titre + ' ' + d.nature).includes(norm(mot.trim())))
    .sort((a, b) => cleTri(a.titre).localeCompare(cleTri(b.titre), 'fr', { numeric: true })), [fam, mot]);
  const groupes = useMemo(() => { const g = new Map<string, typeof liste>(); for (const d of liste) { const l = cleTri(d.titre)[0].toUpperCase(); g.set(l, [...(g.get(l) ?? []), d]); } return g; }, [liste]);
  if (doc && DOCS[doc]) {
    const d = DOCS[doc];
    const es = base().entrees.filter((e) => e.genre !== 'document' && (e.doc === doc || e.source.includes(d.titre)));
    const plein = PLEINS.find((p) => p.id === doc);
    const m = matiereDe(d.titre);
    return (
      <div>
        <button className="btn small" onClick={() => setDoc(null)}>← Bibliothèque</button>
        <div className="card">
          <h2 className="h2" style={{ marginTop: 0 }}>{d.titre}</h2>
          <p className="muted">{d.nature}</p>
          {m && <span className="badge">{MATIERES[m]}</span>}
          {plein ? <p><button className="btn primary" onClick={() => onLire(plein.id)}>📖 Lire le texte intégral</button></p>
            : <p className="tiny muted">Ce document n’est pas reproduit en entier. L’application en montre les éléments utilisés, ci-dessous.</p>}
        </div>
        <h2 className="h2">{es.length ? `${es.length} élément(s) tiré(s) de ce document` : 'Aucun extrait affichable'}</h2>
        {!es.length && <p className="tiny muted">Ce document a servi aux calculs, aux contrôles ou aux questions, sans fiche ni article propre.</p>}
        {es.slice(0, 60).map((e) => carte(e, 1, ''))}
      </div>
    );
  }
  return (
    <div>
      <input className="search" placeholder="Filtrer les documents" value={mot} onChange={(e) => setMot(e.target.value)} />
      <div className="row gap wrap" style={{ marginTop: 8 }}>
        <button className={'chip' + (!fam ? ' on' : '')} onClick={() => setFam('')}>Tous ({Object.keys(DOCS).length})</button>
        {FAMILLES.map((f) => <button key={f.v} className={'chip' + (fam === f.v ? ' on' : '')} onClick={() => setFam(f.v)}>{f.l}</button>)}
      </div>
      <div className="lettres">{'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => <button key={l} disabled={!groupes.has(l)} onClick={() => document.getElementById('bib-' + l)?.scrollIntoView({ behavior: 'smooth' })}>{l}</button>)}</div>
      {!liste.length && <Alerte niveau="info">Aucun document ne correspond.</Alerte>}
      {[...groupes].map(([l, ds]) => (
        <section key={l}><div className="bib-l" id={'bib-' + l}>{l}</div>
          {ds.map((d) => <button key={d.id} className="bib-d" onClick={() => { setDoc(d.id); window.scrollTo(0, 0); }}><span>{PLEINS.some((p) => p.id === d.id) ? '📖' : '📄'}</span><span><b>{d.titre}</b><small>{d.nature}{nb[d.id] ? ` – ${nb[d.id]} élément(s)` : ''}{PLEINS.some((p) => p.id === d.id) ? ' – texte intégral' : ''}</small></span></button>)}
        </section>
      ))}
    </div>
  );
}

function Lecteur({ depart, pleins, panne, onRevenir, onTexte }: { depart: { id: IdPlein; page: number; q: string; art?: string }; pleins: Partial<Record<IdPlein, Plein>>; panne: boolean; onRevenir?: () => void; onTexte: (id: IdPlein) => void }) {
  const [page, setPage] = useState(depart.page);
  const [q, setQ] = useState(depart.q);
  const [champ, setChamp] = useState(depart.q);
  const [liste, setListe] = useState(false);
  const [som, setSom] = useState(false);
  const haut = useRef<HTMLDivElement>(null);
  const p = pleins[depart.id];
  // Ouverture d'un article précis : on descend jusqu'à lui.
  useEffect(() => { const a = lireReference(q).art ?? depart.art; if (!p || !a || page !== depart.page) return; const el = [...(haut.current?.querySelectorAll<HTMLElement>('.lecteur .art') ?? [])].find((x) => cleArt(x.innerText.replace(/^Articles? /, '').split(':')[0]).startsWith(cleArt(a))); if (el) { el.classList.add('vise'); el.scrollIntoView({ block: 'center' }); } }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const trouves = useMemo(() => (p && q && liste ? chercher(q, indexPlein(p), 40) : []), [p, q, liste]);
  const aller = (n: number) => { if (!p) return; setPage(Math.min(p.pages.length, Math.max(1, n || 1))); setSom(false); setListe(false); haut.current?.scrollIntoView(); };
  const section = p ? p.sommaire.filter((s) => s.page <= page).pop() : undefined;
  return (
    <div ref={haut} style={{ scrollMarginTop: 70 }}>
      <div className="row gap wrap">
        {onRevenir && <button className="btn small" onClick={onRevenir}>← Retour</button>}
        {PLEINS.map((x) => <button key={x.id} className={'chip' + (x.id === depart.id ? ' on' : '')} onClick={() => x.id !== depart.id && onTexte(x.id)}>{x.court}</button>)}
      </div>
      {depart.id === 'CI2023' && <Alerte niveau="alerte"><details><summary>Édition à jour au 10/07/2023 : des règles ont changé depuis</summary><p className="tiny">IS et IRPP : Loi n° 23/053. Procédures : Loi n° 23/052. Puis Lois n° 25/060 et 26/032. L’onglet « Article » signale les articles modifiés que l’application connaît.</p></details></Alerte>}
      {!p ? <p className="muted">{panne ? 'Ce texte n’a pas pu être chargé. Réessayez avec du réseau.' : 'Ouverture du texte…'}</p> : (
        <>
          <form className="row gap" style={{ margin: '8px 0' }} onSubmit={(e) => { e.preventDefault(); const r = lireReference(champ); setQ(champ.trim()); setSom(false); (document.activeElement as HTMLElement | null)?.blur(); setListe(!!champ.trim() || !!r.art); }}>
            <input className="search" enterKeyHint="search" placeholder={`Chercher dans le ${p.court}`} value={champ} onChange={(e) => setChamp(e.target.value)} />
            <button className="btn primary">OK</button>
            <button type="button" className="btn" aria-label="Sommaire" onClick={() => { setSom(!som); setListe(false); }}>☰</button>
          </form>
          {som && <div className="som">{p.sommaire.map((s, i) => <button key={i} className={s === section ? 'on' : ''} onClick={() => aller(s.page)}><span>{s.titre}</span><small>p. {s.page}</small></button>)}</div>}
          {liste && (trouves.length ? <><p className="tiny muted">{trouves.length} passage(s) pour « {q} »</p><div className="som">{trouves.map((r) => <button key={r.e.id} onClick={() => aller(r.e.page!)}><span><b>{r.e.titre}</b><br /><small>{r.e.loi}</small><br /><Marque t={passage(r.e, q, 160)} q={q} /></span><small>p. {r.e.page}</small></button>)}</div></>
            : <Alerte niveau="alerte">Aucun passage du {p.court} ne correspond à « {q} ».</Alerte>)}
          {section && <p className="tiny muted" style={{ marginBottom: 4 }}>{section.titre}</p>}
          <div className="lecteur" key={page}>
            {p.pages[page - 1] ? p.pages[page - 1].split('\n').map((l, i) => <p key={i} className={/^Articles? \d/.test(l) ? 'art' : l.length > 3 && l.length < 140 && l === l.toUpperCase() && /[A-Z]{3}/.test(l) ? 'tit' : ''}><Marque t={l} q={q} /></p>) : <p className="muted">Page blanche dans l’édition.</p>}
          </div>
          <div className="pager">
            <button className="btn" disabled={page <= 1} onClick={() => aller(page - 1)}>←</button>
            <label className="row gap" style={{ alignItems: 'center' }}><span className="tiny">Page</span><input key={page} inputMode="numeric" defaultValue={page} onKeyDown={(e) => e.key === 'Enter' && aller(Number(e.currentTarget.value))} onBlur={(e) => Number(e.target.value) !== page && aller(Number(e.target.value))} /><span className="tiny">/ {p.pages.length}</span></label>
            <button className="btn" disabled={page >= p.pages.length} onClick={() => aller(page + 1)}>→</button>
          </div>
        </>
      )}
    </div>
  );
}
