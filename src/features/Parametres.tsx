import { useEffect, useState } from 'react';
import { proposerQuestions, questionsProposees } from './progression';
import { confirmer, telecharger } from '../ui/dialogue';
import { TAUX, type Taux } from '../knowledge/rates';
import { ECARTES, validite } from '../knowledge/datesTaux';
import { lireParametres, sauverParametres, type Parametres } from '../state/store';
import { TexteNouveautes } from '../ui/Nouveautes';
import { CarteAndroid } from '../ui/AppAndroid';
import { libelleVersion } from '../ui/miseAJour';
import { changerCode, exporterSauvegarde, importerSauvegarde, toutEffacer } from '../storage/db';
import { evaluerCode } from '../storage/crypto';
import { calme, choisirAnimations } from '../ui/decor/reglage';
import { Alerte, ChoixFichier, Num, Pli, Sources, Txt } from '../ui/kit';
import { fmt } from '../engine/num';
import { AdminExamens } from './examen/AdminExamens';
import { ReglageSecours } from './Secours';
import { ProfilAgent } from './ProfilAgent';

/** Taux rangés par impôt ; un code absent d'ici s'affiche tel quel. */
const NOMS: Record<string, string> = {
  IS: 'IS : impôt sur les sociétés', IRPP: 'IRPP : revenu des personnes physiques', TVA: 'TVA', PENALITES: 'Pénalités et amendes', PROCEDURE: 'Procédure et délais', MINIER: 'Fiscalité minière',
  AMORT: 'Amortissements et réévaluation', SOCIAL: 'Cotisations sociales', IERE: 'IERE : personnel expatrié', EXPAT: 'Personnel expatrié', PNR: 'Prélèvement sur les non-résidents', RCMNR: 'Capitaux mobiliers des non-résidents',
  IPR: 'IPR : rémunérations (ancien régime)', IBP: 'IBP : bénéfices et profits (ancien régime)', IM: 'IM : impôt mobilier (ancien régime)', IBPPE: 'IBPPE (ancien régime)',
};
const GROUPES = [...new Set([...Object.keys(NOMS), ...TAUX.map((t) => t.impot)])];

export function ParametresVue({ params, onChange, onDeconnexion, onExamens }: { params: Parametres; onChange: (p: Parametres) => void; onDeconnexion: () => void; onExamens: () => void }) {
  const [msg, setMsg] = useState<{ n: 'ok' | 'erreur' | 'info'; t: string } | null>(null);
  const [mdp, setMdp] = useState('');
  const [anc, setAnc] = useState('');
  const [nouv, setNouv] = useState('');
  const [filtre, setFiltre] = useState('');
  const [calmes, setCalmes] = useState(calme());
  const [questions, setQuestions] = useState(true);
  useEffect(() => { void questionsProposees().then(setQuestions); }, []);

  async function maj(p: Parametres) {
    onChange(p);
    await sauverParametres(p);
  }
  function setOverride(id: string, v: number | null | undefined) {
    if (v === undefined) return; // champ vidé : la valeur en vigueur reste
    const o = { ...params.overrides };
    if (v === null) delete o[id];
    else o[id] = v;
    maj({ ...params, overrides: o });
  }

  async function exporter() {
    const m = evaluerCode(mdp);
    if (m) return setMsg({ n: 'erreur', t: 'Mot de passe de sauvegarde : ' + m });
    const blob = await exporterSauvegarde(mdp);
    const j = new Date();
    const ok = await telecharger(`verif-fisc-${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}.vfisc`, blob);
    if (!ok) return setMsg({ n: 'erreur', t: 'Téléchargement refusé ou indisponible dans cet affichage.' });
    setMsg({ n: 'ok', t: 'Sauvegarde chiffrée téléchargée. Conservez le mot de passe séparément.' });
  }
  async function importer(f: File) {
    try {
      const n = await importerSauvegarde(await f.text(), mdp);
      onChange(await lireParametres());
      setMsg({ n: 'ok', t: `${n} élément(s) restauré(s). Vos dossiers sont dans l’onglet Dossiers.` });
    } catch (e) {
      setMsg({ n: 'erreur', t: (e as Error).message });
    }
  }

  const nModif = Object.keys(params.overrides).length;
  const trouve = (t: Taux) => (t.libelle + ' ' + t.impot + ' ' + (NOMS[t.impot] ?? '')).toLowerCase().includes(filtre.trim().toLowerCase());
  const ligneTaux = (t: Taux) => {
    const pct = t.unite === '%';
    const ov = params.overrides[t.id];
    return (
      <div key={t.id} className={'taux' + (ov !== undefined ? ' mod' : '')}>
        <div>
          <b>{t.libelle}</b> <span className={'st ' + (t.statut === 'confirmé' ? 'ok' : 'warn')}>{t.statut}</span>
          <div className="tiny muted">Valeur d’origine : {pct ? fmt(t.valeur * 100, 2) + ' %' : fmt(t.valeur, 0) + ' ' + (t.unite ?? '')}{t.note ? ' — ' + t.note : ''}</div>
          <div className="tiny muted">{validite(t)}</div>
          {ECARTES[t.id] && <div className="tiny">{ECARTES[t.id]}</div>}
          <Sources sources={t.sources} />
        </div>
        <div className="row gap">
          <Num label="Valeur utilisée" pct={pct} value={ov ?? t.valeur} onChange={(v) => setOverride(t.id, v)} />
          {ov !== undefined && <button className="btn small" onClick={() => setOverride(t.id, null)}>Rétablir</button>}
        </div>
      </div>
    );
  };

  return (
    <div>
      {msg && <div className="msg-haut" role="status"><Alerte niveau={msg.n}>{msg.t}</Alerte></div>}
      <ProfilAgent onSupprime={onDeconnexion} />
      <Pli icone="🔒" titre="Sécurité" resume="Code d’accès, code de secours, verrouillage">
        <div className="grid">
          <Num label="Verrouillage automatique après (minutes d’inactivité)" value={params.verrouillageMinutes} onChange={(v) => v !== undefined && maj({ ...params, verrouillageMinutes: Math.max(1, Math.round(v)) })} />
        </div>
        <h4>Changer le code d’accès</h4>
        <div className="grid">
          <Txt label="Code actuel" type="password" value={anc} onChange={setAnc} />
          <Txt label="Nouveau code" type="password" value={nouv} onChange={setNouv} />
        </div>
        <button className="btn" onClick={async () => {
          const m = evaluerCode(nouv);
          if (m) return setMsg({ n: 'erreur', t: m });
          setMsg({ n: 'info', t: 'Re-chiffrement en cours…' });
          try { setMsg((await changerCode(anc, nouv)) ? { n: 'ok', t: 'Code modifié.' } : { n: 'erreur', t: 'Code actuel incorrect.' }); } catch { setMsg({ n: 'erreur', t: 'Changement interrompu : rien n’a été modifié, l’ancien code reste valable.' }); }
          setAnc(''); setNouv('');
        }}>Modifier le code</button>
        <ReglageSecours />
      </Pli>
      <Pli icone="🎨" titre="Affichage" resume={'Animations ' + (calmes ? 'calmes' : 'complètes')}>
        <div className="lbl">Animations</div>
        <div className="row gap wrap">
          {([['completes', 'Complètes'], ['calmes', 'Calmes']] as const).map(([v, l]) => <button key={v} className={'btn' + ((calmes ? 'calmes' : 'completes') === v ? ' primary' : '')} aria-pressed={(calmes ? 'calmes' : 'completes') === v} onClick={() => { choisirAnimations(v); setCalmes(v === 'calmes'); }}>{l}</button>)}
        </div>
        <p className="tiny muted">« Calmes » arrête la carte et les mouvements : utile si le téléphone ralentit ou pour ménager la batterie. Ce choix vaut pour tout l’appareil.</p>
        <p className="tiny muted">Carte des provinces : geoBoundaries, © contributeurs OpenStreetMap, licence ODbL. Police : Cooper Hewitt, licence OFL.</p>
      </Pli>
      <Pli icone="🎓" titre="Questions après un contrôle" resume={questions ? 'Proposées, facultatives' : 'Non proposées'}>
        <div className="row gap wrap">
          {([[true, 'Proposer'], [false, 'Ne pas proposer']] as const).map(([v, l]) => <button key={l} className={'btn' + (questions === v ? ' primary' : '')} aria-pressed={questions === v} onClick={() => void proposerQuestions(v).then(() => setQuestions(v))}>{l}</button>)}
        </div>
        <p className="tiny muted">Dans un dossier, trois questions facultatives sont proposées sous le verdict d’un contrôle terminé. Les réponses restent sur cet appareil et ne donnent pas de points.</p>
      </Pli>
      <Pli icone="💾" titre="Sauvegarde chiffrée (.vfisc)" resume="Exporter ou importer vos dossiers">
        <p className="tiny">Le fichier est chiffré (AES-256-GCM, PBKDF2) avec un mot de passe propre à la sauvegarde. Il permet de transférer les dossiers vers un autre appareil.</p>
        <div className="grid"><Txt label="Mot de passe de la sauvegarde" type="password" value={mdp} onChange={setMdp} hint="Oublié ? Tapez ici le code de secours du profil qui a fait la sauvegarde." /></div>
        <div className="row gap wrap">
          <button className="btn primary" onClick={exporter}>Exporter</button>
          <label className="btn">Importer une sauvegarde (.vfisc)<ChoixFichier accept=".vfisc,.json,application/json,application/octet-stream" onFichiers={([f]) => void importer(f)} /></label>
        </div>
      </Pli>
      <Pli icone="📊" titre="Taux et délais" resume={nModif ? `${nModif} valeur(s) modifiée(s) par vous` : 'Rangés par impôt'}>
        <p className="tiny">Chaque valeur provient des documents. Vous pouvez la remplacer (par exemple après une loi de finances) ; la valeur d’origine reste affichée.</p>
        <input className="search" placeholder="Filtrer…" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
        {GROUPES.map((g) => {
          const ts = TAUX.filter((t) => t.impot === g && trouve(t));
          const n = ts.filter((t) => params.overrides[t.id] !== undefined).length;
          return ts.length > 0 && (
            <details key={g} className="pli-g" open={!!filtre.trim()}>
              <summary>{NOMS[g] ?? g} <span className="tiny muted">({ts.length})</span>{n > 0 && <span className="st warn"> {n} modifié{n > 1 ? 's' : ''}</span>}</summary>
              {ts.map(ligneTaux)}
            </details>
          );
        })}
        {!TAUX.some(trouve) && <p className="muted">Aucun taux ne correspond à « {filtre.trim()} ».</p>}
      </Pli>
      <Pli icone="📜" titre="Loi n° 23/053 (IS / IRPP)" resume="Date d’entrée en vigueur, seuil de variation">
        <Alerte niveau="info">Les Lois n° 23/052 (art. 6) et n° 23/053 (art. 153) entrent en vigueur vingt-quatre mois après le 31 décembre 2023, soit le 01/01/2026 (Journal officiel, n° spécial du 29/12/2023). Valeur par défaut, modifiable.</Alerte>
        <div className="grid"><Txt label="Date d’entrée en vigueur (art. 153 : 01/01/2026)" type="date" value={params.dateLoi23053} onChange={(v) => maj({ ...params, dateLoi23053: v })} /></div>
        <Num label="Seuil de variation atypique (contrôle sur pièces)" pct value={params.seuilVariation} onChange={(v) => v !== undefined && maj({ ...params, seuilVariation: v })} hint="Le cours parle de « variations sensibles » sans chiffrer : seuil laissé à votre appréciation." />
      </Pli>
      <AdminExamens />
      <Pli id="nouveautes" icone="🆕" titre="Nouveautés" resume="Ce qui change à chaque version"><TexteNouveautes onExamens={onExamens} /></Pli>
      <CarteAndroid />
      <Pli icone="⚠️" titre="Zone sensible" resume="Effacer toutes les données">
        <button className="btn danger" onClick={async () => {
          if ((await confirmer('Effacer définitivement toutes les données de cet appareil ?', 'Continuer')) && (await confirmer('Confirmez-vous ? Sans sauvegarde, rien ne pourra être récupéré.', 'Tout effacer'))) {
            await toutEffacer();
            location.reload();
          }
        }}>Effacer toutes les données</button>
      </Pli>
      <div className="tiny muted">{libelleVersion()} — application hors ligne ; aucune donnée de dossier ne quitte l’appareil. Seuls les services en ligne que vous ouvrez utilisent Internet : la recherche sur Internet (seulement les mots que vous tapez), les examens en direct (noms, réponses et notes y passent chiffrés) et, si vous la configurez, la plateforme d’entraînement. <Sources sources={[{ doc: 'NOTIONS', loc: 'devoir de confidentialité du vérificateur' }]} /></div>
    </div>
  );
}
