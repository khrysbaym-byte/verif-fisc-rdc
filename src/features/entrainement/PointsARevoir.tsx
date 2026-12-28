import { useEffect, useMemo, useState } from 'react';
import { sujetsARevoir, type Sujet } from '../../engine/apprentissage';
import { fmtSource } from '../../knowledge/sources';
import { FICHES } from '../../knowledge/guide';
import { banqueFixe } from '../../knowledge/quiz/banque';
import { FICHE_MATIERE } from '../../knowledge/quiz/liens';
import { MATIERES, type Matiere } from '../../knowledge/quiz/types';
import { listerDossiers } from '../../state/store';
import { statTravail, type Progression } from '../progression';
import { ARelire, Etoile } from './QuestionsDuDossier';

const s = (n: number) => (n > 1 ? 's' : '');
const bilan = (x: Sujet) => (x.total ? `${x.ok} bonne${s(x.ok)} réponse${s(x.ok)} sur ${x.total}.` : 'Pas encore de réponse.');
const lien = (x: Sujet) => (x.commun ? ' Utile pour tous vos dossiers.' : x.dossiers ? ` Impôt de ${x.dossiers} dossier${s(x.dossiers)}.` : '');

/** Accueil du Quiz : trois sujets au plus. Rien sans réponse ni dossier. */
export function PointsARevoir({ p, onOuvrir }: { p: Progression; onOuvrir: (m: Matiere) => void }) {
  const [modules, setModules] = useState<string[][]>([]);
  // Seul l'impôt des contrôles saisis est lu ; rien du dossier n'est recopié.
  useEffect(() => { let vivant = true; listerDossiers().then((l) => { if (vivant) setModules(l.map((d) => [...new Set(Object.values(d.controles).filter((c) => Object.keys(c.valeurs).length).map((c) => c.module))])); }).catch(() => undefined); return () => { vivant = false; }; }, []);
  const sujets = useMemo(() => sujetsARevoir((m) => statTravail(p, m), Object.keys(MATIERES) as Matiere[], modules), [p, modules]);
  if (!sujets.length) return null;
  return <section className="cp ap">
    <div className="cp-h"><Etoile /><div><h2>Vos points à revoir</h2><p>D’après vos réponses et les impôts de vos dossiers</p></div></div>
    <ul className="ap-l">{sujets.map((x, i) => <li key={x.matiere}><div>{MATIERES[x.matiere]}<small>{bilan(x)}{lien(x)}</small></div><button type="button" className={'btn small' + (i ? '' : ' primary')} onClick={() => onOuvrir(x.matiere)}>{x.total ? 'Revoir' : 'Découvrir'}</button></li>)}</ul>
  </section>;
}

/** Un sujet : la fiche ou les règles à relire, puis cinq questions. */
export function RevoirSujet({ m, p, onQuestions }: { m: Matiere; p: Progression; onQuestions: () => void }) {
  const fiche = FICHES.find((f) => f.id === FICHE_MATIERE[m]);
  const regles = useMemo(() => {
    const l = banqueFixe().filter((q) => q.matiere === m && !q.etapes?.length && (q.type === 'qcm' || q.type === 'vraifaux'));
    const manquees = p.ratees.flatMap((i) => l.filter((q) => q.id === i));
    // Sans fiche dans le Guide : les règles des premières questions de la matière, avec leur article.
    const base = fiche ? [] : l.filter((q) => !/^(texte|taux):/.test(q.id)).sort((a, b) => a.niveau - b.niveau);
    return { manquees: manquees.slice(0, 4), base: base.filter((q) => !manquees.includes(q)).slice(0, 4) };
  }, [m, p.ratees, fiche]);
  return <section className="cp ap">
    <h2>{MATIERES[m]}</h2>
    {regles.manquees.length > 0 && <><h3>Vos dernières erreurs</h3><ul className="ap-l">{regles.manquees.map((q) => <ARelire key={q.id} q={q} />)}</ul></>}
    {fiche && <><h3>{fiche.titre}</h3><ul className="pts">{fiche.points.map((x, i) => <li key={i}>{x}</li>)}</ul><p className="n">Source : {fiche.sources.map((x) => fmtSource(x)).join(' ; ')}</p></>}
    {regles.base.length > 0 && <><h3>À retenir</h3><ul className="ap-l">{regles.base.map((q) => <ARelire key={q.id} q={q} />)}</ul></>}
    <div className="cp-b"><button type="button" className="btn primary" onClick={onQuestions}>5 questions</button></div>
  </section>;
}
