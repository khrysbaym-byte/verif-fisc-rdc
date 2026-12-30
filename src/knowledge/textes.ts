// GÉNÉRÉ par scratchpad/scripts/gen_textes.py — ne pas éditer à la main (sauf l'import de textes2026.ts, maintenu à la main).
import { TEXTES_2425 } from './textes2425';
import { TEXTES_OL69 } from './textesOL69';
import { TEXTES_2026, REMPLACES_2026 } from './textes2026';
import { TEXTES_MINIER } from './textesMinier';
import { TEXTES_ANCIENS } from './textesAnciens';
import { TEXTES_23053 } from './textes23053';
// « extrait » = texte copié de l'édition officielle DGI du Code des impôts (à jour au 10/07/2023).
// « résumé » = reformulation fidèle d'un article lu dans le Journal officiel (n° spécial du 29/12/2023, scan),
// les montants ayant été vérifiés sur l'image. Les articles fiscaux de la LF n° 25/060 et de la LFR n° 26/032
// sont ajoutés en fin de liste (résumés vérifiés sur l'image ; page du texte de loi ou colonne du JO).
export interface Texte {
  id: string; loi: string; art: string; theme: string;
  doc: string; page: number; nature: 'extrait' | 'résumé'; texte: string; modifie?: string;
}
export const TEXTES: Texte[] = [
 {
  "id": "L004.12",
  "loi": "Loi n° 004/2003",
  "art": "12",
  "theme": "Déclaration IBP (texte antérieur à la Loi 23/052)",
  "doc": "CI2023",
  "page": 426,
  "nature": "extrait",
  "texte": "Toute personne physique ou morale redevable de l’impôt sur les bénéfices et profits est tenue de souscrire chaque année, au plus tard le 30 avril de l’année qui suit celle de la réalisation des revenus, une déclaration de ses revenus.",
  "modifie": "modifié par la L.F. n° 14/027 du 31 décembre 2014"
 },
 {
  "id": "L004.13",
  "loi": "Loi n° 004/2003",
  "art": "13",
  "theme": "Annexes de la déclaration IBP (texte antérieur à la Loi 23/052)",
  "doc": "CI2023",
  "page": 427,
  "nature": "extrait",
  "texte": "Sous réserve des dispositions particulières applicables aux entreprises de petite taille, la déclaration doit être appuyée du bilan, du compte des résultats, du tableau du flux de trésorerie, du tableau de variation des capitaux propres ainsi que des notes annexes conformément à l’Acte uniforme de l’OHADA du 26 janvier 2017 relatif au droit comptable et à l’information financière, ainsi que de toutes autres pièces justificatives que le contribuable jugerait nécessaires. Elle est contresignée par le conseil ou le comptable du redevable. Il est également joint à la déclaration, un relevé récapitulatif des ventes réelles effectuées au cours de l’année précédente à des personnes physiques ou morales réputées « commerçants » ou « fabricants ». Sans préjudice des alinéas précédents, les établissements de crédit, les établissements de microfinance, les sociétés d’assurance et de réassurance, les organismes de sécurité et prévoyance sociale et les entités à but non lucratif, assujettis à des règles comptables particulières, joignent à leur déclaration de l’impôt sur les bénéfices et profits les états financiers de synthèse conformes aux règles comptables auxquelles elles sont soumises.",
  "modifie": "modifié conformément à l’O.-L. n° 13/006 du 23 février 2013, par la L.F. n° 14/027 du 31 décembre 2014, par la L.F. n° 19/005 du 31 décembre 2019 et par la L.F. n° 20/020 du 28 décembre 2020"
 },
 {
  "id": "L004.14",
  "loi": "Loi n° 004/2003",
  "art": "14",
  "theme": "Certification des états financiers",
  "doc": "CI2023",
  "page": 427,
  "nature": "extrait",
  "texte": "Sous peine de leur rejet par l’Administration des Impôts, les états financiers des entreprises soumises au régime de droit commun visés aux alinéas 1er et 3 de l’article 13 ci-dessus doivent être certifiés par un expertcomptable inscrit au tableau de l’Ordre national des experts-comptables, dans les conditions définies par Arrêté du Ministre ayant les Finances dans ses attributions. Les états financiers et autres pièces justificatives à présenter à l’Administration doivent être établis dans la langue officielle.",
  "modifie": "modifié par la L.F. n° 22/071 du 28 décembre 2022"
 },
 {
  "id": "L004.17",
  "loi": "Loi n° 004/2003",
  "art": "17",
  "theme": "Déclaration IPR/IERE (texte antérieur à la Loi 23/052)",
  "doc": "CI2023",
  "page": 428,
  "nature": "extrait",
  "texte": "Toute personne physique ou morale redevable de l’impôt professionnel sur les rémunérations et de l’impôt exceptionnel sur les rémunérations du personnel expatrié est tenue de souscrire une déclaration chaque mois, dans les quinze jours qui suivent le mois au cours duquel les rémunérations ont été versées ou mises à la disposition des bénéficiaires. Cette déclaration doit être souscrite même si les rémunérations ne sont pas versées. Dans ce cas, elle porte la mention « Néant » en ce qui concerne les rémunérations versées et l’impôt correspondant.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013 et par la L.F. n° 14/002 du 31 janvier 2014"
 },
 {
  "id": "L004.18",
  "loi": "Loi n° 004/2003",
  "art": "18",
  "theme": "Annexes de la déclaration IPR de décembre",
  "doc": "CI2023",
  "page": 428,
  "nature": "extrait",
  "texte": "Il est joint à la déclaration afférente au dernier mois de l’année un état récapitulatif de tous les éléments imposables de l’exercice, une fiche individuelle pour chacun des rémunérés et un relevé nominatif récapitulant l’ensemble des fiches individuelles. Ces fiches sont classées par province et par ordre alphabétique. Les fiches individuelles ainsi que le relevé nominatif visé à l’alinéa premier du présent article sont conformes aux modèles fixés par l’Administration des Impôts. G. Déclaration de l’impôt mobilier"
 },
 {
  "id": "L004.19",
  "loi": "Loi n° 004/2003",
  "art": "19",
  "theme": "Déclaration de l’impôt mobilier",
  "doc": "CI2023",
  "page": 429,
  "nature": "extrait",
  "texte": "Les personnes physiques ou morales redevables de l’impôt mobilier sont tenues de souscrire une déclaration, dans les quinze jours qui suivent le mois au cours duquel les revenus ont été payés ou mis à la disposition des bénéficiaires.",
  "modifie": "modifié par la L.F. n° 14/002 du 31 janvier 2014"
 },
 {
  "id": "L004.22bis",
  "loi": "Loi n° 004/2003",
  "art": "22 bis",
  "theme": "Déclaration IBPPE (texte antérieur à la Loi 23/052)",
  "doc": "CI2023",
  "page": 429,
  "nature": "extrait",
  "texte": "(Créé par la L.F. n° 20/020 du 28 décembre 2020) Toute personne physique ou morale redevable de l’impôt professionnel sur les sommes payées en rémunération des prestations de services de toute nature fournies par des personnes physiques ou morales non établies en République Démocratique du Congo est tenue de souscrire une déclaration, au plus tard le quinze du mois qui suit celui du paiement des factures. K. Déclaration récapitulative annuelle de l’impôt professionnel sur les rémunérations (intitulé créé par la L.F. n° 21/029 du 31 décembre 2021)"
 },
 {
  "id": "L004.1er",
  "loi": "Loi n° 004/2003",
  "art": "1er",
  "theme": "Identification (Numéro Impôt)",
  "doc": "CI2023",
  "page": 423,
  "nature": "extrait",
  "texte": "Toute personne physique ou morale, exonérée ou non, redevable d’impôts, droits, taxes ou acomptes perçus par l’Administration des Impôts est tenue de se faire connaître, dans les quinze jours qui suivent le début de ses activités, en formulant une demande de Numéro Impôt conforme au modèle fixé par l’Administration. Le Numéro Impôt est attribué par l’Administration des Impôts après certification de la localisation effective du contribuable.",
  "modifie": "modifié conformément à l’O.-L. n° 13/004 du 23 février 2013 et par la L.F n° 22/071 du 28 décembre 2022"
 },
 {
  "id": "L004.5",
  "loi": "Loi n° 004/2003",
  "art": "5",
  "theme": "Relance valant mise en demeure de déclarer",
  "doc": "CI2023",
  "page": 424,
  "nature": "extrait",
  "texte": "Sauf en cas de récidive, tout redevable qui s’est abstenu de souscrire sa déclaration dans le délai fait l’objet d’une lettre de relance, soit sur support papier, soit par voie électronique, valant mise en demeure de déclarer. Dans ce cas, il dispose d’un délai de cinq jours à compter de la réception de la lettre de relance pour régulariser sa situation, le cachet de la poste ou le bordereau de remise faisant foi lorsque la lettre de relance est notifiée sur support papier. Toutefois, pour le cas de relance par voie électronique, les conditions de réception sont déterminées par Arrêté du Ministre ayant les Finances dans ses attributions. En ce qui concerne les missions diplomatiques et les organismes internationaux, la lettre de relance valant mise en demeure de déclarer est adressée directement à leurs engagés locaux.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013 et par la L.F. n° 15/021 du 31 décembre 2015"
 },
 {
  "id": "L004.28",
  "loi": "Loi n° 004/2003",
  "art": "28",
  "theme": "Vérification sur place",
  "doc": "CI2023",
  "page": 435,
  "nature": "extrait",
  "texte": "Les Agents de l’Administration des Impôts, munis d’un ordre de vérification signé par le fonctionnaire compétent, peuvent vérifier, sur place, l’exactitude des déclarations souscrites par les redevables. La vérification peut être générale ou ponctuelle. La vérification générale porte sur tous les impôts et taxes sur toute la période non prescrite. La vérification ponctuelle consiste au contrôle d’un seul impôt sur une période inférieure à un exercice fiscal. Elle s’exerce au siège de l’entreprise ou au lieu de son principal établissement, pendant les heures de service. Dans l’hypothèse où, pour des raisons objectives, le contrôle ne peut s’effectuer en ces lieux, le redevable doit expressément demander qu’il se déroule, soit dans les bureaux de son comptable, soit dans les locaux de l’Administration des Impôts.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.30",
  "loi": "Loi n° 004/2003",
  "art": "30",
  "theme": "Avis de vérification",
  "doc": "CI2023",
  "page": 437,
  "nature": "extrait",
  "texte": "L’Agent de l’Administration des Impôts adresse un avis de vérification au redevable, au moins huit jours avant la date de la première intervention. L’avis de vérification informe le redevable notamment de son droit de se faire assister d’un conseil de son choix et précise la nature des impôts ou autres droits ainsi que la période soumise au contrôle. Le redevable peut solliciter le report de la date de la première intervention, en formulant par écrit et en motivant sa demande dans les quarante-huit heures de la réception de l’avis. Ce report, qui ne peut dépasser quinze jours, doit être expressément accepté par l’Agent visé à l’alinéa premier du présent article."
 },
 {
  "id": "L004.31",
  "loi": "Loi n° 004/2003",
  "art": "31",
  "theme": "Contrôle inopiné",
  "doc": "CI2023",
  "page": 438,
  "nature": "extrait",
  "texte": "Lorsque les intérêts du Trésor risquent d’être compromis, l’Administration des Impôts peut procéder sans délai à une vérification inopinée. Dans ce cas, l’avis de vérification est remis en mains propres au contribuable lors de la première intervention. Au cours de cette première intervention, les opérations doivent se limiter à des constatations matérielles concernant notamment les inventaires, les relevés de prix et les contrôles de l’existence des pièces comptables obligatoires. Le contrôle proprement dit ne pourra commencer que dans les conditions et délai prévus à l’article précédent, afin que le contribuable puisse se faire assister par un conseil de son choix. La vérification inopinée peut également porter sur l’impôt professionnel sur les rémunérations et l’impôt exceptionnel sur les rémunérations du personnel expatrié, en cas de dissimulation d’éléments imposables devant servir mensuellement de base de calcul de ces impôts.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.34",
  "loi": "Loi n° 004/2003",
  "art": "34",
  "theme": "Comptabilité informatisée",
  "doc": "CI2023",
  "page": 439,
  "nature": "extrait",
  "texte": "Lorsque la comptabilité est tenue au moyen des systèmes informatisés, l’Administration des Impôts est habilitée à procéder à des tests sur le matériel informatique utilisé et à vérifier notamment :\n- le système d’exploitation comptable ;\n- l’ensemble des informations, données et traitements qui concourent directement ou indirectement à la formation des résultats comptables ou fiscaux et à l’élaboration des documents rendus obligatoires par la loi ;\n- la documentation relative aux analyses, à la programmation et à l’exécution des traitements."
 },
 {
  "id": "L004.36",
  "loi": "Loi n° 004/2003",
  "art": "36",
  "theme": "Procédure contradictoire – charge de la preuve",
  "doc": "CI2023",
  "page": 439,
  "nature": "extrait",
  "texte": "En cas d’insuffisances, inexactitudes ou omissions constatées, l’Administration des Impôts qui estime devoir rectifier les éléments servant de base au calcul des impôts et autres droits dus, notifie les redressements chiffrés qu’elle se propose d’effectuer dans le cadre de la procédure contradictoire, en indiquant les motifs de la rectification. Dans ce cas, la charge de la preuve incombe à l’Administration."
 },
 {
  "id": "L004.37",
  "loi": "Loi n° 004/2003",
  "art": "37",
  "theme": "Avis de redressement – délai de réponse",
  "doc": "CI2023",
  "page": 440,
  "nature": "extrait",
  "texte": "L’Administration des Impôts informe, par un avis, le contribuable des résultats du contrôle, même en cas de non-lieu. L’avis de redressement ou de non-lieu est envoyé au redevable, soit sous pli recommandé avec accusé de réception, soit remis en mains propres sous bordereau de décharge, soit par voie électronique dans les conditions de réception déterminées par Arrêté du Ministre ayant les Finances dans ses attributions. En cas de redressement, le redevable est invité à faire parvenir à l’Administration des Impôts, dans un délai de vingt jours, soit sa confirmation, soit ses observations motivées. Le défaut de réponse dans le délai visé à l’alinéa précédent vaut acceptation et les suppléments d’impôts et autres droits déjà notifiés sont mis en recouvrement.",
  "modifie": "modifié par la L.F. n° 21/029 du 31 décembre 2021 et par la L.F. n° 22/071 du 28 décembre 2022"
 },
 {
  "id": "L004.41",
  "loi": "Loi n° 004/2003",
  "art": "41",
  "theme": "Cas de taxation d’office",
  "doc": "CI2023",
  "page": 441,
  "nature": "extrait",
  "texte": "Les Agents de l’Administration des Impôts procèdent à la taxation d’office dans les cas ci-après :\n- l’absence de déclaration ;\n- l’absence de comptabilité ;\n- le défaut de remise des pièces justificatives, de renseignements demandés ou de réponse dans les délais fixés par la loi ;\n- le rejet d’une comptabilité considérée par l’Administration des Impôts comme irrégulière ;\n- l’opposition au contrôle fiscal."
 },
 {
  "id": "L004.42",
  "loi": "Loi n° 004/2003",
  "art": "42",
  "theme": "Avis de taxation d’office",
  "doc": "CI2023",
  "page": 442,
  "nature": "extrait",
  "texte": "Les bases ou les éléments servant au calcul des impositions arrêtées d’office sont portées à la connaissance du redevable au moyen d’un Avis de taxation d’office, soit sur support papier, soit par voie électronique. Dans ce cas, le redevable ne bénéficie pas du délai prévu à l’article 37 ci-dessus. Il est fait mention dans la notification que le redevable qui fait l’objet d’une taxation d’office conserve le droit de présenter une réclamation contentieuse devant l’Administration des Impôts après réception de l’Avis de mise en recouvrement. Dans ce cas, la charge de la preuve incombe au redevable.",
  "modifie": "modifié par la L.F. n° 22/071 du 28 décembre 2022"
 },
 {
  "id": "L004.43",
  "loi": "Loi n° 004/2003",
  "art": "43",
  "theme": "Droit de rappel",
  "doc": "CI2023",
  "page": 443,
  "nature": "extrait",
  "texte": "L’Administration des Impôts dispose du droit de rappeler les impôts ou suppléments d’impôts dus par les redevables au titre de l’exercice en cours et de quatre années précédentes. Toutefois, lorsque le crédit de TVA dont le remboursement est sollicité trouve son origine au cours de la période antérieure au droit de rappel, l’Administration des Impôts peut exercer son droit même au-delà de ce délai. Exceptionnellement, l’Administration des Impôts peut remonter à un exercice antérieur au droit de rappel, même s’il a déjà été contrôlé, pour vérifier la régularité d’un déficit reportable déduit au cours d’un exercice qui se trouve dans le champ de son droit de rappel. Le délai prévu à l’alinéa 1er ci-dessus est interrompu par la notification de redressement, par la déclaration ou tout autre acte comportant reconnaissance de l’impôt de la part du redevable ou la notification d’un procès-verbal de constat d’infraction fiscale. Lorsqu’une décision judiciaire ou tout organisme public a révélé l’existence de fraudes à incidence fiscale, l’Administration des Impôts peut exercer son droit de vérification sur un exercice déjà prescrit. Dans ce cas, elle dispose d’un délai de deux ans à compter de la révélation des faits pour notifier des suppléments d’impôts.",
  "modifie": "modifié par l’O.-L n° 13/005 du 23 février 2013, par la L.F. n° 14/027 du 31 décembre 2014 et par la L.F. n° 22/071 du 28 décembre 2022"
 },
 {
  "id": "L004.45",
  "loi": "Loi n° 004/2003",
  "art": "45",
  "theme": "Interdiction d’une nouvelle vérification",
  "doc": "CI2023",
  "page": 444,
  "nature": "extrait",
  "texte": "Sauf en cas d’agissements frauduleux, révélés dans le cadre d’une instance sanctionnée par une décision judiciaire ou suite à une enquête destinée à établir la réalité des faits dénoncés, il ne peut être procédé à une nouvelle vérification de comptabilité portant sur un même impôt au titre d’un exercice déjà contrôlé sur place. L’enquête visée à l’alinéa ci-dessus est diligentée au moyen d’un avis d’enquête fiscale signée par le responsable du service compétent. Toutefois, ces dispositions ne s’appliquent pas lorsque le contrôle a porté sur un impôt au titre d’une période inférieure à un exercice fiscal ou s’est limité à un groupe d’opérations.",
  "modifie": "modifié par la L.F. n° 18/025 du 13 décembre 2018 et par la L.F. n° 21/029 du 31 décembre 2021"
 },
 {
  "id": "L004.52",
  "loi": "Loi n° 004/2003",
  "art": "52",
  "theme": "Obligation de communiquer",
  "doc": "CI2023",
  "page": 447,
  "nature": "extrait",
  "texte": "Toute personne dont l’activité entre dans le champ d’application des impôts est tenue de fournir, dans les vingt jours, à l’Administration des Impôts les renseignements qui lui sont demandés et de présenter à toute réquisition des agents visés à l’article 46 ci-dessus, les livres dont la tenue est prescrite par la réglementation en matière d’impôts, ainsi que les pièces et documents annexes.",
  "modifie": "modifié par l’O.-L n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.73",
  "loi": "Loi n° 004/2003",
  "art": "73",
  "theme": "Prescription du recouvrement",
  "doc": "CI2023",
  "page": 459,
  "nature": "extrait",
  "texte": "Il y a prescription pour le recouvrement des impôts et autres droits dus après quinze ans à compter du dépôt de la déclaration ou de l’émission de l’Avis de mise en recouvrement. Ce délai peut être interrompu par tous actes comportant reconnaissance de la dette de la part du contribuable et par tous autres actes interruptifs de la prescription, notamment la mise en demeure de payer, le commandement, les actes de poursuites, les mesures conservatoires et l’action en justice. En cas d’interruption de la prescription, une nouvelle prescription, susceptible d’être interrompue de la même manière, est acquise quinze ans après le dernier acte interruptif de la précédente prescription.",
  "modifie": "modifié par la L.F. n° 17/005 du 23 juin 2017"
 },
 {
  "id": "L004.89",
  "loi": "Loi n° 004/2003",
  "art": "89",
  "theme": "Pénalités d’assiette et intérêts de retard",
  "doc": "CI2023",
  "page": 466,
  "nature": "extrait",
  "texte": "Lorsque le redevable défaillant régularise sa situation avant la réception d’une mise en demeure de déclarer et dans le délai fixé à l’article 5 de la présente Loi, il est appliqué uniquement une majoration égale à 25% du montant de l’impôt déclaré. En cas de redressement, il est appliqué une majoration égale à 20% du montant de l’impôt éludé. Cette majoration est portée à 40% du même montant, en cas de récidive. En cas de taxation d’office, la majoration est de 50% du montant de l’impôt reconstitué. Cette majoration est portée à 100% du même montant, en cas de récidive. En cas de redressement ou de taxation d’office, il est appliqué un intérêt de retard de 2% par mois de retard, plafonné à 50% de l’impôt éludé ou reconstitué d’office. Le décompte de l’intérêt de retard se fait à partir du premier jour du mois qui suit celui au cours duquel l’impôt aurait dû être déclaré et payé et s’arrête au dernier jour du mois de la notification du dernier acte de procédure de contrôle. Au sens de la présente Loi, il faut entendre par récidive, le fait de commettre une même infraction déjà sanctionnée, dans un délai de deux ans, pour les impôts annuels, ou de six mois, en ce qui concerne les autres impôts.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013 et par la L.F. n° 18/025 du 13 décembre 2018"
 },
 {
  "id": "L004.91",
  "loi": "Loi n° 004/2003",
  "art": "91",
  "theme": "Pénalité de recouvrement (2 % par mois)",
  "doc": "CI2023",
  "page": 467,
  "nature": "extrait",
  "texte": "Le retard dans le paiement de tout ou partie des impôts et autres droits déclarés ou mis en recouvrement dans le délai donne lieu à l’application d’une majoration égale à 2%, par mois de retard, des droits dus. La majoration est décomptée du premier jour du mois au cours duquel l’impôt aurait dû être payé au jour du mois du paiement effectif, tout mois commencé étant compté intégralement.",
  "modifie": "modifié par la L.F. n° 13/009 du 1er février 2013, par l’O.-L. n° 13/005 du 23 février 2013, par la L.F. n° 18/025 du 13 décembre 2018 et par la LF. n° 20/020 du 28 décembre 2020"
 },
 {
  "id": "L004.92",
  "loi": "Loi n° 004/2003",
  "art": "92",
  "theme": "Astreinte",
  "doc": "CI2023",
  "page": 467,
  "nature": "extrait",
  "texte": "En dehors de toute procédure de contrôle, le refus de répondre, dans le délai légal, à une demande de renseignements, est sanctionné d’une astreinte fiscale égale à 100.000,00 Francs congolais pour les personnes morales et 25.000,00 Francs congolais pour les personnes physiques, par jour de retard, jusqu’au jour où les informations demandées seront communiquées. L’astreinte visée à l’alinéa précédent est établie par le service ayant demandé les renseignements et réclamée par voie d’Avis de mise en recouvrement.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.93",
  "loi": "Loi n° 004/2003",
  "art": "93",
  "theme": "Amendes – absence d’annexes",
  "doc": "CI2023",
  "page": 467,
  "nature": "extrait",
  "texte": "L’absence d’annexes à la déclaration de l’impôt sur les bénéfices et profits est sanctionnée par une amende de 100.000,00 Francs congolais par annexe. En cas de récidive, cette amende est portée à 200.000,00 Francs congolais. Le défaut d’annexes à la déclaration de l’impôt professionnel sur les rémunérations afférente au dernier mois de l’année est sanctionné par une amende de :\n- 1.000.000,00 Francs congolais pour l’état récapitulatif de tous les éléments imposables de l’exercice ;\n- 500.000,00 Francs congolais pour le relevé nominatif des fiches individuelles ;\n- 25.000,00 Francs congolais pour chaque fiche individuelle.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013 et par la L.F. n° 19/005 du 31 décembre 2019"
 },
 {
  "id": "L004.93bis",
  "loi": "Loi n° 004/2003",
  "art": "93 bis",
  "theme": "Amendes – déclaration tardive",
  "doc": "CI2023",
  "page": 467,
  "nature": "extrait",
  "texte": "Le défaut de souscription de déclaration dans le délai est sanctionné par une amende de :\n- 200.000,00 Francs congolais pour les déclarations d’un contribuable exonéré ou réalisant les opérations exonérées et pour les déclarations avec mention « Néant » ;\n- 1.500.000,00 Francs congolais pour la déclaration créditrice de l’impôt sur les bénéfices et profits, en cas de régularisation après mise en demeure de déclarer ;\n- 500.000,00 Francs congolais par jour de retard pour la déclaration comportant une documentation allégée sur le prix de transfert.",
  "modifie": "créé par la L.F. n° 19/005 du 31 décembre 2019"
 },
 {
  "id": "L004.94",
  "loi": "Loi n° 004/2003",
  "art": "94",
  "theme": "Amendes",
  "doc": "CI2023",
  "page": 468,
  "nature": "extrait",
  "texte": "L’absence d’une déclaration ne servant pas au calcul de l’impôt est sanctionnée par une amende de 500.000,00 Francs congolais pour les personnes morales et de 250.000,00 Francs congolais pour les personnes physiques. Il faut entendre notamment par déclaration ne servant pas au calcul de l’impôt :\n- le relevé trimestriel des sommes versées aux tiers ;\n- la déclaration prévue à l’article 2 de la présente Loi.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013 et par la L.F. n° 22/071 du 28 décembre 2022"
 },
 {
  "id": "L004.97",
  "loi": "Loi n° 004/2003",
  "art": "97",
  "theme": "Faux renseignements",
  "doc": "CI2023",
  "page": 469,
  "nature": "extrait",
  "texte": "Dans les conditions prévues à l’article 92 ci-dessus, la communication de faux renseignements est sanctionnée par une amende de 1.500.000,00 Francs congolais pour les personnes morales et de 250.000,00 Francs congolais pour les personnes physiques. La communication de renseignements incomplets est sanctionnée par une amende de 750.000,00 Francs congolais pour les personnes morales et de 125.000,00 Francs congolais pour les personnes physiques.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.97bis",
  "loi": "Loi n° 004/2003",
  "art": "97 bis",
  "theme": "Amendes – mentions des factures",
  "doc": "CI2023",
  "page": 469,
  "nature": "extrait",
  "texte": "Toute omission d’une mention obligatoire constatée dans une facture ou un document en tenant lieu entraîne l’application d’une amende de\n750.000,00 Francs congolais pour les personnes morales et de 250.000,00 Francs congolais pour les personnes physiques, par omission.",
  "modifie": "créé par l’O.-L. n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.97ter",
  "loi": "Loi n° 004/2003",
  "art": "97 ter",
  "theme": "Opposition au contrôle",
  "doc": "CI2023",
  "page": 469,
  "nature": "extrait",
  "texte": "L’opposition au droit d’enquête ou au contrôle inopiné est sanctionnée par une amende de 1.000.000,00 de Francs congolais. En cas de récidive, cette amende est doublée.",
  "modifie": "créé par l’O.-L. n° 13/005 du 23 février 2013"
 },
 {
  "id": "L004.104",
  "loi": "Loi n° 004/2003",
  "art": "104",
  "theme": "Réclamation – délai",
  "doc": "CI2023",
  "page": 473,
  "nature": "extrait",
  "texte": "Les redevables ainsi que leurs mandataires qui justifient d’un mandat général ou spécial en vertu duquel ils agissent, doivent, avant toute saisine du juge, se pourvoir par écrit en réclamation contre le montant de leur imposition auprès du Directeur ou du Chef de Centre compétent, selon le cas, sans justifier du paiement de l’impôt. Sont assimilées au redevable pour l’application des dispositions de l’alinéa précédent, les personnes à charge desquelles l’impôt a été retenu à la source. Pour être recevable, la réclamation doit être motivée. Sous peine de déchéance, la réclamation doit être introduite dans les trois (3) mois à partir de la date de la déclaration ou de la réception de l’Avis de mise en recouvrement. Il est délivré reçu de sa réclamation au redevable.",
  "modifie": "modifié par la L. n° 06/003 du 27 février 2006, par la L.F. n° 15/021 du 31 décembre 2015 et par la L.F. n° 20/020 du 28 décembre 2020"
 },
 {
  "id": "L004.105",
  "loi": "Loi n° 004/2003",
  "art": "105",
  "theme": "Décision sur réclamation",
  "doc": "CI2023",
  "page": 473,
  "nature": "extrait",
  "texte": "La décision de l’Administration des Impôts doit être notifiée dans les trois (3) mois qui suivent la date de réception de la réclamation. L’absence de décision dans le délai est considérée comme une décision de rejet de la réclamation. Aussi longtemps qu’une décision n’est pas intervenue, le redevable peut compléter sa réclamation initiale par des moyens nouveaux libellés par écrit. Même après l’expiration des délais de réclamation, le fonctionnaire compétent accorde d’office le dégrèvement des surimpositions résultant d’erreurs matérielles ou de doubles emplois. L’erreur matérielle est une erreur grossière consistant en une erreur de plume, de calcul ou dans l’établissement de l’Avis de mise en recouvrement. Il faut entendre par :\n•   erreur de plume, une reproduction d’éléments non conformes aux bases d’imposition reprises dans l’Avis de redressement, de régularisation ou de taxation d’office. Il en est ainsi notamment de la base erronée ou de l’inversion des chiffres ;\n•   erreur de calcul, le cas où la base et le taux de l’impôt sont exacts, mais que le résultat de l’opération est erroné ;\n•   erreur dans l’établissement de l’Avis de mise en recouvrement, le cas où les éléments d’identification, la base imposable ou le taux portés dans l’Avis de mise en recouvrement sont erronés par rapport à l’Avis de redressement, de régularisation ou de taxation d’office. Il y a double emploi lorsque, pour le même impôt, sur la même base et au nom du même contribuable, deux cotisations ont été établies à des articles différents de l’Avis de mise en recouvrement. Toutefois, si l’impôt est déjà payé, le surplus n’est inscrit au crédit du compte courant fiscal du redevable que si la surimposition est constatée ou signalée dans un délai de trois ans à compter de la prise en recettes.",
  "modifie": "modifié par l’O.-L. n° 13/005 du 23 février 2013, par la L.F. n° 15/021 du 31 décembre 2015 et par la L.F. n° 20/020 du 28 décembre 2020"
 },
 {
  "id": "L004.110",
  "loi": "Loi n° 004/2003",
  "art": "110",
  "theme": "Sursis de recouvrement",
  "doc": "CI2023",
  "page": 477,
  "nature": "extrait",
  "texte": "Sauf en cas d’erreur matérielle ou de double emploi, l’introduction d’une réclamation, d’un recours en appel ou d’un pourvoi en cassation ne suspend pas l’exigibilité de l’impôt et autres droits dus ainsi que des pénalités et frais y afférents. Toutefois, lorsque la réclamation porte sur un supplément d’impôt, le contribuable peut, à sa demande, bénéficier d’un sursis de recouvrement de l’impôt litigieux et des pénalités y afférentes. Dans ce cas, il est tenu de verser un montant égal au dixième du supplément d’impôt contesté. Sans préjudice de l’article 109 bis ci-dessus, le sursis de recouvrement ne s’applique pas aux cas de taxation d’office. En cas de silence de l’Administration valant rejet tacite de la réclamation du contribuable, le sursis dont bénéficie le contribuable subsiste au cours de la phase juridictionnelle. Le sursis dont bénéficie le contribuable ne dispense pas l’Administration des Impôts d’appliquer les pénalités de recouvrement prévues par la Loi, en cas de rejet de la réclamation. Les dispositions de l’alinéa précédent ne s’appliquent pas au cas de rejet tacite de la réclamation.",
  "modifie": "modifié par la L.F. n° 14/027 du 31 décembre 2014, par la L.F. n° 15/021 du 31 décembre 2015, par la L.F. n° 17/014 du 24 décembre 2017 et par la L.F. n° 20/020 du 28 décembre 2020"
 },
 {
  "id": "L004.110bis",
  "loi": "Loi n° 004/2003",
  "art": "110 bis",
  "theme": "Computation des délais",
  "doc": "CI2023",
  "page": 478,
  "nature": "extrait",
  "texte": "Lorsque la législation fiscale exprime en termes de jours ou de mois, le délai dans lequel doit être établi ou transmis un acte de l’Administration des Impôts ou une réaction, une communication ou une réclamation du contribuable, la date à partir de laquelle ce délai prend cours est le premier jour ouvrable qui suit celui de l’accusé de réception. Si le dernier jour du délai prescrit par la législation fiscale pour l’exécution d’une obligation ou l’exercice d’un droit est un jour non ouvrable, la date de l’exécution d’une obligation ou l’exercice d’un droit est reportée au premier jour ouvrable qui suit. Par dérogation aux dispositions de l’alinéa précédent, l’Administration des Impôts peut, en matière de déclaration et de paiement des impôts, fixer l’échéance déclarative et de paiement au jour ouvrable précédant la date de l’échéance légale.",
  "modifie": "créé par la L.F. n° 21/029 du 31 décembre 2021"
 },
 {
  "id": "TVA.60",
  "loi": "O.-L. n° 10/001 (TVA)",
  "art": "60",
  "theme": "Déclaration mensuelle de TVA",
  "doc": "CI2023",
  "page": 241,
  "nature": "extrait",
  "texte": "Tout redevable de la taxe sur la valeur ajoutée est tenu de souscrire chaque mois, au plus tard le quinze du mois qui suit celui de la réalisation des opérations, une déclaration conforme au modèle prescrit par l’Administration. La déclaration doit être souscrite en double exemplaire et accompagnée du paiement de la taxe sur la valeur ajoutée. La déclaration doit être souscrite même si aucune opération imposable n’a été réalisée au cours du mois concerné. Elle doit, dans ce cas, être revêtue de la mention « Néant »."
 },
 {
  "id": "L23052.12",
  "loi": "Loi n° 23/052",
  "art": "12",
  "theme": "Déclaration IS",
  "doc": "LOI23052",
  "page": 4,
  "nature": "résumé",
  "texte": "Les sociétés et autres personnes morales soumises à l’IS souscrivent chaque année une déclaration de leurs revenus au plus tard le 30 avril de l’année qui suit celle de la réalisation des revenus."
 },
 {
  "id": "L23052.13",
  "loi": "Loi n° 23/052",
  "art": "13",
  "theme": "Pièces jointes à la déclaration IS",
  "doc": "LOI23052",
  "page": 4,
  "nature": "résumé",
  "texte": "Pour les entreprises au système normal : bilan, compte de résultat, tableau des flux de trésorerie, tableau de variation des capitaux propres et notes annexes (Acte uniforme révisé du 26/01/2017), plus toutes pièces jugées nécessaires. Déclaration contresignée par le conseil ou le comptable. Joindre un relevé récapitulatif des ventes réelles de l’année à des « commerçants » ou « fabricants ». Établissements de crédit, de micro-finance, assurances, organismes de sécurité sociale et entités à but non lucratif : états financiers conformes à leurs règles comptables."
 },
 {
  "id": "L23052.17",
  "loi": "Loi n° 23/052",
  "art": "17",
  "theme": "Déclaration IRPP",
  "doc": "LOI23052",
  "page": 5,
  "nature": "résumé",
  "texte": "Les personnes physiques soumises à l’IRPP déclarent leurs revenus chaque année au plus tard le 30 avril de l’année suivante, au service du lieu de leur résidence. Dispense pour les seuls revenus salariaux si l’impôt a été retenu à la source."
 },
 {
  "id": "L23052.18",
  "loi": "Loi n° 23/052",
  "art": "18",
  "theme": "Retenue IRPP sur salaires",
  "doc": "LOI23052",
  "page": 5,
  "nature": "résumé",
  "texte": "Les retenues IRPP sur revenus salariaux sont versées au plus tard le 15 du mois qui suit le versement ou la mise à disposition, avec une déclaration au service gestionnaire de l’employeur, même « Néant » si rien n’est versé."
 },
 {
  "id": "L23052.18bis",
  "loi": "Loi n° 23/052",
  "art": "18 bis",
  "theme": "Retenue IRPP sur RCM",
  "doc": "LOI23052",
  "page": 7,
  "nature": "résumé",
  "texte": "Les retenues IRPP sur revenus des capitaux mobiliers sont versées au plus tard le 15 du mois qui suit le versement ou la mise à disposition, avec une déclaration."
 },
 {
  "id": "L23052.18ter",
  "loi": "Loi n° 23/052",
  "art": "18 ter",
  "theme": "Retenue IRPP sur plus-values",
  "doc": "LOI23052",
  "page": 7,
  "nature": "résumé",
  "texte": "Les retenues sur plus-values réalisées par des personnes physiques sont versées par le débiteur dans les quinze jours qui suivent le mois de leur réalisation, avec une déclaration."
 },
 {
  "id": "L23052.19",
  "loi": "Loi n° 23/052",
  "art": "19",
  "theme": "Prélèvement exceptionnel expatriés",
  "doc": "LOI23052",
  "page": 5,
  "nature": "résumé",
  "texte": "Versement mensuel dans les quinze jours qui suivent le mois de versement des rémunérations au personnel expatrié, avec une déclaration (mention « Néant » si rien n’est versé)."
 },
 {
  "id": "L23052.22bis",
  "loi": "Loi n° 23/052",
  "art": "22 bis",
  "theme": "Prélèvement prestataires non-résidents",
  "doc": "LOI23052",
  "page": 5,
  "nature": "résumé",
  "texte": "Déclaration, accompagnée du paiement, au plus tard le 15 du mois qui suit celui du paiement des factures, auprès du service gestionnaire du bénéficiaire des services."
 },
 {
  "id": "L23052.23",
  "loi": "Loi n° 23/052",
  "art": "23",
  "theme": "Facturation",
  "doc": "LOI23052",
  "page": 5,
  "nature": "résumé",
  "texte": "Les redevables de l’IS et de la TVA, et le cas échéant de l’IRPP, délivrent une facture (ou document en tenant lieu) pour chaque transaction ; mentions fixées par voie réglementaire."
 },
 {
  "id": "L23052.24ter",
  "loi": "Loi n° 23/052",
  "art": "24 ter",
  "theme": "Documentation allégée prix de transfert",
  "doc": "LOI23052",
  "page": 5,
  "nature": "résumé",
  "texte": "Les sociétés visées à l’article 24 bis souscrivent, dans les deux mois qui suivent l’échéance de la déclaration IS, une déclaration comportant une documentation allégée sur les prix de transfert (informations sur le groupe et sur l’entreprise)."
 },
 {
  "id": "L23052.28bis",
  "loi": "Loi n° 23/052",
  "art": "28 bis",
  "theme": "Vérification de situation fiscale personnelle d’ensemble",
  "doc": "LOI23052",
  "page": 7,
  "nature": "résumé",
  "texte": "Tout contribuable IRPP peut faire l’objet d’une vérification de sa situation fiscale personnelle d’ensemble (cohérence revenus déclarés / patrimoine, trésorerie, train de vie)."
 },
 {
  "id": "L23052.57",
  "loi": "Loi n° 23/052",
  "art": "57",
  "theme": "Paiement",
  "doc": "LOI23052",
  "page": 6,
  "nature": "résumé",
  "texte": "Les impôts établis dans les déclarations sont payés au dépôt. IS et IRPP (BIC, BNC, agricole) au régime réel : acomptes provisionnels. IRPP des petites entreprises : deux quotités. Retenue sur revenus locatifs reversée dans les dix jours du mois qui suit le paiement du loyer."
 },
 {
  "id": "L23052.57bis",
  "loi": "Loi n° 23/052",
  "art": "57 bis",
  "theme": "Acomptes provisionnels",
  "doc": "LOI23052",
  "page": 7,
  "nature": "résumé",
  "texte": "Base : impôt déclaré de l’exercice précédent augmenté des suppléments établis par l’Administration ou, sans déclaration, impôt reconstitué d’office (contesté ou non). 30 %, 30 % et 20 % de cette base, versés avant le 1er août, avant le 1er octobre et avant le 1er décembre de l’année de réalisation des revenus. Déduits de l’impôt dû ; le solde est payé au dépôt de la déclaration."
 },
 {
  "id": "L23052.57ter",
  "loi": "Loi n° 23/052",
  "art": "57 ter",
  "theme": "Excédent d’acomptes",
  "doc": "LOI23052",
  "page": 7,
  "nature": "résumé",
  "texte": "Si les acomptes dépassent l’impôt dû, le crédit peut, à la demande du contribuable, servir au paiement d’autres impôts ; il ne peut être cédé."
 },
 {
  "id": "L23052.57quater",
  "loi": "Loi n° 23/052",
  "art": "57 quater",
  "theme": "Quotités IRPP petites entreprises",
  "doc": "LOI23052",
  "page": 7,
  "nature": "résumé",
  "texte": "60 % de l’impôt dû payés à la souscription de la déclaration auto-liquidative au plus tard le 31 janvier de l’année suivante ; 40 % au plus tard le 30 avril (le Journal officiel imprime « 1ère quotité » pour les deux alinéas)."
 },
 {
  "id": "L23052.6",
  "loi": "Loi n° 23/052",
  "art": "6",
  "theme": "Entrée en vigueur (Loi 23/052)",
  "doc": "LOI23052",
  "page": 8,
  "nature": "résumé",
  "texte": "Entrée en vigueur après vingt-quatre mois à compter du 31 décembre de l’année de promulgation (promulguée le 30/11/2023), soit le 1er janvier 2026."
 },
 {
  "id": "L23053.3",
  "loi": "Loi n° 23/053",
  "art": "3",
  "theme": "Personnes imposables à l’IS",
  "doc": "LOI23053",
  "page": 12,
  "nature": "résumé",
  "texte": "Sociétés et autres personnes morales imposables en raison de leur forme, de leur activité ou sur option (option dans les 3 mois, irrévocable : art. 4)."
 },
 {
  "id": "L23053.9",
  "loi": "Loi n° 23/053",
  "art": "9",
  "theme": "Bénéfice imposable",
  "doc": "LOI23053",
  "page": 14,
  "nature": "résumé",
  "texte": "Bénéfice net d’après le résultat de l’ensemble des activités de la période, y compris les cessions d’éléments d’actif ; déterminé par l’excédent des produits sur les charges selon la réglementation comptable, sous réserve des dispositions fiscales contraires."
 },
 {
  "id": "L23053.12",
  "loi": "Loi n° 23/053",
  "art": "12",
  "theme": "Exercice fiscal",
  "doc": "LOI23053",
  "page": 15,
  "nature": "résumé",
  "texte": "L’exercice fiscal correspond à l’année civile ; l’impôt est établi sur les bénéfices réalisés l’année précédente."
 },
 {
  "id": "L23053.20",
  "loi": "Loi n° 23/053",
  "art": "20",
  "theme": "Conditions de déduction des charges",
  "doc": "LOI23053",
  "page": 17,
  "nature": "résumé",
  "texte": "Frais et charges déductibles s’ils sont : 1) exposés dans l’intérêt direct de l’entreprise ou rattachés à sa gestion normale ; 2) effectifs et appuyés de pièces justificatives probantes ; 3) traduits par une diminution de l’actif net ; 4) compris dans les charges de l’exercice d’engagement. Pour les sommes soumises à prélèvement ou retenue à la source, la société prouve la déclaration et le paiement de la retenue."
 },
 {
  "id": "L23053.21",
  "loi": "Loi n° 23/053",
  "art": "21",
  "theme": "Salaires",
  "doc": "LOI23053",
  "page": 17,
  "nature": "résumé",
  "texte": "Les rémunérations du personnel sont déductibles dans la mesure où elles ont été soumises à l’IRPP."
 },
 {
  "id": "L23053.24",
  "loi": "Loi n° 23/053",
  "art": "24",
  "theme": "Rémunérations déclarées",
  "doc": "LOI23053",
  "page": 18,
  "nature": "résumé",
  "texte": "Seuls les salaires et honoraires régulièrement déclarés sont déductibles."
 },
 {
  "id": "L23053.26",
  "loi": "Loi n° 23/053",
  "art": "26",
  "theme": "Commissions et courtages",
  "doc": "LOI23053",
  "page": 18,
  "nature": "résumé",
  "texte": "Déductibles si l’identité du bénéficiaire est communiquée ; à défaut, réintégrées."
 },
 {
  "id": "L23053.28",
  "loi": "Loi n° 23/053",
  "art": "28",
  "theme": "Amortissement linéaire",
  "doc": "LOI23053",
  "page": 19,
  "nature": "résumé",
  "texte": "Amortissement linéaire ; prorata temporis à partir du premier jour du mois de mise en service (art. 28 à 30)."
 },
 {
  "id": "L23053.31",
  "loi": "Loi n° 23/053",
  "art": "31",
  "theme": "Amortissement dégressif",
  "doc": "LOI23053",
  "page": 20,
  "nature": "résumé",
  "texte": "Coefficients : 1,5 (durée 3-4 ans), 2 (5-6 ans), 2,5 (> 6 ans). Exclus : biens dont la durée est < 4 ans ou > 20 ans et immobilisations incorporelles. Passage au linéaire lorsque l’annuité dégressive devient inférieure (art. 31 à 35)."
 },
 {
  "id": "L23053.36",
  "loi": "Loi n° 23/053",
  "art": "36",
  "theme": "Amortissement exceptionnel",
  "doc": "LOI23053",
  "page": 21,
  "nature": "résumé",
  "texte": "Entreprises exportant au moins 20 % de leur CA HT : amortissement de 60 % la première année (art. 36 à 38)."
 },
 {
  "id": "L23053.40",
  "loi": "Loi n° 23/053",
  "art": "40",
  "theme": "Intérêts des comptes courants d’associés",
  "doc": "LOI23053",
  "page": 21,
  "nature": "résumé",
  "texte": "Déductibles au taux de la BCC majoré de 2 points, sous réserve d’une convention de prêt écrite et enregistrée et d’un capital entièrement libéré ; pour les associés dirigeants, sommes limitées au capital libéré (art. 39-40)."
 },
 {
  "id": "L23053.42",
  "loi": "Loi n° 23/053",
  "art": "42",
  "theme": "Intérêts versés aux entreprises liées",
  "doc": "LOI23053",
  "page": 22,
  "nature": "résumé",
  "texte": "Déductibles si le principal est remboursé dans les 5 ans, au taux n’excédant pas le taux moyen du pays du prêteur, et dans la limite de 15 % du résultat retraité."
 },
 {
  "id": "L23053.43",
  "loi": "Loi n° 23/053",
  "art": "43",
  "theme": "Redevances aux entreprises liées",
  "doc": "LOI23053",
  "page": 22,
  "nature": "résumé",
  "texte": "Déductibles dans la limite de 3,5 % du CA HT."
 },
 {
  "id": "L23053.44",
  "loi": "Loi n° 23/053",
  "art": "44",
  "theme": "Libéralités et dons",
  "doc": "LOI23053",
  "page": 22,
  "nature": "résumé",
  "texte": "Déductibles dans la limite de 0,5 % du CA, avec un relevé joint à la déclaration et sous réserve d’un résultat bénéficiaire."
 },
 {
  "id": "L23053.45",
  "loi": "Loi n° 23/053",
  "art": "45",
  "theme": "Impôts et taxes",
  "doc": "LOI23053",
  "page": 22,
  "nature": "résumé",
  "texte": "Déductibles sauf IS et minimum, à condition d’être payés dans les délais et de ne pas résulter d’une taxation d’office."
 },
 {
  "id": "L23053.49",
  "loi": "Loi n° 23/053",
  "art": "49",
  "theme": "Autres charges déductibles",
  "doc": "LOI23053",
  "page": 23,
  "nature": "résumé",
  "texte": "Cadeaux et objets publicitaires ≤ 2 ‰ du CA HT (factures) ; frais de représentation à 60 % ; frais de communication à 50 % (internet professionnel 100 %) ; R&D amortie à 25 % l’an sur 4 exercices ; pertes de change réalisées ; formation professionnelle."
 },
 {
  "id": "L23053.50",
  "loi": "Loi n° 23/053",
  "art": "50",
  "theme": "Charges non déductibles",
  "doc": "LOI23053",
  "page": 24,
  "nature": "résumé",
  "texte": "Liste des charges non déductibles ; provisions non déductibles sauf secteurs minier, établissements de crédit et assurances."
 },
 {
  "id": "L23053.51",
  "loi": "Loi n° 23/053",
  "art": "51",
  "theme": "Report déficitaire",
  "doc": "LOI23053",
  "page": 24,
  "nature": "résumé",
  "texte": "Les pertes sont reportées sur les exercices suivants jusqu’au troisième exercice qui suit l’exercice déficitaire (aucun plafond en pourcentage). Les amortissements réputés différés sont des déficits ordinaires. Pas de déduction pour un exercice non déclaré après mise en demeure. Pertes d’entreprises hors RDC non déductibles."
 },
 {
  "id": "L23053.53",
  "loi": "Loi n° 23/053",
  "art": "53",
  "theme": "Entreprises liées",
  "doc": "LOI23053",
  "page": 25,
  "nature": "résumé",
  "texte": "Les bénéfices indirectement transférés à des entreprises situées hors RDC qui contrôlent l’entreprise ou en dépendent sont réintégrés, par comparaison avec ceux réalisés en l’absence de lien (pleine concurrence) ; définition des entités liées."
 },
 {
  "id": "L23053.56",
  "loi": "Loi n° 23/053",
  "art": "56",
  "theme": "Taux de l’IS",
  "doc": "LOI23053",
  "page": 26,
  "nature": "résumé",
  "texte": "Le taux de l’IS est fixé à 30 % du bénéfice net imposable."
 },
 {
  "id": "L23053.57",
  "loi": "Loi n° 23/053",
  "art": "57",
  "theme": "Minimum d’IS",
  "doc": "LOI23053",
  "page": 26,
  "nature": "résumé",
  "texte": "L’IS ne peut être inférieur à 1 % du chiffre d’affaires déclaré."
 },
 {
  "id": "L23053.58",
  "loi": "Loi n° 23/053",
  "art": "58",
  "theme": "Catégories de revenus IRPP",
  "doc": "LOI23053",
  "page": 26,
  "nature": "résumé",
  "texte": "Revenus salariaux et assimilés, revenus des capitaux mobiliers, plus-values, BIC, BNC, bénéfices agricoles."
 },
 {
  "id": "L23053.69",
  "loi": "Loi n° 23/053",
  "art": "69",
  "theme": "Immunités (salaires)",
  "doc": "LOI23053",
  "page": 29,
  "nature": "résumé",
  "texte": "Logement exonéré jusqu’à 30 % de la rémunération ; transport au tarif local (6 courses de taxi pour les cadres, 6 courses de bus pour les autres) ; soins de santé justifiés."
 },
 {
  "id": "L23053.70",
  "loi": "Loi n° 23/053",
  "art": "70",
  "theme": "Base nette salariale",
  "doc": "LOI23053",
  "page": 29,
  "nature": "résumé",
  "texte": "Revenu net = brut imposable diminué des cotisations sociales obligatoires déductibles ; forfaits pour personnel domestique et salariés des micro-entreprises par arrêté (art. 70-71)."
 },
 {
  "id": "L23053.76",
  "loi": "Loi n° 23/053",
  "art": "76",
  "theme": "Régime mère-fille",
  "doc": "LOI23053",
  "page": 31,
  "nature": "résumé",
  "texte": "Participation d’au moins 25 % détenue depuis 2 ans."
 },
 {
  "id": "L23053.84",
  "loi": "Loi n° 23/053",
  "art": "84",
  "theme": "Plus-values",
  "doc": "LOI23053",
  "page": 33,
  "nature": "résumé",
  "texte": "Frais d’acquisition forfaitaires 10 %, travaux 15 % ; à défaut de justificatif, détermination à 75 % (art. 82 à 84)."
 },
 {
  "id": "L23053.101",
  "loi": "Loi n° 23/053",
  "art": "101",
  "theme": "Report des pertes BNC",
  "doc": "LOI23053",
  "page": 37,
  "nature": "résumé",
  "texte": "Report sur 3 exercices."
 },
 {
  "id": "L23053.107",
  "loi": "Loi n° 23/053",
  "art": "107",
  "theme": "Micro-entreprise",
  "doc": "LOI23053",
  "page": 38,
  "nature": "résumé",
  "texte": "CA annuel HT ≤ 25 000 000 FC."
 },
 {
  "id": "L23053.109",
  "loi": "Loi n° 23/053",
  "art": "109",
  "theme": "Petite entreprise",
  "doc": "LOI23053",
  "page": 38,
  "nature": "résumé",
  "texte": "CA annuel HT de 25 000 001 à 300 000 000 FC (vérifié sur l’image du Journal officiel)."
 },
 {
  "id": "L23053.110",
  "loi": "Loi n° 23/053",
  "art": "110",
  "theme": "Option pour le réel",
  "doc": "LOI23053",
  "page": 38,
  "nature": "résumé",
  "texte": "Option des petites entreprises pour le régime réel avant le 1er février, valable 3 ans (art. 110-111)."
 },
 {
  "id": "L23053.112",
  "loi": "Loi n° 23/053",
  "art": "112",
  "theme": "Régime réel",
  "doc": "LOI23053",
  "page": 38,
  "nature": "résumé",
  "texte": "CA supérieur à 300 000 000 FC."
 },
 {
  "id": "L23053.113",
  "loi": "Loi n° 23/053",
  "art": "113",
  "theme": "Changement de régime",
  "doc": "LOI23053",
  "page": 38,
  "nature": "résumé",
  "texte": "Passage au régime inférieur seulement après 2 années consécutives sous le seuil."
 },
 {
  "id": "L23053.117",
  "loi": "Loi n° 23/053",
  "art": "117",
  "theme": "Rémunérations occultes",
  "doc": "LOI23053",
  "page": 39,
  "nature": "résumé",
  "texte": "Taxées au taux de la tranche la plus élevée."
 },
 {
  "id": "L23053.118",
  "loi": "Loi n° 23/053",
  "art": "118",
  "theme": "Barème IRPP",
  "doc": "LOI23053",
  "page": 39,
  "nature": "résumé",
  "texte": "3 % de 0 à 1 944 000 FC ; 15 % de 1 944 001 à 21 600 000 ; 30 % de 21 600 001 à 43 200 000 ; 40 % au-delà. Revenu arrondi au millier inférieur. L’impôt ne peut dépasser 30 % du revenu imposable (montants vérifiés sur l’image)."
 },
 {
  "id": "L23053.119",
  "loi": "Loi n° 23/053",
  "art": "119",
  "theme": "Retenue mensuelle",
  "doc": "LOI23053",
  "page": 40,
  "nature": "résumé",
  "texte": "L’IRPP sur salaires est retenu mensuellement par l’employeur sur le revenu net imposable (art. 70-71)."
 },
 {
  "id": "L23053.120",
  "loi": "Loi n° 23/053",
  "art": "120",
  "theme": "Retenue RCM et plus-values",
  "doc": "LOI23053",
  "page": 40,
  "nature": "résumé",
  "texte": "Retenue à la source de 20 %."
 },
 {
  "id": "L23053.121",
  "loi": "Loi n° 23/053",
  "art": "121",
  "theme": "Imputation des retenues",
  "doc": "LOI23053",
  "page": 40,
  "nature": "résumé",
  "texte": "Les retenues sont imputées sur l’impôt ; libératoires pour le personnel domestique et les salariés des micro-entreprises à revenu unique ; l’excédent sert au règlement d’autres obligations."
 },
 {
  "id": "L23053.122",
  "loi": "Loi n° 23/053",
  "art": "122",
  "theme": "Minimum IRPP",
  "doc": "LOI23053",
  "page": 40,
  "nature": "résumé",
  "texte": "L’IRPP ne peut être inférieur à 1 % du CA pour les revenus BIC, BNC et agricoles ; micro-entreprises non redevables."
 },
 {
  "id": "L23053.123",
  "loi": "Loi n° 23/053",
  "art": "123",
  "theme": "Réduction pour charges de famille",
  "doc": "LOI23053",
  "page": 40,
  "nature": "résumé",
  "texte": "2 % par membre de la famille à charge, maximum 9 ; aucune réduction sur l’impôt afférent à la partie du revenu qui excède la 3e tranche."
 },
 {
  "id": "L23053.124",
  "loi": "Loi n° 23/053",
  "art": "124",
  "theme": "Personnes à charge",
  "doc": "LOI23053",
  "page": 40,
  "nature": "résumé",
  "texte": "Définition des membres de famille à charge ; situation appréciée au 1er janvier (art. 124-125)."
 },
 {
  "id": "L23053.127",
  "loi": "Loi n° 23/053",
  "art": "127",
  "theme": "Forfait petites entreprises",
  "doc": "LOI23053",
  "page": 41,
  "nature": "résumé",
  "texte": "1 % du CA pour les activités de vente, 2 % pour les prestations de services, selon l’activité principale."
 },
 {
  "id": "L23053.128",
  "loi": "Loi n° 23/053",
  "art": "128",
  "theme": "Forfait micro-entreprises",
  "doc": "LOI23053",
  "page": 41,
  "nature": "résumé",
  "texte": "Montant fixé par arrêté."
 },
 {
  "id": "L23053.129",
  "loi": "Loi n° 23/053",
  "art": "129",
  "theme": "Réévaluation",
  "doc": "LOI23053",
  "page": 41,
  "nature": "résumé",
  "texte": "Réévaluation libre ou légale ; prélèvement libératoire de 20 % (libre) ou 5 % (légale) ; déclaration spéciale au 30 avril ; astreinte de 300 000 FC par jour (art. 129 à 138)."
 },
 {
  "id": "L23053.141",
  "loi": "Loi n° 23/053",
  "art": "141",
  "theme": "Comptabilité",
  "doc": "LOI23053",
  "page": 43,
  "nature": "résumé",
  "texte": "Comptabilité OHADA tenue en français et en francs congolais ; la déclaration mentionne le comptable (art. 139-141)."
 },
 {
  "id": "L23053.144",
  "loi": "Loi n° 23/053",
  "art": "144",
  "theme": "Prélèvement prestataires non-résidents",
  "doc": "LOI23053",
  "page": 43,
  "nature": "résumé",
  "texte": "14 % du montant brut des factures émises par des personnes non établies en RDC, retenu à la source par le bénéficiaire des services."
 },
 {
  "id": "L23053.148",
  "loi": "Loi n° 23/053",
  "art": "148",
  "theme": "Prélèvement exceptionnel expatriés",
  "doc": "LOI23053",
  "page": 43,
  "nature": "résumé",
  "texte": "25 % du montant brut des rémunérations."
 },
 {
  "id": "L23053.150",
  "loi": "Loi n° 23/053",
  "art": "150",
  "theme": "Arrondis",
  "doc": "LOI23053",
  "page": 44,
  "nature": "résumé",
  "texte": "Montant de l’IS, du minimum, de l’IRPP et des prélèvements : décimale arrondie à l’unité (≥ 5 vers le haut), puis tranche ≥ 50 FC portée à la centaine supérieure, tranche < 50 FC ramenée à la centaine inférieure."
 },
 {
  "id": "L23053.151",
  "loi": "Loi n° 23/053",
  "art": "151",
  "theme": "Procédures",
  "doc": "LOI23053",
  "page": 44,
  "nature": "résumé",
  "texte": "Les procédures de la Loi n° 004/2003 s’appliquent."
 },
 {
  "id": "L23053.152",
  "loi": "Loi n° 23/053",
  "art": "152",
  "theme": "Abrogations",
  "doc": "LOI23053",
  "page": 44,
  "nature": "résumé",
  "texte": "Abrogation notamment des titres II et IV de l’O.-L. 69/009, de l’O.-L. 69/007, de l’O.-L. 89/017 et de l’O.-L. 13/006."
 },
 {
  "id": "L23053.153",
  "loi": "Loi n° 23/053",
  "art": "153",
  "theme": "Entrée en vigueur (Loi 23/053)",
  "doc": "LOI23053",
  "page": 44,
  "nature": "résumé",
  "texte": "Entrée en vigueur après vingt-quatre mois à compter du 31 décembre de l’année de promulgation, soit le 1er janvier 2026."
 }
];

TEXTES.push(...TEXTES_OL69, ...TEXTES_2425, ...TEXTES_2026);
TEXTES.push(...TEXTES_MINIER);
TEXTES.push(...TEXTES_ANCIENS);
for (const t of TEXTES_23053) if (!TEXTES.some((x) => x.id === t.id)) TEXTES.push(t);
for (const t of TEXTES) if (REMPLACES_2026[t.id]) t.modifie = t.modifie ? `${t.modifie} ; ${REMPLACES_2026[t.id]}` : REMPLACES_2026[t.id];

let IDX = new Map(TEXTES.map((t) => [t.id, t]));
/** Reconstruit l'index après une modification de TEXTES (configuration de l'institution). */
export function reindexerTextes(): void { IDX = new Map(TEXTES.map((t) => [t.id, t])); }
export function texte(id: string): Texte | undefined { return IDX.get(id); }
export function citation(id: string): string {
  const t = IDX.get(id);
  return t ? `art. ${t.art} ${t.loi}` : id;
}
