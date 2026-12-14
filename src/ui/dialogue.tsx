import { useEffect, useState } from 'react';

/**
 * Boîte de confirmation / d'information intégrée à l'application.
 * Remplace window.confirm/alert, bloqués dans certains cadres (aperçu en ligne) et peu lisibles sur mobile.
 */
type Demande = { texte: string; ok: string; annuler?: string; danger?: boolean; resoudre: (v: boolean) => void };
let ouvrir: ((d: Demande) => void) | null = null;

export function confirmer(texte: string, ok = 'Confirmer', danger = true): Promise<boolean> {
  return new Promise((resoudre) => (ouvrir ? ouvrir({ texte, ok, annuler: 'Annuler', danger, resoudre }) : resoudre(false)));
}
export function informer(texte: string): Promise<boolean> {
  return new Promise((resoudre) => (ouvrir ? ouvrir({ texte, ok: 'OK', resoudre }) : resoudre(true)));
}

export function HoteDialogue() {
  const [d, setD] = useState<Demande | null>(null);
  useEffect(() => {
    ouvrir = setD;
    return () => {
      ouvrir = null;
    };
  }, []);
  if (!d) return null;
  const fin = (v: boolean) => {
    setD(null);
    d.resoudre(v);
  };
  return (
    <div className="modal" role="dialog" aria-modal="true" onKeyDown={(e) => e.key === 'Escape' && fin(false)}>
      <div className="modal-c">
        <p>{d.texte}</p>
        <div className="row gap wrap" style={{ justifyContent: 'flex-end' }}>
          {d.annuler && <button className="btn" onClick={() => fin(false)} autoFocus>{d.annuler}</button>}
          <button className={'btn ' + (d.danger ? 'danger' : 'primary')} onClick={() => fin(true)} autoFocus={!d.annuler}>{d.ok}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Téléchargement d'un fichier généré sur l'appareil.
 * Dans l'aperçu claude.ai (cadre isolé), passe par la capacité « downloads » ; ailleurs, lien de téléchargement classique.
 */
export async function telecharger(nom: string, blob: Blob): Promise<boolean> {
  if (__CIBLE__ === 'native') return partagerNatif(nom, blob);
  const cl = (window as unknown as { claude?: { use: (n: string) => Promise<any> } }).claude;
  if (cl && window.self !== window.top) {
    try {
      const dl = await cl.use('downloads');
      if (dl) {
        await dl.save({ filename: nom.endsWith('.vfisc') ? nom + '.json' : nom, data: blob });
        return true;
      }
    } catch {
      return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

/**
 * Application Android/iOS : la vue web ne gère pas les téléchargements. Le fichier est écrit dans le cache privé
 * de l'application puis proposé via la feuille de partage du système (Enregistrer dans Fichiers, Drive, etc.).
 * Les exports précédents sont supprimés à chaque nouvel export pour ne rien laisser traîner sur l'appareil.
 */
async function partagerNatif(nom: string, blob: Blob): Promise<boolean> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const dossier = 'exports';
  try {
    await Filesystem.rmdir({ path: dossier, directory: Directory.Cache, recursive: true });
  } catch {
    /* rien à supprimer */
  }
  const b64 = await new Promise<string>((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => ko(r.error);
    r.readAsDataURL(blob);
  });
  const { uri } = await Filesystem.writeFile({ path: `${dossier}/${nom}`, data: b64, directory: Directory.Cache, recursive: true });
  try {
    await Share.share({ title: nom, files: [uri], dialogTitle: 'Enregistrer ou partager' });
    return true;
  } catch {
    return false; // partage annulé
  }
}
