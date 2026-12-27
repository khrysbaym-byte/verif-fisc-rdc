import { fmt } from '../engine/num';
/** Nombre d'une déclaration : les décimales n'apparaissent que si elles existent. */
export const chiffre = (x: number) => fmt(x || 0).replace(/,00$/, '');
