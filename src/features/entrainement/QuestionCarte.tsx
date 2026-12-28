import { useEffect, useRef, useState } from 'react';
import { fmt } from '../../engine/num';
import { SaisieNombre } from '../../ui/kit';
import { fmtSource } from '../../knowledge/sources';
import { corriger, parseReponse } from '../../knowledge/quiz/tirage';
import { MATIERES, NIVEAUX, NOM_REGIME, type Formule, type Question } from '../../knowledge/quiz/types';
import { Anneau, DUREE_QUESTION, useCompte } from '../../ui/Chrono';
import { jouerResultat } from '../../ui/son';
import { pointsQuestion } from '../progression';

export const DELAI_AUTO = 40; // secondes avant la question suivante (consigne de l'utilisateur)
const LETTRES = 'ABCDEFGH';

export function BadgesQ({ q }: { q: Question }) {
  const niv = NIVEAUX[q.niveau - 1];
  return (
    <div>
      <span className="puce" style={{ background: niv.c, color: '#fff', borderColor: niv.c, cursor: 'default' }}>{niv.l}</span>
      <span className="puce v">{MATIERES[q.matiere]}</span>
      <span className="puce o">{NOM_REGIME[q.regime]}</span>
      {q.genere && <span className="puce g" title="Données tirées au hasard ; formule et règles issues des documents cités">Cas généré (données fictives)</span>}
    </div>
  );
}

export function TableFormule({ f }: { f: Formule }) {
  const val = (x: number) => (Math.abs(x) < 1 && x !== 0 && !Number.isInteger(x) ? fmt(x * 100, 2) + ' %' : fmt(x, Number.isInteger(x) ? 0 : 2));
  return (
    <>
      <h4>Formule</h4>
      <div className="ent-formule">{f.expression.split(' ; ').join('\n')}</div>
      <div style={{ overflowX: 'auto' }}>
        <table className="ent-lettres">
          <thead><tr><th>Lettre</th><th>Élément de l’énoncé</th><th>Valeur</th><th>Base légale ou source</th></tr></thead>
          <tbody>
            {f.lettres.map((l, i) => (
              <tr key={i}><td className="L">{l.lettre}</td><td>{l.designation}{l.calcul ? <div className="tiny muted">= {l.calcul}</div> : null}</td><td className="mono">{val(l.valeur)}</td><td>{l.base}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function FicheRef({ q }: { q: Question }) {
  const f = q.fiche;
  return (
    <div className="ent-fiche">
      <b>Fiche de référence</b>
      <table><tbody>
        <tr><td>Pays</td><td>République démocratique du Congo</td></tr>
        <tr><td>Matière</td><td>{MATIERES[q.matiere]}</td></tr>
        <tr><td>Texte</td><td>{f.texte}</td></tr>
        {f.article && <tr><td>Article</td><td>{f.article}</td></tr>}
        {f.version && <tr><td>Version</td><td>{f.version}</td></tr>}
        {f.vigueur && <tr><td>Vigueur</td><td>{f.vigueur}</td></tr>}
        <tr><td>Source</td><td>{fmtSource(f.source)}</td></tr>
        <tr><td>Vérifiée le</td><td>{f.validee.split('-').reverse().join('/')}</td></tr>
      </tbody></table>
    </div>
  );
}

/**
 * Carte d'une question. `differe` (examen) : pas de correction affichée, la réponse est seulement enregistrée.
 * `auto` : après « Vérifier », compte à rebours de 40 s puis question suivante (bouton « Rester »).
 * Temps de réponse : 1 min 30 par question (par étape pour un dossier) ; à zéro, la question compte comme sans réponse.
 */
export function QuestionCarte({ q, rang, total, differe, auto, libre, onRepondu, onSuivante }: {
  q: Question; rang: number; total: number; differe?: boolean; auto?: boolean; /** Depuis un dossier : ni chronomètre, ni son, ni points. */ libre?: boolean;
  onRepondu: (ok: boolean, reponse: string) => void; onSuivante: () => void;
}) {
  const [choix, setChoix] = useState<number | null>(null);
  const [saisie, setSaisie] = useState<string[]>([]);
  const [verifie, setVerifie] = useState(false);
  const [ok, setOk] = useState(false);
  const [reste, setReste] = useState(DELAI_AUTO);
  const [pause, setPause] = useState(false);
  const [expire, setExpire] = useState(false);
  const duree = DUREE_QUESTION * (q.etapes?.length ?? 1);
  const [finA, setFinA] = useState(() => Date.now() + duree * 1000);
  const suiv = useRef(onSuivante);
  suiv.current = onSuivante;

  useEffect(() => { setChoix(null); setSaisie([]); setVerifie(false); setOk(false); setReste(DELAI_AUTO); setPause(false); setExpire(false); setFinA(Date.now() + duree * 1000); }, [q.id, duree]);

  useEffect(() => {
    if (!verifie || !auto || pause || differe) return;
    if (reste <= 0) { suiv.current(); return; }
    const t = window.setTimeout(() => setReste((x) => x - 1), 1000);
    return () => window.clearTimeout(t);
  }, [verifie, auto, pause, reste, differe]);

  const aChoix = q.type === 'qcm' || q.type === 'vraifaux' || q.type === 'cas';
  const nbSaisies = q.etapes?.length ?? 1;
  const pret = aChoix ? choix !== null : Array.from({ length: nbSaisies }, (_, i) => Number.isFinite(parseReponse(saisie[i] ?? ''))).every(Boolean);

  const tempsRestant = useCompte(libre ? null : finA, !verifie, () => {
    if (verifie) return;
    setExpire(true); setOk(false); setVerifie(true); onRepondu(false, '');
    if (differe) onSuivante();
  });

  const verifier = () => {
    let res: boolean;
    let rep: string;
    if (aChoix) { res = corriger(q, choix!); rep = String(choix); }
    else if (q.etapes) { res = q.etapes.every((_, i) => corriger(q, saisie[i] ?? '', i)); rep = saisie.join(' | '); }
    else { res = corriger(q, saisie[0] ?? ''); rep = saisie[0] ?? ''; }
    setOk(res); setVerifie(true); onRepondu(res, rep);
    if (!differe && !libre) jouerResultat(res);
    if (differe) onSuivante();
  };

  const corrVisible = verifie && !differe;
  return (
    <div className={'card q-carte' + (corrVisible ? (ok ? ' q-juste' : ' q-faux') : '')}>
      <div className="row between gap">
        <span className="tiny muted">{total ? `Question ${rang} sur ${total}` : `Question ${rang} (série continue)`}</span>
        {!verifie && !libre && <Anneau reste={tempsRestant} total={duree} />}
        {corrVisible && ok && !libre && <span className="q-points">+{pointsQuestion(q)}</span>}
      </div>
      {total > 0 && <div className="ent-prog clair" style={{ margin: '4px 0 8px' }}><i style={{ width: `${(100 * rang) / total}%`, background: 'var(--pri2)' }} /></div>}
      <BadgesQ q={q} />
      {q.titre && <h3 style={{ marginTop: 8 }}>{q.titre}</h3>}
      {q.faits && (<><h4>1. Les faits</h4><p>{q.faits}</p><h4>2. Le problème juridique</h4><p>{q.probleme}</p><h4>3. La question</h4></>)}
      <p><b>{q.enonce}</b></p>

      {aChoix && q.choix!.map((c, i) => {
        const cls = corrVisible ? (i === q.bonne ? 'bon' : i === choix ? 'mauvais' : '') : i === choix ? 'sel' : '';
        return (
          <button key={i} className={'ent-choix ' + cls} disabled={verifie} onClick={() => setChoix(i)}>
            <span className="l">{q.type === 'vraifaux' ? (i === 0 ? 'V' : 'F') : LETTRES[i]}</span>{c}
          </button>
        );
      })}

      {!aChoix && (q.etapes ?? [{ question: 'Votre réponse', reponse: q.reponse ?? 0, correction: [] }]).map((e, i) => (
        <div key={i} className="ent-etape">
          {q.etapes && <span className="ent-num">{i + 1}</span>}
          <div style={{ flex: 1 }}>
            {q.etapes && <div><b>{e.question}</b></div>}
            <SaisieNombre signe label={q.etapes ? `Réponse ${i + 1}` : 'Votre réponse'} placeholder="Votre réponse" valeur={saisie[i] ?? ''} disabled={verifie}
              onValeur={(v) => { const s = [...saisie]; s[i] = v; setSaisie(s); }} />
            {corrVisible && q.etapes && (
              corriger(q, saisie[i] ?? '', i)
                ? <div className="tiny" style={{ color: 'var(--ok)' }}>✔ Exact</div>
                : <div className="tiny" style={{ color: 'var(--err)' }}>✘ Réponse attendue : <b className="mono">{fmt(e.reponse, 2)}</b></div>
            )}
          </div>
        </div>
      ))}

      {!verifie && <button className="btn primary" style={{ width: '100%', marginTop: 8 }} disabled={!pret} onClick={verifier}>{differe ? 'Valider et continuer' : 'Vérifier'}</button>}

      {corrVisible && (
        <>
          <div className={'alerte ' + (ok ? 'ok' : 'erreur')}>
            {expire ? '⏱ Temps écoulé. ' : ''}{ok ? '✔ Exact.' : aChoix ? `✘ Bonne réponse : ${q.type === 'vraifaux' ? q.choix![q.bonne!] : LETTRES[q.bonne!] + ' – ' + q.choix![q.bonne!]}` : q.etapes ? '✘ Au moins une étape est inexacte (voir ci-dessus).' : `✘ Réponse attendue : ${fmt(q.reponse!, 2)}`}
          </div>
          {q.faits && <h4>4. La solution expliquée</h4>}
          {q.etapes ? q.etapes.map((e, i) => (
            <div key={i}><h4>Étape {i + 1} : {e.question}</h4>{e.formule && <TableFormule f={e.formule} />}<ol className="pts">{e.correction.map((c, k) => <li key={k}>{c}</li>)}</ol></div>
          )) : (
            <>
              {q.formule && <TableFormule f={q.formule} />}
              <ol className="pts">{q.correction.map((c, k) => <li key={k}>{c}</li>)}</ol>
            </>
          )}
          {(q.origine === 'gabarit' || q.origine === 'corrige') && !aChoix && <p className="tiny" style={{ color: 'var(--ok)' }}>✔ Réponse calculée par les moteurs de l’application{q.origine === 'corrige' ? ' et identique au corrigé' : ''}.</p>}
          <FicheRef q={q} />
          {auto && (
            <div className="ent-compte">
              <div className="ent-rond" style={{ background: `conic-gradient(var(--orange) 0 ${(100 * reste) / DELAI_AUTO}%, #f6e3c2 0 100%)` }}><span>{pause ? '⏸' : reste}</span></div>
              <div>{pause ? 'Compte à rebours arrêté : lisez la correction à votre rythme.' : <>Question suivante dans <b>{reste} s</b>. Appuyez sur « Rester » pour finir de lire.</>}</div>
            </div>
          )}
          <div className="ent-duo">
            {auto && !pause && <button className="btn" onClick={() => setPause(true)}>Rester sur cette correction</button>}
            <button className="btn primary" onClick={onSuivante}>{total && rang >= total ? 'Terminer' : 'Question suivante'}</button>
          </div>
        </>
      )}
    </div>
  );
}
