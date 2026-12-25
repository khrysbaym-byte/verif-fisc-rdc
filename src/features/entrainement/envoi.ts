// Envoi des résultats d'un examen : préparation du mail (messagerie de l'appareil) et partage du relevé PDF.
import { telecharger } from '../../ui/dialogue';

export const mailValide = (m: string) => /^[^\s@,;:<>"?&]+@[^\s@,;:<>"?&]+\.[^\s@,;:<>"?&]{2,}$/.test(m.trim());

/** Lien mailto ; le corps est limité (certaines messageries tronquent les liens longs). */
export function lienMail(adresse: string, objet: string, lignes: string[], max = 1500): string {
  let corps = '';
  for (const [i, l] of lignes.entries()) {
    if (encodeURIComponent(corps + l).length > max) { corps += `… (${lignes.length - i} ligne(s) de plus : voir le relevé PDF)`; break; }
    corps += l + '\r\n';
  }
  return `mailto:${encodeURIComponent(adresse.trim()).replace('%40', '@')}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
}
export function ouvrirMail(lien: string) {
  const a = document.createElement('a');
  a.href = lien;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Feuille de partage du téléphone (le PDF peut alors être joint au mail) ; sinon téléchargement. */
export async function partagerFichier(nom: string, blob: Blob): Promise<boolean> {
  const f = new File([blob], nom, { type: blob.type });
  if (__CIBLE__ !== 'native' && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f], title: nom }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; }
  }
  return telecharger(nom, blob);
}
