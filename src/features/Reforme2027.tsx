// Réforme 2027 : ce que prévoit le projet de loi de finances, et comparateur. Rien n'est enregistré ni repris dans un dossier.
import { useState } from 'react';
import { BAREME_2027, ETAT_2027, GROUPES_2027, IS_NUMERIQUE, LIEN_PLF, LIEN_SENAT, MESURES, PENALITE_PAIEMENT, VERIFIE_LE, est2027 } from '../knowledge/projet2027';
import { BAREME_ANNUEL, type Tranche } from '../knowledge/rates';
import { aujourdhui } from '../engine/controle';
import { irppAnnuel } from '../engine/irpp';
import { fmt, r2 } from '../engine/num';
import { taux, type Parametres } from '../state/store';
import { Alerte, Card, Field, Num, Tabs } from '../ui/kit';

const Etat = () => <Alerte niveau="alerte"><b>Projet, pas confirmé comme loi en vigueur.</b> Assemblée nationale : adopté le 05/12/2026. Sénat : adopté le 14/12/2026 en des termes différents ; une commission mixte doit harmoniser le texte. Au {VERIFIE_LE}, aucune promulgation n’a pu être confirmée. Le texte lu ici est celui déposé en septembre : des articles ont pu changer. Aucun dossier, avis ou rapport n’utilise ces règles.</Alerte>;

/** Alerte des écrans de dossier : période 2027, ou paiement et déclaration faits à partir de 2027. */
export function Alerte2027({ periode }: { periode: string }) {
  if (ETAT_2027 !== 'projet') return null;
  if (est2027(periode)) return <Alerte niveau="alerte"><b>Période 2027 : calcul fait avec les règles de 2026.</b> Vérifiez la loi de finances 2027 avant toute notification. Changements prévus : Guide, onglet « Réforme 2027 ».</Alerte>;
  if (est2027(aujourdhui())) return <Alerte niveau="info">Paiement ou déclaration faits en 2027 : les pénalités et amendes affichées suivent les règles de 2026. Vérifiez la loi de finances 2027.</Alerte>;
  return null;
}

export function Reforme2027({ match = () => true }: { match?: (...t: string[]) => boolean }) {
  return <>
    <Etat />
    <p className="tiny">Sources : <a href={LIEN_PLF} target="_blank" rel="noopener noreferrer">projet de loi de finances 2027, document n° 1 (ministère du Budget)</a> ; <a href={LIEN_SENAT} target="_blank" rel="noopener noreferrer">vote du Sénat (senat.cd)</a>. « Aujourd’hui » reprend le dernier texte intégré dans l’application ; les lois de finances 2024, 2025 et 2026 sont prises en compte.</p>
    {GROUPES_2027.map((g) => {
      const ms = MESURES.filter((m) => m.groupe === g && match(m.titre, m.projet, m.avant, m.vise, 'art. ' + m.art));
      return ms.length > 0 && <Card key={g} title={g}>{ms.map((m) => <div key={m.id} className="bloc">
        <h4>{m.titre}</h4>
        <p><b>Aujourd’hui :</b> {m.avant}{m.srcAvant && <span className="tiny muted"> ({m.srcAvant})</span>}</p>
        <p><b>Projet 2027 :</b> {m.projet}</p>
        <p className="tiny muted">Projet, art. {m.art}, p. {m.page} — {m.vise}</p></div>)}</Card>;
    })}
  </>;
}

const Bareme = ({ t }: { t: Tranche[] }) => <>{t.map((x, i) => <span key={i}>{fmt(x.taux * 100, 0)} % {x.a === null ? 'au-delà' : `jusqu’à ${fmt(x.a, 0)}`}<br /></span>)}</>;
function Resultat({ lignes }: { lignes: [string, string, string][] }) {
  return <div className="tbl-wrap"><table className="tbl"><thead><tr><th>En FC</th><th className="r">Règles 2026</th><th className="r">Projet 2027</th></tr></thead>
    <tbody>{lignes.map(([l, a, b]) => <tr key={l}><td>{l}</td><td className="r" style={{ whiteSpace: 'nowrap' }}>{a}</td><td className="r" style={{ whiteSpace: 'nowrap' }}>{b}</td></tr>)}</tbody></table></div>;
}
const nb = (f: (x: number) => void) => (x: number | undefined) => f(Math.max(0, x ?? 0));
const fc = (x: number) => fmt(x, x % 1 ? 2 : 0);

export function Comparateur2027({ params }: { params: Parametres }) {
  const [o, setO] = useState<'irpp' | 'num' | 'retard'>('irpp');
  const [per, setPer] = useState<'mensuel' | 'annuel'>('mensuel'), [net, setNet] = useState(0), [pers, setPers] = useState(0), [ca, setCa] = useState(0), [du, setDu] = useState(0), [mois, setMois] = useState(1);
  const k = per === 'mensuel' ? 12 : 1, t = { plafond: taux(params, 'ipr.plafond'), famille: taux(params, 'irpp.famille'), max: taux(params, 'irpp.famille.max') };
  const a = irppAnnuel(net * k, pers, t), b = irppAnnuel(net * k, pers, t, BAREME_2027);
  const ia = r2(a.impot / k), ib = r2(b.impot / k), nm = Math.max(0, Math.ceil(mois)), ra = r2(du * taux(params, 'int.moratoire') * nm), pen = r2(du * PENALITE_PAIEMENT);
  return <>
    <Etat />
    <Tabs value={o} onChange={setO} tabs={[{ v: 'irpp', l: 'IRPP et salaires' }, { v: 'num', l: 'Services en ligne' }, { v: 'retard', l: 'Paiement tardif' }]} />
    {o === 'irpp' && <Card title="IRPP : barème 2026 et barème du projet">
      <div className="grid"><Field label="Période"><select value={per} onChange={(e) => setPer(e.target.value as 'mensuel')}><option value="mensuel">Par mois</option><option value="annuel">Par an</option></select></Field>
        <Num label="Revenu net imposable (FC)" value={net} onChange={nb(setNet)} /><Num label="Personnes à charge (9 au plus)" value={pers} onChange={nb(setPers)} /></div>
      {net > 0 && <><Resultat lignes={[['Impôt avant réduction', fc(a.impot118 / k), fc(b.impot118 / k)], ['Réduction familiale', fc(a.reduction / k), fc(b.reduction / k)], ['IRPP dû', fc(ia), fc(ib)], ['Plafond de 30 % appliqué', a.plafonne ? 'Oui' : 'Non', b.plafonne ? 'Oui' : 'Non']]} />
        <p><b>{ib === ia ? 'Aucune différence.' : `Le projet ${ib < ia ? 'diminue' : 'augmente'} l’impôt de ${fc(Math.abs(r2(ib - ia)))} FC par ${per === 'mensuel' ? 'mois' : 'an'}.`}</b></p></>}
      <details><summary>Tranches annuelles (FC)</summary><div className="tbl-wrap"><table className="tbl"><thead><tr><th>Règles 2026</th><th>Projet 2027</th></tr></thead><tbody><tr><td><Bareme t={BAREME_ANNUEL} /></td><td><Bareme t={BAREME_2027} /></td></tr></tbody></table></div></details>
      <p className="tiny">Calcul mensuel : revenu × 12, barème annuel, puis ÷ 12. Le projet ne modifie pas la réduction familiale (art. 123) : elle est limitée à la troisième tranche de chaque barème. Projet, art. 75, p. 41-42.</p></Card>}
    {o === 'num' && <Card title="Services numériques vendus depuis l’étranger">
      <div className="grid"><Num label="Chiffre d’affaires du mois en RDC, hors taxes (FC)" value={ca} onChange={nb(setCa)} /></div>
      {ca > 0 && <Resultat lignes={[['IS forfaitaire du mois', '—', fc(r2(ca * IS_NUMERIQUE))]]} />}
      <p className="tiny">3 % du chiffre d’affaires hors taxes, libératoire de l’IS, à payer au plus tard le 15 du mois suivant. Pour les entreprises non-résidentes qui dépassent, sur un exercice, 90 000 USD de services numériques facturés en RDC ou 1 000 utilisateurs, clients ou comptes. Projet, art. 51 et 64 à 67, p. 30 et 35 à 37.</p></Card>}
    {o === 'retard' && <Card title="Paiement tardif d’un impôt">
      <div className="grid"><Num label="Impôt dû et non payé (FC)" value={du} onChange={nb(setDu)} /><Num label="Mois de retard (tout mois commencé compte)" value={mois} onChange={nb(setMois)} /></div>
      {du > 0 && <Resultat lignes={[['Pénalité', '—', fc(pen)], [`Retard, ${nm} mois`, fc(ra), fc(r2(du * 0.02 * nm))], ['Total en plus de l’impôt', fc(ra), fc(r2(pen + du * 0.02 * nm))]]} />}
      <p className="tiny">Projet, art. 55, p. 31 : pénalité de 10 % et intérêts de 2 % par mois. Règle actuelle : 2 % par mois (art. 91, Loi n° 004/2003).</p></Card>}
  </>;
}
