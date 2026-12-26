import { useMemo, useState } from 'react';
import { FICHES } from '../knowledge/guide';
import { DOCTRINE } from '../knowledge/doctrine';
import { ECARTS, ECARTS_RESOLUS, TAUX, BAREME_ANNUEL, BAREME_SOURCES } from '../knowledge/rates';
import { TEXTES } from '../knowledge/textes';
import { ETAT_CONFIG, modifTaux, modifTexte, tauxOrigine, baremeModifie } from '../knowledge/config';
import { fmtSource } from '../knowledge/sources';
import { BLOCS, MODULES } from '../knowledge/objectifs';
import { Reforme2027 } from './Reforme2027';
import { MESURES } from '../knowledge/projet2027';
import { DOCS } from '../knowledge/sources';
import { Alerte, Card, Sources, Tabs } from '../ui/kit';
import { fmt } from '../engine/num';

type Onglet = 'fiches' | 'textes' | 'objectifs' | 'doctrine' | 'taux' | 'ecarts' | 'docs' | 'reforme';
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function Guide({ ongletInitial = 'fiches', onAccueil, onPrecedent }: { ongletInitial?: 'fiches' | 'textes'; onAccueil?: () => void; onPrecedent?: () => void } = {}) {
  const [ong, setOngBrut] = useState<Onglet>(ongletInitial);
  // Onglets déjà visités (avec leur position) : « Précédent » les remonte un par un, puis revient à l'écran d'origine.
  const [passe, setPasse] = useState<{ o: Onglet; y: number }[]>([]);
  const setOng = (o: Onglet) => { if (o === ong) return; setPasse([...passe, { o: ong, y: window.scrollY }]); setOngBrut(o); window.scrollTo(0, 0); };
  const precedent = () => {
    const d = passe[passe.length - 1];
    if (!d) return onPrecedent?.();
    setPasse(passe.slice(0, -1)); setOngBrut(d.o);
    window.setTimeout(() => window.scrollTo(0, d.y), 30);
  };
  const [q, setQ] = useState('');
  const nq = norm(q.trim());
  const match = (...t: string[]) => !nq || norm(t.join(' ')).includes(nq);

  const rien = !!nq && ({
    fiches: () => !FICHES.some((f) => match(f.titre, ...f.points)),
    textes: () => !TEXTES.some((t) => match(t.art, t.theme, t.texte)),
    objectifs: () => !BLOCS.some((b) => match(b.texte, ...b.comptes, ...b.nums)),
    doctrine: () => !DOCTRINE.some((d) => match(d.ref, d.objet, d.solution, ...d.textes, ...d.impots)),
    taux: () => !TAUX.some((t) => match(t.libelle, t.impot, t.note ?? '')),
    ecarts: () => ![...ECARTS, ...ECARTS_RESOLUS].some((e) => match(e.titre, e.detail)),
    reforme: () => !MESURES.some((m) => match(m.titre, m.projet, m.avant, m.vise, 'art. ' + m.art)),
    docs: () => !Object.values(DOCS).some((d) => match(d.titre, d.nature)),
  })[ong]();
  const themes = useMemo(() => [...new Set(FICHES.map((f) => f.theme))], []);
  return (
    <div>
      {onAccueil && (
        <div className="barre-retour">
          <button className="btn small" onClick={precedent}>← Précédent</button>
          <button className="btn small" onClick={onAccueil}>🏠 Accueil</button>
        </div>
      )}
      <div className="row gap wrap">
        <input className="search" placeholder="Rechercher (ex. inopiné, 43 bis, surestaries, logement…)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Tabs value={ong} onChange={setOng} tabs={[
        { v: 'fiches', l: 'Fiches' }, { v: 'reforme', l: 'Réforme 2027' }, { v: 'textes', l: `Textes officiels (${TEXTES.length})` }, { v: 'objectifs', l: 'Objectifs de contrôle' }, { v: 'doctrine', l: 'Doctrine DG' },
        { v: 'taux', l: 'Taux et barème' }, { v: 'ecarts', l: `Écarts (${ECARTS.length})` }, { v: 'docs', l: 'Documents sources' }]} />

      {rien && <Alerte niveau="info">Aucun résultat ici pour « {q.trim()} ». Essayez un autre onglet, ou l’onglet Recherche.</Alerte>}
      {ong === 'fiches' && themes.map((th) => {
        const fs = FICHES.filter((f) => f.theme === th && match(f.titre, ...f.points));
        if (!fs.length) return null;
        return (
          <div key={th}>
            <h2 className="h2">{th}</h2>
            {fs.map((f) => (
              <Card key={f.id} title={f.titre}>
                <ul className="pts">{f.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
                <Sources sources={f.sources} />
              </Card>
            ))}
          </div>
        );
      })}

      {ong === 'objectifs' && Object.entries(MODULES).sort(([a], [b]) => a.localeCompare(b)).map(([m, titre]) => {
        const bs = BLOCS.filter((b) => b.module === m && match(b.texte, ...b.comptes, ...b.nums));
        if (!bs.length) return null;
        return (
          <Card key={m} title={titre}>
            {bs.map((b) => (
              <div key={b.id} className="bloc">
                <div className="bloc-c">{b.comptes.join(' · ')}</div>
                <ul className="pts">
                  {b.objectifs ? b.objectifs.map((o) => <li key={o.num}><b className="mono">{o.num}</b> {o.texte}</li>) : <li><b className="mono">{b.nums.join(', ')}</b> <span className="pre">{b.texte}</span></li>}
                </ul>
                <Sources sources={[{ doc: b.doc, loc: 'diapo ' + b.diapo }]} />
              </div>
            ))}
          </Card>
        );
      })}

      {ong === 'doctrine' && (
        <>
          <Alerte niveau="info">Positions administratives tirées des lettres du Directeur Général fournies. Les destinataires ne sont pas reproduits.</Alerte>
          {DOCTRINE.filter((d) => match(d.ref, d.objet, d.solution, ...d.textes, ...d.impots)).map((d) => (
            <Card key={d.ref} title={`${d.ref} — ${d.objet}`}>
              <p><span className="badge">{d.impots.join(' / ')}</span></p>
              <p>{d.solution}</p>
              <p className="muted tiny">Textes visés : {d.textes.join(' ; ')}</p>
            </Card>
          ))}
        </>
      )}

      {ong === 'taux' && (
        <>
          {ETAT_CONFIG.source !== 'aucune' && (
            <Alerte niveau="info">Configuration de l’administration appliquée ({ETAT_CONFIG.source}){ETAT_CONFIG.modifieLe ? ` — mise à jour du ${ETAT_CONFIG.modifieLe.slice(0, 10).split('-').reverse().join('/')}` : ''}{ETAT_CONFIG.modifiePar ? ` par ${ETAT_CONFIG.modifiePar}` : ''}. Les valeurs modifiées sont signalées ci-dessous avec la valeur d’origine.</Alerte>
          )}
          {ETAT_CONFIG.erreurs.length > 0 && <Alerte niveau="alerte">Éléments de configuration ignorés : {ETAT_CONFIG.erreurs.join(' ; ')}.</Alerte>}
          <Card title="Barème progressif IPR (OL 69/009) = barème IRPP (Loi 23/053)">
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Tranche annuelle (FC)</th><th>Tranche mensuelle (FC)</th><th className="r">Taux</th></tr></thead>
              <tbody>{BAREME_ANNUEL.map((t, i) => (
                <tr key={i}><td>{fmt(t.de, 0)} à {t.a === null ? 'au-delà' : fmt(t.a, 0)}</td><td>{fmt(t.de / 12, 0)} à {t.a === null ? 'au-delà' : fmt(t.a / 12, 0)}</td><td className="r">{t.taux * 100} %</td></tr>
              ))}</tbody>
            </table></div>
            <p className="tiny">Impôt plafonné à 30 % de la base imposable.</p>
            {baremeModifie() && <p className="tiny"><span className="st warn">Modifié par l’administration</span></p>}
            <Sources sources={BAREME_SOURCES} />
          </Card>
          <Card title="Taux et délais">
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Libellé</th><th className="r">Valeur</th><th>Statut</th><th>Source</th></tr></thead>
              <tbody>{TAUX.filter((t) => match(t.libelle, t.impot, t.note ?? '')).map((t) => (
                <tr key={t.id}>
                  <td>{t.libelle}{t.note && <div className="tiny muted">{t.note}</div>}
                    {modifTaux(t.id) && <div className="tiny"><span className="st warn">Modifié par l’administration{modifTaux(t.id)!.le ? ' le ' + modifTaux(t.id)!.le!.slice(0, 10).split('-').reverse().join('/') : ''}</span> — valeur d’origine : {fmtValeur(tauxOrigine(t.id)?.valeur ?? t.valeur, t.unite)}{modifTaux(t.id)!.motif ? ' — motif : ' + modifTaux(t.id)!.motif : ''}</div>}</td>
                  <td className="r mono">{fmtValeur(t.valeur, t.unite)}</td>
                  <td><span className={'st ' + (t.statut === 'confirmé' ? 'ok' : 'warn')}>{t.statut}</span></td>
                  <td className="tiny"><Sources sources={t.sources} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          </Card>
        </>
      )}

      {ong === 'ecarts' && (
        <>
          <Alerte niveau="alerte">Points sur lesquels les documents se contredisent ou sont incomplets. L’application ne les tranche pas en silence ; lorsque le texte officiel a été lu, l’écart est classé « résolu » avec sa référence.</Alerte>
          {ECARTS.filter((e) => match(e.titre, e.detail)).map((e) => (
            <Card key={e.id} title={e.titre}><p>{e.detail}</p><Sources sources={e.sources} /></Card>
          ))}
          <h2 className="h2">Écarts résolus par le texte officiel</h2>
          {ECARTS_RESOLUS.filter((e) => match(e.titre, e.detail)).map((e) => (
            <Card key={e.id} title={'✓ ' + e.titre}><p>{e.detail}</p><Sources sources={e.sources} /></Card>
          ))}
        </>
      )}

      {ong === 'textes' && (
        <>
          <Alerte niveau="info">Articles utilisés par le contrôle guidé et les motivations. « Extrait » : texte copié du Code des impôts publié par la DGI (édition à jour au 10/07/2023). « Résumé » : reformulation d’un article lu dans le Journal officiel n° spécial du 29/12/2023 (Lois n° 23/052 et 23/053), montants vérifiés sur l’image. Les articles fiscaux de la LF n° 25/060 (texte signé, page du texte de loi) et de la LFR n° 26/032 (Journal officiel du 17/08/2026, colonne) sont résumés et vérifiés sur l’image ; un article remplacé porte la mention de son remplacement.</Alerte>
          {[...new Set(['Loi n° 23/053', 'Loi n° 23/052', 'Loi n° 004/2003', 'O.-L. n° 10/001 (TVA)', ...TEXTES.map((t) => t.loi)])].map((loi) => {
            const ts = TEXTES.filter((t) => t.loi === loi && match(t.art, t.theme, t.texte));
            if (!ts.length) return null;
            return (
              <div key={loi}>
                <h2 className="h2">{loi}</h2>
                {ts.map((t) => (
                  <Card key={t.id} title={`Art. ${t.art} — ${t.theme}`}>
                    <p className={t.nature === 'extrait' ? 'citation' : ''}>{t.nature === 'extrait' ? '« ' + t.texte + ' »' : t.texte}</p>
                    <p className="tiny muted">{t.nature === 'extrait' ? 'Extrait' : 'Résumé'} — {fmtSource({ doc: t.doc, loc: 'p. ' + t.page })}{t.modifie ? ' — ' + t.modifie : ''}{modifTexte(t.id) ? ' — modifié ou ajouté par l’administration' + (modifTexte(t.id)!.le ? ' le ' + modifTexte(t.id)!.le!.slice(0, 10).split('-').reverse().join('/') : '') : ''}</p>
                  </Card>
                ))}
              </div>
            );
          })}
        </>
      )}

      {ong === 'reforme' && <Reforme2027 match={match} />}

      {ong === 'docs' && (
        <Card title="Documents sur lesquels repose l’application">
          <ul className="pts">{Object.values(DOCS).filter((d) => match(d.titre, d.nature)).map((d) => <li key={d.id}><b>{d.titre}</b> <span className="muted">— {d.nature}</span></li>)}</ul>
          <p className="tiny muted">Les déclarations réelles reçues (IPR, TVA, IBP) n’ont servi qu’à reproduire la structure des formulaires et les taux imprimés ; aucune donnée de contribuable n’est intégrée.</p>
        </Card>
      )}
    </div>
  );
}

function fmtValeur(v: number, unite?: string): string {
  return unite === '%' ? fmt(v * 100, (v * 100) % 1 ? 2 : 0) + ' %' : fmt(v, 0) + ' ' + (unite ?? '');
}
