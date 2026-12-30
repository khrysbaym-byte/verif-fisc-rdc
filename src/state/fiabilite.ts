// Garde-fous : taux modifiés ou non confirmés à signaler sur les documents, et redressements calculés avec d'anciennes règles.
import { TAUX, type Taux } from '../knowledge/rates';
import { modifTaux, tauxOrigine } from '../knowledge/config';
import { fmt, pctCourt } from '../engine/num';
import type { Dossier, Parametres } from './store';
import type { Resultat } from '../engine/controle';

const lisible = (t: Taux, x: number) => (t.unite === '%' ? pctCourt(x) : `${fmt(x, 0)}${t.unite ? ' ' + t.unite : ''}`);

/** Taux utiles à ce dossier qui ne sont plus ceux des textes, ou dont le texte n'a pas été lu. Une phrase par taux. */
export function tauxSignales(d: Dossier, params: Parametres): string[] {
  const impots = new Set<string>([...d.impotsControles, ...d.chefs.map((c) => c.impot), ...Object.values(d.controles).map((c) => c.module.split('-')[0])]);
  if (impots.has('IBP') || impots.has('IPR')) ['IPR', 'IERE', 'IBP'].forEach((x) => impots.has('IPR') || x === 'IBP' ? impots.add(x) : null);
  const s: string[] = [];
  for (const t of TAUX) {
    if (!impots.has(t.impot) && t.impot !== 'PENALITES') continue;
    const o = tauxOrigine(t.id), perso = params.overrides[t.id], origine = o?.valeur ?? t.valeur;
    if (perso !== undefined && perso !== origine) s.push(`${t.libelle} : ${lisible(t, perso)}, modifié dans les Paramètres de l’application (valeur des textes : ${lisible(t, origine)}).`);
    else if (modifTaux(t.id) && t.valeur !== origine) s.push(`${t.libelle} : ${lisible(t, t.valeur)}, modifié par l’administration de l’application (valeur d’origine : ${lisible(t, origine)}).`);
    else if (t.id === 'pen.part.tresor' && t.statut !== 'confirmé' && d.chefs.length) s.push(`${t.libelle} : ${lisible(t, perso ?? t.valeur)}, repris des modèles d’avis. Je n’ai pas lu de texte qui le fixe.`);
  }
  return s;
}

const CALCULE = /^(Insuffisance de droits déclarés|Taxation d’office)/;
/**
 * Redressements créés depuis un contrôle guidé, mais que le calcul actuel ne donne plus (règles corrigées ou données changées).
 * Rien n'est modifié dans le dossier : l'agent décide.
 */
export function aRefaire(d: Dossier, controles: { module: { id: string; impot: string }; periode: string; res: Resultat }[]): string[] {
  return controles.flatMap(({ module, periode, res }) => {
    const vieux = d.chefs.filter((c) => c.impot === module.impot && c.exercice === periode && CALCULE.test(c.libelle));
    return vieux.filter((c) => !res.chefs.some((x) => x.libelle === c.libelle && Math.abs(x.montant - c.montant) <= 0.5)).map((c) => {
      const n = res.chefs.find((x) => x.libelle === c.libelle);
      return `Calcul à refaire : ${module.impot} ${periode}. Le redressement du dossier est de ${fmt(c.montant)} FC ; le calcul actuel ${n ? `donne ${fmt(n.montant)} FC` : res.verdict.code === 'incomplet' ? 'attend une réponse avant de conclure' : 'n’en propose pas'}. Rouvrez le contrôle guidé ; rien n’a été changé dans le dossier.`;
    });
  });
}
