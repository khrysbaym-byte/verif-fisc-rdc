import { Alerte2027 } from '../Reforme2027';
import { useMemo, useState } from 'react';
import { telecharger } from '../../ui/dialogue';
import { tauxAvis, type Dossier, type Parametres } from '../../state/store';
import { calculerAvis } from '../../engine/avis';
import { Alerte, Card, Num, Sources, Txt, money, Tabs } from '../../ui/kit';
import { fmt, pctCourt } from '../../engine/num';
import { aRefaire, tauxSignales } from '../../state/fiabilite';
import { controlesDe } from '../Copilote';
import { ART89, ART91_AVIS } from '../../knowledge/datesTaux';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void; params: Parametres };

export function OngletAvis({ d, maj, params, reponse }: P & { reponse?: boolean }) {
  const [mode, setMode] = useState<'redressement' | 'rectificatif'>(reponse ? 'rectificatif' : 'redressement');
  const rect = mode === 'rectificatif';
  const t = tauxAvis(params);
  const res = useMemo(() => calculerAvis(d.chefs, d.paramsGroupes, d.notification, t, rect), [d.chefs, d.paramsGroupes, d.notification, t, rect]);
  const setPG = (cle: string, p: object) => maj({ paramsGroupes: { ...d.paramsGroupes, [cle]: { ...d.paramsGroupes[cle], ...p } } });
  const refaire = useMemo(() => aRefaire(d, controlesDe(d, params)), [d, params]), signales = useMemo(() => tauxSignales(d, params), [d, params]);
  const [busy, setBusy] = useState(false);

  async function pdf() {
    setBusy(true);
    try {
      const { genererAvisPDF } = await import('../../pdf/avis');
      const blob = await genererAvisPDF(d, res, mode, params);
      await telecharger(`avis-${mode}-${(d.sigle || d.nom || 'dossier').replace(/[^\w-]+/g, '_')}.pdf`, blob);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Tabs value={mode} onChange={setMode} tabs={[{ v: 'redressement', l: 'Avis de redressement (annexe 1)' }, { v: 'rectificatif', l: 'Avis rectificatif (annexe 2)' }]} />
      <Card title="Références de l’avis">
        <Alerte2027 periode={[d.periodeFin, ...d.chefs.map((c) => c.exercice)].sort().pop() ?? ''} />
        <div className="grid">
          <Txt label="Numéro de l’avis de redressement" value={d.avisNumero} onChange={(v) => maj({ avisNumero: v })} />
          <Txt label="Date de notification (point d’arrivée des intérêts)" type="date" value={d.notification} onChange={(v) => maj({ notification: v })} />
          <Txt label="Vérificateur (prénom, nom, post-nom)" value={d.verificateur} onChange={(v) => maj({ verificateur: v })} />
          <Txt label="Grade" value={d.grade} onChange={(v) => maj({ grade: v })} />
          {rect && <>
            <Txt label="Lettre du contribuable n°" value={d.reponseContribuable.ref} onChange={(v) => maj({ reponseContribuable: { ...d.reponseContribuable, ref: v } })} />
            <Txt label="du" type="date" value={d.reponseContribuable.date} onChange={(v) => maj({ reponseContribuable: { ...d.reponseContribuable, date: v } })} />
            <Txt label="Date de l’avis rectificatif" type="date" value={d.rectificatifDate} onChange={(v) => maj({ rectificatifDate: v })} />
          </>}
        </div>
        <h4>Comptes de paiement (champs 41 à 46)</h4>
        <div className="grid">
          <Txt label="Compte du Trésor public" value={d.comptesPaiement.tresor} onChange={(v) => maj({ comptesPaiement: { ...d.comptesPaiement, tresor: v } })} />
          <Txt label="Compte prime de contentieux CDF (42)" value={d.comptesPaiement.primeCDF} onChange={(v) => maj({ comptesPaiement: { ...d.comptesPaiement, primeCDF: v } })} />
          <Txt label="Compte prime de contentieux USD (43)" value={d.comptesPaiement.primeUSD} onChange={(v) => maj({ comptesPaiement: { ...d.comptesPaiement, primeUSD: v } })} />
          <Txt label="Service (44)" value={d.comptesPaiement.service} onChange={(v) => maj({ comptesPaiement: { ...d.comptesPaiement, service: v } })} />
          <Txt label="Banque (45)" value={d.comptesPaiement.banque} onChange={(v) => maj({ comptesPaiement: { ...d.comptesPaiement, banque: v } })} />
        </div>
      </Card>

      {refaire.map((x) => <Alerte key={x} niveau="alerte">{x}</Alerte>)}
      {signales.length > 0 && <Alerte niveau="alerte">À vérifier avant de signer, écrit aussi à la fin de l’avis : {signales.join(' ')}</Alerte>}
      {res.groupes.length === 0 && <Alerte niveau="info">Ajoutez des chefs de redressement pour calculer les conséquences financières.</Alerte>}
      {res.groupes.map((g) => {
        const pg = d.paramsGroupes[g.cle] ?? {};
        return (
          <Card key={g.cle} title={`${g.impot} — exercice ${g.exercice}`}>
            <div className="grid">
              {(g.impot === 'IBP' || g.impot === 'IS') && <>
                <Num label="Base imposable déclarée (A)" value={pg.baseDeclaree} onChange={(v) => setPG(g.cle, { baseDeclaree: v })} />
                <Num label="Impôt payé au 1er degré" value={pg.impotPaye} onChange={(v) => setPG(g.cle, { impotPaye: v })} />
                <Num label="Chiffre d’affaires (pour le minimum de 1 %)" value={pg.chiffreAffaires} onChange={(v) => setPG(g.cle, { chiffreAffaires: v })} />
              </>}
              <Txt label="Date limite de paiement de l’impôt (départ des intérêts)" type="date" value={pg.echeance ?? ''} onChange={(v) => setPG(g.cle, { echeance: v })} hint="Les intérêts courent du 1er jour du mois suivant." />
            </div>
            {!pg.echeance && <Alerte niveau="alerte">Date limite de paiement non saisie : l’intérêt de retard (art. 89) n’est pas calculé pour ce groupe.</Alerte>}
            <div className="tbl-wrap"><table className="tbl">
              <tbody>
                {g.detail.map((l, i) => <tr key={i}><td>{l.libelle}</td><td className="r mono">{fmt(l.montant)}</td></tr>)}
                <tr className="hl"><td>Supplément (principal)</td><td className="r mono">{fmt(g.principal)}</td></tr>
                <tr><td>Pénalités d’assiette (art. 89)</td><td className="r mono">{fmt(g.penalitesAssiette)}</td></tr>
                <tr><td>Intérêts de retard : {g.mois} mois × {pctCourt(t.interet)}{g.mois * t.interet > g.tauxInteret + 1e-9 ? ', plafonné à' : ' ='} {pctCourt(g.tauxInteret)}</td><td className="r mono">{fmt(g.interets)}</td></tr>
                <tr className="hl"><td><b>Sous-total {g.impot} à payer</b></td><td className="r mono"><b>{fmt(g.total)}</b></td></tr>
              </tbody>
            </table></div>
            {g.avertissements.map((a, i) => <Alerte key={i} niveau="alerte">{a}</Alerte>)}
            {(pg.echeance || g.exercice).slice(0, 4) < '2019' && <Alerte niveau="alerte">{ART89}</Alerte>}
            {(pg.echeance || g.exercice).slice(0, 4) < '2021' && <Alerte niveau="alerte">{ART91_AVIS}</Alerte>}
          </Card>
        );
      })}

      {res.groupes.length > 0 && (
        <Card title="Tableau récapitulatif" actions={<button className="btn primary" onClick={pdf} disabled={busy}>{busy ? 'Génération…' : '⬇ PDF de l’avis'}</button>}>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Impôt</th><th className="r">Principal</th><th className="r">Pénalités</th><th className="r">Trésor (principal + 50 %)</th><th className="r">DGI (50 %)</th><th className="r">Total</th></tr></thead>
            <tbody>
              {res.recap.rows.map((r) => <tr key={r.impot}><td>{r.impot}</td><td className="r mono">{fmt(r.principal)}</td><td className="r mono">{fmt(r.penalites)}</td><td className="r mono">{fmt(r.tresor)}</td><td className="r mono">{fmt(r.dgi)}</td><td className="r mono">{fmt(r.total)}</td></tr>)}
              <tr className="hl"><td><b>TOTAL</b></td><td className="r mono">{fmt(res.recap.total.principal)}</td><td className="r mono">{fmt(res.recap.total.penalites)}</td><td className="r mono">{fmt(res.recap.total.tresor)}</td><td className="r mono">{fmt(res.recap.total.dgi)}</td><td className="r mono"><b>{fmt(res.recap.total.total)}</b></td></tr>
            </tbody>
          </table></div>
          <p className="tiny">Total général : <b>{money(res.recap.total.total)}</b>. {rect ? 'Montants après rectification (chefs abandonnés ou partiellement maintenus).' : ''}</p>
          <Sources sources={[{ doc: 'ANX1' }, { doc: 'ANX2' }, { doc: 'AVIS', loc: 'diapos 20-21' }, { doc: 'SERIE_D' }]} />
          <p className="tiny muted">Le PDF est un projet de notification à relire et à faire viser (Chef de brigade, autorité compétente) ; il est généré sur l’appareil.</p>
        </Card>
      )}
    </>
  );
}
