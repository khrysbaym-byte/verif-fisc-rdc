import { useEffect, useMemo, useRef, useState } from 'react';
import { jourLocal } from '../engine/dates';
import { fmt } from '../engine/num';
import { bilanDossier, bilanMois, dossiersDuMois, garderBilans, lireBilans, moisLisible, moisVoisin, type SaisieMois } from '../state/bilan';
import type { Agenda } from '../state/agenda';
import { declarerSaisie } from '../state/attente';
import { nomAgent, type Dossier, type Parametres } from '../state/store';
import { informer, telecharger } from '../ui/dialogue';
import type { Suivi } from './Copilote';

const F = (v: number) => fmt(v, Number.isInteger(v) ? 0 : 2);
const Icone = () => <svg viewBox="0 0 48 48" aria-hidden="true" className="bl-i"><path d="M12 6h17l8 8v28H12z" /><path className="j" d="M18 34v-6M24 34V22M30 34v-9" /></svg>;
const Envoi = () => <p className="bl-n">Rien n’est envoyé. Vous transmettez vous-même le fichier.</p>;
const creer = async (nom: string, faire: () => Promise<Blob>) => { try { await telecharger(nom, await faire()); } catch { await informer('Le fichier n’a pas pu être créé. Réessayez.'); } };

/** Carte de l'accueil. */
export function RappelBilan({ suivis, onOuvrir }: { suivis: Suivi[]; onOuvrir: () => void }) {
  const mois = jourLocal().slice(0, 7), l = dossiersDuMois(suivis, mois), m = moisLisible(mois), n = l.length, a = l.filter((x) => x.d.notification.slice(0, 7) === mois).length;
  return <button type="button" className="cp-r" onClick={onOuvrir}><Icone /><span><strong>Bilan pour le chef</strong><small>{m[0].toUpperCase() + m.slice(1)} : {n} dossier{n > 1 ? 's' : ''}, {a ? `${a} avis notifié${a > 1 ? 's' : ''}` : 'aucun avis notifié'}</small></span><span className="btn small" aria-hidden="true">Préparer</span></button>;
}

export function BilanVue({ suivis, params, agenda, onFermer }: { suivis: Suivi[]; params: Parametres; agenda: Agenda; onFermer: () => void }) {
  const actuel = jourLocal().slice(0, 7), [mois, setMois] = useState(actuel), [tout, setTout] = useState<Record<string, SaisieMois> | null>(null);
  useEffect(() => { lireBilans().then(setTout).catch(() => setTout({})); window.scrollTo(0, 0); }, []);
  // La saisie part après une courte pause, et aussitôt en cas de déconnexion ou de changement d'écran.
  const attente = useRef<Record<string, SaisieMois> | null>(null), t = useRef<number | undefined>(undefined);
  const garder = async () => { window.clearTimeout(t.current); const a = attente.current; if (!a) return; attente.current = null; try { await garderBilans(a); } catch { attente.current ??= a; } };
  useEffect(() => { const oter = declarerSaisie(garder); return () => { void garder(); oter(); }; }, []);
  const x = tout?.[mois] ?? {}, exclus = x.exclus ?? [];
  const noter = (p: SaisieMois) => { const n = { ...tout, [mois]: { ...x, ...p } }; setTout(n); attente.current = n; window.clearTimeout(t.current); t.current = window.setTimeout(() => void garder(), 400); };
  const tous = useMemo(() => dossiersDuMois(suivis, mois).map((s) => bilanDossier(s, params, agenda)), [suivis, params, agenda, mois]);
  const b = bilanMois(tous.filter((d) => !exclus.includes(d.id)), mois), m = moisLisible(mois);
  const aller = (pas: number) => { void garder(); setMois(moisVoisin(mois, pas)); };
  return (
    <div>
      <button type="button" className="btn small" onClick={() => { void garder(); onFermer(); }}>← Dossiers</button>
      <section className="cp bl" aria-label="Bilan du mois">
        <div className="bl-m"><button type="button" className="btn" aria-label="Mois précédent" onClick={() => aller(-1)}>‹</button><b aria-live="polite">{m[0].toUpperCase() + m.slice(1)}</b><button type="button" className="btn" aria-label="Mois suivant" disabled={mois >= actuel} onClick={() => aller(1)}>›</button></div>
        <div className="bl-k"><div><b>{b.dossiers.length}</b><small>dossier{b.dossiers.length > 1 ? 's suivis' : ' suivi'}</small></div><div><b>{b.notifies}</b><small>avis notifié{b.notifies > 1 ? 's' : ''} ce mois</small></div><div><b>{F(b.montantNotifie)}</b><small>FC notifiés ce mois</small></div><div><b>{F(b.total)}</b><small>FC, total des dossiers</small></div></div>
        {mois < actuel && <p className="bl-n">Les étapes et les montants sont ceux d’aujourd’hui, pas ceux de la fin du mois choisi.</p>}
        <h3>Dossiers à mettre dans le bilan</h3>
        {tous.length ? <ul className="bl-l">{tous.map((d) => <li key={d.id}><label><input type="checkbox" disabled={!tout} checked={!exclus.includes(d.id)} onChange={(e) => noter({ exclus: e.target.checked ? exclus.filter((i) => i !== d.id) : [...exclus, d.id] })} /><span>{d.nom}<small>{d.ouEnEst}</small></span><b>{d.total ? F(d.total) + ' FC' : 'aucun'}</b></label></li>)}</ul> : <p className="bl-n">Aucun dossier n’existait encore ce mois-là.</p>}
        <label className="field"><span>Votre message au chef (facultatif)</span><textarea rows={3} maxLength={1500} disabled={!tout} value={x.message ?? ''} onChange={(e) => noter({ message: e.target.value })} /></label>
        <div className="cp-b"><button type="button" className="btn primary" disabled={!tout || !b.dossiers.length} onClick={() => void creer(`bilan-${mois}.pdf`, async () => (await import('../pdf/bilan')).bilanMoisPDF(b, { agent: nomAgent(), message: x.message ?? '', jour: jourLocal() }))}>Créer le PDF du mois</button></div>
        <Envoi />
      </section>
    </div>
  );
}

/** Dans l'onglet « Rapport » d'un dossier. */
export function BilanDuDossier({ suivi, params, agenda, maj }: { suivi: Suivi; params: Parametres; agenda: Agenda; maj: (p: Partial<Dossier>) => void }) {
  const { d } = suivi, b = useMemo(() => bilanDossier(suivi, params, agenda), [suivi, params, agenda]);
  const [s, setS] = useState({ etape: true, redressements: true, ecarts: true, reste: true });
  const p = b.echeances.find((e) => !e.passee) ?? b.echeances.at(-1), n = b.pieces.length, r = d.chefs.length;
  const autres = b.incomplets + b.erreurs.length;
  const l = [
    ['etape', 'Étape et prochaine échéance', b.ouEnEst + (p ? `. ${p.passee ? 'Échéance passée' : 'Échéance'} : ${p.date.split('-').reverse().join('/')}` : '')],
    ['redressements', 'Redressements', r ? `${r} redressement${r > 1 ? 's' : ''}, ${F(b.total)} FC` : 'aucun'],
    ['ecarts', 'Écarts à expliquer', b.ecarts.length ? `${b.ecarts.length} écart${b.ecarts.length > 1 ? 's' : ''}` : 'aucun'],
    ['reste', 'Pièces et points qui restent', [n && `${n} pièce${n > 1 ? 's manquent' : ' manque'}`, autres && `${autres} point${autres > 1 ? 's' : ''} à corriger`].filter(Boolean).join(', ') || 'rien à signaler'],
  ] as const;
  return (
    <section className="cp bl" aria-label="Bilan du dossier">
      <div className="cp-h"><Icone /><div><h2>Bilan du dossier</h2><p>Pour le chef, tiré de vos saisies. Une page en général.</p></div></div>
      <ul className="bl-l">{l.map(([k, t, q]) => <li key={k}><label><input type="checkbox" checked={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} /><span>{t}<small>{q}</small></span></label></li>)}</ul>
      <label className="field"><span>Votre message au chef (facultatif)</span><textarea rows={3} maxLength={1500} value={d.messageChef ?? ''} onChange={(e) => maj({ messageChef: e.target.value })} /></label>
      <div className="cp-b"><button type="button" className="btn primary" disabled={!Object.values(s).some(Boolean)} onClick={() => void creer(`bilan-${(d.numeroImpot || d.nom || 'dossier').replace(/[^\w-]+/g, '_')}.pdf`, async () => (await import('../pdf/bilan')).bilanDossierPDF(b, { agent: nomAgent(), message: d.messageChef ?? '', jour: jourLocal(), sections: s }))}>Créer le PDF du dossier</button></div>
      <Envoi />
    </section>
  );
}
