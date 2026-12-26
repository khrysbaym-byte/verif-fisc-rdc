import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { fmt, grouper, lireNombre, type Ligne } from '../engine/num';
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

/** Rubrique repliée : le contenu reste monté, donc une saisie en cours n'est pas perdue quand on la referme. */
export function Pli({ icone, titre, resume, id, children }: { icone: string; titre: string; resume?: ReactNode; id?: string; children: ReactNode }) {
  return (
    <details className="card pli" id={id}>
      <summary><span className="pli-i" aria-hidden="true">{icone}</span><span className="pli-t"><h3>{titre}</h3>{resume && <small>{resume}</small>}</span></summary>
      <div className="pli-c">{children}</div>
    </details>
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

/** Saisie d'un nombre : montre ce qui est compris, signale l'illisible, et bouton « ± » (le clavier de l'iPhone n'a pas de signe moins). */
export function SaisieNombre({ valeur, onValeur, onFin, label, pct, signe, disabled, className, placeholder }: {
  valeur: string; onValeur: (t: string) => void; onFin?: () => void; label?: string; pct?: boolean;
  /** Montrer « ± » en permanence (sinon pendant la saisie, ou si le nombre est négatif). */
  signe?: boolean; disabled?: boolean; className?: string; placeholder?: string;
}) {
  const [foc, setFoc] = useState(false);
  const [quitte, setQuitte] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const attente = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(attente.current), []);
  const n = lireNombre(valeur, pct ? 'taux' : undefined);
  const plein = valeur.trim() !== '';
  const illisible = plein && !Number.isFinite(n) && (quitte || /[^\d\s.,'’()%+−–—-]/.test(valeur.replace(/FC|CDF|USD|\$/gi, '')));
  const negatif = /^\s*[-−–—(]/.test(valeur);
  return (
    <span className="nombre">
      <span className="nombre-l">
        <input ref={ref} inputMode="decimal" aria-label={label} aria-invalid={illisible || undefined} className={className} placeholder={placeholder} value={valeur} disabled={disabled}
          onFocus={() => { window.clearTimeout(attente.current); setFoc(true); setQuitte(false); }}
          onBlur={() => { onFin?.(); attente.current = window.setTimeout(() => { setFoc(false); setQuitte(true); }, 250); /* le bouton touché ne doit pas bouger sous le doigt */ }} onChange={(e) => onValeur(e.target.value)} />
        {!disabled && (signe || foc || negatif) && (
          <button type="button" className="btn nombre-s" aria-label={negatif ? 'Rendre positif' : 'Rendre négatif'} title="Changer le signe" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => { e.preventDefault(); onValeur(negatif ? valeur.replace(/[-−–—()]/g, '').trim() : '-' + valeur.trim()); ref.current?.focus(); }}>±</button>
        )}
      </span>
      {illisible ? <span className="nombre-e" role="alert">Nombre illisible : non pris en compte.</span>
        : foc && plein && Number.isFinite(n) && (Math.abs(n) >= 1000 || /\.\d{3}/.test(valeur)) ? <span className="nombre-i">= {grouper(n)}{pct ? ' %' : ''}</span> : null}
    </span>
  );
}

/** Champ numérique relié à une valeur : enregistré pendant la frappe ; un champ vidé redevient vide, un texte illisible ne change rien. */
export function ChampNombre({ value, onChange, pct, label }: { value: number | undefined; onChange: (v: number | undefined) => void; pct?: boolean; label?: string }) {
  const vide = value === undefined || value === null || Number.isNaN(value);
  const [txt, setTxt] = useState<string | null>(null);
  const avant = useRef(value);
  return <SaisieNombre label={label} pct={pct} valeur={txt ?? (vide ? '' : grouper(pct ? +(value * 100).toFixed(6) : value))}
    onValeur={(t) => {
      if (txt === null) avant.current = value;
      setTxt(t);
      if (!t.trim()) return onChange(undefined);
      const n = lireNombre(t, pct ? 'taux' : undefined);
      onChange(Number.isFinite(n) ? (pct ? n / 100 : n) : avant.current);
    }}
    onFin={() => { if (txt !== null && (!txt.trim() || Number.isFinite(lireNombre(txt, pct ? 'taux' : undefined)))) setTxt(null); }} />;
}

export function Num({ label, value, onChange, hint, pct }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; hint?: string; pct?: boolean }) {
  return <Field label={label + (pct ? ' (%)' : '')} hint={hint}><ChampNombre label={label + (pct ? ' (%)' : '')} value={value} onChange={onChange} pct={pct} /></Field>;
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

/** Choix d'un fichier. Le champ est vidé après lecture : le même fichier, corrigé, peut être choisi de nouveau. */
export function ChoixFichier({ accept, multiple, onFichiers }: { accept: string; multiple?: boolean; onFichiers: (f: File[]) => void }) {
  return <input type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; if (f.length) onFichiers(f); }} />;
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
