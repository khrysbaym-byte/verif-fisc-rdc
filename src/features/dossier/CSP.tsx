import { useState } from 'react';
import type { Dossier, Parametres } from '../../state/store';
import { CALCS } from '../calcs';
import { CalcView } from '../CalcView';
import { Alerte, Card, Sources } from '../../ui/kit';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void; params: Parametres };

export function OngletCSP({ d, maj, params }: P) {
  const calcs = CALCS.filter((c) => c.csp);
  const [id, setId] = useState(calcs[0].id);
  const calc = calcs.find((c) => c.id === id)!;
  // Synthèse des pistes : alertes non « info » de chaque analyse saisie
  const pistes: string[] = [];
  for (const c of calcs) {
    const v = d.cspSaisies[c.id];
    if (!v || !Object.keys(v).length) continue;
    try {
      const out = c.calcul(Object.fromEntries(c.champs(params).map((ch) => [ch.k, v[ch.k] ?? ch.def])), params);
      out.alertes?.filter((a) => a.niveau === 'alerte' || a.niveau === 'erreur').forEach((a) => pistes.push(`${c.titre} : ${a.t}`));
      const last = out.lignes?.at(-1);
      if (last && /ÉCART|DISCORDANCE/i.test(last.libelle) && Math.abs(last.valeur) > 0.5 && !out.alertes?.length) pistes.push(`${c.titre} : ${last.libelle} = ${last.valeur.toLocaleString('fr-FR')}`);
    } catch { /* ignore */ }
  }
  return (
    <>
      <Card title="Contrôle sur pièces – analyses des états financiers et rapprochements">
        <p className="tiny">Le CSP prépare le programme d’intervention sur place : les écarts relevés deviennent des pistes à approfondir (NS 101 § 1.2.1.2).</p>
        <div className="chips">
          {calcs.map((c) => (
            <button key={c.id} className={'chip' + (c.id === id ? ' on' : '') + (d.cspSaisies[c.id] ? ' done' : '')} onClick={() => setId(c.id)}>{c.titre}</button>
          ))}
        </div>
        <Sources sources={[{ doc: 'CSP' }, { doc: 'GUIDE_CSP' }, { doc: 'NS101' }]} />
      </Card>
      <CalcView key={id} calc={calc} params={params} valeurs={d.cspSaisies[id] ?? {}} onChange={(v) => maj({ cspSaisies: { ...d.cspSaisies, [id]: v } })} />
      <Card title={`Pistes pour le contrôle sur place (${pistes.length})`}>
        {pistes.length ? <ul className="pts">{pistes.map((p, i) => <li key={i}>{p}</li>)}</ul> : <Alerte niveau="info">Aucun écart relevé dans les analyses saisies.</Alerte>}
      </Card>
    </>
  );
}
