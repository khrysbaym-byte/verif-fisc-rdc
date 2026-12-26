// Application Android : proposée sur le site seulement si le fichier y est déposé (android.json), et dans l'application elle-même pour se mettre à jour.
import { useEffect, useState } from 'react';
import { SITE } from '../features/examen/identite';
import { Pli } from './kit';
import { VERSION } from './miseAJour';

const FICHIER = 'VERIF-FISC.apk';
interface Fiche { version: string; taille: number }
let connue: Promise<Fiche | null> | undefined;
const fiche = () => (connue ??= __CIBLE__ !== 'web' ? Promise.resolve(null) : fetch('./android.json', { cache: 'no-store' })
  .then(async (r) => { const f = r.ok ? await r.json() : null; return f && /^\d+(\.\d+)+$/.test(f.version) && f.taille > 0 ? { version: f.version, taille: f.taille } : null; })
  .catch(() => { connue = undefined; return null; }));
const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const installee = () => matchMedia('(display-mode: standalone)').matches;
const mo = (n: number) => (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo';

function useFiche() {
  const [f, setF] = useState<Fiche | null>(null);
  useEffect(() => { let la = true; void fiche().then((x) => { if (la) setF(x); }); return () => { la = false; }; }, []);
  return f;
}

/** Écran de connexion du site : simple lien, absent sur iPhone et dans l'application installée. */
export function LienAndroid() {
  const f = useFiche();
  if (!f || iPhone() || installee()) return null;
  return <a className="btn link" style={{ textAlign: 'center' }} href={'./' + FICHIER} download={`VERIF-FISC-${f.version}.apk`}>📱 Télécharger l’application Android ({mo(f.taille)})</a>;
}

/** Réglages. */
export function CarteAndroid() {
  const f = useFiche();
  if (__CIBLE__ === 'native' && /Android/.test(navigator.userAgent)) return <Pli icone="📱" titre="Mise à jour de l’application" resume={`Version ${VERSION.numero}`}>
    <p>Vous avez la version {VERSION.numero}. Le bouton télécharge la dernière version du site avec votre navigateur. Installez-la par-dessus celle-ci, <b>sans désinstaller</b> : vos dossiers restent en place.</p>
    <a className="btn primary" style={{ textDecoration: 'none' }} href={SITE + FICHIER} target="_blank" rel="noopener noreferrer">Télécharger la dernière version</a></Pli>;
  if (!f || iPhone()) return null;
  return <Pli icone="📱" titre="Application Android" resume="Télécharger et installer">
    <p>Version {f.version}, {mo(f.taille)}. Elle fonctionne sans Internet.</p>
    <a className="btn primary" style={{ textDecoration: 'none' }} href={'./' + FICHIER} download={`VERIF-FISC-${f.version}.apk`}>Télécharger l’application Android</a>
    <ol className="pts"><li>Ouvrez le fichier téléchargé.</li><li>Si le téléphone le demande, autorisez votre navigateur à installer des applications.</li><li>Pour une mise à jour, installez par-dessus l’ancienne version, <b>sans désinstaller</b>.</li></ol>
    <p className="tiny">Les dossiers enregistrés sur le site ne passent pas tout seuls dans l’application Android. Exportez une sauvegarde sur cette page, puis importez-la dans l’application.</p></Pli>;
}
