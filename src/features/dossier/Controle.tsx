import { useMemo, useRef, useState } from 'react';
import type { Dossier, Parametres } from '../../state/store';
import { Alerte2027 } from '../Reforme2027';
import { taux } from '../../state/store';
import { Alerte, Card, ChampNombre, Field, Num, Sources, Txt } from '../../ui/kit';
import { informer } from '../../ui/dialogue';
import { fmt } from '../../engine/num';
import { datePeriode, modulesPour, moduleParId } from '../../engine/modules';
import { aujourdhui, piecesPour, type Champ, type Ligne, type Module, type Resultat, type Valeurs } from '../../engine/controle';
import { texte } from '../../knowledge/textes';
import { modifTaux, tauxOrigine } from '../../knowledge/config';
import { TAUX, enVigueur } from '../../knowledge/rates';
import { changements } from '../../knowledge/datesTaux';
import { aRefaire, tauxSignales } from '../../state/fiabilite';
import { fmtSource } from '../../knowledge/sources';
import type { Chef } from '../../engine/avis';
import type { SaisieTVA } from '../../engine/saisieTVA';
import { SaisieAssistee } from './SaisieAssistee';
import { PropositionQuestions, QuestionsDuDossier, serieOuverte } from '../entrainement/QuestionsDuDossier';

type P = { d: Dossier; maj: (p: Partial<Dossier> | ((x: Dossier) => Partial<Dossier>)) => void; params: Parametres; horsDossier?: boolean; /** Contrôle à ouvrir d'emblée. */ depart?: { module?: string; periode?: string }; /** Lire un article, puis revenir à ce contrôle. */ onArticle?: (base: string, module: string, periode: string) => void };

/** Pastille d'article : affiche le texte officiel (extrait ou résumé) avec sa source. */
export function Art({ id }: { id: string }) {
  const t = texte(id);
  if (!t) return <span className="src-tag">{id}</span>;
  return (
    <button type="button" className="src-tag art" title={t.theme} onClick={() => informer(
      `Art. ${t.art} ${t.loi} — ${t.theme}\n\n${t.nature === 'extrait' ? '« ' + t.texte + ' »' : 'Résumé fidèle : ' + t.texte}\n\nSource : ${fmtSource({ doc: t.doc, loc: 'p. ' + t.page })}${t.modifie ? '\n(' + t.modifie + ')' : ''}`,
    )}>§ art. {t.art} {t.loi.replace('Loi n° ', 'L. ')}</button>
  );
}
export const Arts = ({ ids }: { ids?: string[] }) => (ids?.length ? <span className="arts">{ids.map((i) => <Art key={i} id={i} />)}</span> : null);

export function piecesFournies(d: Dossier): Set<string> {
  const s = new Set<string>(d.pieces.map((p) => p.exigence).filter(Boolean));
  for (const [k, v] of Object.entries(d.piecesPresentees)) if (v) s.add(k);
  return s;
}

export function executer(m: Module, periode: string, v: Valeurs, d: Dossier, params: Parametres, utilises?: Set<string>): Resultat {
  // Un taux utilisé hors de ses dates est signalé dans les étapes (les taux réduits de TVA ont déjà leur propre message).
  const hors = new Set<string>(), jour = datePeriode(periode);
  const r = m.calculer(v, { periode, piecesFournies: piecesFournies(d), taux: (id) => {
    utilises?.add(id);
    const t = TAUX.find((x) => x.id === id);
    if (t && !id.startsWith('tva.r') && !enVigueur(t, jour)) hors.add(t.libelle);
    return taux(params, id);
  } });
  if (hors.size) r.etapes.push({ libelle: `Taux hors de sa période d’application, à vérifier avant de conclure : ${[...hors].join(' ; ')}`, resultat: 'à vérifier', alerte: true });
  return r;
}

const VERDICT_CLASSE: Record<string, 'ok' | 'alerte' | 'erreur' | 'info'> = { conforme: 'ok', redressement: 'alerte', taxation_office: 'erreur', incomplet: 'info', penalites: 'alerte' };

export function OngletControle({ d, maj, params, horsDossier, depart, onArticle }: P) {
  const annee = (d.periodeFin || d.periodeDebut || aujourdhui()).slice(0, 4);
  const [periode, setPeriode] = useState(depart?.periode ?? annee);
  const [modId, setModId] = useState(depart?.module ?? '');
  const { regime, modules } = modulesPour(periode, params.dateLoi23053);
  const mod = modules.find((x) => x.id === modId) ?? null;
  const per = mod?.periodicite === 'mensuel' ? (periode.length === 7 ? periode : periode + '-01') : periode.slice(0, 4);
  const cle = mod ? mod.id + '|' + per : '';
  const valeurs: Valeurs = (cle && d.controles[cle]?.valeurs) || {};
  const setV = (k: string, x: Valeurs[string] | ((cur: Valeurs[string]) => Valeurs[string])) => {
    if (!mod) return;
    const id = mod.id;
    // mise à jour fonctionnelle : évite qu'une saisie validée au blur soit écrasée par la saisie suivante
    maj((cur) => ({ controles: { ...cur.controles, [cle]: { module: id, periode: per, valeurs: { ...(cur.controles[cle]?.valeurs ?? {}), [k]: typeof x === 'function' ? x(cur.controles[cle]?.valeurs?.[k]) : x }, maj: new Date().toISOString() } } }));
  };
  // Saisie assistée : toutes les cases d'un coup, sans toucher aux autres données du contrôle.
  const [assistee, setAssistee] = useState(''), [gardee, setGardee] = useState('');
  const garder = (s: SaisieTVA) => {
    if (!mod) return;
    const id = mod.id;
    maj((cur) => ({ controles: { ...cur.controles, [cle]: { module: id, periode: per, valeurs: { ...(cur.controles[cle]?.valeurs ?? {}), ...s }, maj: new Date().toISOString() } } }));
    setAssistee(''); setGardee(cle);
  };
  const [res, depuis] = useMemo(() => {
    if (!mod) return [null, []] as [null, string[]];
    const ids = new Set<string>(), r = executer(mod, per, valeurs, d, params, ids);
    return [r, changements(ids, per)] as [Resultat, string[]];
  }, [mod, per, valeurs, d, params]);
  const refaire = mod && res && !horsDossier ? aRefaire(d, [{ module: mod, periode: per, res }]) : [], signales = horsDossier ? [] : tauxSignales(d, params).filter((x) => x.includes('modifié'));
  const enregistres = Object.values(d.controles).sort((a, b) => (a.periode + a.module).localeCompare(b.periode + b.module));

  function creerChefs() {
    if (!res || !mod) return;
    const devise = res.chefs.filter((c) => c.aConvertir);
    const prets = res.chefs.filter((c) => !c.aConvertir);
    const avecDevise = devise.length ? ` ${devise.length} supplément(s) en ${devise[0].aConvertir} non porté(s) : saisissez le taux de change ou choisissez FC.` : '';
    const cle = (c: { impot: string; exercice: string; libelle: string }) => [c.impot, c.exercice, c.libelle].join('|');
    const chefs = [...d.chefs];
    let ajoutes = 0, revus = 0;
    for (const c of prets) {
      const i = chefs.findIndex((x) => cle(x) === cle(c));
      const p = { faits: c.faits, droit: c.droit, conclusion: c.conclusion, montant: c.montant, procedure: c.procedure };
      if (i < 0) { chefs.push({ id: crypto.randomUUID(), impot: c.impot as Chef['impot'], exercice: c.exercice, libelle: c.libelle, nature: 'impot', recidive: false, ...p }); ajoutes++; }
      // Le contrôle a été recalculé : le montant de l'avis suit ; récidive, observations et textes complétés par l'agent sont gardés.
      else if (chefs[i].montant !== c.montant || chefs[i].procedure !== c.procedure) { chefs[i] = { ...chefs[i], ...p }; revus++; }
    }
    const pg = { ...d.paramsGroupes };
    for (const c of prets) if (c.echeance) pg[c.impot + '|' + c.exercice] = { ...(pg[c.impot + '|' + c.exercice] ?? {}), echeance: c.echeance };
    maj({ chefs, paramsGroupes: pg });
    const faits = [ajoutes ? `${ajoutes} chef(s) ajouté(s) à l’onglet Redressements (récidive à vérifier)` : '', revus ? `${revus} chef(s) mis à jour avec le nouveau calcul` : ''].filter(Boolean).join(' ; ');
    informer((faits ? faits + '.' : prets.length ? 'Ces chefs figurent déjà dans le dossier, avec les mêmes montants.' : '') + avecDevise);
  }

  // Questions facultatives après un contrôle terminé.
  const cleQ = d.id + '|' + cle, [, revoir] = useState(0), carteQ = useRef<HTMLDivElement>(null);
  const questions = mod && res && !horsDossier ? { cle: cleQ, mod, periode: per, ancien: per.slice(0, 4) < params.dateLoi23053.slice(0, 4), res, modifies: params.overrides } : null;
  if (questions && serieOuverte(cleQ)) return <QuestionsDuDossier key={cleQ} {...questions} onArticle={onArticle && ((b) => onArticle(b, questions.mod.id, per))} onRetour={() => { revoir((n) => n + 1); window.setTimeout(() => carteQ.current?.scrollIntoView({ block: 'center' }), 60); }} />;
  if (assistee && assistee === cle) return <SaisieAssistee periode={per} avant={valeurs} onFin={garder} onQuitter={() => setAssistee('')} />;
  return (
    <>
      <Card title="1. Impôt et période">
        <div className="grid">
          <Txt label="Période (AAAA pour un impôt annuel, AAAA-MM pour un impôt mensuel)" value={periode} onChange={(x) => setPeriode(x.trim())} placeholder="2026 ou 2026-03" />
          <Field label="Impôt à contrôler">
            <select value={modId} onChange={(e) => setModId(e.target.value)} aria-label="Impôt à contrôler">
              <option value="">— choisir —</option>
              {modules.map((m) => <option key={m.id} value={m.id}>{m.libelle}</option>)}
            </select>
          </Field>
        </div>
        {/^\d{4}(-\d{2})?$/.test(periode) ? (
          <Alerte niveau="info">
            Régime appliqué automatiquement : <b>{regime === 'L23053' ? 'Loi n° 23/053 (IS / IRPP) et Loi n° 23/052' : 'O.-L. 69/009 (impôts cédulaires : IBP, IPR, IM, IBPPE)'}</b>, selon la date d’entrée en vigueur du {params.dateLoi23053.split('-').reverse().join('/')} (art. 153 Loi 23/053). <Arts ids={['L23053.153', 'L23052.6']} />
          </Alerte>
        ) : <Alerte niveau="erreur">Période invalide.</Alerte>}
        <Alerte2027 periode={per} />
        {mod && (
          <>
            <p><b>{mod.libelle}</b> — {mod.resume}</p>
            {TAUX.some((t) => t.impot === mod.impot && modifTaux(t.id)) && (
              <Alerte niveau="alerte">Taux modifiés par l’administration (le résumé ci-dessus cite les valeurs du code ; le calcul applique celles-ci) : {TAUX.filter((t) => t.impot === mod.impot && modifTaux(t.id)).map((t) => `${t.libelle} : ${t.unite === '%' ? fmt(t.valeur * 100, 2) + ' %' : fmt(t.valeur, 0)} (origine ${t.unite === '%' ? fmt((tauxOrigine(t.id)?.valeur ?? 0) * 100, 2) + ' %' : fmt(tauxOrigine(t.id)?.valeur ?? 0, 0)})`).join(' ; ')}.</Alerte>
            )}
            <Arts ids={mod.textes} />
            {mod.periodicite === 'mensuel' && periode.length === 4 && <Alerte niveau="alerte">Impôt mensuel : précisez le mois (AAAA-MM). Mois retenu : {per}.</Alerte>}
          </>
        )}
        {enregistres.length > 0 && (
          <p className="tiny">Contrôles saisis : {enregistres.map((c) => (
            <button key={c.module + c.periode} type="button" className="btn link small" onClick={() => { setPeriode(c.periode); setModId(c.module); }}>{moduleParId(c.module)?.impot ?? c.module} {c.periode}</button>
          ))}</p>
        )}
      </Card>

      {mod && res && (
        <>
          <Card title="2. Données requises (déclaration, comptabilité, contrôle)">
            {mod.id === 'TVA' && <><button type="button" className="btn primary sa-o" onClick={() => { setGardee(''); setAssistee(cle); }}>📄 Saisir avec la déclaration sous les yeux</button>{gardee === cle && <Alerte niveau="ok">Montants de la déclaration enregistrés.</Alerte>}</>}
            {res.manquantes.length > 0 && <Alerte niveau="alerte">À compléter : {res.manquantes.join(' ; ')}.</Alerte>}
            {(['declaration', 'comptabilite', 'controle'] as const).map((g) => {
              const cs = mod.champs.filter((c) => c.groupe === g);
              if (!cs.length) return null;
              return (
                <div key={g}>
                  <h4>{g === 'declaration' ? 'Selon la déclaration du contribuable' : g === 'comptabilite' ? 'Selon la comptabilité et les pièces' : 'Constatations du vérificateur'}</h4>
                  <div className="grid">{cs.filter((c) => c.type !== 'table').map((c) => <ChampVue key={c.id} c={c} v={valeurs[c.id]} set={(x) => setV(c.id, x)} />)}</div>
                  {cs.filter((c) => c.type === 'table').map((c) => <TableVue key={c.id} c={c} lignes={(valeurs[c.id] as Ligne[]) ?? []} set={(f) => setV(c.id, (cur) => f((cur as Ligne[] | undefined) ?? []))} />)}
                </div>
              );
            })}
            <h4>Pièces exigées</h4>
            <ul className="pts">
              {piecesPour(mod.pieces, per).filter((p) => !p.condition || p.condition(valeurs)).map((p) => {
                const fournie = d.pieces.some((x) => x.exigence === p.id);
                return (
                  <li key={p.id}>
                    <label className="row gap">
                      <input type="checkbox" checked={fournie || !!d.piecesPresentees[p.id]} disabled={fournie} onChange={(e) => maj({ piecesPresentees: { ...d.piecesPresentees, [p.id]: e.target.checked } })} />
                      <span>{p.libelle}{fournie ? ' — fichier chargé' : ''}{p.conditionLibelle ? ` (${p.conditionLibelle})` : ''}</span>
                    </label>
                    <Arts ids={p.textes} />{p.sources && <Sources sources={p.sources} />}
                  </li>
                );
              })}
              {!piecesPour(mod.pieces, per).length && <li className="muted">Aucune liste de pièces tirée d’un texte lu pour cette déclaration.</li>}
            </ul>
            {!horsDossier && <p className="tiny muted">Cochez une pièce présentée sur papier, ou chargez le fichier dans l’onglet « Pièces et données ».</p>}
          </Card>

          <Card title="3. Calcul étape par étape">
            <div className="tbl-wrap">
              <table className="tbl etapes">
                <thead><tr><th>#</th><th>Étape</th><th>Formule et valeurs</th><th className="num">Résultat</th><th>Base légale</th></tr></thead>
                <tbody>
                  {res.etapes.map((e, i) => (
                    <tr key={i} className={e.alerte ? 'hl' : ''}>
                      <td>{i + 1}</td><td>{e.libelle}</td>
                      <td className="tiny">{e.formule}{e.valeurs ? <><br /><span className="muted">{e.valeurs}</span></> : null}</td>
                      <td className="num">{typeof e.resultat === 'number' ? fmt(e.resultat) : e.resultat}</td>
                      <td><Arts ids={e.textes} />{e.sources && <Sources sources={e.sources} />}</td>
                    </tr>
                  ))}
                  {depuis.map((x) => <tr key={x} className="info-taux"><td>ℹ️</td><td colSpan={4}>Pour information, taux changé depuis. {x}</td></tr>)}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title={`4. Manquements constatés (${res.manquements.length})`}>
            {!res.manquements.length && (res.verdict.libelle === 'Période non couverte' ? <Alerte niveau="alerte">Période non contrôlée : aucun constat ne peut être fait.</Alerte> : <Alerte niveau="ok">Aucun manquement relevé sur les données saisies.</Alerte>)}
            {res.manquements.map((m, i) => (
              <div key={i} className={'manq ' + m.gravite}>
                <b>{m.gravite === 'majeur' ? '⛔' : m.gravite === 'mineur' ? '⚠️' : 'ℹ️'} {m.libelle}</b>
                <p><b>Faits.</b> {m.faits}</p>
                <p><b>Droit.</b> {m.droit} <Arts ids={m.textes} /></p>
                <p><b>Conséquence.</b> {m.consequence}</p>
              </div>
            ))}
          </Card>

          <Card title="5. Verdict motivé">
            {refaire.map((x) => <Alerte key={x} niveau="alerte">{x}</Alerte>)}
            {signales.length > 0 && <Alerte niveau="alerte">Taux modifié, écrit aussi sur l’avis, le rapport et le bilan : {signales.join(' ')}</Alerte>}
            <Alerte niveau={VERDICT_CLASSE[res.verdict.code]}><b>{res.verdict.libelle}.</b> {res.verdict.motivation} <Arts ids={res.verdict.textes} /></Alerte>
            <div className="tbl-wrap"><table className="tbl"><tbody>{res.synthese.map((x) => <tr key={x.libelle}><td>{x.libelle}</td><td className="num">{fmt(x.montant)}{x.unite && x.unite !== 'FC' ? ' ' + x.unite : ''}</td></tr>)}</tbody></table></div>
            {res.chefs.length > 0 && !horsDossier && <button className="btn primary" onClick={creerChefs}>Créer {res.chefs.length} chef(s) de redressement → avis</button>}
            <p className="tiny muted">Les pénalités et intérêts sont calculés dans l’onglet Avis à partir des chefs (art. 89). Le verdict reste une proposition : l’agent apprécie les faits et la procédure.</p>
          </Card>
          {questions && <div ref={carteQ}><PropositionQuestions {...questions} onOuvrir={() => revoir((n) => n + 1)} /></div>}
        </>
      )}
    </>
  );
}

function ChampVue({ c, v, set }: { c: Champ; v: Valeurs[string]; set: (x: Valeurs[string]) => void }) {
  const lib = c.libelle + (c.requis ? ' *' : '');
  if (c.type === 'bool') return (
    <Field label={lib} hint={c.aide}>
      <select value={v === true ? 'oui' : v === false ? 'non' : ''} onChange={(e) => set(e.target.value === '' ? undefined : e.target.value === 'oui')}>
        <option value="">—</option><option value="oui">Oui</option><option value="non">Non</option>
      </select>
    </Field>
  );
  if (c.type === 'choix') return (
    <Field label={lib} hint={c.aide}>
      <select value={(v as string) ?? ''} onChange={(e) => set(e.target.value || undefined)}>
        <option value="">—</option>{c.options?.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </Field>
  );
  if (c.type === 'date' || c.type === 'texte') return <Txt label={lib} type={c.type === 'date' ? 'date' : 'text'} value={(v as string) ?? ''} onChange={(x) => set(x || undefined)} hint={c.aide} />;
  return <Num label={lib} value={typeof v === 'number' ? v : undefined} onChange={(x) => set(x)} hint={c.aide} pct={c.type === 'taux'} />;
}

function TableVue({ c, lignes, set }: { c: Champ; lignes: Ligne[]; set: (f: (cur: Ligne[]) => Ligne[]) => void }) {
  const cols = c.colonnes ?? [];
  const majL = (i: number, k: string, x: Ligne[string] | undefined) => set((cur) => cur.map((l, j) => (j === i ? { ...l, [k]: x as Ligne[string] } : l)));
  return (
    <div className="tablesaisie">
      <h5>{c.libelle}{c.requis ? ' *' : ''}</h5>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{cols.map((x) => <th key={x.id}>{x.libelle}</th>)}<th /></tr></thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i}>
                {cols.map((x) => (
                  <td key={x.id}>
                    {x.type === 'bool' ? <input type="checkbox" aria-label={x.libelle} checked={l[x.id] === true} onChange={(e) => majL(i, x.id, e.target.checked)} />
                      : x.type === 'choix' ? <select style={{ minWidth: 220 }} aria-label={x.libelle} value={(l[x.id] as string) ?? ''} onChange={(e) => majL(i, x.id, e.target.value || undefined)}><option value="">—</option>{x.options?.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
                      : x.type === 'texte' ? <input aria-label={x.libelle} value={(l[x.id] as string) ?? ''} onChange={(e) => majL(i, x.id, e.target.value)} />
                      : <ChampNombre value={l[x.id] as number | undefined} onChange={(n) => majL(i, x.id, n)} label={x.libelle} />}
                  </td>
                ))}
                <td><button type="button" className="btn small danger" onClick={() => set((cur) => cur.filter((_, j) => j !== i))} aria-label="Supprimer la ligne">✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn small" onClick={() => set((cur) => [...cur, {}])}>+ Ajouter une ligne</button>
    </div>
  );
}
