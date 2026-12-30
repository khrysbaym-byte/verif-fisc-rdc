# VÉRIF-FISC RDC

Application d’aide au **contrôle et à la vérification fiscale** des agents de la DGI (RDC). Elle couvre :

- **à partir de l’exercice 2026** : IS et IRPP (Loi n° 23/053), avec les procédures modifiées par la Loi n° 23/052 ;
- **pour les exercices antérieurs** : IBP, IPR/IERE, IM, IBPPE (O.-L. 69/009) ;
- **pour toutes les années** : la TVA et les prélèvements (non-résidents, expatriés, revenus de capitaux mobiliers, plus-values).

Elle fonctionne :

- **en ligne**, dans un navigateur ;
- **installée sur le téléphone** (PWA, hors ligne) ;
- comme **application Android ou iOS** (Capacitor).

Les règles, les taux, les formules et les démarches proviennent des **documents fournis** et des **textes officiels lus** (voir « Sources officielles »). Chaque résultat affiche sa source, et chaque article cité s’ouvre sur son texte. Les contradictions entre sources ne sont pas tranchées en silence : elles sont listées dans **Guide › Écarts**.

> ⚠️ Les avis et rapports générés sont des **projets**. Ils doivent être relus et visés selon la voie hiérarchique avant toute notification.

## Nouveautés de la version 2

- **Connexion des agents DGI.** Chaque agent crée un profil (nom, post-nom, prénom, matricule, grade, fonction, service, brigade, chef de brigade) protégé par un code. Chaque profil a son coffre chiffré, et un agent ne voit pas les dossiers d’un autre. L’identification est **locale** : la DGI ne publie aucun accès pour les agents, donc l’application ne se connecte à aucun système de la DGI. Le profil signe les avis, les rapports et les feuilles de travail. Le coffre de la version 1 devient automatiquement un profil, sans perte de données.
- **Contribuable identifié par son NIF.** La fiche complète comprend le RCCM, l’identification nationale, le centre gestionnaire, le représentant, etc. Un lien mène à la recherche de NIF sur e-nif.dgirdc.cd ; il s’ouvre dans le navigateur et n’envoie aucune donnée automatiquement.
- **Onglet « Pièces et données ».**
  - Les pièces jointes aux déclarations (PDF, images, Excel…) sont chargées et **chiffrées** sur l’appareil, avec 15 Mo au maximum par fichier.
  - Chaque pièce est rattachée à l’exigence qu’elle satisfait.
  - L’onglet propose l’**export et l’import Excel** de la fiche contribuable et des données de déclaration, ainsi qu’un **modèle vierge** par déclaration à faire remplir.
  - À défaut de fichier, tout se saisit à la main.
- **Onglet « Contrôle guidé ».** Un menu déroulant propose l’impôt et la période, et l’application choisit **automatiquement le régime** selon la date (Loi 23/053 à partir du 01/01/2026).
  - Le parcours suit 5 temps : données requises (déclaration, comptabilité, constatations) ; pièces exigées ; **calcul étape par étape** (formule, valeurs, résultat, article) ; **manquements** motivés ; **verdict** (conforme, redressement contradictoire, taxation d’office ou dossier incomplet).
  - Un bouton crée les **chefs de redressement**, qui alimentent l’avis (pénalités et intérêts).
- **Onglet « Rapport ».** Le **rapport de vérification** (ou de contrôle sur pièces) est produit en PDF. Il comprend :
  - l’identification et le mandat ;
  - la conformité de la procédure ;
  - les pièces et les constatations motivées ;
  - les conséquences financières ;
  - la conclusion et les signatures ;
  - une **feuille de travail normalisée** par contrôle (NS 101, annexe II).
- **Calculateurs.** Le « Calcul guidé par impôt (étape par étape) » fonctionne hors dossier, sans enregistrement.
- **Guide.**
  - Un onglet « Textes officiels » regroupe 101 articles : extraits de la Loi 004/2003 tirés du Code des impôts 2023, résumés des Lois 23/052 et 23/053, avec le document et la page.
  - De nouvelles fiches « Réforme 2026 » ont été ajoutées.

## Sources officielles lues (version 2)

- **Journal officiel, numéro spécial du 29/12/2023** : Loi n° 23/052 (procédures fiscales) et Loi n° 23/053 (IS et IRPP). Le PDF est publié sur dgi.gouv.cd. Les deux lois entrent en vigueur le 01/01/2026 (art. 6 de la Loi 23/052, art. 153 de la Loi 23/053).
- **Code des impôts 2023**, édition DGI à jour au 10/07/2023 : Loi n° 004/2003 et O.-L. n° 10/001 (TVA).
- **Documents DGI** : dépliant « Impôt sur les sociétés » ; communiqués sur les acomptes IS/IRPP 2026.

## Sécurité et confidentialité

- **Aucune donnée de dossier ne quitte l’appareil.** Il n’y a pas de traqueur, et aucun script n’est chargé depuis Internet. Les examens en direct utilisent Internet : noms, réponses et notes passent chiffrés par deux relais publics (voir « Examens en direct »). La plateforme d’entraînement PHP est facultative.
- Les dossiers et les pièces sont chiffrés en **AES-256-GCM** dans IndexedDB. Chaque agent a sa propre clé, dérivée de son code par **PBKDF2-SHA256** (600 000 itérations ; 310 000 pour les codes créés avant la version 10.7.2), et le code n’est jamais enregistré.
- L’application se verrouille automatiquement après une période d’inactivité (réglable) ou après un passage prolongé en arrière-plan. Un délai croissant s’applique après chaque code erroné.
- **Sauvegarde `.vfisc`** : fichier chiffré par un mot de passe distinct, qui sert à changer d’appareil. **Sans sauvegarde, un code oublié rend les données irrécupérables.**
- Une politique de sécurité du contenu (CSP) stricte est intégrée à la version installable.
- Sur Android, la sauvegarde automatique du système est désactivée (`allowBackup=false`).
- Aucun numéro de compte bancaire n’est préenregistré : les comptes de paiement se saisissent à la main.

## Contenu

| Partie | Ce qu’elle fait |
|---|---|
| Dossiers | **Contribuable** : NIF et identification, champs 1 à 24 de l’annexe 1. **Pièces et données** : pièces chiffrées et Excel. **Contrôle guidé** : IS, IRPP, prélèvements et TVA en 2026 ; IBP, IPR, IM et IBPPE avant 2026. **Procédure** : délais, type de contrôle, taxation d’office. On y trouve aussi le contrôle sur pièces, la balance (Excel ou CSV), le programme sur place et les chefs de redressement. Le dossier produit l’**avis de redressement** ou l’**avis rectificatif** et le **rapport de vérification** en PDF. |
| Calculateurs | Le calcul guidé par impôt, et une trentaine de calculateurs spécialisés : reconstitution du chiffre d’affaires, rapprochements, IPR, IERE, IM, IBPPE, TVA, prorata, amortissements, pénalités, CAFG, ratios. |
| Guide | Textes officiels, fiches de procédure et Réforme 2026, objectifs de contrôle, doctrine de la DG, table des taux datés avec leurs sources, écarts, catalogue des documents. |
| Entraînement | Cas tirés des corrigés (séries A et D, annexe 1). |
| Paramètres | Profil de l’agent, taux modifiables (avec traçabilité), date d’entrée en vigueur de la Loi 23/053 (par défaut le 01/01/2026), code d’accès, sauvegarde et restauration, effacement des données. |

## Écarts signalés (Guide › Écarts)

Restent ouverts :

1. **Majoration de recouvrement.** L’art. 91 de la Loi 004/2003 fixe **2 %** par mois, alors que les modèles d’avis fournis indiquent 4 %. L’application retient 2 %.
2. **Cotisation ouvrière CNSS (QPO)** : les cours disent 3,5 %, le décret n° 18/041 dit 5 % depuis le 01/01/2019. L’application applique 5 %.
3. **Seuil de la pression de 30 % sur l’IPR** : le cours imprime 6.945.000 FC, le calcul donne 6 494 400 FC. L’application utilise le calcul.
4. **Accises sur véhicules** : l’art. 8 de la LFR n° 26/032 fixe 15 %, 20 % et 15 %, mais l’annexe XVIII imprime 10 %. L’application ne calcule pas les accises.
5. **TVA à 8 % sur les eaux de table** : le tableau de la LFR imprime la position 25.01.00.10, alors que la LF et l’annexe XVIII donnent 2201.90.10. Il s’agit probablement d’une erreur d’impression.
6. **Deux articles 22 quater** de la Loi 004/2003 sont créés par la LF n° 25/060 (art. 23 et 39).
7. **Assistance technique aux non-résidents** : 14 % (art. 144) ou 20 % (art. 149 sexies, depuis le 07/08/2026). Les textes lus ne règlent pas l’articulation entre les deux.
8. **Textes non lus** : mesures de la LF n° 24/011 et de la LFR n° 25/044 maintenues, arrêtés d’application (contingentement du 1 %, intérêts d’accises, fichiers comptables), annexes de la LF n° 25/060.

Résolus par le texte officiel :
- délai de réclamation (3 mois), délai de décision (3 mois), sursis (1/10) ;
- entrée en vigueur des Lois 23/052 et 23/053 (01/01/2026) ;
- intérêts des art. 89 et 91 ;
- **échéances des acomptes** : 25 juillet, 25 septembre et 25 novembre depuis l’art. 31 de la LF n° 25/060. Un jour non ouvrable reporte l’échéance au premier jour ouvrable suivant (art. 110 bis).

## Textes 2026 intégrés (v5)

- **LF n° 25/060 du 29/12/2025**, en vigueur le 01/01/2026 (art. 88). Texte signé, copie certifiée conforme, lu sur l’image :
  - acomptes (art. 31) ;
  - TVA : taux réduits de 1 % et 5 %, taux zéro (art. 46), facture d’un fournisseur introuvable (art. 47), déclaration mensuelle (art. 48) ;
  - prélèvement de 20 % sur les RCM versés à des non-résidents (art. 39 à 44) ;
  - retenue non effectuée (art. 35) ;
  - amendes et astreinte (art. 33 et 34) ;
  - prix de transfert (art. 25 et 26) ;
  - correction spontanée, PV d’assemblée, déclaration annuelle des salaires, facture normalisée (art. 18 à 24).
- **LFR n° 26/032 du 07/08/2026**, en vigueur à sa promulgation (art. 51). Journal officiel n° spécial du 17/08/2026, lu en entier :
  - TVA : taux de 8 %, 5 % et 1 % et taux zéro (art. 13), base incluant les accises (art. 12) ;
  - « autres revenus passifs » des non-résidents à 20 % (art. 14 à 18) ;
  - RCM imposables (art. 19) ;
  - comptabilité informatisée (art. 11) ;
  - intérêts d’accises (art. 9).
- Dans l’application :
  - nouveau module de contrôle « Prélèvement sur RCM et autres revenus passifs versés à des non-résidents » ;
  - TVA calculée par taux (16 %, 8 %, 5 %, 1 %, 0 %), avec signalement d’un taux utilisé hors de sa période ;
  - fiches « Textes 2026 » dans le Guide.

## Documents intégrés en v6

- **Notions essentielles IS-IRPP (DGI, 8 p.)**, lues en entier : champ de l’IS et de l’IRPP, déclaration (formulaire signé et attestation bancaire), exemptions et exonérations, activités mixtes des petites entreprises (1 % ou 2 % du cumul des CA). Le document confirme les taux, le barème et les échéances d’acomptes déjà appliqués. Ajouts : fiches du Guide, pièces « justificatif d’exemption » et « fichiers comptables dématérialisés » dans le contrôle IS, liste des pièces TVA.
- **Loi IS/IRPP, version du Sénat (novembre 2023)** : comparée au texte du JO sur toutes les valeurs utilisées. Aucune différence relevée (Guide › Écarts résolus).
- **Rapport sur les dépenses fiscales 2024** (annexé à la LF n° 25/060) : seule la liste des régimes dérogatoires à justifier est reprise (fiche du Guide).

## Recherche et examens en direct (v8)

- **Recherche** : une question, un article, la bibliothèque de A à Z ou le Code des impôts (édition DGI 2023) page par page. L’application cite les textes avec leur source ; elle ne rédige pas de réponse et signale quand elle ne trouve rien.
- **Entraînement** : 1 min 30 par question, son à partir de 10 secondes, résultats à envoyer par mail (la messagerie s’ouvre avec le message prêt).
- **Examens en direct** : l’examinateur prépare ses questions, leur durée et leurs points, ouvre la salle, suit les participants et corrige. Les participants entrent avec un lien ou un code, sans compte.

Fonctionnement : les appareils échangent par deux relais MQTT publics (`broker.emqx.io` et `broker.hivemq.com`). Tout est chiffré avant l’envoi, et les bonnes réponses ne sont pas envoyées avec le sujet.

Limites :
- ces relais sont gratuits et sans garantie de service : ils conviennent aux examens blancs, pas à un examen officiel ;
- l’examinateur garde l’application ouverte pour le suivi et la correction ;
- une sortie d’écran est signalée, mais rien n’empêche l’usage d’un second appareil ;
- tant que `ADMINS_EXAMENS` (`src/features/examen/identite.ts`) est vide, les examinateurs sont affichés « non vérifiés ».

## Développement

```bash
npm install
npm run dev            # serveur local
npm test               # 104 tests (cas chiffrés des documents et des textes)
npm run build          # version web/PWA → dist/
npm run build:artifact # variante pour l’aperçu claude.ai → dist-artifact/
npm run build:native   # variante application Android/iOS → dist-native/ + synchronisation Capacitor
```

## Mise en ligne (web et PWA)

Copier le contenu de `dist/` sur n’importe quel hébergement statique **en HTTPS** : serveur de l’administration, Netlify, GitHub Pages, etc. Le HTTPS est indispensable au chiffrement (WebCrypto) et au mode hors ligne.

Pour installer la PWA sur un téléphone :
- **Android (Chrome)** : menu ⋮, puis « Installer l’application ».
- **iPhone (Safari)** : Partager, puis « Sur l’écran d’accueil ».

**Publication automatique sur GitHub Pages.** Le workflow `.github/workflows/pages.yml` construit `dist/` à chaque envoi sur `main` et le publie dans la branche `gh-pages`, servie à l'adresse https://khrysbaym-byte.github.io/verif-fisc-rdc/.

## Version PHP avec espace d’administration

```bash
npm run build:php       # dossier php/ : application (app/) + administration PHP (admin/)
```

Le dossier `php/` se copie dans XAMPP, WAMP ou chez un hébergeur. Son espace d’administration permet de modifier, **sans programmer**, les taux, le barème IRPP, les textes des articles et les pièces exigées. Chaque modification exige un motif et est inscrite au journal ; on peut restaurer une version précédente.

L’application lit ces modifications au démarrage (`app/config/config.json`) et les garde pour le mode hors ligne. Les dossiers des contribuables ne passent jamais par le serveur. Le mode d’emploi est dans `php/LISEZMOI-PHP.md`, et la carte du code pour les développeurs dans `DEVELOPPEUR.md`.

## Version ordinateur hors ligne (fichier unique)

```bash
npm run build:fichier   # produit VERIF-FISC-RDC.html (scripts et styles intégrés)
```

Ce fichier s'ouvre d'un double-clic dans Chrome ou Edge, sans serveur ni Internet. Sa politique de sécurité du contenu interdit toute connexion réseau. Les données sont chiffrées dans le stockage du navigateur, propre à l'emplacement du fichier. Voir `GUIDE-ESSAI.md` pour le scénario d'essai et la grille de retours.

## Applications Android et iOS (Capacitor 9)

Prérequis :
- **Node.js 24 ou plus récent**, exigé par l’outil Capacitor 9 ;
- pour Android : Android Studio (JDK 21) ;
- pour iOS : un Mac avec Xcode.

Remplacez d’abord l’identifiant provisoire `cd.veriffisc.app` dans `capacitor.config.json` par celui de votre organisation.

```bash
npm install
npm run build:native   # compile la version « application » (dist-native/) et la copie dans android/ et ios/
```

La version « application » diffère de la version web sur trois points :
- elle n’utilise pas de service worker (les fichiers sont déjà dans l’application) ;
- le PDF et la sauvegarde passent par la **feuille de partage** du téléphone (« Enregistrer dans Fichiers », Drive, etc.) ;
- la CSP autorise le script du pont Capacitor.

### Tester sur Android

1. Copier `VERIF-FISC-RDC-test.apk` sur le téléphone (câble, Drive, e-mail…).
2. L’ouvrir. Android demande d’autoriser l’installation d’« applications inconnues » pour l’application qui ouvre le fichier.
3. Android 8.0 ou plus récent est requis.

Il s’agit d’un APK de **test** (signé avec une clé de débogage). Pour une diffusion, il faut un APK ou un AAB signé avec votre propre clé : dans Android Studio, *Build › Generate Signed Bundle / APK*. **Conservez cette clé** : elle est indispensable pour publier les mises à jour.

Recompiler en ligne de commande : `cd android && ./gradlew assembleDebug`. Le fichier produit est `android/app/build/outputs/apk/debug/app-debug.apk`.

### Tester sur iPhone (iOS 16 ou plus récent)

La compilation d’une application iOS exige macOS et Xcode. Trois possibilités :

1. **Avec un Mac**
   - Lancer `npm run build:native` puis `npx cap open ios`.
   - Dans Xcode : *Signing & Capabilities* › choisir votre identifiant Apple (Team).
   - Brancher l’iPhone, puis lancer ▶.
   - Avec un identifiant Apple gratuit, l’application installée reste valable 7 jours. Avec un compte Apple Developer (payant), on peut la distribuer par TestFlight ou l’App Store.
2. **Sans Mac, avec GitHub**
   - Déposer ce projet dans un dépôt GitHub.
   - Le fichier `.github/workflows/applications.yml` compile alors l’APK Android et une **IPA iOS non signée** sur les machines macOS de GitHub. Les fichiers sont à récupérer dans l’onglet *Actions*, section *Artifacts* du run.
   - L’IPA doit ensuite être signée et installée avec un outil d’installation hors App Store, avec votre identifiant Apple.
3. **Sans compilation : version web installée (PWA)**
   - Héberger `dist/` en HTTPS (voir « Mise en ligne »).
   - Ouvrir l’adresse dans **Safari**, puis choisir Partager › « Sur l’écran d’accueil ».
   - L’application fonctionne ensuite hors ligne, avec les mêmes fonctions.

## Données de test

Les tests n’utilisent **que** les cas chiffrés des cours et des exercices corrigés. Aucune donnée réelle de contribuable figurant dans les déclarations fournies n’a été reprise : seuls la structure des formulaires et les taux imprimés l’ont été.
