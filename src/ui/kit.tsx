import { useId, useState, type ReactNode } from 'react';
import { fmt, parseNum, type Ligne } from '../engine/num';
import { fmtSource, type Source } from '../knowledge/sources';

export function Card({ title, children, actions }: { title?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card">
      {(title || actions) && (
        <header className="card-h">
          {title && <h3>{title}</h3>}
          {actions && <div className="row gap">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Sources({ sources }: { sources: Source[] }) {
  return (
    <div className="src">
      {sources.map((s, i) => (
        <span key={i} className="src-tag" title={fmtSource(s)}>📄 {fmtSource(s)}</span>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="lbl">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

export function Txt({ label, value, onChange, type = 'text', hint, placeholder, liste }: { label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string; placeholder?: string; liste?: string[] }) {
  const id = useId();
  return (
    <Field label={label} hint={hint}>
      <input type={type} value={value ?? ''} placeholder={placeholder} list={liste ? id : undefined} onChange={(e) => onChange(e.target.value)} />
      {liste && <datalist id={id}>{liste.map((x) => <option key={x} value={x} />)}</datalist>}
    </Field>
  );
}

/** Saisie numérique tolérante (espaces, virgule décimale). */
export function Num({ label, value, onChange, hint, pct }: { label: string; value: number | undefined; onChange: (v: number) => void; hint?: string; pct?: boolean }) {
  const shown = value === undefined || Number.isNaN(value) ? '' : pct ? String(+(value * 100).toFixed(6)).replace('.', ',') : String(value).replace('.', ',');
  const [txt, setTxt] = useState<string | null>(null);
  return (
    <Field label={label + (pct ? ' (%)' : '')} hint={hint}>
      <input
        inputMode="decimal"
        value={txt ?? shown}
        onChange={(e) => setTxt(e.target.value)}
        onBlur={() => {
          if (txt !== null) {
            const n = parseNum(txt);
            onChange(pct ? n / 100 : n);
            setTxt(null);
          }
        }}
      />
    </Field>
  );
}

export function Sel<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { v: T; l: string }[] }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.v} value={o.v}>{o.l}</option>
        ))}
      </select>
    </Field>
  );
}

export function TableLignes({ lignes, highlight }: { lignes: Ligne[]; highlight?: string[] }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr><th>Réf.</th><th>Rubrique</th><th className="r">Montant</th><th>Formule</th></tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.code} className={highlight?.includes(l.code) ? 'hl' : ''}>
              <td className="mono">{l.code}</td>
              <td>{l.libelle}</td>
              <td className="r mono">{fmt(l.valeur, l.code === 'E' || l.code === 'I' ? 4 : 2)}</td>
              <td className="mono muted">{l.formule ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Alerte({ niveau, children }: { niveau: 'erreur' | 'alerte' | 'info' | 'ok'; children: ReactNode }) {
  return <div className={'alerte ' + niveau}>{children}</div>;
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { v: T; l: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.v} role="tab" aria-selected={value === t.v} className={value === t.v ? 'on' : ''} onClick={() => onChange(t.v)}>
          {t.l}
        </button>
      ))}
    </div>
  );
}

export const money = (x: number) => fmt(x) + ' FC';
