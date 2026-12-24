// Générateur pseudo-aléatoire à graine (mulberry32) : même graine = même suite, ce qui permet
// le défi du jour (même questions pour tous) et le duel (même questions pour les deux joueurs).

export type Alea = () => number;

export function alea(graine: number): Alea {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Entier dans [min, max], arrondi au pas. */
export function entier(r: Alea, min: number, max: number, pas = 1): number {
  const n = Math.floor((max - min) / pas);
  return min + Math.floor(r() * (n + 1)) * pas;
}

export function choisir<T>(r: Alea, t: readonly T[]): T {
  return t[Math.floor(r() * t.length)];
}

export function melanger<T>(r: Alea, t: readonly T[]): T[] {
  const c = [...t];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

/** Graine dérivée d'un texte (date du jour, code de duel). */
export function graineDe(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
