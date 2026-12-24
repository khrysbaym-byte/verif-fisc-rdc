import { regimeDe } from '../knowledge/rates';
import type { Module } from './controle';
import { MODULE_IS, MODULE_IBP } from './is';
import { MODULE_IRPP_SAL, MODULE_IRPP_PE, MODULE_IRPP_MICRO, MODULE_IPR, MODULE_IRPP_REEL } from './irpp';
import { MODULE_PV84 } from './plusValues';
import { MODULE_MINIER } from './moduleMinier';
import { MODULE_PNR, MODULE_EXPAT, MODULE_RCM, MODULE_RCMNR, MODULE_PV, MODULE_IBPPE, MODULE_IM, MODULE_TVA } from './prelevements';

/** Tous les contrôles guidés disponibles, dans l'ordre du menu. */
export const MODULES_CONTROLE: Module[] = [
  MODULE_IS, MODULE_IRPP_SAL, MODULE_IRPP_PE, MODULE_IRPP_MICRO, MODULE_RCM, MODULE_RCMNR, MODULE_PV, MODULE_PNR,
  MODULE_IRPP_REEL, MODULE_PV84, MODULE_EXPAT, MODULE_TVA,
  MODULE_IBP, MODULE_IPR, MODULE_IM, MODULE_IBPPE, MODULE_MINIER,
];

export function moduleParId(id: string): Module | undefined {
  return MODULES_CONTROLE.find((m) => m.id === id);
}

/** Date représentative d'une période : AAAA → 31/12 ; AAAA-MM → dernier jour du mois (approché au 28). */
export function datePeriode(periode: string): string {
  return /^\d{4}$/.test(periode) ? `${periode}-12-31` : `${periode}-28`;
}

/** Régime applicable à la période et modules correspondants (sélection automatique). */
export function modulesPour(periode: string, dateLoi?: string): { regime: 'OL69' | 'L23053'; modules: Module[] } {
  const regime = regimeDe(datePeriode(periode), dateLoi);
  return { regime, modules: MODULES_CONTROLE.filter((m) => m.regime === 'commun' || m.regime === regime) };
}
