// Prises de position du Directeur Général des Impôts (lettres fournies par l'utilisateur).
// Les destinataires (sociétés, cabinets) ne sont volontairement pas mentionnés.

export interface FicheDoctrine {
  ref: string;
  annee: number;
  impots: ('TVA' | 'IBP' | 'IBPPE' | 'IPR' | 'IM')[];
  objet: string;
  solution: string;
  textes: string[];
}

export const DOCTRINE: FicheDoctrine[] = [
  { ref: 'Lettre n° 1192/2022', annee: 2022, impots: ['TVA'], objet: 'Surestaries facturées par un agent maritime',
    solution: 'Les surestaries constituent un complément du fret ; elles entrent dans la base imposable à la TVA.',
    textes: ['Art. 28 points 1 et 2 de la loi TVA'] },
  { ref: 'Lettre n° 1305/2020', annee: 2020, impots: ['TVA'], objet: 'TVA sur les intérêts des crédits bancaires',
    solution: 'Les intérêts des crédits d’investissement sont exonérés de TVA ; les intérêts des crédits à la consommation sont imposables.',
    textes: ['Art. 17-14 (exonération)', 'Art. 8 (opérations imposables)'] },
  { ref: 'Lettre n° 1514/2020', annee: 2020, impots: ['TVA'], objet: 'Base imposable de la mise à disposition (location) de personnel',
    solution: 'La TVA est due sur la totalité de la facture et non sur les seuls frais de gestion.',
    textes: ['Art. 8 et 27-5 de la loi TVA'] },
  { ref: 'Lettre n° 2729/2021', annee: 2021, impots: ['IBPPE'], objet: 'Territorialité de l’IBPPE',
    solution: 'L’IBPPE est dû dès lors que le bénéficiaire de la prestation est établi en RDC et paie ou supporte la facture, même sans présence physique du prestataire en RDC.',
    textes: ['Note de service n° 0020/2013'] },
  { ref: 'Lettre n° 2277/2021', annee: 2021, impots: ['TVA'], objet: 'TVA supportée avant l’assujettissement (art. 40)',
    solution: 'La TVA supportée avant l’assujettissement n’est déductible que sur les biens en stock autres que des immobilisations, moyennant une déclaration détaillée des stocks ; elle ne l’est pas sur les services.',
    textes: ['Art. 40 de la loi TVA'] },
  { ref: 'Lettre n° 3165/2021', annee: 2021, impots: ['TVA'], objet: 'Déduction de la TVA (secteur pétrolier)',
    solution: 'Le droit à déduction est régi par les articles 36 à 52 de la loi TVA ; il n’existe pas de seuil de 40 %.',
    textes: ['Art. 36 à 52 de la loi TVA'] },
  { ref: 'Lettre n° 3412/2021', annee: 2021, impots: ['IBP'], objet: 'Billets d’avion de congé annuel du personnel',
    solution: 'Les billets d’avion pour les congés annuels du personnel ne sont pas déductibles à l’IBP.',
    textes: ['Art. 29, 43, 44 et 46.1 OL 69/009'] },
  { ref: 'Lettre n° 0023/2022', annee: 2022, impots: ['IBPPE', 'TVA'], objet: 'Primes d’assurance et de réassurance payées à des sociétés étrangères',
    solution: 'L’art. 508 du Code des assurances n’exonère que la TVA ; les primes de réassurance payées à des non-résidents sont soumises à l’IBPPE au taux de 14 %.',
    textes: ['Art. 508 du Code des assurances'] },
];
