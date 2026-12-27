// Contenu de l'en-tête, posé par la page affichée (titre, chiffres, villes de la carte).
import { useSyncExternalStore } from 'react';
import type { PointVille } from '../../state/synthese';
export interface Chiffre { v: number; d?: number; s?: string; l: string; rouge?: boolean }
export interface Tete { titre: string; sous?: string; chiffres?: Chiffre[]; villes?: PointVille[]; note?: string; grand?: boolean; /** Sans la carte du pays. */ nu?: boolean }
let tete: Tete | null = null;
const suivis = new Set<() => void>();
export function poserTete(t: Tete | null) { tete = t; suivis.forEach((f) => f()); }
export const useTete = () => useSyncExternalStore((f) => { suivis.add(f); return () => { suivis.delete(f); }; }, () => tete);
