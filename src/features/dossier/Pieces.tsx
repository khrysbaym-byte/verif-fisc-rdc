import { useState } from 'react';
import type { Dossier, PieceMeta } from '../../state/store';
import { lirePiece, sauverPiece, supprimerPiece, TAILLE_MAX_PIECE } from '../../state/store';
import { exporterExcel, importerExcel } from '../../state/excel';
import { MODULES_CONTROLE, moduleParId } from '../../engine/modules';
import { Alerte, Card, ChoixFichier, Field, Txt } from '../../ui/kit';
import { confirmer, informer, telecharger } from '../../ui/dialogue';
import { Arts } from './Controle';
import { aujourdhui } from '../../engine/controle';
import { piecesEffectives } from '../../knowledge/config';

type P = { d: Dossier; maj: (p: Partial<Dossier> | ((x: Dossier) => Partial<Dossier>)) => void };

const toutesExigences = () => {
  const vus = new Map<string, { id: string; libelle: string; module: string; textes: string[] }>();
  for (const m of MODULES_CONTROLE) for (const p of piecesEffectives(m.pieces)) if (!vus.has(p.id)) vus.set(p.id, { id: p.id, libelle: p.libelle, module: m.impot, textes: p.textes });
  return [...vus.values()];
};
const taille = (o: number) => (o > 1e6 ? (o / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.ceil(o / 1e3) + ' Ko');

export function OngletPieces({ d, maj }: P) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ n: 'ok' | 'erreur' | 'info'; t: string } | null>(null);
  const [tplMod, setTplMod] = useState('IS');
  const [tplPer, setTplPer] = useState((d.periodeFin || aujourdhui()).slice(0, 4));
  const ex = toutesExigences();
  const occupe = d.pieces.reduce((s, p) => s + p.taille, 0);

  async function charger(fs: File[]) {
    setBusy(true); setMsg(null);
    const ajout: PieceMeta[] = [];
    const erreurs: string[] = [];
    for (const f of fs) {
      try { ajout.push(await sauverPiece(f, { exigence: '', impot: '', periode: '', note: '' })); } catch (e) { erreurs.push((e as Error).message); }
    }
    maj((x) => ({ pieces: [...x.pieces, ...ajout] }));
    setBusy(false);
    setMsg(erreurs.length ? { n: 'erreur', t: erreurs.join(' ') } : { n: 'ok', t: `${ajout.length} pièce(s) chiffrée(s) et rattachée(s) au dossier. Indiquez à quelle exigence chacune répond.` });
  }

  async function exporter(modele: boolean) {
    const m = moduleParId(tplMod);
    const liste = modele
      ? (m ? [{ module: m, periode: m.periodicite === 'mensuel' && tplPer.length === 4 ? tplPer + '-01' : tplPer, valeurs: {} }] : [])
      : Object.values(d.controles).map((c) => ({ module: moduleParId(c.module)!, periode: c.periode, valeurs: c.valeurs })).filter((x) => x.module);
    const blob = await exporterExcel(d, liste);
    await telecharger(`${modele ? 'modele' : 'fiche'}-${(d.numeroImpot || 'contribuable').replace(/[^\w-]/g, '_')}.xlsx`, blob);
  }

  async function importer(f: File) {
    setBusy(true); setMsg(null);
    try {
      const r = await importerExcel(f, d.controles, d.contribuable);
      const ctl = { ...d.controles };
      for (const [k, c] of Object.entries(r.controles)) ctl[k] = { ...c, maj: new Date().toISOString() };
      maj({ ...r.contribuable, contribuable: r.contribuable.contribuable ?? d.contribuable, controles: ctl });
      setMsg({ n: r.erreurs.length ? 'info' : 'ok', t: `${r.lus} valeur(s) importée(s).` + (r.erreurs.length ? ' Lignes ignorées : ' + r.erreurs.slice(0, 8).join(' ; ') : '') });
    } catch (e) {
      setMsg({ n: 'erreur', t: 'Lecture impossible : ' + (e as Error).message + ' (format .xlsx attendu)' });
    } finally { setBusy(false); }
  }

  return (
    <>
      {msg && <Alerte niveau={msg.n}>{msg.t}</Alerte>}
      <Card title="Données du contribuable et des déclarations (Excel)">
        <p className="tiny">Le fichier Excel contient la fiche contribuable (NIF, RCCM…), les données de chaque déclaration (une ligne par champ) et les tableaux (salariés, factures…). Il est lu et produit sur l’appareil, sans envoi.</p>
        <div className="row gap wrap">
          <button className="btn" onClick={() => exporter(false)} disabled={busy}>Exporter la fiche et les contrôles (.xlsx)</button>
          <label className="btn">Importer un fichier Excel<ChoixFichier accept=".xlsx" onFichiers={([f]) => void importer(f)} /></label>
        </div>
        <h4>Modèle vierge à faire remplir</h4>
        <div className="grid">
          <Field label="Déclaration">
            <select value={tplMod} onChange={(e) => setTplMod(e.target.value)}>{MODULES_CONTROLE.map((m) => <option key={m.id} value={m.id}>{m.libelle}</option>)}</select>
          </Field>
          <Txt label="Période (AAAA ou AAAA-MM)" value={tplPer} onChange={setTplPer} />
        </div>
        <button className="btn" onClick={() => exporter(true)} disabled={busy}>Télécharger le modèle (.xlsx)</button>
      </Card>

      <Card title={`Pièces chargées (${d.pieces.length}) — ${taille(occupe)}`}>
        <p className="tiny">PDF, images, Excel… Chaque fichier est chiffré dans votre coffre (maximum {taille(TAILLE_MAX_PIECE)} par fichier). Les montants ne sont pas extraits automatiquement des PDF : saisissez-les dans l’onglet Contrôle guidé.</p>
        <label className="btn primary">{busy ? 'Chiffrement…' : '+ Charger des pièces'}<ChoixFichier multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.doc,.docx,.txt" onFichiers={(fs) => void charger(fs)} /></label>
        {d.pieces.map((p) => (
          <div key={p.id} className="piece">
            <div className="row between wrap"><b>{p.nom}</b><span className="tiny muted">{taille(p.taille)} · {new Date(p.ajouteLe).toLocaleDateString('fr-FR')}</span></div>
            <div className="grid">
              <Field label="Répond à l’exigence">
                <select value={p.exigence} onChange={(e) => maj({ pieces: d.pieces.map((x) => (x.id === p.id ? { ...x, exigence: e.target.value } : x)) })}>
                  <option value="">— autre pièce —</option>
                  {ex.map((x) => <option key={x.id} value={x.id}>{x.module} : {x.libelle}</option>)}
                </select>
              </Field>
              <Txt label="Période" value={p.periode} onChange={(v) => maj({ pieces: d.pieces.map((x) => (x.id === p.id ? { ...x, periode: v } : x)) })} />
              <Txt label="Note" value={p.note} onChange={(v) => maj({ pieces: d.pieces.map((x) => (x.id === p.id ? { ...x, note: v } : x)) })} />
            </div>
            <div className="row gap">
              <button className="btn small" onClick={async () => { const b = await lirePiece(p); if (b) await telecharger(p.nom, b); else informer('Contenu introuvable.'); }}>Ouvrir / enregistrer</button>
              <button className="btn small danger" onClick={async () => {
                if (!(await confirmer(`Supprimer la pièce « ${p.nom} » ?`, 'Supprimer'))) return;
                await supprimerPiece(p.id);
                maj((y) => ({ pieces: y.pieces.filter((x) => x.id !== p.id) }));
              }}>Supprimer</button>
            </div>
          </div>
        ))}
      </Card>

      <Card title="Pièces exigées par les textes (toutes déclarations)">
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Impôt</th><th>Pièce</th><th>Statut</th><th>Base</th></tr></thead>
          <tbody>
            {ex.map((x) => {
              const f = d.pieces.some((p) => p.exigence === x.id), pr = d.piecesPresentees[x.id];
              return <tr key={x.id}><td>{x.module}</td><td>{x.libelle}</td><td>{f ? '✓ fichier' : pr ? '✓ présentée' : '—'}</td><td><Arts ids={x.textes} /></td></tr>;
            })}
          </tbody>
        </table></div>
        <p className="tiny muted">Liste établie à partir des articles lus (art. 13 et 14 Loi 004/2003 modifiée, art. 44 Loi 23/053…) et du dépliant IS de la DGI. Elle n’est pas exhaustive : aucune liste officielle complète des pièces par déclaration n’a été trouvée.</p>
      </Card>
    </>
  );
}
