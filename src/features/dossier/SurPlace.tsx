import { useState } from 'react';
import type { Dossier, EtatObjectif } from '../../state/store';
import { BLOCS, MODULES } from '../../knowledge/objectifs';
import { Card, Sources } from '../../ui/kit';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void };

const ETATS: { v: EtatObjectif; l: string }[] = [{ v: 'conforme', l: 'Conforme' }, { v: 'anomalie', l: 'Anomalie' }, { v: 'na', l: 'Sans objet' }];

export function OngletSurPlace({ d, maj }: P) {
  const [mod, setMod] = useState('02');
  const items = (b: (typeof BLOCS)[number]) => (b.objectifs ? b.objectifs.map((o) => ({ k: o.num, t: o.texte })) : [{ k: b.id, t: b.texte }]);
  const tous = BLOCS.flatMap(items);
  const faits = tous.filter((i) => d.checklist[i.k]?.etat).length;
  const anomalies = tous.filter((i) => d.checklist[i.k]?.etat === 'anomalie');
  const set = (k: string, p: Partial<{ etat: EtatObjectif; note: string }>) =>
    maj({ checklist: { ...d.checklist, [k]: { etat: d.checklist[k]?.etat ?? '', note: d.checklist[k]?.note ?? '', ...p } } });

  return (
    <>
      <Card title={`Programme d’intervention sur place — ${faits} / ${tous.length} objectifs traités, ${anomalies.length} anomalie(s)`}>
        <div className="progress"><div style={{ width: `${(100 * faits) / tous.length}%` }} /></div>
        <div className="chips">
          {Object.entries(MODULES).sort(([a], [b]) => a.localeCompare(b)).map(([m, t]) => {
            const its = BLOCS.filter((b) => b.module === m).flatMap(items);
            const n = its.filter((i) => d.checklist[i.k]?.etat).length;
            return <button key={m} className={'chip' + (m === mod ? ' on' : '') + (n === its.length ? ' done' : '')} onClick={() => setMod(m)}>{t.split(' – ')[0]} ({n}/{its.length})</button>;
          })}
        </div>
        <Sources sources={[{ doc: 'SP1' }, { doc: 'SP2' }, { doc: 'GUIDE_SP' }, { doc: 'NS101', loc: 'approche modulaire' }]} />
      </Card>
      <Card title={MODULES[mod]}>
        {BLOCS.filter((b) => b.module === mod).map((b) => (
          <div key={b.id} className="bloc">
            <div className="bloc-c">{b.comptes.join(' · ')} <span className="tiny muted">(diapo {b.diapo})</span></div>
            {items(b).map((it) => {
              const st = d.checklist[it.k] ?? { etat: '', note: '' };
              return (
                <div key={it.k} className={'obj ' + st.etat}>
                  <div className="obj-t"><b className="mono">{b.objectifs ? it.k : b.nums.join(', ')}</b> <span className="pre">{it.t}</span></div>
                  <div className="row gap wrap">
                    {ETATS.map((e) => (
                      <button key={e.v} className={'seg ' + e.v + (st.etat === e.v ? ' on' : '')} onClick={() => set(it.k, { etat: st.etat === e.v ? '' : e.v })}>{e.l}</button>
                    ))}
                  </div>
                  {(st.etat === 'anomalie' || st.note) && (
                    <textarea rows={2} placeholder="Constat, pièces examinées, montant…" value={st.note} onChange={(e) => set(it.k, { note: e.target.value })} />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </Card>
      {anomalies.length > 0 && (
        <Card title="Anomalies relevées (à transformer en chefs de redressement)">
          <ul className="pts">{anomalies.map((a) => <li key={a.k}><b className="mono">{a.k}</b> {d.checklist[a.k]?.note || a.t.slice(0, 140)}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
