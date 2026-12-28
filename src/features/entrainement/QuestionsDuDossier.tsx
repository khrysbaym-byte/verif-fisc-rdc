import { useEffect, useRef, useState } from 'react';
import { complet, questionsDuControle, type Choix } from '../../engine/apprentissage';
import type { Module, Resultat } from '../../engine/controle';
import { baseDe } from '../../knowledge/quiz/liens';
import type { Question } from '../../knowledge/quiz/types';
import { enregistrerReponseDossier, lireProgression, proposerQuestions, questionsProposees, sauverProgression } from '../progression';
import { QuestionCarte } from './QuestionCarte';
import { abrege } from './Session';

/** Série en cours d'un contrôle. Gardée en mémoire seulement, pour revenir au même endroit après la lecture d'un article. */
interface Serie { choix: Choix; reps: boolean[]; ouverte: boolean }
const SERIES = new Map<string, Serie | 'refus'>();
export const serieOuverte = (cle: string) => { const s = SERIES.get(cle); return !!s && s !== 'refus' && s.ouverte; };

export const Etoile = () => <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" /><path d="M24 9l4.2 10.8L39 24l-10.8 4.2L24 39l-4.2-10.8L9 24l10.8-4.2z" /></svg>;

type Controle = { cle: string; mod: Module; periode: string; ancien: boolean; res: Resultat; modifies: Record<string, number> };
async function choisir(c: Controle, sauf: string[] = []): Promise<Choix> {
  const { vues, ratees } = await lireProgression();
  return questionsDuControle({ module: c.mod.id, periode: c.periode, ancien: c.ancien, resultat: c.res, memoire: { vues, ratees }, modifies: c.modifies, sauf });
}

/** Sous le verdict : trois questions, facultatives. */
export function PropositionQuestions({ onOuvrir, ...c }: Controle & { onOuvrir: () => void }) {
  const [choix, setChoix] = useState<Choix | null>(null);
  const [etat, setEtat] = useState(SERIES.get(c.cle));
  const [arrete, setArrete] = useState(false);
  const pret = complet(c.res), signature = c.res.manquements.map((x) => x.id).join();
  useEffect(() => {
    let vivant = true;
    setEtat(SERIES.get(c.cle)); setChoix(null); setArrete(false);
    if (pret) void questionsProposees().then((oui) => (oui ? choisir(c) : null)).then((x) => { if (vivant) setChoix(x); });
    return () => { vivant = false; };
  }, [c.cle, pret, signature]);
  if (arrete) return <p className="ap tiny muted" role="status">Ces questions ne seront plus proposées. Pour les retrouver : Réglages, {'«\u00a0Questions après un contrôle\u00a0»'}.</p>;
  if (!pret || !choix?.questions.length || etat === 'refus') return null;
  const ouvrir = (s: Serie) => { SERIES.set(c.cle, s); onOuvrir(); };
  const n = choix.questions.length, q = (k: number) => `${k} question${k > 1 ? 's' : ''}`;
  if (etat) {
    const total = etat.choix.questions.length, fini = etat.reps.length >= total;
    return <section className="cp ap">
      <div className="cp-h"><Etoile /><div><h2>{fini ? `${etat.reps.filter(Boolean).length} sur ${total}` : 'Vos questions sont commencées'}</h2><p>{fini ? 'Questions sur ce contrôle : faites.' : `Il en reste ${total - etat.reps.length}.`}</p></div></div>
      <div className="cp-b"><button type="button" className="btn" onClick={() => (fini ? ouvrir({ choix, reps: [], ouverte: true }) : ouvrir({ ...etat, ouverte: true }))}>{fini ? `${n} autre${n > 1 ? 's' : ''} question${n > 1 ? 's' : ''}` : 'Continuer'}</button></div>
    </section>;
  }
  return <section className="cp ap">
    <div className="cp-h"><Etoile /><div><h2>{q(n)} sur {choix.surLePoint === n ? 'ce point' : 'cet impôt'} ?</h2><p>Facultatif. Sans chronomètre.</p></div></div>
    <p className="n">{choix.surLePoint === n ? `Point relevé : ${choix.point}.` : choix.surLePoint ? `Point relevé : ${choix.point}. ${q(choix.surLePoint)} sur ce point, le reste sur l’impôt contrôlé.` : c.res.manquements.length ? 'La banque n’a pas de question sur les points relevés : celles-ci portent sur l’impôt contrôlé.' : 'Elles portent sur l’impôt contrôlé.'}</p>
    <div className="cp-b"><button type="button" className="btn primary" onClick={() => ouvrir({ choix, reps: [], ouverte: true })}>Commencer</button><button type="button" className="btn" onClick={() => { SERIES.set(c.cle, 'refus'); setEtat('refus'); }}>Pas maintenant</button></div>
    <button type="button" className="cp-m" onClick={() => void proposerQuestions(false).then(() => setArrete(true))}>Ne plus proposer</button>
  </section>;
}

/** Les questions, puis le résultat, à la place du contrôle. */
export function QuestionsDuDossier({ onRetour, onArticle, ...c }: Controle & { onRetour: () => void; onArticle?: (base: string) => void }) {
  const [serie, setSerie] = useState(() => SERIES.get(c.cle) as Serie);
  const [i, setI] = useState(serie.reps.length);
  const haut = useRef<HTMLDivElement>(null);
  useEffect(() => { const e = haut.current; if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 90)); }, [i, serie.choix]);
  const poser = (s: Serie) => { SERIES.set(c.cle, s); setSerie(s); };
  const retour = () => { SERIES.set(c.cle, { ...serie, ouverte: false }); onRetour(); };
  const qs = serie.choix.questions, q: Question | undefined = qs[i];
  const repondre = (ok: boolean) => {
    poser({ ...serie, reps: [...serie.reps, ok] });
    void lireProgression().then((p) => sauverProgression(enregistrerReponseDossier(p, q!, ok)));
  };
  if (q) return <div ref={haut} className="ap">
    <QuestionCarte key={q.id} q={q} rang={i + 1} total={qs.length} libre onRepondu={repondre} onSuivante={() => setI(i + 1)} />
    <button type="button" className="btn" onClick={retour}>← Revenir au dossier</button>
  </div>;
  const bonnes = serie.reps.filter(Boolean).length, fausses = qs.filter((_, k) => !serie.reps[k]);
  return <div ref={haut}><section className="cp ap">
    <h2>{bonnes} bonne{bonnes > 1 ? 's' : ''} réponse{bonnes > 1 ? 's' : ''} sur {qs.length}</h2>
    {fausses.length > 0 && <><p className="n">À relire :</p><ul className="ap-l">{fausses.map((x) => <ARelire key={x.id} q={x} onArticle={onArticle} />)}</ul><p className="n">{fausses.length > 1 ? 'Ces questions reviendront' : 'Cette question reviendra'} dans Quiz, {'«\u00a0À retravailler\u00a0»'}.</p></>}
    <div className="cp-b"><button type="button" className="btn primary" onClick={retour}>Revenir au dossier</button>
      <button type="button" className="btn" onClick={() => void choisir(c, qs.map((x) => x.id)).then((x) => (x.questions.length ? x : choisir(c))).then((choix) => { poser({ choix, reps: [], ouverte: true }); setI(0); })}>D’autres questions</button></div>
    <p className="n">Ces résultats restent sur cet appareil. Le chef ne les voit pas, et ils ne comptent pas dans le classement.</p>
  </section></div>;
}

/** Question manquée : la règle, sa référence, et l'article quand il est consultable. */
export function ARelire({ q, onArticle }: { q: Question; onArticle?: (base: string) => void }) {
  const base = baseDe(q);
  return <li><div><b>{abrege(q)}</b>{q.correction.map((x, k) => <small key={k}>{x}</small>)}<small>§ {q.fiche.texte}{q.fiche.article ? `, art. ${q.fiche.article.replace(/^art\. /, '')}` : ''}</small></div>
    {base && onArticle && <button type="button" className="btn small" onClick={() => onArticle(base)}>Lire</button>}</li>;
}
