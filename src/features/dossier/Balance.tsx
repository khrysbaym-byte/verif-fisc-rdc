import { useState } from 'react';
import { confirmer, informer } from '../../ui/dialogue';
import type { Dossier } from '../../state/store';
import { decoderTexte, parseCSV, lignesVersBalance, controlerBalance, agregats } from '../../engine/balance';
import { Alerte, Card, ChoixFichier, Sources, Txt } from '../../ui/kit';
import { fmt } from '../../engine/num';
import { exerciceBalance } from '../../engine/ecarts';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void };

export function OngletBalance({ d, maj }: P) {
  const [err, setErr] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function importer(f: File) {
    setBusy(true);
    setErr([]);
    try {
      let rows: unknown[][];
      if (/\.xlsx$/i.test(f.name)) {
        const { readSheet } = await import('read-excel-file/browser');
        rows = (await readSheet(f)) as unknown[][];
      } else rows = parseCSV(decoderTexte(await f.arrayBuffer()));
      const { comptes, erreurs } = lignesVersBalance(rows);
      setErr(erreurs);
      if (comptes.length) maj({ balance: { nom: f.name, comptes, importeLe: new Date().toISOString() } });
    } catch (e) {
      setErr(['Lecture impossible : ' + (e as Error).message + ' (formats acceptés : .xlsx, .csv)']);
    } finally {
      setBusy(false);
    }
  }

  const b = d.balance;
  const ctl = b ? controlerBalance(b.comptes) : null;
  const ag = b ? agregats(b.comptes) : null;

  function preremplir() {
    if (!ag) return;
    const s = { ...d.cspSaisies };
    s['ca.client'] = { ...(s['ca.client'] ?? {}), a: ag.mouvementsDebitClients, j: ag.chiffreAffaires };
    s['ca.tresor'] = { ...(s['ca.tresor'] ?? {}), a: ag.mouvementsDebitTresorerie, n: ag.chiffreAffaires };
    s['tva.livraisons'] = { ...(s['tva.livraisons'] ?? {}), ibp: ag.chiffreAffaires };
    s['ratios'] = { ...(s['ratios'] ?? {}), TA: ag.ventesMarchandises, RA: ag.achatsMarchandises, RB: ag.variationStockMarchandises };
    maj({ cspSaisies: s });
    informer('Valeurs reportées dans le contrôle sur pièces (compte client, trésorerie, livraisons, ratios). Complétez les autres rubriques.');
  }

  return (
    <>
      <Card title="Importer une balance (6 colonnes)">
        <p className="tiny">Fichier Excel (.xlsx) ou CSV contenant : compte, intitulé, solde d’ouverture débit/crédit, mouvements débit/crédit, solde de clôture débit/crédit. Le fichier est lu sur l’appareil ; il n’est envoyé nulle part.</p>
        <label className="btn primary">{busy ? 'Lecture…' : 'Choisir un fichier'}<ChoixFichier accept=".xlsx,.csv,.txt" onFichiers={([f]) => void importer(f)} /></label>
        {err.map((e, i) => <Alerte key={i} niveau="erreur">{e}</Alerte>)}
        <Sources sources={[{ doc: 'INFO', loc: 'diapos 20-21 (lecture d’une balance via Excel)' }, { doc: 'AUOHC', art: 'art. 19' }]} />
      </Card>
      {b && ctl && ag && (
        <>
          <Card title="Exercice de la balance"><Txt label="Exercice (année)" value={b.exercice ?? exerciceBalance(d)} onChange={(v) => maj({ balance: { ...b, exercice: v.trim().slice(0, 4) } })} hint="Ex. : 2025. Il sert à comparer la balance aux déclarations, dans l’onglet « Écarts »." /></Card>
          <Card title={`Tests de validation et de cohérence — ${b.nom} (${b.comptes.length} comptes)`}>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th></th><th className="r">Débit</th><th className="r">Crédit</th></tr></thead>
              <tbody>
                <tr><td>Soldes d’ouverture</td><td className="r mono">{fmt(ctl.totaux.siD)}</td><td className="r mono">{fmt(ctl.totaux.siC)}</td></tr>
                <tr><td>Mouvements</td><td className="r mono">{fmt(ctl.totaux.mvD)}</td><td className="r mono">{fmt(ctl.totaux.mvC)}</td></tr>
                <tr><td>Soldes de clôture</td><td className="r mono">{fmt(ctl.totaux.sfD)}</td><td className="r mono">{fmt(ctl.totaux.sfC)}</td></tr>
              </tbody>
            </table></div>
            {ctl.anomalies.length === 0 ? <Alerte niveau="ok">Balance équilibrée et cohérente ; caisse jamais créditrice ; comptes 58 soldés.</Alerte> :
              ctl.anomalies.slice(0, 100).map((a, i) => <Alerte key={i} niveau={a.niveau}>{a.message} <span className="tiny muted">— {a.source}</span></Alerte>)}
          </Card>
          <Card title="Agrégats pour les rapprochements" actions={<button className="btn small" onClick={preremplir}>Reporter dans le CSP</button>}>
            <dl className="res">
              {([
                ['Chiffre d’affaires (70, solde créditeur)', ag.chiffreAffaires], ['Ventes de marchandises (701)', ag.ventesMarchandises], ['Achats de marchandises (601)', ag.achatsMarchandises],
                ['Variation de stocks de marchandises (6031)', ag.variationStockMarchandises], ['Charges de personnel (66)', ag.chargesPersonnel], ['Clients (41) – solde', ag.clients],
                ['Mouvements débiteurs clients (411)', ag.mouvementsDebitClients], ['Mouvements débiteurs banques et caisses (52, 57)', ag.mouvementsDebitTresorerie],
                ['TVA facturée (443)', ag.tvaFacturee], ['TVA récupérable (445)', ag.tvaRecuperable], ['Caisse (57)', ag.caisse], ['Banques (52)', ag.banques], ['Résultat (13)', ag.resultat],
              ] as [string, number][]).map(([l, v]) => <div key={l}><dt>{l}</dt><dd className="mono">{fmt(v)}</dd></div>)}
            </dl>
            <p className="tiny muted">Les mouvements débiteurs de trésorerie incluent les virements internes : à déduire (rubrique b) dans la reconstitution par la trésorerie.</p>
          </Card>
          <button className="btn danger small" onClick={async () => (await confirmer('Retirer la balance du dossier ?', 'Retirer')) && maj({ balance: undefined })}>Retirer la balance</button>
        </>
      )}
    </>
  );
}
