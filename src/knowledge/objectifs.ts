// Généré à partir des tableaux d'objectifs des cours « Contrôle sur place 1 et 2 » (ENF 2026),
// qui reprennent le Guide du contrôle sur place. Texte reproduit tel quel.

export interface Objectif { num: string; texte: string }
export interface BlocObjectifs { id: string; module: string; doc: 'SP1' | 'SP2'; diapo: number; comptes: string[]; nums: string[]; texte: string; objectifs: Objectif[] | null }

export const MODULES: Record<string, string> = {
  "02": "Module I – Produits et créances des activités (chiffre d’affaires)",
  "03": "Module II – Stocks",
  "04": "Module III – Charges de personnel (IPR, IERE)",
  "05": "Module IV – Dettes et autres charges des activités",
  "06": "Module V – Actifs immobilisés (réévaluation, amortissements)",
  "07": "Module VI – Opérations financières",
  "08": "Module VII – Trésorerie",
  "09": "Module VIII – Portefeuille-titres",
  "10": "Module IX – Capitaux propres et ressources assimilées",
  "11": "Module X – Opérations diverses et hors activités ordinaires"
};

export const BLOCS: BlocObjectifs[] = [
 {
  "id": "b00",
  "module": "02",
  "doc": "SP1",
  "diapo": 19,
  "comptes": [
   "701 Ventes de marchandises",
   "702 Ventes de produits finis",
   "703 Ventes de produits intermédiaires",
   "704 Ventes de produits résiduels",
   "705 Travaux facturés",
   "706 Services vendus",
   "707 Produits accessoires"
  ],
  "nums": [
   "02.01",
   "02.02",
   "02.03",
   "02.04"
  ],
  "texte": "Rapprocher le chiffre d'affaires déclaré à l'IBP avec celui déclaré à la TVA.\nVérifier :\nles dates, numéros et les montants des factures émises et leur comptabilisation\nque les revenus de toute location immobilière, services compris, sont imposables à l’impôt sur les bénéfices\nque toute location mobilière est imposable à l'impôt mobilier dans les conditions prévues par l'article 13, 8° ICR.",
  "objectifs": [
   {
    "num": "02.01",
    "texte": "Rapprocher le chiffre d'affaires déclaré à l'IBP avec celui déclaré à la TVA."
   },
   {
    "num": "02.02",
    "texte": "les dates, numéros et les montants des factures émises et leur comptabilisation"
   },
   {
    "num": "02.03",
    "texte": "que les revenus de toute location immobilière, services compris, sont imposables à l’impôt sur les bénéfices"
   },
   {
    "num": "02.04",
    "texte": "que toute location mobilière est imposable à l'impôt mobilier dans les conditions prévues par l'article 13, 8° ICR."
   }
  ]
 },
 {
  "id": "b01",
  "module": "02",
  "doc": "SP1",
  "diapo": 19,
  "comptes": [
   "71 Subventions d’exploitation"
  ],
  "nums": [
   "02.05",
   "02.06"
  ],
  "texte": "Vérifier :\nla réalité et le bien fondé de la subvention en examinant les documents d’attribution et leur comptabilisation\nque les subventions d'exploitation ont été déclarées à l'IBP et à la TVA.",
  "objectifs": [
   {
    "num": "02.05",
    "texte": "la réalité et le bien fondé de la subvention en examinant les documents d’attribution et leur comptabilisation"
   },
   {
    "num": "02.06",
    "texte": "que les subventions d'exploitation ont été déclarées à l'IBP et à la TVA."
   }
  ]
 },
 {
  "id": "b02",
  "module": "02",
  "doc": "SP1",
  "diapo": 20,
  "comptes": [
   "75 Autres produits",
   "Produits des cessions courantes d’immobilisations",
   "Reprises de charges provisionnées d’exploitation"
  ],
  "nums": [
   "02.07",
   "02.08",
   "02.09",
   "02.10"
  ],
  "texte": "l’origine et la comptabilisation\nles implications en matière de TVA sur cessions d’immobilisations\nla régularisation des provisions antérieures\nles reprises de charges provisionnées d'exploitation n'ont pas été imposées à l'IBP parce qu'elles l'ont été au moment de leur constitution.",
  "objectifs": [
   {
    "num": "02.07",
    "texte": "l’origine et la comptabilisation"
   },
   {
    "num": "02.08",
    "texte": "les implications en matière de TVA sur cessions d’immobilisations"
   },
   {
    "num": "02.09",
    "texte": "la régularisation des provisions antérieures"
   },
   {
    "num": "02.10",
    "texte": "les reprises de charges provisionnées d'exploitation n'ont pas été imposées à l'IBP parce qu'elles l'ont été au moment de leur constitution."
   }
  ]
 },
 {
  "id": "b03",
  "module": "02",
  "doc": "SP1",
  "diapo": 20,
  "comptes": [
   "41 Clients et comptes rattachés"
  ],
  "nums": [
   "02.11",
   "02.12",
   "02.13",
   "02.14"
  ],
  "texte": "S’assurer que :\nle solde du compte collectif concorde avec le total de la balance particulière des clients\nla nature d’opérations inscrites au débit et au crédit de ce compte est réelle\nles mouvements débiteurs sont retracés dans le journal ventes\npour toutes imputations des créances irrécouvrables au compte 651 Pertes sur créances clients et autres débiteurs, l’exécution du jugement déclaratif de la faillite du client a été prononcé par le Tribunal de commerce.",
  "objectifs": [
   {
    "num": "02.11",
    "texte": "le solde du compte collectif concorde avec le total de la balance particulière des clients"
   },
   {
    "num": "02.12",
    "texte": "la nature d’opérations inscrites au débit et au crédit de ce compte est réelle"
   },
   {
    "num": "02.13",
    "texte": "les mouvements débiteurs sont retracés dans le journal ventes"
   },
   {
    "num": "02.14",
    "texte": "pour toutes imputations des créances irrécouvrables au compte 651 Pertes sur créances clients et autres débiteurs, l’exécution du jugement déclaratif de la faillite du client a été prononcé par le Tribunal de commerce."
   }
  ]
 },
 {
  "id": "b04",
  "module": "02",
  "doc": "SP1",
  "diapo": 21,
  "comptes": [
   "412 Clients, effets à recevoir en portefeuille"
  ],
  "nums": [
   "02.15",
   "02.16"
  ],
  "texte": "S’assurer que :\nles effets à recevoir existent et sont la propriété de l’entreprise\nles effets sont émis à la suite des opérations de ventes initialement enregistrées aux comptes clients.",
  "objectifs": [
   {
    "num": "02.15",
    "texte": "les effets à recevoir existent et sont la propriété de l’entreprise"
   },
   {
    "num": "02.16",
    "texte": "les effets sont émis à la suite des opérations de ventes initialement enregistrées aux comptes clients."
   }
  ]
 },
 {
  "id": "b05",
  "module": "02",
  "doc": "SP1",
  "diapo": 21,
  "comptes": [
   "44 Etat"
  ],
  "nums": [
   "02.17",
   "02.18"
  ],
  "texte": "Vérifier que :\nla TVA collectée résulte des opérations imposables et est correctement liquidée, facturée ou encaissée\nles opérations exonérées n’ont pas été soumises à la TVA",
  "objectifs": [
   {
    "num": "02.17",
    "texte": "la TVA collectée résulte des opérations imposables et est correctement liquidée, facturée ou encaissée"
   },
   {
    "num": "02.18",
    "texte": "les opérations exonérées n’ont pas été soumises à la TVA"
   }
  ]
 },
 {
  "id": "b06",
  "module": "02",
  "doc": "SP1",
  "diapo": 21,
  "comptes": [
   "6594 Charges provisionnées d’exploitation sur créances"
  ],
  "nums": [
   "02.19"
  ],
  "texte": "Vérifier que les provisions constituées ont été réintégrées.",
  "objectifs": [
   {
    "num": "02.19",
    "texte": "Vérifier que les provisions constituées ont été réintégrées."
   }
  ]
 },
 {
  "id": "b07",
  "module": "03",
  "doc": "SP1",
  "diapo": 41,
  "comptes": [
   "31. Marchandises",
   "32. Matières et fournitures liées",
   "33.Autres approvisionnement"
  ],
  "nums": [
   "03.01",
   "03.02",
   "03.03",
   "03.04",
   "03.05",
   "03.06",
   "03.07",
   "03.08",
   "03.09",
   "03.10",
   "03.11",
   "03.12"
  ],
  "texte": "S’assurer que :\nun inventaire est effectué en fin d’année et qu’il est exact et repris dans la situation comptable (rapprocher les documents d’inventaire et ceux de la comptabilité)\nla valorisation du stock en fin d’exercice est correcte\nseules les marchandises ou matières et fournitures liées appartenant à l’entreprise sont comptabilisées en stock\nl’équation du stock est équilibrée\nles diverses entrées sont comptabilisées à leur prix d’achat\nvérifier que les frais d’achats sont comptabilisés selon leur nature\nles stocks sont évalués conformément aux principes comptables généralement admis et selon une méthode constante\nles sorties pour utilisation personnelle sont portées au débit des comptes des intéressés (Art. 46, 1° ICR) et que la conséquence en matière de TVA ont été tirées (art 51 TVA)\nla comptabilisation des écarts enregistrés lors de l’inventaire est régulière\nles pertes des marchandises ou des matières sont appuyées de pièces justificatives\nla TVA collectée et la TVA déductible de la période sont corrélées, respectivement, avec les mouvements de sortie et les mouvements d'entrée des marchandises\nla comptabilisation des stocks en cours de route, en consignation ou en dépôts au débit des comptes 31 et 32 est régulière.",
  "objectifs": [
   {
    "num": "03.01",
    "texte": "un inventaire est effectué en fin d’année et qu’il est exact et repris dans la situation comptable (rapprocher les documents d’inventaire et ceux de la comptabilité)"
   },
   {
    "num": "03.02",
    "texte": "la valorisation du stock en fin d’exercice est correcte"
   },
   {
    "num": "03.03",
    "texte": "seules les marchandises ou matières et fournitures liées appartenant à l’entreprise sont comptabilisées en stock"
   },
   {
    "num": "03.04",
    "texte": "l’équation du stock est équilibrée"
   },
   {
    "num": "03.05",
    "texte": "les diverses entrées sont comptabilisées à leur prix d’achat"
   },
   {
    "num": "03.06",
    "texte": "vérifier que les frais d’achats sont comptabilisés selon leur nature"
   },
   {
    "num": "03.07",
    "texte": "les stocks sont évalués conformément aux principes comptables généralement admis et selon une méthode constante"
   },
   {
    "num": "03.08",
    "texte": "les sorties pour utilisation personnelle sont portées au débit des comptes des intéressés (Art. 46, 1° ICR) et que la conséquence en matière de TVA ont été tirées (art 51 TVA)"
   },
   {
    "num": "03.09",
    "texte": "la comptabilisation des écarts enregistrés lors de l’inventaire est régulière"
   },
   {
    "num": "03.10",
    "texte": "les pertes des marchandises ou des matières sont appuyées de pièces justificatives"
   },
   {
    "num": "03.11",
    "texte": "la TVA collectée et la TVA déductible de la période sont corrélées, respectivement, avec les mouvements de sortie et les mouvements d'entrée des marchandises"
   },
   {
    "num": "03.12",
    "texte": "la comptabilisation des stocks en cours de route, en consignation ou en dépôts au débit des comptes 31 et 32 est régulière."
   }
  ]
 },
 {
  "id": "b08",
  "module": "03",
  "doc": "SP1",
  "diapo": 42,
  "comptes": [
   "34. Produits en cours",
   "35. Services en cours",
   "36. Produits finis",
   "37.Produits intermédiaires et résiduels"
  ],
  "nums": [
   "03.13",
   "03.14",
   "03.15",
   "03.16"
  ],
  "texte": "Vérifier :\nles quantités produites par rapport aux matières premières réellement consommées ont été appréciées\nles déchets et rebuts sont évalués au prix du marché au jour de l'entrée, et tenant compte d'une décote représentant les frais de distribution et que leur comptabilisation est régulière\nla valorisation des encours à la fin de la période tient compte de l’ensemble des charges directes et indirectes de production comptabilisées, à l’exclusion des frais sans lien avec l’exploitation\nla TVA collectée et la TVA déductible de la période sont corrélées, respectivement, avec les mouvements de sortie et les mouvements d'entrée des produits finis.",
  "objectifs": [
   {
    "num": "03.13",
    "texte": "les quantités produites par rapport aux matières premières réellement consommées ont été appréciées"
   },
   {
    "num": "03.14",
    "texte": "les déchets et rebuts sont évalués au prix du marché au jour de l'entrée, et tenant compte d'une décote représentant les frais de distribution et que leur comptabilisation est régulière"
   },
   {
    "num": "03.15",
    "texte": "la valorisation des encours à la fin de la période tient compte de l’ensemble des charges directes et indirectes de production comptabilisées, à l’exclusion des frais sans lien avec l’exploitation"
   },
   {
    "num": "03.16",
    "texte": "la TVA collectée et la TVA déductible de la période sont corrélées, respectivement, avec les mouvements de sortie et les mouvements d'entrée des produits finis."
   }
  ]
 },
 {
  "id": "b09",
  "module": "03",
  "doc": "SP1",
  "diapo": 43,
  "comptes": [
   "34. Produits en cours",
   "35. Services en cours",
   "36. Produits finis",
   "37.Produits intermédiaires et résiduels"
  ],
  "nums": [
   "03.13",
   "03.14",
   "03.15",
   "03.16"
  ],
  "texte": "Vérifier :\nles quantités produites par rapport aux matières premières réellement consommées ont été appréciées\nles déchets et rebuts sont évalués au prix du marché au jour de l'entrée, et tenant compte d'une décote représentant les frais de distribution et que leur comptabilisation est régulière\nla valorisation des encours à la fin de la période tient compte de l’ensemble des charges directes et indirectes de production comptabilisées, à l’exclusion des frais sans lien avec l’exploitation\nla TVA collectée et la TVA déductible de la période sont corrélées, respectivement, avec les mouvements de sortie et les mouvements d'entrée des produits finis.",
  "objectifs": [
   {
    "num": "03.13",
    "texte": "les quantités produites par rapport aux matières premières réellement consommées ont été appréciées"
   },
   {
    "num": "03.14",
    "texte": "les déchets et rebuts sont évalués au prix du marché au jour de l'entrée, et tenant compte d'une décote représentant les frais de distribution et que leur comptabilisation est régulière"
   },
   {
    "num": "03.15",
    "texte": "la valorisation des encours à la fin de la période tient compte de l’ensemble des charges directes et indirectes de production comptabilisées, à l’exclusion des frais sans lien avec l’exploitation"
   },
   {
    "num": "03.16",
    "texte": "la TVA collectée et la TVA déductible de la période sont corrélées, respectivement, avec les mouvements de sortie et les mouvements d'entrée des produits finis."
   }
  ]
 },
 {
  "id": "b10",
  "module": "03",
  "doc": "SP1",
  "diapo": 44,
  "comptes": [
   "38. Stock en cours de route, en consignation ou en dépôts"
  ],
  "nums": [
   "03.17"
  ],
  "texte": "S’assurer de la nature de mouvements enregistrés (stocks en transit, en cours de route ou détenus par des tiers mais appartenant à l’entreprise)",
  "objectifs": [
   {
    "num": "03.17",
    "texte": "S’assurer de la nature de mouvements enregistrés (stocks en transit, en cours de route ou détenus par des tiers mais appartenant à l’entreprise)"
   }
  ]
 },
 {
  "id": "b11",
  "module": "03",
  "doc": "SP1",
  "diapo": 44,
  "comptes": [
   "39. Dépréciation des stocks"
  ],
  "nums": [
   "03.18",
   "03.19",
   "03.20"
  ],
  "texte": "Vérifier (s’assurer) que :\nla provision constituée est correcte et exacte\nla dépréciation du bien est effective\nles provisions sont réintégrées dans le bénéfice fiscal, (art 46, 6° ICR).",
  "objectifs": [
   {
    "num": "03.18",
    "texte": "la provision constituée est correcte et exacte"
   },
   {
    "num": "03.19",
    "texte": "la dépréciation du bien est effective"
   },
   {
    "num": "03.20",
    "texte": "les provisions sont réintégrées dans le bénéfice fiscal, (art 46, 6° ICR)."
   }
  ]
 },
 {
  "id": "b12",
  "module": "04",
  "doc": "SP1",
  "diapo": 68,
  "comptes": [
   "661 Rémunérations directes versées au personnel national",
   "662 Rémunérations directes versées au personnel non national",
   "6661 Rémunérations du travail de l’exploitant individuel",
   "667 Rémunération transférée de personnel extérieur",
   "668 Autres charges sociales"
  ],
  "nums": [
   "04.01",
   "04.02",
   "04.03",
   "04.04",
   "04.05",
   "04.06",
   "04.07"
  ],
  "texte": "S’assurer en matière d’IPR que :\nl’ensemble des rémunérations dues au personnel est enregistrée dans le compte 66 Charges de personnel\nles effectifs des expatriés déclarés sont exacts\nla base imposable est correctement déterminée et l’application du barème est fait conformément aux dispositions légales en la matière (notamment l’imposition à l’IPR des jetons de présence et des traitements des mandataires sociaux)\nles montants inscrits dans les comptes de charges de personnel revêtent une cohérence entre eux (rémunérations dues et charges sociales), d'un côté, et les autres comptes (rémunérations nettes et comptes de trésorerie), et de l'autre\nles avantages en nature ont été imposés à l’IPR.\nIl n’enregistre que les opérations concernant le personnel extérieur\nelles sont conformes à la législation en la matière.",
  "objectifs": [
   {
    "num": "04.01",
    "texte": "l’ensemble des rémunérations dues au personnel est enregistrée dans le compte 66 Charges de personnel"
   },
   {
    "num": "04.02",
    "texte": "les effectifs des expatriés déclarés sont exacts"
   },
   {
    "num": "04.03",
    "texte": "la base imposable est correctement déterminée et l’application du barème est fait conformément aux dispositions légales en la matière (notamment l’imposition à l’IPR des jetons de présence et des traitements des mandataires sociaux)"
   },
   {
    "num": "04.04",
    "texte": "les montants inscrits dans les comptes de charges de personnel revêtent une cohérence entre eux (rémunérations dues et charges sociales), d'un côté, et les autres comptes (rémunérations nettes et comptes de trésorerie), et de l'autre"
   },
   {
    "num": "04.05",
    "texte": "les avantages en nature ont été imposés à l’IPR."
   },
   {
    "num": "04.06",
    "texte": "Il n’enregistre que les opérations concernant le personnel extérieur"
   },
   {
    "num": "04.07",
    "texte": "elles sont conformes à la législation en la matière."
   }
  ]
 },
 {
  "id": "b13",
  "module": "04",
  "doc": "SP1",
  "diapo": 69,
  "comptes": [
   "663 Indemnités forfaitaires versées au personnel (logement, représentation, transport,…)",
   "664 Charges sociales",
   "6662 Charges sociales de l’exploitant individuel",
   "668 Autres charges sociales"
  ],
  "nums": [
   "04.08"
  ],
  "texte": "S'assurer qu'en matière d'IBP, toutes ces dépenses répondent aux conditions générales d’admission des charges en déduction des bénéfices et profits",
  "objectifs": [
   {
    "num": "04.08",
    "texte": "S'assurer qu'en matière d'IBP, toutes ces dépenses répondent aux conditions générales d’admission des charges en déduction des bénéfices et profits"
   }
  ]
 },
 {
  "id": "b14",
  "module": "05",
  "doc": "SP1",
  "diapo": 88,
  "comptes": [
   "4011 Fournisseurs",
   "4191 Clients, avances et acomptes reçus",
   "42 Personnel",
   "43 Organismes sociaux",
   "44 Etat et collectivités publiques"
  ],
  "nums": [
   "05.01",
   "05.02"
  ],
  "texte": "S’assurer :\nde la réalité des dettes d’exploitation sur le plan de principe et du montant\nque la TVA supportée lors des achats de biens et services sont portés sur les factures de fournisseurs, sauf cas de fournisseurs étrangers.",
  "objectifs": [
   {
    "num": "05.01",
    "texte": "de la réalité des dettes d’exploitation sur le plan de principe et du montant"
   },
   {
    "num": "05.02",
    "texte": "que la TVA supportée lors des achats de biens et services sont portés sur les factures de fournisseurs, sauf cas de fournisseurs étrangers."
   }
  ]
 },
 {
  "id": "b15",
  "module": "05",
  "doc": "SP1",
  "diapo": 89,
  "comptes": [
   "61 Transports",
   "62 Services Extérieurs A",
   "63 Services Extérieurs B",
   "64 Impôts et taxes",
   "65 Autres charges dont :",
   "654 Valeur comptable des cessions courantes d’immobilisations",
   "659 Charges provisionnées d’exploitation",
   "658 Charges diverses",
   "691 Dotations aux provisions d’exploitation"
  ],
  "nums": [
   "05.03",
   "05.04",
   "05.05",
   "05.06",
   "05.07",
   "05.08",
   "05.09"
  ],
  "texte": "S'assurer :\nque toutes les charges d’exploitation qui grèvent le résultat remplissent les conditions de déductibilité telles que définies dans la loi fiscale\nque les pertes comptabilisées sont appuyée des pièces justificatives authentiques dûment établies\nqu’ont été imposées à l’impôt mobilier les redevances payées à l’occasion de :\nl’usage ou la concession de l'usage d’un équipement industriel, commercial ou scientifique\nl’usage ou la concession de l’usage d’un droit d'auteur sur une oeuvre littéraire, artistique ou scientifique, y compris sur les films cinématographiques, d'un brevet, d'une marque de fabrique ou de commerce, etc.\nque l’impôt mobilier de 20% dû sur les redevances, est calculé sur les redevances nettes : les 30% des charges fixées forfaitairement sur les revenus bruts ont été pris en compte\nque sont déductibles du bénéfice fiscal :\nles impôts réels ayant le caractère d’une charge d’exploitation et acquittés dans les délais, pour autant qu’ils n’aient pas été établis d’office\nla taxe de circulation routière\nla taxe spéciale d’incorporation de la plus-value au capital.\nque les amendes judiciaires et administratives, les autres impôts non repris au point 05.07, les impôts ayant été établis d’office et les pénalités subséquentes ne sont pas déductibles du revenu imposable\nque les opérations enregistrées dans les journaux auxiliaires sont reportées dans le journal général.",
  "objectifs": null
 },
 {
  "id": "b16",
  "module": "06",
  "doc": "SP2",
  "diapo": 35,
  "comptes": [
   "106. Ecarts de réévaluation",
   "154. Provision spéciale de réévaluation"
  ],
  "nums": [
   "06.01",
   "06.02",
   "06.03",
   "06.04"
  ],
  "texte": "Vérifier (S’assurer) :\nque la réévaluation a été effectivement réalisée par l'entreprise ne relevant pas du régime forfaitaire. (articles 1er et 2 de l'O.-L. n° 89-017). Dans le cas contraire, appliquer les amendes y relatives (article 20 de l’O.-L. n° 89-017 modifié par l’article 1er de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98)\nqu’en cas de partage de l’avoir social, l’écart de réévaluation, incorporé ou non dans le capital social, est imposable à l’impôt mobilier (article 17 de l’O.-L n° 69/009 du 10 février 1969)\nPour les immobilisations acquises avant le 1e janvier 1998 :\nla déductibilité des amortissements réévalués est subordonnée :\nà l’incorporation de la plus-value au capital\nà la souscription de la déclaration de réévaluation indiquant clairement le montant de la plus-value incorporée au capital et le montant de la taxe spéciale d’incorporation due\nl'incorporation de la plus-value de réévaluation au capital réalisée après l’exercice 1997 est dispensée de la taxe spéciale d’incorporation pour autant que les plus-values antérieures au 1er janvier 1998 aient été intégralement incorporées au capital (article 3 de l’Arrêté Ministériel 017/CAB/MIN/FIN/98). Dans le cas contraire, la taxe d’incorporation est due.",
  "objectifs": null
 },
 {
  "id": "b17",
  "module": "06",
  "doc": "SP2",
  "diapo": 36,
  "comptes": [
   "106. Ecarts de réévaluation",
   "154. Provision spéciale de réévaluation"
  ],
  "nums": [
   "06.05",
   "06.06",
   "06.07"
  ],
  "texte": "Pour les immobilisations acquises après le 1er janvier 1998 :\nla taxe spéciale d’incorporation n’est pas due pour l’incorporation de la plus-value dans le capital social (article 3 de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98 et précisions apportées par la lettre n° 2160/CAB/MIN/FINANCES/2010 du 04 juin 2010)\nle supplément d’amortissement résultant de la réévaluation est déductible du bénéfice imposable (article 9, 2° de l’O.-L. 89-017 modifié par l'article 1er de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98)\nle résultat de cession est déterminé par rapport à la nouvelle valeur comptable réévaluée (article 9, 3° de l’O.-L. n° 89-017 modifié par l'article 1er de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98).",
  "objectifs": [
   {
    "num": "06.05",
    "texte": "la taxe spéciale d’incorporation n’est pas due pour l’incorporation de la plus-value dans le capital social (article 3 de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98 et précisions apportées par la lettre n° 2160/CAB/MIN/FINANCES/2010 du 04 juin 2010)"
   },
   {
    "num": "06.06",
    "texte": "le supplément d’amortissement résultant de la réévaluation est déductible du bénéfice imposable (article 9, 2° de l’O.-L. 89-017 modifié par l'article 1er de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98)"
   },
   {
    "num": "06.07",
    "texte": "le résultat de cession est déterminé par rapport à la nouvelle valeur comptable réévaluée (article 9, 3° de l’O.-L. n° 89-017 modifié par l'article 1er de l’Arrêté ministériel n° 017/CAB/MIN/FIN/98)."
   }
  ]
 },
 {
  "id": "b18",
  "module": "06",
  "doc": "SP2",
  "diapo": 37,
  "comptes": [
   "21. Immobilisations incorporelles"
  ],
  "nums": [
   "06.08",
   "06.09"
  ],
  "texte": "Vérifier que :\nla valeur de création ou d’acquisition du bien incorporel immobilisé est bien celle qui est portée au bilan\nle bien incorporel immobilisé existe et est la propriété de l’entreprise.",
  "objectifs": [
   {
    "num": "06.08",
    "texte": "la valeur de création ou d’acquisition du bien incorporel immobilisé est bien celle qui est portée au bilan"
   },
   {
    "num": "06.09",
    "texte": "le bien incorporel immobilisé existe et est la propriété de l’entreprise."
   }
  ]
 },
 {
  "id": "b19",
  "module": "06",
  "doc": "SP2",
  "diapo": 37,
  "comptes": [
   "22. Terrain"
  ],
  "nums": [
   "06.10"
  ],
  "texte": "Vérifier que la valeur d’acquisition du terrain est exacte et qu’aucun amortissement n’est pratiqué sur les terrains nus et les terrains bâtis.",
  "objectifs": [
   {
    "num": "06.10",
    "texte": "Vérifier que la valeur d’acquisition du terrain est exacte et qu’aucun amortissement n’est pratiqué sur les terrains nus et les terrains bâtis."
   }
  ]
 },
 {
  "id": "b20",
  "module": "06",
  "doc": "SP2",
  "diapo": 38,
  "comptes": [
   "23. Bâtiments, installations techniques et agencements",
   "24. Matériel"
  ],
  "nums": [
   "06.11",
   "06.12",
   "06.13",
   "06.14",
   "06.15",
   "06.16"
  ],
  "texte": "S’assurer que :\nle bien est la propriété de l’entreprise, qu’il existe réellement dans l’entreprise et est effectivement utilisé par l’entreprise\nle prix d’acquisition, la valeur d’apport ou le coût de production du bien concerné est celui (celle) repris (e) au bilan (disposition comptable)\nle petit matériel et outillage ainsi que le petit matériel de bureau est admis en déduction pour la totalité de leur prix de revient au cours de l’exercice de l’acquisition aux conditions fixées par l’art.43 ter. A al.2 ICR\nsont comprises dans les bénéfices, les sommes affectées à l’extension de l’entreprise ou à la plus-value de l’outillage lorsqu’ elles sont comptabilisées au débit d’un compte de résultat au mépris de toute règle comptable (art. 31, 2° et Comm. Adm. n° 26.13 et 34.06)\npour tout élément cédé, les écritures de cession sont bien passées, le produit de cession est réel, l’écart de réévaluation (ou la provision spéciale de réévaluation)dudit élément est repris au crédit du compte 841 ou 861 dans la seule hypothèse où cet écart n’avait pas été incorporé au capital conformément aux dispositions de l’A.M n°017 du 13 avril 1998\nles dépenses réellement engagées pour les biens inscrits à l’actif du bilan et qui sont donnés en location ont été réintégrés (art.46, ICR).",
  "objectifs": [
   {
    "num": "06.11",
    "texte": "le bien est la propriété de l’entreprise, qu’il existe réellement dans l’entreprise et est effectivement utilisé par l’entreprise"
   },
   {
    "num": "06.12",
    "texte": "le prix d’acquisition, la valeur d’apport ou le coût de production du bien concerné est celui (celle) repris (e) au bilan (disposition comptable)"
   },
   {
    "num": "06.13",
    "texte": "le petit matériel et outillage ainsi que le petit matériel de bureau est admis en déduction pour la totalité de leur prix de revient au cours de l’exercice de l’acquisition aux conditions fixées par l’art.43 ter. A al.2 ICR"
   },
   {
    "num": "06.14",
    "texte": "sont comprises dans les bénéfices, les sommes affectées à l’extension de l’entreprise ou à la plus-value de l’outillage lorsqu’ elles sont comptabilisées au débit d’un compte de résultat au mépris de toute règle comptable (art. 31, 2° et Comm. Adm. n° 26.13 et 34.06)"
   },
   {
    "num": "06.15",
    "texte": "pour tout élément cédé, les écritures de cession sont bien passées, le produit de cession est réel, l’écart de réévaluation (ou la provision spéciale de réévaluation)dudit élément est repris au crédit du compte 841 ou 861 dans la seule hypothèse où cet écart n’avait pas été incorporé au capital conformément aux dispositions de l’A.M n°017 du 13 avril 1998"
   },
   {
    "num": "06.16",
    "texte": "les dépenses réellement engagées pour les biens inscrits à l’actif du bilan et qui sont donnés en location ont été réintégrés (art.46, ICR)."
   }
  ]
 },
 {
  "id": "b21",
  "module": "06",
  "doc": "SP2",
  "diapo": 39,
  "comptes": [
   "Immobilisations corporelles en cours :",
   "229. Aménagements des terrains en cours",
   "239. Bâtiment et installations en cours",
   "249. Matériel en cours"
  ],
  "nums": [
   "06.17",
   "06.18"
  ],
  "texte": "S’assurer de la propriété, de l’existence et de la nature du bien concerné.\nVérifier que l’évaluation du bien est correcte, c’est-à-dire toutes les charges y afférentes sont immobilisées.",
  "objectifs": [
   {
    "num": "06.17",
    "texte": "S’assurer de la propriété, de l’existence et de la nature du bien concerné."
   },
   {
    "num": "06.18",
    "texte": "Vérifier que l’évaluation du bien est correcte, c’est-à-dire toutes les charges y afférentes sont immobilisées."
   }
  ]
 },
 {
  "id": "b22",
  "module": "06",
  "doc": "SP2",
  "diapo": 39,
  "comptes": [
   "25 Avances et acomptes versés sur immobilisations"
  ],
  "nums": [
   "06.19"
  ],
  "texte": "s’assurer que l’avance ou l’acompte est réellement versé (e) auprès du constructeur pour l’acquisition d’un bien immobilier.",
  "objectifs": [
   {
    "num": "06.19",
    "texte": "s’assurer que l’avance ou l’acompte est réellement versé (e) auprès du constructeur pour l’acquisition d’un bien immobilier."
   }
  ]
 },
 {
  "id": "b23",
  "module": "06",
  "doc": "SP2",
  "diapo": 39,
  "comptes": [
   "291 à 295 Provisions pour dépréciation des immobilisations",
   "681 Dotations aux amortissements d’exploitation",
   "691 Dotations aux Provisions"
  ],
  "nums": [
   "06.20",
   "06.21",
   "06.22",
   "06.23"
  ],
  "texte": "S’assurer que :\nle bien est amortissable par la méthode linéaire, dégressive, ou exceptionnelle\nles taux pratiqués sont corrects et le calcul de la dotation est exact\nla dépréciation du bien est effective du fait de l’usage ou du temps\nne sont pas déductibles des bénéfices imposables, les dépenses relatives aux biens donnés en location, y compris les amortissements desdits biens (art.46, 5° ICR).",
  "objectifs": [
   {
    "num": "06.20",
    "texte": "le bien est amortissable par la méthode linéaire, dégressive, ou exceptionnelle"
   },
   {
    "num": "06.21",
    "texte": "les taux pratiqués sont corrects et le calcul de la dotation est exact"
   },
   {
    "num": "06.22",
    "texte": "la dépréciation du bien est effective du fait de l’usage ou du temps"
   },
   {
    "num": "06.23",
    "texte": "ne sont pas déductibles des bénéfices imposables, les dépenses relatives aux biens donnés en location, y compris les amortissements desdits biens (art.46, 5° ICR)."
   }
  ]
 },
 {
  "id": "b24",
  "module": "06",
  "doc": "SP2",
  "diapo": 40,
  "comptes": [
   "72 Production immobilisée"
  ],
  "nums": [
   "06.24",
   "06.25"
  ],
  "texte": "S’assurer que toutes les charges ont été neutralisées.\nVérifier la régularité de l’opération en matière de TVA sur livraison à soi-même (art 9 et 10 TVA)",
  "objectifs": [
   {
    "num": "06.24",
    "texte": "S’assurer que toutes les charges ont été neutralisées."
   },
   {
    "num": "06.25",
    "texte": "Vérifier la régularité de l’opération en matière de TVA sur livraison à soi-même (art 9 et 10 TVA)"
   }
  ]
 },
 {
  "id": "b25",
  "module": "06",
  "doc": "SP2",
  "diapo": 40,
  "comptes": [
   "81. Valeurs comptables des cessions d'immobilisations"
  ],
  "nums": [
   "06.26",
   "06.27"
  ],
  "texte": "S’assurer que la totalité des amortissements pratiqués jusqu’à la date de cession a été prise en compte\nVérifier, le cas échéant, la régularisation de la TVA déductible au regard des dispositions de l’article 50 de l’O.-L. n° 10/001 du 20 août 2010 portant institution de la taxe sur la valeur ajoutée.",
  "objectifs": [
   {
    "num": "06.26",
    "texte": "S’assurer que la totalité des amortissements pratiqués jusqu’à la date de cession a été prise en compte"
   },
   {
    "num": "06.27",
    "texte": "Vérifier, le cas échéant, la régularisation de la TVA déductible au regard des dispositions de l’article 50 de l’O.-L. n° 10/001 du 20 août 2010 portant institution de la taxe sur la valeur ajoutée."
   }
  ]
 },
 {
  "id": "b26",
  "module": "06",
  "doc": "SP2",
  "diapo": 40,
  "comptes": [
   "82. Produits des cessions d’immobilisations"
  ],
  "nums": [
   "06.29",
   "06.30"
  ],
  "texte": "Vérifier le prix réel de cession, le montant de la commission et les frais de vente\nVérifier, le cas échéant, la collecte de la TVA (art 6, et 15 de l’O.-L n° 01/001 en matière de TVA)",
  "objectifs": [
   {
    "num": "06.29",
    "texte": "Vérifier le prix réel de cession, le montant de la commission et les frais de vente"
   },
   {
    "num": "06.30",
    "texte": "Vérifier, le cas échéant, la collecte de la TVA (art 6, et 15 de l’O.-L n° 01/001 en matière de TVA)"
   }
  ]
 },
 {
  "id": "b27",
  "module": "07",
  "doc": "SP2",
  "diapo": 50,
  "comptes": [
   "16. Emprunts et dettes assimilées"
  ],
  "nums": [
   "07.01",
   "07.02",
   "07.03",
   "07.04",
   "07.05"
  ],
  "texte": "S’assurer que :\nla matérialité des emprunts et dettes concernées est effective. Toute dette fictive est à réintégrer dans le bénéfice fiscal\npour les primes de remboursement des obligations, que l’impôt mobilier est dû et acquitté lors de leur paiement effectif\nles capitaux empruntés sont effectivement versés à la société et engagés dans l’exploitation, et que les intérêts s’y rapportant sont dus (juridiquement exigibles) ou versés.\nparmi les tiers préteurs, les associés des sociétés autres que par actions ne sont pas concernés.\nsont comprises dans les bénéfices, les sommes affectées au remboursement total ou partiel des capitaux lorsqu’elles sont comptabilisées au débit d’un compte de résultat au mépris de toute règle comptable.",
  "objectifs": [
   {
    "num": "07.01",
    "texte": "la matérialité des emprunts et dettes concernées est effective. Toute dette fictive est à réintégrer dans le bénéfice fiscal"
   },
   {
    "num": "07.02",
    "texte": "pour les primes de remboursement des obligations, que l’impôt mobilier est dû et acquitté lors de leur paiement effectif"
   },
   {
    "num": "07.03",
    "texte": "les capitaux empruntés sont effectivement versés à la société et engagés dans l’exploitation, et que les intérêts s’y rapportant sont dus (juridiquement exigibles) ou versés."
   },
   {
    "num": "07.04",
    "texte": "parmi les tiers préteurs, les associés des sociétés autres que par actions ne sont pas concernés."
   },
   {
    "num": "07.05",
    "texte": "sont comprises dans les bénéfices, les sommes affectées au remboursement total ou partiel des capitaux lorsqu’elles sont comptabilisées au débit d’un compte de résultat au mépris de toute règle comptable."
   }
  ]
 },
 {
  "id": "b28",
  "module": "07",
  "doc": "SP2",
  "diapo": 51,
  "comptes": [
   "17. Dettes de crédit-bail"
  ],
  "nums": [
   "07.06"
  ],
  "texte": "S’assurer que :\nles redevances des biens donnés en crédit-bail ont été imposées à la TVA, à l'exception de la partie relative aux intérêts qui est exonérée.",
  "objectifs": [
   {
    "num": "07.06",
    "texte": "les redevances des biens donnés en crédit-bail ont été imposées à la TVA, à l'exception de la partie relative aux intérêts qui est exonérée."
   }
  ]
 },
 {
  "id": "b29",
  "module": "07",
  "doc": "SP2",
  "diapo": 51,
  "comptes": [
   "27. Autres immobilisations financières"
  ],
  "nums": [
   "07.07"
  ],
  "texte": "S’assurer de la nature de prêt et de la garantie donnée en couverture du risque de non-paiement",
  "objectifs": [
   {
    "num": "07.07",
    "texte": "S’assurer de la nature de prêt et de la garantie donnée en couverture du risque de non-paiement"
   }
  ]
 },
 {
  "id": "b30",
  "module": "07",
  "doc": "SP2",
  "diapo": 52,
  "comptes": [
   "67. Frais financiers"
  ],
  "nums": [
   "07.08",
   "07.09"
  ],
  "texte": "S’assurer et vérifier que :\nNe sont pas déductibles des revenus imposables à l’IBP :\nles intérêts des créances hypothécaires sur les immeubles donnés en location en tout ou en partie\nles intérêts alloués au capital ou au compte courant de l’exploitant individuel ou à ses apports, aux apports des associés des sociétés de personnes\nles intérêts des capitaux empruntés auprès des associés dans les sociétés autres que par actions (art.43, 4° ICR).\nOnt été imposés à l’impôt mobilier :\nles revenus d’obligations à charge des sociétés par actions (intérêts, primes ou lots attribués aux porteurs d’obligations, bons de caisse, reconnaissances ou certificats et de tous autres titres constitutifs d’emprunt, quelle qu’en soit la durée) (art.13, 1° et 19 ICR)\nles intérêts, même ceux majorés des capitaux empruntés par la société à des fins professionnelles au bénéfice d’une personne physique ou personne morale n’ayant pas un établissement permanent en RDC. (art.13, 3° et 22 ICR).",
  "objectifs": null
 },
 {
  "id": "b31",
  "module": "08",
  "doc": "SP2",
  "diapo": 58,
  "comptes": [
   "50. Titres de placement"
  ],
  "nums": [
   "08.01"
  ],
  "texte": "S’assurer que :\nla détention des titres de placement génère des produits qui sont comptabilisés",
  "objectifs": [
   {
    "num": "08.01",
    "texte": "la détention des titres de placement génère des produits qui sont comptabilisés"
   }
  ]
 },
 {
  "id": "b32",
  "module": "08",
  "doc": "SP2",
  "diapo": 58,
  "comptes": [
   "51. valeurs à encaisser"
  ],
  "nums": [
   "08.02",
   "08.03"
  ],
  "texte": "S’assurer que :\ntous les chèques encaissés sont enregistrés\nils sont retracés à leurs opérations de base",
  "objectifs": [
   {
    "num": "08.02",
    "texte": "tous les chèques encaissés sont enregistrés"
   },
   {
    "num": "08.03",
    "texte": "ils sont retracés à leurs opérations de base"
   }
  ]
 },
 {
  "id": "b33",
  "module": "08",
  "doc": "SP2",
  "diapo": 58,
  "comptes": [
   "52. Banques",
   "53. Etablissements",
   "financiers et assimilés"
  ],
  "nums": [
   "08.04",
   "08.05",
   "08.06"
  ],
  "texte": "S’assurer que :\nl’état de rapprochement entre les extraits bancaires et la situation comptable est régulièrement fait par l’agent économique, et qu’il est exact\nla liste exhaustive des banquiers du contribuable ou de ses associés vous est fournie\nPour les montants en devises, les écarts de conversion sont régulièrement comptabilisés ou imposables selon le cas, au moment du dénouement des opérations à la base.",
  "objectifs": [
   {
    "num": "08.04",
    "texte": "l’état de rapprochement entre les extraits bancaires et la situation comptable est régulièrement fait par l’agent économique, et qu’il est exact"
   },
   {
    "num": "08.05",
    "texte": "la liste exhaustive des banquiers du contribuable ou de ses associés vous est fournie"
   },
   {
    "num": "08.06",
    "texte": "Pour les montants en devises, les écarts de conversion sont régulièrement comptabilisés ou imposables selon le cas, au moment du dénouement des opérations à la base."
   }
  ]
 },
 {
  "id": "b34",
  "module": "08",
  "doc": "SP2",
  "diapo": 58,
  "comptes": [
   "54. Instruments de trésorerie"
  ],
  "nums": [
   "08.07"
  ],
  "texte": "Vérifier que les pertes sur risques financiers (compte 6784) et les gains sur instruments de trésorerie (compte 7784) sont, selon le cas, déductibles des revenus imposables ou imposables à l'IBP.",
  "objectifs": [
   {
    "num": "08.07",
    "texte": "Vérifier que les pertes sur risques financiers (compte 6784) et les gains sur instruments de trésorerie (compte 7784) sont, selon le cas, déductibles des revenus imposables ou imposables à l'IBP."
   }
  ]
 },
 {
  "id": "b35",
  "module": "08",
  "doc": "SP2",
  "diapo": 59,
  "comptes": [
   "57. Caisse"
  ],
  "nums": [
   "08.08",
   "08.09",
   "08.10",
   "08.11",
   "08.12",
   "08.13",
   "08.14"
  ],
  "texte": "Vérifier que le contrôle de la caisse est régulièrement effectué, les malis et bonis de caisse sont bien comptabilisés\ntoutes les sorties de fonds sont autorisées et appuyées des pièces authentiques\nen aucun cas, le solde du compte caisse est créditeur\nla transcription du brouillard de caisse au journal est correcte\nles opérations enregistrées sont régulières\nles soldes à fin décembre sont exacts\nPour les montants en devises, les écarts de conversion sont régulièrement comptabilisés ou imposables selon le cas, au moment du dénouement des opérations à la base.",
  "objectifs": [
   {
    "num": "08.08",
    "texte": "Vérifier que le contrôle de la caisse est régulièrement effectué, les malis et bonis de caisse sont bien comptabilisés"
   },
   {
    "num": "08.09",
    "texte": "toutes les sorties de fonds sont autorisées et appuyées des pièces authentiques"
   },
   {
    "num": "08.10",
    "texte": "en aucun cas, le solde du compte caisse est créditeur"
   },
   {
    "num": "08.11",
    "texte": "la transcription du brouillard de caisse au journal est correcte"
   },
   {
    "num": "08.12",
    "texte": "les opérations enregistrées sont régulières"
   },
   {
    "num": "08.13",
    "texte": "les soldes à fin décembre sont exacts"
   },
   {
    "num": "08.14",
    "texte": "Pour les montants en devises, les écarts de conversion sont régulièrement comptabilisés ou imposables selon le cas, au moment du dénouement des opérations à la base."
   }
  ]
 },
 {
  "id": "b36",
  "module": "08",
  "doc": "SP2",
  "diapo": 59,
  "comptes": [
   "59. Dépréciations et risques provisionnées"
  ],
  "nums": [
   "08.15"
  ],
  "texte": "S'assurer que la provision de l'exercice a été réintégrée.",
  "objectifs": [
   {
    "num": "08.15",
    "texte": "S'assurer que la provision de l'exercice a été réintégrée."
   }
  ]
 },
 {
  "id": "b37",
  "module": "09",
  "doc": "SP2",
  "diapo": 65,
  "comptes": [
   "181. Dettes liées à des participations"
  ],
  "nums": [
   "09.01"
  ],
  "texte": "S’assurer de la matérialité de ces dettes.",
  "objectifs": [
   {
    "num": "09.01",
    "texte": "S’assurer de la matérialité de ces dettes."
   }
  ]
 },
 {
  "id": "b38",
  "module": "09",
  "doc": "SP2",
  "diapo": 65,
  "comptes": [
   "182. Dettes liées à des sociétés en participation"
  ],
  "nums": [
   "09.02"
  ],
  "texte": "S’assurer de la matérialité de ces dettes.",
  "objectifs": [
   {
    "num": "09.02",
    "texte": "S’assurer de la matérialité de ces dettes."
   }
  ]
 },
 {
  "id": "b39",
  "module": "09",
  "doc": "SP2",
  "diapo": 65,
  "comptes": [
   "26. Titres de participation"
  ],
  "nums": [
   "09.03",
   "09.04",
   "09.05",
   "09.06"
  ],
  "texte": "Vérifier et s’assurer que :\ntous les titres de participation figurant au bilan existent réellement, et qu’ils appartiennent réellement à l’entreprise (existence et propriété)\nles titres appartenant à la société reflètent l’ensemble des titres détenus par l’entreprise (exhaustivité et propriété)\nles titres que détient l’entreprise sont correctement évalués en accord avec les principes comptables applicables en matière de titres (évaluation)\nles produits ou charges générés par les titres sont correctement calculés par la filiale et correctement comptabilisés par elle (évaluation) ; les produits ont été déclarés à l'impôt mobilier et les charges sont déductibles des revenus imposables.",
  "objectifs": [
   {
    "num": "09.03",
    "texte": "tous les titres de participation figurant au bilan existent réellement, et qu’ils appartiennent réellement à l’entreprise (existence et propriété)"
   },
   {
    "num": "09.04",
    "texte": "les titres appartenant à la société reflètent l’ensemble des titres détenus par l’entreprise (exhaustivité et propriété)"
   },
   {
    "num": "09.05",
    "texte": "les titres que détient l’entreprise sont correctement évalués en accord avec les principes comptables applicables en matière de titres (évaluation)"
   },
   {
    "num": "09.06",
    "texte": "les produits ou charges générés par les titres sont correctement calculés par la filiale et correctement comptabilisés par elle (évaluation) ; les produits ont été déclarés à l'impôt mobilier et les charges sont déductibles des revenus imposables."
   }
  ]
 },
 {
  "id": "b40",
  "module": "09",
  "doc": "SP2",
  "diapo": 66,
  "comptes": [
   "296. Provisions pour dépréciation des titres de participation"
  ],
  "nums": [
   "09.07"
  ],
  "texte": "s’assurer que les provisions ont été réintégrées dans le bénéfice imposable",
  "objectifs": [
   {
    "num": "09.07",
    "texte": "s’assurer que les provisions ont été réintégrées dans le bénéfice imposable"
   }
  ]
 },
 {
  "id": "b41",
  "module": "09",
  "doc": "SP2",
  "diapo": 66,
  "comptes": [
   "46. Associés et groupe"
  ],
  "nums": [
   "09.08"
  ],
  "texte": "s’assurer de l’existence ou pas de la problématique des prix de transfert (en matière d’achats des biens, de prestations de services et intérêts des emprunts).",
  "objectifs": [
   {
    "num": "09.08",
    "texte": "s’assurer de l’existence ou pas de la problématique des prix de transfert (en matière d’achats des biens, de prestations de services et intérêts des emprunts)."
   }
  ]
 },
 {
  "id": "b42",
  "module": "09",
  "doc": "SP2",
  "diapo": 66,
  "comptes": [
   "472. Versements restant à effectuer sur titres non libérés"
  ],
  "nums": [
   "09.09"
  ],
  "texte": "s’assurer du respect des engagements en matière de libération du capital.",
  "objectifs": [
   {
    "num": "09.09",
    "texte": "s’assurer du respect des engagements en matière de libération du capital."
   }
  ]
 },
 {
  "id": "b43",
  "module": "09",
  "doc": "SP2",
  "diapo": 66,
  "comptes": [
   "772. Revenus de participation (dividendes)"
  ],
  "nums": [
   "09.10"
  ],
  "texte": "s’assurer qu’ils ont été déduits des revenus imposables à l’IBP pour éviter la double imposition.",
  "objectifs": [
   {
    "num": "09.10",
    "texte": "s’assurer qu’ils ont été déduits des revenus imposables à l’IBP pour éviter la double imposition."
   }
  ]
 },
 {
  "id": "b44",
  "module": "10",
  "doc": "SP2",
  "diapo": 78,
  "comptes": [
   "101. Capital social",
   "102. Capital par dotation",
   "103. Capital personnel",
   "104. Capital de l’exploitant",
   "105. Primes liées aux capitaux propres"
  ],
  "nums": [
   "10.01",
   "10.02",
   "10.03"
  ],
  "texte": "Vérifier (s’assurer) que :\nle compte capital ou réserves n’est pas crédité par le débit du compte 141 ou 142 (subventions d’équipement). Sinon, réintégrer le montant dans le bénéfice fiscal (B.F), (dispositions comptables relatives au fonctionnement du compte 14 prévues par le Système comptable OHADA)\nles primes d’émission remboursées ont été imposées à l’impôt professionnel dans la mesure où elles ne sont pas affectées à un compte indisponible ou non incorporées au capital (art.31, 3°)\nLa prime d’émission n’est pas imposée à l’impôt mobilier quand bien même elle est distribuée aux actionnaires (déduction tirée de l’art. 31, 3° ICR)",
  "objectifs": [
   {
    "num": "10.01",
    "texte": "le compte capital ou réserves n’est pas crédité par le débit du compte 141 ou 142 (subventions d’équipement). Sinon, réintégrer le montant dans le bénéfice fiscal (B.F), (dispositions comptables relatives au fonctionnement du compte 14 prévues par le Système comptable OHADA)"
   },
   {
    "num": "10.02",
    "texte": "les primes d’émission remboursées ont été imposées à l’impôt professionnel dans la mesure où elles ne sont pas affectées à un compte indisponible ou non incorporées au capital (art.31, 3°)"
   },
   {
    "num": "10.03",
    "texte": "La prime d’émission n’est pas imposée à l’impôt mobilier quand bien même elle est distribuée aux actionnaires (déduction tirée de l’art. 31, 3° ICR)"
   }
  ]
 },
 {
  "id": "b45",
  "module": "10",
  "doc": "SP2",
  "diapo": 79,
  "comptes": [
   "11. Réserves",
   "12. Report à nouveau",
   "13. Résultat net de l’exercice"
  ],
  "nums": [
   "10.04",
   "10.05",
   "10.06",
   "10.07",
   "10.08"
  ],
  "texte": "Vérifier que :\ntoute réserve distribuée aux associés non actifs ou actionnaires est assujettie à l’impôt mobilier (art.13, 1° et 2°)\nà la liquidation ou à l’occasion du remboursement total ou partiel du capital, toute réserve, quelle qu’en soit la forme, même celle déjà incorporée au capital, est imposée à l’impôt mobilier (art.34, 4°)\nles dividendes (revenus d’actions) distribués aux actionnaires ont été imposés à l’impôt mobilier (art.13,1° ICR)\nles revenus des parts des associés non actifs dans les sociétés autres que par actions distribués ont été imposés à l’impôt mobilier (art. 13, 2° ICR). Sont considérés comme associés non actifs, les associés qui ne participent pas à la gestion journalière de l’entreprise c’est-à-dire ceux qui, n’y déployant pas une activité régulière et effective, ne font pas fructifier par leur travail, le capital qu’ils y ont investi (art.20 ICR)\nles tantièmes distribués ont été imposés à l’impôt mobilier (art.13, 4°ICR).",
  "objectifs": [
   {
    "num": "10.04",
    "texte": "toute réserve distribuée aux associés non actifs ou actionnaires est assujettie à l’impôt mobilier (art.13, 1° et 2°)"
   },
   {
    "num": "10.05",
    "texte": "à la liquidation ou à l’occasion du remboursement total ou partiel du capital, toute réserve, quelle qu’en soit la forme, même celle déjà incorporée au capital, est imposée à l’impôt mobilier (art.34, 4°)"
   },
   {
    "num": "10.06",
    "texte": "les dividendes (revenus d’actions) distribués aux actionnaires ont été imposés à l’impôt mobilier (art.13,1° ICR)"
   },
   {
    "num": "10.07",
    "texte": "les revenus des parts des associés non actifs dans les sociétés autres que par actions distribués ont été imposés à l’impôt mobilier (art. 13, 2° ICR). Sont considérés comme associés non actifs, les associés qui ne participent pas à la gestion journalière de l’entreprise c’est-à-dire ceux qui, n’y déployant pas une activité régulière et effective, ne font pas fructifier par leur travail, le capital qu’ils y ont investi (art.20 ICR)"
   },
   {
    "num": "10.08",
    "texte": "les tantièmes distribués ont été imposés à l’impôt mobilier (art.13, 4°ICR)."
   }
  ]
 },
 {
  "id": "b46",
  "module": "10",
  "doc": "SP2",
  "diapo": 80,
  "comptes": [
   "11. Réserves",
   "12. Report à nouveau",
   "13. Résultat net de l’exercice"
  ],
  "nums": [
   "10.09",
   "10.10",
   "10.12"
  ],
  "texte": "Vérifier (en ce qui concerne le bénéfice à distribuer) :\npour les sociétés de droit congolais, la date de mise à disposition des revenus, dans le procès-verbal, ou la date de payement et la date de dépôt de la déclaration (art.25, 1°)\nPour les sociétés de droit étranger :\nla date de paiement et celle de dépôt de la déclaration en matière d’impôt mobilier forfaitaire fixé, au plus tard, le 1er avril de l’année suivant celle de l’exercice (art. 25 ICR)\nles bases d’imposition à l’impôt mobilier :\nsociétés par actions (50% des revenus réalisés et imposés tant à l’impôt professionnel qu’à l’impôt sur les revenus locatifs dont 40% et 10% représentent, respectivement, les dividendes et les tantièmes distribués)\nsociétés autres que par actions (50% des revenus réalisés et imposés tant à l’impôt professionnel qu’à l’impôt sur les revenus locatifs à titre de revenus des parts distribués)(art.13, 5° et 14ICR ; art.13, 6° et 15 ICR)\nvérifier que l’impôt pris en charge par le débiteur des revenus est ajouté au montant de ceux-ci pour le calcul de l’impôt mobilier (art.21 ICR).",
  "objectifs": null
 },
 {
  "id": "b47",
  "module": "10",
  "doc": "SP2",
  "diapo": 81,
  "comptes": [
   "14. Subvention d’investissement"
  ],
  "nums": [
   "10.13"
  ],
  "texte": "S’assurer de la nature exacte des subventions reçues et de la qualité de la partie versante.",
  "objectifs": [
   {
    "num": "10.13",
    "texte": "S’assurer de la nature exacte des subventions reçues et de la qualité de la partie versante."
   }
  ]
 },
 {
  "id": "b48",
  "module": "10",
  "doc": "SP2",
  "diapo": 81,
  "comptes": [
   "1551. Provision pour reconstitution des gisements miniers",
   "1552 Provision pour réhabilitation du site"
  ],
  "nums": [
   "10.14",
   "10.15"
  ],
  "texte": "Vérifier ou s’assurer :\nque le montant de la provision a été correctement calculée et ne dépasse pas 5% du bénéfice imposable au titre de l’exercice au cours duquel elle est constituée\nque la provision constituée en N-3 a été effectivement utilisée dans les conditions prévues à l’article 257 de la Loi n° 007/2002 du 11 juillet 2002 portant Code minier. Dans le cas contraire, elle doit être réintégrée dans le bénéfice imposable.",
  "objectifs": [
   {
    "num": "10.14",
    "texte": "que le montant de la provision a été correctement calculée et ne dépasse pas 5% du bénéfice imposable au titre de l’exercice au cours duquel elle est constituée"
   },
   {
    "num": "10.15",
    "texte": "que la provision constituée en N-3 a été effectivement utilisée dans les conditions prévues à l’article 257 de la Loi n° 007/2002 du 11 juillet 2002 portant Code minier. Dans le cas contraire, elle doit être réintégrée dans le bénéfice imposable."
   }
  ]
 },
 {
  "id": "b49",
  "module": "10",
  "doc": "SP2",
  "diapo": 82,
  "comptes": [
   "1551. Provision pour reconstitution des gisements miniers",
   "1552 Provision pour réhabilitation du site"
  ],
  "nums": [
   "10.16",
   "10.17"
  ],
  "texte": "Vérifier et s’assurer :\nque le montant de la provision a été correctement calculé et ne dépasse pas 0.5% du chiffre d’affaires au titre de l’exercice au cours duquel elle est constituée\nqu’elle ait été utilisée avant l’expiration d’un délai de dix ans à compter de la clôture de l’exercice au cours duquel elle a été constituée. Le solde non utilisée est réintégré dans le bénéfice imposable au titre du onzième exercice suivant celui au cours duquel ladite provision a été constituée. (art. 258 de la Loi n° 007/2002 du 11 juillet 2002 portant Code minier).",
  "objectifs": [
   {
    "num": "10.16",
    "texte": "que le montant de la provision a été correctement calculé et ne dépasse pas 0.5% du chiffre d’affaires au titre de l’exercice au cours duquel elle est constituée"
   },
   {
    "num": "10.17",
    "texte": "qu’elle ait été utilisée avant l’expiration d’un délai de dix ans à compter de la clôture de l’exercice au cours duquel elle a été constituée. Le solde non utilisée est réintégré dans le bénéfice imposable au titre du onzième exercice suivant celui au cours duquel ladite provision a été constituée. (art. 258 de la Loi n° 007/2002 du 11 juillet 2002 portant Code minier)."
   }
  ]
 },
 {
  "id": "b50",
  "module": "11",
  "doc": "SP2",
  "diapo": 96,
  "comptes": [
   "- 166 Intérêts courus",
   "- 176 Intérêts courus (en rapport avec le crédit-bail et contrats assimilés)",
   "- 183 Intérêts courus sur dettes liées à des participations",
   "- 408 Fournisseurs, factures non parvenues",
   "- 428 Personnel, charges à payer (13ème mois) et produits à recevoir",
   "- 438 Organismes sociaux, charges à payer et produits à recevoir",
   "- 448 Etat, charges à payer (exemple Taxe sur véhicules : vignette)",
   "- 4626 Associés comptes courants, intérêts courus",
   "- 526 Banques intérêts courus",
   "- 536 Etablissements financiers, intérêts courus",
   "- 276 Intérêts courus",
   "- 418 Clients, produits à recevoir (factures à établir ou intérêts courus)",
   "- 4494 Etat, subventions d’équipement à recevoir",
   "- 4495 Etat, subventions d’exploitation à recevoir",
   "- 4496 Etat, subventions d’équilibre à recevoir (cas de la BCC lorsque le résultat est déficitaire)",
   "- 458 Organismes internationaux, fonds de dotation et subventions à recevoir",
   "- 4858 Créances sur cessions d’immobilisations, factures à établir",
   "- 506 Intérêts courus",
   "- 5186 Coupons échus",
   "- 5187 Intérêts échus des obligations",
   "- 526 Banques, intérêts courus",
   "- 536 Etablissements financiers, intérêts courus"
  ],
  "nums": [
   "11.01",
   "11.02",
   "11.03"
  ],
  "texte": "S’assurer de :\nl’exactitude de la quote-part des charges ou produits de l’exercice\nde la régularité des écritures passées\nde la nature d’opérations portées dans ces comptes.",
  "objectifs": [
   {
    "num": "11.01",
    "texte": "l’exactitude de la quote-part des charges ou produits de l’exercice"
   },
   {
    "num": "11.02",
    "texte": "de la régularité des écritures passées"
   },
   {
    "num": "11.03",
    "texte": "de la nature d’opérations portées dans ces comptes."
   }
  ]
 },
 {
  "id": "b51",
  "module": "11",
  "doc": "SP2",
  "diapo": 97,
  "comptes": [
   "83 Charges hors activités ordinaires"
  ],
  "nums": [
   "11.07"
  ],
  "texte": "Vérifier que les charges HAO sont réintégrées.",
  "objectifs": [
   {
    "num": "11.07",
    "texte": "Vérifier que les charges HAO sont réintégrées."
   }
  ]
 },
 {
  "id": "b52",
  "module": "11",
  "doc": "SP2",
  "diapo": 97,
  "comptes": [
   "84 Produits HAO"
  ],
  "nums": [
   "11.08"
  ],
  "texte": "Vérifier que les produits déjà imposés ont été déduits de la partie nette.",
  "objectifs": [
   {
    "num": "11.08",
    "texte": "Vérifier que les produits déjà imposés ont été déduits de la partie nette."
   }
  ]
 },
 {
  "id": "b53",
  "module": "11",
  "doc": "SP2",
  "diapo": 97,
  "comptes": [
   "85 Dotations hors activités ordinaires"
  ],
  "nums": [
   "11.09"
  ],
  "texte": "Vérifier que seules les provisions réglementées sont déductibles et que les provisions pour pertes et charges ont été réintégrées dans le bénéfice fiscal.",
  "objectifs": [
   {
    "num": "11.09",
    "texte": "Vérifier que seules les provisions réglementées sont déductibles et que les provisions pour pertes et charges ont été réintégrées dans le bénéfice fiscal."
   }
  ]
 },
 {
  "id": "b54",
  "module": "11",
  "doc": "SP2",
  "diapo": 97,
  "comptes": [
   "87 Participation des travailleurs"
  ],
  "nums": [
   "11.10"
  ],
  "texte": "S’assurer que :\nla part du bénéfice revenant au personnel a été imposée à l’IPR.",
  "objectifs": [
   {
    "num": "11.10",
    "texte": "la part du bénéfice revenant au personnel a été imposée à l’IPR."
   }
  ]
 },
 {
  "id": "b55",
  "module": "11",
  "doc": "SP2",
  "diapo": 97,
  "comptes": [
   "88 Subventions d’équilibre"
  ],
  "nums": [
   "11.11"
  ],
  "texte": "S’assurer du montant de la subvention reçue et de son imposition à l’IBP",
  "objectifs": [
   {
    "num": "11.11",
    "texte": "S’assurer du montant de la subvention reçue et de son imposition à l’IBP"
   }
  ]
 }
];
