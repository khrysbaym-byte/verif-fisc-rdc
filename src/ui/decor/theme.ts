import { useLayoutEffect } from 'react';
import type { Theme } from './dessin';
const BARRE: Record<Theme, string> = { tableau: '#0d2a6e', nuit: '#0d2a6e', jour: '#ffffff' };
/** Thème de la page (couleurs de styles.css) et couleur de la barre du téléphone. */
export function useTheme(t: Theme) {
  useLayoutEffect(() => { document.documentElement.dataset.theme = t; document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BARRE[t]); }, [t]);
}
