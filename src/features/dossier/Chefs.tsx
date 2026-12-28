import { useState } from 'react';
import { confirmer } from '../../ui/dialogue';
import type { Dossier, Parametres } from '../../state/store';
import { IMPOTS, impotsPour, type Chef, type Impot } from '../../engine/avis';
import { MOTIVATIONS } from '../../knowledge/motivations';
import { DOCTRINE } from '../../knowledge/doctrine';
import { Alerte, Card, Num, Sel, Txt, money } from '../../ui/kit';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void; params: Parametres };

export function OngletChefs({ d, maj, depart }: P & { depart?: string }) {
  const impots = impotsPour(d.regime, d.chefs.map((c) => c.impot));
  const [ouvert, setOuvert] = useState<string | null>(depart ?? null);
  const exDefaut = d.periodeFin ? d.periodeFin.slice(0, 4) : '';

  function ajouter() {
    const c: Chef = { id: crypto.randomUUID(), impot: (d.impotsControles[0] as Impot) || impots[0].id, exercice: exDefaut, libelle: '', faits: '', droit: '', conclusion: '', nature: 'base', montant: 0, procedure: 'contradictoire', recidive: false };
    maj({ chefs: [...d.chefs, c] });
    setOuvert(c.id);
  }
  const set = (id: string, p: Partial<Chef>) => maj({ chefs: d.chefs.map((c) => (c.id === id ? { ...c, ...p } : c)) });

  return (
    <>
      <Card title="Chefs de redressement" actions={<button className="btn primary small" onClick={ajouter}>+ Ajouter</button>}>
        <p className="tiny">Chaque chef suit la structure de l’annexe 1 : faits, droit, conclusion, montant. Pour l’IBP/IS, saisissez la <b>base</b> à réintégrer ; pour l’IPR/IRPP (barème progressif), saisissez l’<b>impôt</b> calculé avec le calculateur IPR.</p>
        {d.chefs.length === 0 && <Alerte niveau="info">Aucun chef de redressement.</Alerte>}
        {d.chefs.map((c) => (
          <div key={c.id} className="chef">
            <button className="chef-h" onClick={() => setOuvert(ouvert === c.id ? null : c.id)}>
              <span className="badge">{c.impot} {c.exercice}</span> <b>{c.libelle || '(sans intitulé)'}</b>
              <span className="mono">{c.nature === 'impot' ? 'impôt ' : c.nature === 'deduction' ? 'déduction ' : 'base '}{money(c.montant)}</span>
              <span className="tiny">{c.procedure === 'office' ? 'Taxation d’office' : 'Contradictoire'}{c.recidive ? ' · récidive' : ''}</span>
            </button>
            {ouvert === c.id && <EditChef c={c} set={(p) => set(c.id, p)} impots={impots} supprimer={() => maj({ chefs: d.chefs.filter((x) => x.id !== c.id) })} />}
          </div>
        ))}
      </Card>
    </>
  );
}

function EditChef({ c, set, impots, supprimer }: { c: Chef; set: (p: Partial<Chef>) => void; impots: typeof IMPOTS; supprimer: () => void }) {
  const mots = MOTIVATIONS.filter((m) => m.impot === c.impot || (c.impot === 'IS' && m.impot === 'IBP') || (c.impot === 'IRPP' && m.impot === 'IPR'));
  const docs = DOCTRINE.filter((x) => x.impots.includes(c.impot as never));
  return (
    <div className="chef-b">
      <div className="grid">
        <Sel label="Impôt" value={c.impot} onChange={(v) => set({ impot: v })} options={impots.map((i) => ({ v: i.id, l: `${i.id} – ${i.libelle}` }))} />
        <Txt label="Exercice / période" value={c.exercice} onChange={(v) => set({ exercice: v })} hint="Ex. 2024 ou 2024-03 pour un impôt mensuel" />
        <Txt label="Intitulé du chef" value={c.libelle} onChange={(v) => set({ libelle: v })} />
        <Sel label="Nature du montant" value={c.nature} onChange={(v) => set({ nature: v })} options={[{ v: 'base', l: 'Base à réintégrer' }, { v: 'deduction', l: 'Déduction (IBP/IS)' }, { v: 'impot', l: 'Supplément d’impôt (montant direct)' }]} />
        <Num label="Montant" value={c.montant} onChange={(v) => set({ montant: v ?? 0 })} />
        <Sel label="Procédure" value={c.procedure} onChange={(v) => set({ procedure: v })} options={[{ v: 'contradictoire', l: 'Contradictoire (art. 37)' }, { v: 'office', l: 'Taxation d’office (art. 41-42)' }]} />
        <Sel label="Infraction" value={c.recidive ? 'r' : 'p'} onChange={(v) => set({ recidive: v === 'r' })} options={[{ v: 'p', l: 'Première infraction' }, { v: 'r', l: 'Récidive (2 ans annuels / 6 mois mensuels)' }]} />
      </div>
      <label className="field"><span className="lbl">Les faits</span><textarea rows={4} value={c.faits} onChange={(e) => set({ faits: e.target.value })} placeholder="Constats, documents examinés, recoupements, calcul…" /></label>
      <label className="field"><span className="lbl">Le droit</span><textarea rows={4} value={c.droit} onChange={(e) => set({ droit: e.target.value })} /></label>
      {mots.length > 0 && (
        <div className="chips">
          <span className="tiny muted">Modèles (annexe 1 / corrigés) :</span>
          {mots.map((m) => <button key={m.id} className="chip" title={m.source} onClick={() => set({ droit: m.droit, libelle: c.libelle || m.titre })}>{m.titre}</button>)}
        </div>
      )}
      {docs.length > 0 && <p className="tiny muted">Doctrine DG pertinente : {docs.map((x) => `${x.ref} (${x.objet})`).join(' ; ')}</p>}
      <label className="field"><span className="lbl">Conclusion</span><textarea rows={2} value={c.conclusion} onChange={(e) => set({ conclusion: e.target.value })} placeholder="Ainsi, le montant de … sera réintégré à la base imposable … au titre de l’exercice …" /></label>
      <details>
        <summary>Avis rectificatif (après observations du contribuable, art. 38)</summary>
        <label className="field"><span className="lbl">Observations formulées (position du contribuable)</span><textarea rows={2} value={c.observation ?? ''} onChange={(e) => set({ observation: e.target.value })} /></label>
        <label className="field"><span className="lbl">Position de l’Administration</span><textarea rows={2} value={c.positionAdmin ?? ''} onChange={(e) => set({ positionAdmin: e.target.value })} /></label>
        <div className="grid">
          <Sel label="Issue" value={c.issue ?? 'maintenu'} onChange={(v) => set({ issue: v })} options={[{ v: 'maintenu', l: 'Maintien total' }, { v: 'partiel', l: 'Maintien partiel (montant rectifié)' }, { v: 'abandonne', l: 'Abandon' }]} />
          {c.issue === 'partiel' && <Num label="Montant rectifié" value={c.montantRectifie} onChange={(v) => set({ montantRectifie: v })} />}
        </div>
      </details>
      <button className="btn danger small" onClick={async () => (await confirmer('Supprimer ce chef de redressement ?', 'Supprimer')) && supprimer()}>Supprimer ce chef</button>
    </div>
  );
}
