/** Cible de compilation : 'web' (PWA), 'artifact' (aperçu claude.ai) ou 'native' (Capacitor Android/iOS). */
declare const __CIBLE__: 'web' | 'artifact' | 'native' | 'fichier';
declare const __VERSION_ID__: string;
declare const __VERSION_NUMERO__: string;
declare module 'virtual:marque' {
  export const OFFICIEL: { logoSombre: string; logoClair: string; filSombre: string; filClair: string } | null;
}
