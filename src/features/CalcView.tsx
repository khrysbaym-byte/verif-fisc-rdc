import { useMemo } from 'react';
import type { Calc } from './calcs';
import type { Parametres } from '../state/store';
import { Alerte, Card, Num, Sel, Sources, TableLignes, Txt } from '../ui/kit';
import { fmt, pct } from '../engine/num';

export function CalcView({ calc, params, valeurs, onChange, actions }: { calc: Calc; params: Parametres; valeurs: Record<string, any>; onChange: (v: Record<string, any>) => void; actions?: React.ReactNode }) {
  const champs = calc.champs(params);
  const v = useMemo(() => {
    const o: Record<string, any> = {};
    for (const c of champs) o[c.k] = valeurs[c.k] ?? c.def;
    return o;
  }, [valeurs, champs]);
  const out = useMemo(() => {
    try {
      return calc.calcul(v, params);
    } catch (e) {
      return { alertes: [{ niveau: 'erreur' as const, t: (e as Error).message }] };
    }
  }, [calc, v, params]);
  const set = (k: string, x: any) => onChange({ ...valeurs, [k]: x });
  return (
    <Card title={calc.titre} actions={actions}>
      <Sources sources={calc.sources} />
      <div className="grid">
        {champs.map((c) =>
          c.choix ? (
            <Sel key={c.k} label={c.l} value={v[c.k] ?? c.choix[0].v} onChange={(x) => set(c.k, x)} options={c.choix.map((o) => ({ v: o.v, l: o.l }))} />
          ) : c.date ? (
            <Txt key={c.k} label={c.l} type="date" value={v[c.k] ?? ''} onChange={(x) => set(c.k, x)} />
          ) : (
            <Num key={c.k} label={c.l} pct={c.pct} value={v[c.k]} onChange={(x) => set(c.k, x)} />
          ),
        )}
      </div>
      {out.lignes && <TableLignes lignes={out.lignes} highlight={[out.lignes.at(-1)!.code]} />}
      {out.resultats && (
        <dl className="res">
          {out.resultats.map((r, i) => (
            <div key={i} className={r.fort ? 'fort' : ''}>
              <dt>{r.l}</dt>
              <dd className="mono">{r.pct ? pct(r.v) : fmt(r.v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {out.table && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>{out.table.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {out.table.rows.map((r, i) => (
                <tr key={i}>{r.map((x, j) => <td key={j} className={typeof x === 'number' ? 'r mono' : ''}>{typeof x === 'number' ? fmt(x) : x}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {out.alertes?.map((a, i) => <Alerte key={i} niveau={a.niveau}>{a.t}</Alerte>)}
    </Card>
  );
}
