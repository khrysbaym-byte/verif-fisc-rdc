import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATALOGUE, CATS, IMPOTS_BIB, SERVICES, type Cat, type DocBib, type ImpotBib, type Service } from '../../knowledge/biblio/catalogue';
import { ACTES_HUISSIER, FICHES_BIB, compte, cherchable, filtrerFiches, parDate, type Fiche } from '../../knowledge/biblio';
import { PROCEDURES } from '../../knowledge/biblio/procedures';
import { LETTRES } from '../../knowledge/biblio/lettres';
import { DECLARATIONS } from '../../knowledge/biblio/declarations';
import type { IdPlein } from '../../knowledge/recherche';
import { ACCEPTE_DOC, ajouterDoc, exporterPaquet, fichierDe, importerPaquet, infosDuCatalogue, listerMesDocs, modifierDoc, supprimerDoc, tailleLisible, type Bilan, type Infos, type MonDoc } from '../../state/biblio';
import { ecrire, lire } from '../../storage/db';
import { confirmer, telecharger } from '../../ui/dialogue';
import { Alerte } from '../../ui/kit';
import { nomFichier, type Nav, type Vue } from './commun';
import { ProcedureVue } from './Procedure';
import { LettreVue } from './Lettre';
import { DeclarationVue } from './Declaration';
import { Visionneuse } from './Visionneuse';
import { Internet } from './Internet';

type Mien = MonDoc & { absent: boolean };
/** Une ligne de liste, quelle que soit la nature du contenu. */
interface Ligne { id: string; v: 'doc' | 'procedure' | 'lettre' | 'declaration'; titre: string; meta: string; rayon: string; services: Service[]; impots: ImpotBib[]; an?: number; ref?: string; mois?: string; i: string; etat: string }
const ICONE = { procedure: '🧭', lettre: '✉', declaration: '🧾' } as const;
/** L'année n'est pas répétée quand la référence la donne déjà. */
const anSeul = (d: { an?: number; ref?: string }) => (d.an && d.ref?.includes(String(d.an)) ? undefined : d.an);
const etatDoc = (d: DocBib, m?: Mien): [string, string] => (m && !m.absent ? ['📗', 'Sur cet appareil'] : d.plein ? ['📖', 'Texte intégral'] : d.cat === 'services' ? ['💻', 'Site officiel'] : d.url ? ['🌐', 'En ligne'] : d.prive ? ['🔒', 'Document à ajouter'] : ['📄', 'Extraits']);
const ligneDoc = (d: DocBib, m?: Mien): Ligne => { const [i, etat] = etatDoc(d, m); return { id: d.id, v: 'doc', titre: d.titre, meta: d.role ?? [d.auteur, d.ref, d.mois ? d.mois.split('-').reverse().join('/') : anSeul(d)].filter(Boolean).join(' · '), rayon: d.rayon, services: d.services, impots: d.impots, an: d.an, ref: d.ref, mois: d.mois, i, etat }; };
const ligneMienne = (d: Mien): Ligne => ({ id: d.id, v: 'doc', titre: d.titre, meta: [d.auteur, d.ref, anSeul(d), tailleLisible(d.taille)].filter(Boolean).join(' · '), rayon: d.rayon, services: d.services, impots: d.impots, an: d.an, ref: d.ref, i: d.absent ? '⚠' : '📗', etat: d.absent ? 'Fichier absent de cet appareil' : 'Ajouté par vous' });
function lignesDe(cat: Cat, miens: Mien[]): Ligne[] {
  const par = new Map(miens.map((m) => [m.id, m]));
  return [
    ...PROCEDURES.filter((p) => p.cat === cat).map((p): Ligne => ({ id: p.id, v: 'procedure', titre: p.titre, meta: `${p.etapes.length} étapes`, rayon: `Procédures : ${p.groupe[0].toLowerCase()}${p.groupe.slice(1)}`, services: p.services, impots: ['Procédures'], i: ICONE.procedure, etat: 'Étape par étape' })),
    ...(cat === 'lettres' || cat === 'recouv' ? (cat === 'recouv' ? ACTES_HUISSIER : LETTRES).map((l): Ligne => ({ id: l.id, v: 'lettre', titre: l.titre, meta: l.quand, rayon: l.groupe, services: l.services, impots: ['Procédures'], i: ICONE.lettre, etat: 'PDF et Word' })) : []),
    ...(cat === 'decl' ? DECLARATIONS.map((d): Ligne => ({ id: d.id, v: 'declaration', titre: d.titre, meta: `${d.periode} · ${d.vigueur}`, rayon: d.id.startsWith('tva') ? 'TVA' : ['clients', 'fournisseurs', 'tiers'].includes(d.id) ? 'Listes et relevés' : ['irppsal', 'dmu', 'iprtrim', 'iprrecap', 'expat'].includes(d.id) ? 'Salaires' : ['rcm', 'pv', 'pnr', 'rcmnr'].includes(d.id) ? 'Retenues à la source' : 'Impôt sur les revenus et bénéfices', services: d.services, impots: d.impots, i: ICONE.declaration, etat: d.nature === 'formulaire' ? 'Modèle officiel suivi' : 'Feuille de préparation' })) : []),
    ...CATALOGUE.filter((d) => d.cat === cat).map((d) => ligneDoc(d, par.get(d.id))),
    ...miens.filter((m) => m.cat === cat && !CATALOGUE.some((c) => c.id === m.id)).map(ligneMienne),
  ];
}
const Rang = ({ l, onClick }: { l: Ligne; onClick: () => void }) => <button type="button" className="bib-d bib-r" onClick={onClick}><span aria-hidden="true">{l.i}</span><span><b>{l.titre}</b>{l.meta && <small>{l.meta}</small>}<small className="bib-tags"><i>{l.etat}</i>{l.services.slice(0, 2).map((s) => <i key={s}>{SERVICES[s]}</i>)}</small></span></button>;

/** Documents dont le titre répond à une recherche ; sert aussi sous l'onglet Question. */
export function DocsTrouves({ q, max, aller }: { q: string; max: number; aller: (v: Vue) => void }) {
  const [miens, setMiens] = useState<Mien[]>([]);
  useEffect(() => { listerMesDocs().then(setMiens).catch(() => undefined); }, []);
  const l = useMemo(() => trouver(q, miens, max), [q, miens, max]);
  if (!l.length) return null;
  return <><h2 className="h2">Documents et modèles</h2>{l.map((f) => <Trouve key={f.sorte + f.id} f={f} aller={aller} />)}</>;
}
const fichesMiennes = (ms: Mien[]): Fiche[] => ms.filter((m) => !CATALOGUE.some((c) => c.id === m.id)).map((m) => ({ sorte: 'doc', id: m.id, cat: m.cat, titre: m.titre, detail: 'Ajouté par vous', cherche: cherchable({ ...m, url: undefined } as DocBib) }));
const trouver = (q: string, ms: Mien[], max: number) => filtrerFiches(q, [...FICHES_BIB, ...fichesMiennes(ms)], max);
function Trouve({ f, aller }: { f: Fiche; aller: (v: Vue) => void }) {
  return <button type="button" className="bib-d bib-r" onClick={() => aller({ v: f.sorte === 'mien' ? 'doc' : f.sorte, id: f.id })}><span aria-hidden="true">{f.sorte === 'doc' ? CATS.find((c) => c.v === f.cat)!.i : ICONE[f.sorte as keyof typeof ICONE]}</span><span><b>{f.titre}</b><small>{f.detail}</small></span></button>;
}

export function Documents({ pile, setPile, onArticle, onQuestion, onPlein, onExtraits }: { pile: Vue[]; setPile: (p: Vue[]) => void; onArticle: (b: string) => void; onQuestion: (q: string) => void; onPlein: (id: IdPlein) => void; onExtraits: (doc: string) => void }) {
  const [miens, setMiens] = useState<Mien[]>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [saisie, setSaisie] = useState('');
  const vue = pile[pile.length - 1];
  const relire = useCallback(() => listerMesDocs().then(setMiens).catch(() => undefined), []);
  useEffect(() => { void relire(); lire<string[]>('biblio.favoris').then((x) => x && setFavs(x)).catch(() => undefined); }, [relire]);
  const haut = () => window.scrollTo(0, 0);
  const aller = (v: Vue) => { setPile([...pile, v]); haut(); };
  const retour = () => { setPile(pile.length > 1 ? pile.slice(0, -1) : [{ v: 'accueil' }]); haut(); };
  const nav: Nav = { aller, article: onArticle };
  const favori = (k: string) => { const n = favs.includes(k) ? favs.filter((x) => x !== k) : [k, ...favs].slice(0, 100); setFavs(n); void ecrire('biblio.favoris', n).catch(() => undefined); };
  const trouves = useMemo(() => trouver(saisie, miens, 30), [saisie, miens]);

  if (vue.v !== 'accueil') {
    const cle = 'id' in vue ? `${vue.v}:${vue.id}` : '';
    return (
      <div className="bib">
        <div className="row gap bib-nav"><button type="button" className="btn small" onClick={retour}>← Retour</button>{pile.length > 2 && <button type="button" className="btn small" onClick={() => { setPile([{ v: 'accueil' }]); haut(); }}>Toutes les rubriques</button>}
          {'id' in vue && vue.v !== 'lire' && <button type="button" className="btn small" aria-pressed={favs.includes(cle)} onClick={() => favori(cle)}>{favs.includes(cle) ? '★ Favori' : '☆ Favori'}</button>}</div>
        {vue.v === 'cat' && <Rayon key={vue.cat} cat={vue.cat} miens={miens} aller={aller} />}
        {vue.v === 'procedure' && <ProcedureVue key={vue.id} id={vue.id} nav={nav} />}
        {vue.v === 'lettre' && <LettreVue key={vue.id} id={vue.id} dossier={vue.dossier} pieces={vue.pieces} champs={vue.champs} nav={nav} />}
        {vue.v === 'declaration' && <DeclarationVue key={vue.id} id={vue.id} nav={nav} />}
        {vue.v === 'doc' && <DocVue key={vue.id} id={vue.id} mien={miens.find((m) => m.id === vue.id)} aller={aller} onPlein={onPlein} onExtraits={onExtraits} onSuppr={async () => { await supprimerDoc(vue.id); await relire(); if (!CATALOGUE.some((c) => c.id === vue.id)) retour(); }} />}
        {vue.v === 'lire' && <Lire d={miens.find((m) => m.id === vue.id)} />}
        {vue.v === 'ajout' && <Ajout vue={vue} miens={miens} onFait={async (id) => { await relire(); setPile([...pile.slice(0, -1).filter((x) => !(x.v === 'doc' && x.id === id)), { v: 'doc', id }]); haut(); }} />}
      </div>
    );
  }
  const desFavs = favs.map((k) => { const [v, ...r] = k.split(':'), id = r.join(':'); return FICHES_BIB.find((f) => f.id === id && f.sorte === v) ?? (v === 'doc' ? fichesMiennes(miens).find((f) => f.id === id) : undefined); }).filter((f): f is Fiche => !!f);
  return (
    <div className="bib">
      <div className="rech-tete">
        <h2>Que cherchez-vous ?</h2>
        <form className="rech-champ" onSubmit={(e) => { e.preventDefault(); if (saisie.trim()) onQuestion(saisie); }}>
          <span className="loupe">🔎</span>
          <input aria-label="Chercher un document, une procédure ou un modèle" enterKeyHint="search" value={saisie} placeholder="Ex. : note 101, relance, TVA" onChange={(e) => setSaisie(e.target.value)} />
          {saisie && <button type="button" className="vider" aria-label="Effacer" onClick={() => setSaisie('')}>✕</button>}
          <button className="go">OK</button>
        </form>
      </div>
      {saisie.trim().length > 1 ? (
        <>{trouves.map((f) => <Trouve key={f.sorte + f.id} f={f} aller={aller} />)}
          <button type="button" className="btn" onClick={() => onQuestion(saisie)}>Chercher « {saisie.trim()} » dans les textes de loi</button>
          <Internet q={saisie} absent={!trouves.length} aller={aller} /></>
      ) : (
        <>
          <div className="bib-tuiles">{CATS.map((c) => <button key={c.v} type="button" className={'bib-t c-' + c.v} onClick={() => aller({ v: 'cat', cat: c.v })}><span aria-hidden="true">{c.i}</span><b>{c.l}</b><small>{c.aide}</small><em>{compte(c.v) + miens.filter((m) => m.cat === c.v && !CATALOGUE.some((x) => x.id === m.id)).length}</em></button>)}
            <button type="button" className="bib-t plus" onClick={() => aller({ v: 'ajout' })}><span aria-hidden="true">＋</span><b>Ajouter un document</b><small>PDF, photo, Word, Excel ou PowerPoint</small></button></div>
          {desFavs.length > 0 && <><h2 className="h2">Mes favoris</h2>{desFavs.map((f) => <Trouve key={f.sorte + f.id} f={f} aller={aller} />)}</>}
          <MesDocs miens={miens} relire={relire} aller={aller} />
        </>
      )}
    </div>
  );
}

function Rayon({ cat, miens, aller }: { cat: Cat; miens: Mien[]; aller: (v: Vue) => void }) {
  const c = CATS.find((x) => x.v === cat)!, tout = useMemo(() => lignesDe(cat, miens), [cat, miens]);
  const cle = 'bib.filtre.' + cat, depart = (() => { try { return JSON.parse(sessionStorage.getItem(cle) ?? '{}') as { s?: string; i?: string; a?: string; m?: string }; } catch { return {}; } })();
  const [f, setF] = useState({ s: '', i: '', a: '', m: '', ...depart });
  // Le filtre est gardé : en revenant d'un document, on retrouve la même liste.
  useEffect(() => { try { sessionStorage.setItem(cle, JSON.stringify(f)); } catch { /* sans mémoire de session */ } }, [cle, f]);
  const ms = f.m.trim() ? new Set(filtrerFiches(f.m, tout.map((l): Fiche => ({ sorte: 'doc', id: l.v + l.id, cat, titre: l.titre, detail: '', cherche: cherchable({ ...l, id: l.id, cat, titre: `${l.titre} ${l.meta}` } as unknown as DocBib) })), 200).map((x) => x.id)) : null;
  const l = tout.filter((x) => (!f.s || x.services.includes(f.s as Service)) && (!f.i || x.impots.includes(f.i as ImpotBib) || x.impots.includes('Tous')) && (!f.a || String(x.an) === f.a) && (!ms || ms.has(x.v + x.id)));
  const services = (Object.keys(SERVICES) as Service[]).filter((s) => tout.some((x) => x.services.includes(s))), impots = IMPOTS_BIB.filter((i) => i !== 'Tous' && tout.some((x) => x.impots.includes(i))), ans = [...new Set(tout.map((x) => x.an).filter((x): x is number => !!x))].sort((a, b) => a - b);
  const rayons = useMemo(() => { const g = new Map<string, Ligne[]>(); for (const x of l) g.set(x.rayon, [...(g.get(x.rayon) ?? []), x]); // Du plus ancien au plus récent ; les éléments sans date gardent leur ordre et viennent à la fin.
    const AN = /^(.*?)(\d{4})$/;
    return [...g].map(([k, x]): [string, Ligne[]] => [k, [...x].sort(parDate)]).sort(([a], [b]) => { const x = AN.exec(a), y = AN.exec(b); return x && y && x[1] === y[1] ? Number(x[2]) - Number(y[2]) : 0; }); }, [l]);
  return (
    <div>
      <h2 className="bib-h"><span aria-hidden="true">{c.i}</span> {c.l}</h2>
      <p className="muted">{c.aide}</p>
      <input className="search" aria-label={'Filtrer : ' + c.l} placeholder="Filtrer cette liste" value={f.m} onChange={(e) => setF({ ...f, m: e.target.value })} />
      <div className="bib-f">
        {services.length > 1 && <select aria-label="Service" value={f.s} onChange={(e) => setF({ ...f, s: e.target.value })}><option value="">Service</option>{services.map((s) => <option key={s} value={s}>{SERVICES[s]}</option>)}</select>}
        {impots.length > 1 && <select aria-label="Impôt" value={f.i} onChange={(e) => setF({ ...f, i: e.target.value })}><option value="">Impôt</option>{impots.map((s) => <option key={s}>{s}</option>)}</select>}
        {ans.length > 1 && <select aria-label="Année" value={f.a} onChange={(e) => setF({ ...f, a: e.target.value })}><option value="">Année</option>{ans.map((s) => <option key={s}>{s}</option>)}</select>}
      </div>
      <p className="tiny muted" role="status">{l.length === tout.length ? `${tout.length} éléments` : `${l.length} sur ${tout.length}`}{(f.s || f.i || f.a || f.m) && <button type="button" className="btn link small" onClick={() => setF({ s: '', i: '', a: '', m: '' })}>Tout afficher</button>}</p>
      {!l.length && <Alerte niveau="info">Rien ne correspond à ces filtres.</Alerte>}
      {!l.length && <Internet q={f.m} absent aller={aller} />}
      {rayons.map(([r, x]) => <section key={r}><h3 className="bib-ray">{r} <small>{x.length}</small></h3>{x.map((y) => <Rang key={y.v + y.id} l={y} onClick={() => aller({ v: y.v, id: y.id })} />)}</section>)}
      <button type="button" className="btn" onClick={() => aller({ v: 'ajout', cat })}>＋ Ajouter un document ici</button>
    </div>
  );
}

function DocVue({ id, mien, aller, onPlein, onExtraits, onSuppr }: { id: string; mien?: Mien; aller: (v: Vue) => void; onPlein: (id: IdPlein) => void; onExtraits: (d: string) => void; onSuppr: () => Promise<void> }) {
  const c = CATALOGUE.find((x) => x.id === id), d = c ?? mien;
  const [msg, setMsg] = useState('');
  if (!d) return <p className="muted">Ouverture…</p>;
  const la = mien && !mien.absent;
  return (
    <div className="card bib-fiche">
      <div className="tiny muted">{CATS.find((x) => x.v === d.cat)!.l} › {d.rayon}</div>
      <h2 className="bib-h">{d.titre}</h2>
      <dl className="bib-dl">{d.auteur && <><dt>Auteur</dt><dd>{d.auteur}</dd></>}{d.an && <><dt>Année</dt><dd>{c?.mois ? c.mois.split('-').reverse().join('/') : d.an}</dd></>}{d.ref && <><dt>Référence</dt><dd>{d.ref}</dd></>}<dt>Service</dt><dd>{d.services.map((s) => SERVICES[s]).join(', ') || 'Non précisé'}</dd><dt>Impôt</dt><dd>{d.impots.join(', ') || 'Non précisé'}</dd>{mien && <><dt>Fichier</dt><dd>{mien.nom} ({tailleLisible(mien.taille)}), chiffré sur cet appareil</dd></>}</dl>
      {c?.role && <p>{c.role}</p>}
      {c?.prep && <><b>À préparer</b><ul>{c.prep.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {c?.cat === 'services' && <p className="tiny muted">Ce bouton ouvre le site officiel. VÉRIF-FISC ne demande et n’enregistre aucun mot de passe de ce site.</p>}
      {d.note && <Alerte niveau="alerte">{d.note}</Alerte>}
      {mien?.absent && <Alerte niveau="alerte">Le fichier n’est pas sur cet appareil. Les sauvegardes gardent la fiche, pas le fichier : ajoutez-le de nouveau.</Alerte>}
      <div className="row gap wrap bib-act">
        {la && <button type="button" className="btn primary" onClick={() => aller({ v: 'lire', id })}>📖 Lire</button>}
        {la && <button type="button" className="btn" onClick={async () => { const b = await fichierDe(mien); if (b) await telecharger(mien.nom, b); else setMsg('Ce fichier est abîmé. Ajoutez-le de nouveau.'); }}>⬇ Télécharger</button>}
        {c?.plein && <button type="button" className={'btn' + (la ? '' : ' primary')} onClick={() => onPlein(c.plein!)}>📖 Lire le texte intégral</button>}
        {c?.url && <a className={'btn' + (la || c.plein ? '' : ' primary')} href={c.url} target="_blank" rel="noopener noreferrer">🌐 {c.cat === 'services' ? 'Ouvrir' : 'Lire ou télécharger sur'} {new URL(c.url).hostname.replace('www.', '')}</a>}
        {c?.fiche && !c.plein && <button type="button" className="btn" onClick={() => onExtraits(c.fiche!)}>📚 Voir les extraits</button>}
        {!la && !c?.plein && c?.cat !== 'services' && <button type="button" className={'btn' + (c?.prive ? ' primary' : '')} onClick={() => aller({ v: 'ajout', pour: id })}>＋ {c?.url ? 'Garder ma copie hors ligne' : 'Ajouter mon exemplaire'}</button>}
      </div>
      {c?.prive && !la && <p className="tiny muted">{c.cat === 'cours' ? 'Ce cours appartient à son auteur.' : 'Ce document n’est pas publié par la DGI.'} L’application ne le diffuse pas : ajoutez votre exemplaire ou importez votre paquet de documents.</p>}
      {msg && <Alerte niveau="erreur">{msg}</Alerte>}
      {mien && <div className="row gap wrap">{!c && <button type="button" className="btn small" onClick={() => aller({ v: 'ajout', modifier: id })}>✏ Modifier la fiche</button>}<button type="button" className="btn small danger" onClick={async () => { if (await confirmer(`Supprimer « ${mien.titre} » de cet appareil ?`, 'Supprimer')) await onSuppr(); }}>Supprimer le fichier</button></div>}
    </div>
  );
}
function Lire({ d }: { d?: Mien }) { return d ? <div><h2 className="bib-h petit">{d.titre}</h2><Visionneuse d={d} /></div> : <p className="muted">Ouverture…</p>; }

function Ajout({ vue, miens, onFait }: { vue: Extract<Vue, { v: 'ajout' }>; miens: Mien[]; onFait: (id: string) => Promise<void> }) {
  const c = vue.pour ? CATALOGUE.find((x) => x.id === vue.pour) : undefined, modif = vue.modifier ? miens.find((m) => m.id === vue.modifier) : undefined, absent = vue.pour && !c ? miens.find((m) => m.id === vue.pour) : undefined;
  const [i, setI] = useState<Infos>(c ? infosDuCatalogue(c) : modif ?? absent ?? { titre: vue.titre ?? '', cat: vue.cat ?? 'autres', services: [], impots: [], rayon: 'Documents ajoutés' });
  const [f, setF] = useState<File | null>(null);
  const [etat, setEtat] = useState('');
  const [err, setErr] = useState('');
  const garder = async () => {
    setErr('');
    if (!modif && !f) { setErr('Choisissez d’abord un fichier.'); return; }
    if (!i.titre.trim()) { setErr('Donnez un titre au document.'); return; }
    setEtat('Enregistrement…');
    try {
      const n = { ...i, titre: i.titre.trim(), an: i.an || undefined };
      if (modif) { await modifierDoc(modif, n); await onFait(modif.id); return; }
      await onFait((await ajouterDoc(f!, n, vue.pour)).id);
    } catch (e) { setErr((e as Error).message); setEtat(''); }
  };
  const bascule = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  return (
    <div className="card">
      <h2 className="bib-h">{modif ? 'Modifier la fiche' : c ? 'Ajouter mon exemplaire' : 'Ajouter un document'}</h2>
      {c && <p><b>{c.titre}</b></p>}
      {!modif && <><label className="btn primary bib-choix">{f ? 'Changer de fichier' : '📎 Choisir le fichier'}<input type="file" accept={ACCEPTE_DOC} onChange={(e) => { const x = e.target.files?.[0]; if (!x) return; setF(x); setErr(''); if (!c && !i.titre) setI({ ...i, titre: x.name.replace(/\.\w+$/, '').replace(/[_]+/g, ' ') }); }} /></label>{f && <p className="tiny">{f.name} ({tailleLisible(f.size)})</p>}</>}
      {!c && <>
        <label className="field"><span>Titre</span><input value={i.titre} maxLength={300} onChange={(e) => setI({ ...i, titre: e.target.value })} /></label>
        <label className="field"><span>Rubrique</span><select value={i.cat} onChange={(e) => setI({ ...i, cat: e.target.value as Cat })}>{CATS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></label>
        <div className="grid"><label className="field"><span>Auteur (facultatif)</span><input value={i.auteur ?? ''} onChange={(e) => setI({ ...i, auteur: e.target.value })} /></label><label className="field"><span>Année (facultatif)</span><input inputMode="numeric" maxLength={4} value={i.an ?? ''} onChange={(e) => setI({ ...i, an: Number(e.target.value.replace(/\D/g, '')) || undefined })} /></label><label className="field"><span>Référence (facultatif)</span><input value={i.ref ?? ''} onChange={(e) => setI({ ...i, ref: e.target.value })} /></label></div>
        <fieldset className="bib-choixm"><legend>Service concerné</legend>{(Object.keys(SERVICES) as Service[]).map((s) => <button key={s} type="button" className={'chip' + (i.services.includes(s) ? ' on' : '')} aria-pressed={i.services.includes(s)} onClick={() => setI({ ...i, services: bascule(i.services, s) })}>{SERVICES[s]}</button>)}</fieldset>
        <fieldset className="bib-choixm"><legend>Impôt</legend>{IMPOTS_BIB.map((s) => <button key={s} type="button" className={'chip' + (i.impots.includes(s) ? ' on' : '')} aria-pressed={i.impots.includes(s)} onClick={() => setI({ ...i, impots: bascule(i.impots, s) })}>{s}</button>)}</fieldset></>}
      {err && <Alerte niveau="erreur">{err}</Alerte>}
      <div className="row gap wrap bib-act"><button type="button" className="btn primary" disabled={!!etat} onClick={garder}>{etat || (modif ? 'Enregistrer' : 'Ajouter')}</button></div>
      {!modif && <p className="tiny muted">Le fichier est chiffré et reste sur cet appareil. 40 Mo au plus.</p>}
    </div>
  );
}

function MesDocs({ miens, relire, aller }: { miens: Mien[]; relire: () => Promise<unknown>; aller: (v: Vue) => void }) {
  const [etat, setEtat] = useState('');
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [err, setErr] = useState('');
  const [choix, setChoix] = useState<Set<string> | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const [tout, setTout] = useState(false);
  const importer = async (f?: File) => {
    if (!f) return;
    setErr(''); setBilan(null); setEtat('Lecture du paquet…');
    try { setBilan(await importerPaquet(f, (a, b) => setEtat(`Document ${Math.min(a + 1, b)} sur ${b}…`))); } catch (e) { setErr((e as Error).message); }
    setEtat(''); if (champ.current) champ.current.value = ''; await relire();
  };
  const partager = async () => {
    if (!choix?.size) { setErr('Cochez au moins un document.'); return; }
    if (!(await confirmer(`Le paquet n’est pas chiffré : toute personne qui le reçoit peut lire ces ${choix.size} document(s). N’y mettez aucune donnée de contribuable. Continuer ?`, 'Créer le paquet'))) return;
    setErr(''); setEtat('Préparation du paquet…');
    try { await telecharger(`Paquet-${nomFichier(new Date().toISOString().slice(0, 10))}.zip`, await exporterPaquet('Paquet de documents', miens.filter((m) => choix.has(m.id)))); setChoix(null); } catch (e) { setErr((e as Error).message); }
    setEtat('');
  };
  const vus = tout || choix ? miens : miens.slice(0, 5);
  return (
    <section>
      <h2 className="h2">Mes documents{miens.length ? ` (${miens.length})` : ''}</h2>
      {!miens.length && <p className="muted">Ajoutez vos propres documents, ou importez un paquet reçu d’un collègue.</p>}
      {vus.map((m) => (choix ? <label key={m.id} className="bib-d bib-r"><input type="checkbox" checked={choix.has(m.id)} disabled={m.absent} onChange={() => { const n = new Set(choix); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); setChoix(n); }} /><span><b>{m.titre}</b><small>{tailleLisible(m.taille)}</small></span></label> : <Rang key={m.id} l={ligneMienne(m)} onClick={() => aller({ v: 'doc', id: m.id })} />))}
      {!tout && !choix && miens.length > 5 && <button type="button" className="btn link" onClick={() => setTout(true)}>Voir les {miens.length} documents</button>}
      <div className="row gap wrap bib-act">
        <label className="btn bib-choix" aria-disabled={!!etat}>📦 Importer un paquet<input ref={champ} type="file" accept=".zip,application/zip" disabled={!!etat} onChange={(e) => void importer(e.target.files?.[0])} /></label>
        {miens.some((m) => !m.absent) && !choix && <button type="button" className="btn" onClick={() => setChoix(new Set())}>Partager des documents</button>}
        {choix && <><button type="button" className="btn primary" disabled={!!etat} onClick={partager}>Créer le paquet ({choix.size})</button><button type="button" className="btn" onClick={() => setChoix(null)}>Annuler</button></>}
      </div>
      {etat && <p role="status" className="muted">{etat}</p>}
      {err && <Alerte niveau="erreur">{err}</Alerte>}
      {bilan && <Alerte niveau={bilan.erreurs.length ? 'alerte' : 'ok'}>« {bilan.titre} » : {bilan.ajoutes} document(s) ajouté(s).{bilan.erreurs.length > 0 && <details><summary>{bilan.erreurs.length} refusé(s)</summary>{bilan.erreurs.slice(0, 30).map((e) => <div key={e} className="tiny">{e}</div>)}</details>}</Alerte>}
    </section>
  );
}
