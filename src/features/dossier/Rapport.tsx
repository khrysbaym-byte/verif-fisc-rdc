import { Alerte2027 } from '../Reforme2027';
import { useMemo, useState } from 'react';
import type { Dossier, Parametres } from '../../state/store';
import { agentCourant, nomAgent } from '../../state/store';
import { Alerte, Card, Field, Txt } from '../../ui/kit';
import { telecharger } from '../../ui/dialogue';
import { aujourdhui } from '../../engine/controle';
import { moduleParId } from '../../engine/modules';
import { executer } from './Controle';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void; params: Parametres };

export function OngletRapport({ d, maj, params }: P) {
  const [dateRapport, setDate] = useState(aujourdhui());
  const [busy, setBusy] = useState(false);
  const agent = agentCourant();
  const lignes = useMemo(() => Object.values(d.controles).map((c) => {
    const m = moduleParId(c.module);
    return m ? { id: c.module + c.periode, lib: `${m.libelle} — ${c.periode}`, r: executer(m, c.periode, c.valeurs, d, params) } : null;
  }).filter((x) => x !== null), [d, params]);

  async function pdf() {
    setBusy(true);
    try {
      const { genererRapportPDF } = await import('../../pdf/rapport');
      const blob = await genererRapportPDF(d, params, agent, { conclusion: d.notes, dateRapport });
      await telecharger(`rapport-${d.typeControle === 'csp' ? 'controle-sur-pieces' : 'verification'}-${(d.numeroImpot || d.sigle || d.nom || 'dossier').replace(/[^\w-]+/g, '_')}.pdf`, blob);
    } finally { setBusy(false); }
  }

  return (
    <>
      <Card title={d.typeControle === 'csp' ? 'Rapport de contrôle sur pièces' : 'Rapport de vérification'}>
        <Alerte niveau="info">Le rapport reprend l’identification, le mandat, la conformité de la procédure, les pièces, les constatations motivées par impôt (articles cités), les conséquences financières, la conclusion et une feuille de travail normalisée par calcul (NS 101). Le modèle officiel (annexe 1 de la NS 101) n’a pas été fourni : la structure suit la description de la note.</Alerte>
        <Alerte2027 periode={[d.periodeFin, ...Object.values(d.controles).map((c) => c.periode)].sort().pop() ?? ''} />
        {!nomAgent() && <Alerte niveau="alerte">Profil d’agent incomplet (Paramètres) : la signature sera vide.</Alerte>}
        <div className="grid">
          <Txt label="Date du rapport" type="date" value={dateRapport} onChange={setDate} />
        </div>
        <Field label="Conclusion et observations du vérificateur">
          <textarea rows={5} value={d.notes} onChange={(e) => maj({ notes: e.target.value })} />
        </Field>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Contrôle</th><th>Verdict</th><th>Manquements</th></tr></thead>
          <tbody>
            {lignes.map((l) => <tr key={l!.id}><td>{l!.lib}</td><td>{l!.r.verdict.libelle}</td><td>{l!.r.manquements.filter((m) => m.gravite === 'majeur').length} majeur(s), {l!.r.manquements.filter((m) => m.gravite !== 'majeur').length} autre(s)</td></tr>)}
            {!lignes.length && <tr><td colSpan={3} className="muted">Aucun contrôle guidé saisi (onglet Contrôle guidé).</td></tr>}
          </tbody>
        </table></div>
        <button className="btn primary" onClick={pdf} disabled={busy}>{busy ? 'Génération…' : 'Générer le rapport (PDF)'}</button>
      </Card>
    </>
  );
}
