import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { declarerSaisie } from '../state/attente';
import { confirmer, informer } from '../ui/dialogue';
import { taux, listerDossiers, nouveauDossier, sauverDossier, supprimerDossier, type Dossier, type Parametres } from '../state/store';
import { Alerte, Card, Tabs } from '../ui/kit';
import { fmt } from '../engine/num';
import { activite, anomalies, aRedresser, avancement, court, synthese } from '../state/synthese';
import { poserTete } from '../ui/decor/tete';
import { Icone } from '../ui/decor/icones';
import { lireAgenda, type Agenda } from '../state/agenda';
import { AgendaVue, RappelAgenda, type VueAgenda } from './Agenda';
import { Aujourdhui, OuEnEst, resume, suivre } from './Copilote';
import type { Cible, Marques } from '../engine/copilote';
import { lireMarques, marquerConseil, reafficher } from '../state/copilote';
import { OngletIdentification, OngletProcedure } from './dossier/Identification';
import { OngletCSP } from './dossier/CSP';
import { aExpliquer, detecter } from '../engine/ecarts';
import { BilanDuDossier, BilanVue, RappelBilan } from './Bilan';
import { OngletAssistant } from './dossier/Assistant';
import { OngletEcarts } from './dossier/Ecarts';
import { OngletBalance } from './dossier/Balance';
import { OngletSurPlace } from './dossier/SurPlace';
import { OngletChefs } from './dossier/Chefs';
import { OngletAvis } from './dossier/Avis';
import { OngletControle } from './dossier/Controle';
import { OngletPieces } from './dossier/Pieces';
import { OngletRapport } from './dossier/Rapport';

type Ong = 'ident' | 'assistant' | 'pieces' | 'controle' | 'proc' | 'csp' | 'balance' | 'ecarts' | 'place' | 'chefs' | 'avis' | 'rapport';

const ACTES = { cree: { l: 'Dossier créé', i: 'dossiers' }, modifie: { l: 'Dossier modifié', i: 'dossiers' }, piece: { l: 'Pièce ajoutée', i: 'guide' }, controle: { l: 'Contrôle enregistré', i: 'calculs' } } as const;
const montant = (v: number) => { const c = court(v); return fmt(c.v, c.d) + c.s; };
/** Part des objectifs du contrôle sur place déjà traités (même compte que l'onglet « Sur place »). */
function Avance({ d }: { d: Dossier }) {
  const a = avancement(d), n = anomalies(d);
  if (!a) return null;
  return <span className="tdb-av"><small>Contrôle sur place : {fmt(a * 100, 0)} %{n ? `, ${n} anomalie${n > 1 ? 's' : ''}` : ''}</small><i><i style={{ width: `${a * 100}%` }} /></i></span>;
}

/** Écran quitté vers la bibliothèque : l'agenda, ou un dossier (vide : la liste). */
export type Depart = { vue: VueAgenda } | { dossier: string; /** Onglet à rouvrir au retour. */ cible?: Cible };
export interface LettreDemandee { id: string; dossier: string; pieces?: string[]; champs?: Record<string, string> }

export function Dossiers({ params, annonce, depart, onArticle, onLettre }: { params: Parametres; annonce?: ReactNode; depart?: Depart; onArticle: (base: string, de: Depart) => void; onLettre: (l: LettreDemandee, de: Depart) => void }) {
  const [liste, setListe] = useState<Dossier[] | null>(null);
  const [courant, setCourant] = useState<Dossier | null>(null);
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [vueAgenda, setVueAgenda] = useState<VueAgenda | null>(depart && 'vue' in depart ? depart.vue : null);
  const [bilan, setBilan] = useState(false);
  const [marques, setMarques] = useState<Marques | null>(null);
  const [cible, setCible] = useState<Cible | undefined>();
  const aRouvrir = useRef(depart && 'dossier' in depart ? depart.dossier : '');
  const ouvrir = (d: Dossier, vers?: Cible) => { setCible(vers); setCourant(d); };
  const charger = () => listerDossiers().then((l) => {
    const d = l.find((x) => x.id === aRouvrir.current); aRouvrir.current = '';
    if (d) ouvrir(d, depart && 'dossier' in depart ? depart.cible : undefined);
    setListe(l);
  });
  useEffect(() => {
    charger();
    lireAgenda().then(setAgenda).catch(() => undefined);
    lireMarques().then(setMarques).catch(() => setMarques({}));
  }, []);

  // En-tête : chiffres et carte de la liste, ou nom du dossier ouvert.
  useEffect(() => {
    if (courant || vueAgenda || !liste) return;
    if (bilan) { poserTete({ titre: 'Bilan pour le chef', sous: 'Résumé du mois' }); return; }
    const s = synthese(liste, params), t = court(s.total);
    poserTete({
      titre: 'Mes dossiers', grand: true, villes: s.villes,
      chiffres: [{ v: s.dossiers, l: s.dossiers > 1 ? 'dossiers' : 'dossier' }, { v: s.anomalies, l: s.anomalies > 1 ? 'anomalies' : 'anomalie', rouge: true }, { v: t.v, d: t.d, s: t.s, l: 'FC à redresser' }],
      note: s.nonSitues ? `${s.nonSitues} dossier${s.nonSitues > 1 ? 's' : ''} sans ville reconnue, non placé${s.nonSitues > 1 ? 's' : ''} sur la carte` : undefined,
    });
  }, [liste, courant, params, vueAgenda, bilan]);
  useEffect(() => () => poserTete(null), []);

  const suivis = useMemo(() => (liste && marques && agenda && !courant && !vueAgenda ? liste.map((d) => suivre(d, params, agenda.ajouts, marques)) : []), [liste, marques, params, agenda, courant, vueAgenda]);
  const marquer = (p: Promise<Marques>) => p.then(setMarques).catch(() => informer('L’enregistrement a échoué. Rien n’a été changé : réessayez.'));
  const suiviDe = new Map(suivis.map((x) => [x.d.id, x]));

  if (courant) return <DossierVue initial={courant} cible={cible} params={params} agenda={agenda} marques={marques} onAgenda={setAgenda} onMarque={(c, m) => marquer(marquerConseil(c, m))} onReafficher={() => marquer(reafficher(courant.id))} onArticle={(b, c) => onArticle(b, { dossier: courant.id, cible: c })} onLettre={(l, c) => onLettre(l, { dossier: courant.id, cible: c })} onFermer={() => { setCourant(null); charger(); }} />;
  if (vueAgenda) return agenda && liste ? <AgendaVue agenda={agenda} dossiers={liste} vue={vueAgenda} setVue={setVueAgenda} onAgenda={setAgenda} onFermer={() => { setVueAgenda(null); window.scrollTo(0, 0); }} onDossier={(d) => { setVueAgenda(null); ouvrir(d); }} onArticle={(b, vue) => onArticle(b, { vue })} /> : <p>Chargement…</p>;
  if (bilan) return agenda && marques && liste ? <BilanVue suivis={suivis} params={params} agenda={agenda} onFermer={() => { setBilan(false); window.scrollTo(0, 0); }} /> : <p>Chargement…</p>;
  const quand = (iso: string) => new Date(iso).toLocaleDateString('fr-FR');
  const recents = liste && liste.length > 5 ? liste.slice(0, 5) : [];
  const evenements = liste ? activite(liste) : [];
  return (
    <div>
      {annonce}
      <div className={suivis.length ? 'cp-2' : undefined}>
      <Aujourdhui suivis={suivis} onArticle={(b) => onArticle(b, { dossier: '' })} onMarque={(c, m) => marquer(marquerConseil(c, m))}
        onAller={(d, v) => ('lettre' in v ? onLettre({ id: v.lettre, pieces: v.pieces, champs: v.champs, dossier: d.id }, { dossier: '' }) : ouvrir(d, v))} />
      <div>
      {agenda && liste && <RappelAgenda agenda={agenda} dossiers={liste} onOuvrir={() => { setVueAgenda({ v: 'liste' }); window.scrollTo(0, 0); }} />}
      {agenda && suivis.length > 0 && <RappelBilan suivis={suivis} onOuvrir={() => setBilan(true)} />}
      <div className="row between wrap gap">
        <h2 className="h2">Dossiers de contrôle</h2>
        <button className="btn primary" onClick={async () => {
          const d = nouveauDossier();
          await sauverDossier(d);
          ouvrir(d);
        }}>+ Nouveau dossier</button>
      </div>
      {liste === null && <p>Chargement…</p>}
      {liste?.length === 0 && (
        <Alerte niveau="info">Aucun dossier. Créez un dossier pour suivre une mission : identification du contribuable (NIF), pièces, contrôle guidé par impôt, procédure, chefs de redressement, avis et rapport de vérification (PDF).</Alerte>
      )}
      {recents.length > 0 && <><h3 className="tdb-t">Récents</h3><div className="tdb-rec" key={recents[0].id}>{recents.map((d) => (
        <button key={d.id} className="tdb-r" onClick={() => ouvrir(d)}><b>{d.nom || '(dossier sans nom)'}</b><small>{d.ville || 'ville non indiquée'}</small><Avance d={d} /></button>
      ))}</div></>}
      {evenements.length > 0 && <><h3 className="tdb-t">Activité récente</h3><div className="tdb-act">{evenements.map((e, i) => (
        <button key={i} className="tdb-e" onClick={() => ouvrir(e.dossier)}><span className="tdb-i"><Icone nom={ACTES[e.quoi].i} /></span><span><b>{ACTES[e.quoi].l}</b><small>{e.dossier.nom || '(dossier sans nom)'}{e.detail ? `, ${e.detail}` : ''} · {quand(e.date)}</small></span></button>
      ))}</div><h3 className="tdb-t">Tous les dossiers ({liste!.length})</h3></>}
      <div className="cards">
        {liste?.map((d) => (
          <button key={d.id} className="dcard" onClick={() => ouvrir(d)}>
            <span className="row between gap"><b>{d.nom || '(dossier sans nom)'}</b>{d.chefs.length > 0 && <span className="st warn">{court(aRedresser(d, params)).v ? montant(aRedresser(d, params)) + ' FC' : 'à chiffrer'}</span>}</span>
            <span className="muted tiny">{d.numeroImpot ? 'NIF ' + d.numeroImpot + ' · ' : ''}{libType(d.typeControle)} · {d.periodeDebut || '…'} → {d.periodeFin || '…'}</span>
            <span className="tiny">{d.chefs.length} chef(s) de redressement · modifié le {new Date(d.modifieLe).toLocaleDateString('fr-FR')}</span>
            {suiviDe.has(d.id) && <span className="tiny cp-d">{resume(suiviDe.get(d.id)!)}</span>}
            <Avance d={d} />
          </button>
        ))}
      </div>
      </div>
      </div>
    </div>
  );
}

export const libType = (t: Dossier['typeControle']) =>
  ({ csp: 'Contrôle sur pièces', general: 'Vérification générale', ponctuel: 'Vérification ponctuelle', inopine: 'Vérification inopinée', contre: 'Contre-vérification (art. 45)' })[t];

function DossierVue({ initial, cible, params, agenda, marques, onAgenda, onMarque, onReafficher, onArticle, onLettre, onFermer }: {
  initial: Dossier; cible?: Cible; params: Parametres; agenda: Agenda | null; marques: Marques | null; onAgenda: (a: Agenda) => void; onMarque: (cle: string, m: 'fait' | 'masque') => void; onReafficher: () => void;
  onArticle: (base: string, retour?: Cible) => void; onLettre: (l: LettreDemandee, retour?: Cible) => void; onFermer: () => void;
}) {
  const [d, setD] = useState<Dossier>(initial);
  // Écran demandé par un conseil ; `n` remonte l'onglet quand on redemande le même.
  const [vers, setVers] = useState({ c: cible && 'onglet' in cible ? cible : undefined, n: 0 });
  const [ong, setOng] = useState<Ong>(vers.c?.onglet ?? 'ident');
  const [carte, setCarte] = useState(!vers.c);
  const onglets = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<'ok' | 'enregistrement' | 'erreur'>('ok');
  const t = useRef<number | undefined>(undefined);
  const brouillon = useRef(initial);
  const enAttente = useRef(false);
  useEffect(() => { poserTete({ titre: d.nom || 'Nouveau dossier', sous: [libType(d.typeControle), d.ville].filter(Boolean).join(', ') }); }, [d.nom, d.typeControle, d.ville]);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  /** Enregistre tout de suite ce qui attend (le brouillon est toujours la dernière version saisie). */
  const enregistrer = useCallback(async () => {
    window.clearTimeout(t.current);
    if (!enAttente.current) return;
    enAttente.current = false;
    try { await sauverDossier(brouillon.current); if (!enAttente.current) setEtat('ok'); } catch { enAttente.current = true; setEtat('erreur'); }
  }, []);
  // Déconnexion, arrière-plan, mise à jour ou changement d'onglet : la saisie part aussitôt.
  useEffect(() => { const oter = declarerSaisie(enregistrer); return () => { void enregistrer(); oter(); }; }, [enregistrer]);

  const maj = (p: Partial<Dossier> | ((x: Dossier) => Partial<Dossier>)) => {
    const x = brouillon.current;
    brouillon.current = { ...x, ...(typeof p === 'function' ? p(x) : p) };
    enAttente.current = true;
    setD(brouillon.current); setEtat('enregistrement');
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => void enregistrer(), 400);
  };

  const suivi = useMemo(() => marques && agenda && suivre(d, params, agenda.ajouts, marques), [d, params, agenda, marques]);
  const nbEcarts = useMemo(() => aExpliquer(detecter(d, (id) => taux(params, id)).ecarts, d).length, [d, params]);
  /** Quitte le dossier seulement si la saisie est bien enregistrée. */
  const quitter = async (f: () => void) => { await enregistrer(); if (!enAttente.current) f(); };
  const retour: Cible | undefined = ong === 'ecarts' ? { onglet: 'ecarts' } : undefined;
  const aller = (v: Cible) => {
    if ('lettre' in v) { void quitter(() => onLettre({ id: v.lettre, pieces: v.pieces, champs: v.champs, dossier: d.id }, retour)); return; }
    setVers((x) => ({ c: v, n: x.n + 1 })); setOng(v.onglet); setCarte(false);
    window.setTimeout(() => { const e = onglets.current; if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 90)); }, 30);
  };

  return (
    <div>
      <div className="row between wrap">
        <button className="btn small" onClick={async () => { await enregistrer(); if (!enAttente.current) onFermer(); }}>← Dossiers</button>
        <span className={'tiny ' + (etat === 'erreur' ? 'err' : 'muted')}>{etat === 'ok' ? '✓ Enregistré (chiffré)' : etat === 'enregistrement' ? 'Enregistrement…' : 'Erreur d’enregistrement'}</span>
      </div>
      <h2 className="hors-ecran">{d.nom || 'Nouveau dossier'}</h2>
      {suivi && <OuEnEst suivi={suivi} total={aRedresser(d, params)} ouvert={carte} setOuvert={setCarte} onReafficher={onReafficher} onMarque={onMarque} onAller={(_, v) => aller(v)} onArticle={(b) => void quitter(() => onArticle(b))} />}
      <div ref={onglets} />
      <Tabs value={ong} onChange={(o) => { setVers((x) => ({ c: undefined, n: x.n })); setOng(o); setCarte(false); }} tabs={[
        { v: 'ident', l: 'Contribuable' }, { v: 'assistant', l: 'Assistant' }, { v: 'pieces', l: `Pièces et données (${d.pieces.length})` }, { v: 'controle', l: 'Contrôle guidé' },
        { v: 'proc', l: 'Procédure' }, { v: 'csp', l: 'Contrôle sur pièces' }, { v: 'balance', l: 'Balance' }, { v: 'ecarts', l: nbEcarts ? `Écarts (${nbEcarts})` : 'Écarts' },
        { v: 'place', l: 'Sur place' }, { v: 'chefs', l: `Redressements (${d.chefs.length})` }, { v: 'avis', l: 'Avis' }, { v: 'rapport', l: 'Rapport' }]} />
      {ong === 'ident' && <OngletIdentification d={d} maj={maj} params={params} />}
      {ong === 'assistant' && (suivi && agenda ? <OngletAssistant key={vers.n} depart={vers.c?.demande} d={d} suivi={suivi} agenda={agenda} params={params} onAgenda={onAgenda} onAller={aller} onArticle={(b, demande) => void quitter(() => onArticle(b, { onglet: 'assistant', demande }))} /> : <p>Chargement…</p>)}
      {ong === 'pieces' && <OngletPieces d={d} maj={maj} />}
      {ong === 'controle' && <OngletControle key={vers.n} depart={vers.c} d={d} maj={maj} params={params} onArticle={(b, module, periode) => void quitter(() => onArticle(b, { onglet: 'controle', module, periode }))} />}
      {ong === 'rapport' && suivi && agenda && <BilanDuDossier suivi={suivi} params={params} agenda={agenda} maj={maj} />}
      {ong === 'rapport' && <OngletRapport d={d} maj={maj} params={params} />}
      {ong === 'proc' && <OngletProcedure d={d} maj={maj} params={params} />}
      {ong === 'csp' && <OngletCSP d={d} maj={maj} params={params} />}
      {ong === 'balance' && <OngletBalance d={d} maj={maj} />}
      {ong === 'ecarts' && <OngletEcarts d={d} maj={maj} params={params} onAller={aller} onArticle={(b) => void quitter(() => onArticle(b, retour))} />}
      {ong === 'place' && <OngletSurPlace d={d} maj={maj} />}
      {ong === 'chefs' && <OngletChefs key={vers.n} depart={vers.c?.chef} d={d} maj={maj} params={params} />}
      {ong === 'avis' && <OngletAvis key={vers.n} reponse={vers.c?.reponse} d={d} maj={maj} params={params} />}
      <Card title="Supprimer le dossier">
        <button className="btn danger small" onClick={async () => {
          if (await confirmer('Supprimer définitivement ce dossier ?', 'Supprimer')) {
            window.clearTimeout(t.current); enAttente.current = false;
            await supprimerDossier(d.id); void reafficher(d.id).catch(() => undefined);
            onFermer();
          }
        }}>Supprimer</button>
      </Card>
    </div>
  );
}
