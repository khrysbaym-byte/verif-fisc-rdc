# VÉRIF-FISC RDC : guide du développeur

Ce guide explique où se trouve chaque partie du code et comment la modifier, la tester et republier l’application.

## Outils à installer

- **Node.js 24** (nodejs.org) : il fournit `npm`.
- **Visual Studio Code** : éditeur recommandé. Il reconnaît TypeScript sans réglage.
- Pour l’APK Android : **Java 21** et **Android SDK**. Pour l’iPhone : un **Mac avec Xcode**. Le README détaille ces deux cas.

```bash
npm install          # une seule fois : installe les dépendances
npm run dev          # application sur http://localhost:5173 (rechargement automatique)
npm test             # tests automatiques (à lancer après chaque modification)
npm run typecheck    # vérification des types
```

## Langages

- **TypeScript** : JavaScript avec des types. C’est le langage des fichiers `.ts` et `.tsx`.
- **React** : bibliothèque pour les écrans. Les fichiers `.tsx` mélangent du code et du HTML.
- **PHP** : utilisé seulement dans `php/admin/`, pour l’espace d’administration (voir `php/LISEZMOI-PHP.md`).

## Carte du code (`src/`)

| Dossier ou fichier | Contenu | Exemples de modifications |
|---|---|---|
| `knowledge/rates.ts` | Taux, délais, barème, écarts entre documents, choix du régime selon la date | Ajouter un nouveau taux (`TAUX`) |
| `knowledge/textes.ts` | Les 101 articles cités (extraits et résumés), avec document et page. Le fichier est généré. | Corriger un texte (ou passer par l’administration PHP) |
| `knowledge/textes2026.ts` | Les articles de la LF n° 25/060 et de la LFR n° 26/032 (page du texte de loi, colonne du JO) et la mention des articles qu’ils remplacent. Le fichier est maintenu à la main. | Ajouter un article d’une nouvelle loi de finances |
| `knowledge/textes2425.ts` | Les articles fiscaux des lois de finances n° 23/056 (2024), n° 24/011 (2025) et n° 25/044 (rectificative 2025), et la mention des articles de l’édition 2023 qu’ils modifient, y compris dans le texte intégral. Le fichier est maintenu à la main. | Corriger un résumé ou une mention |
| `knowledge/sources.ts` | Catalogue des documents sources | Déclarer un nouveau document (une loi de finances, par exemple) |
| `knowledge/config.ts` | Application de la configuration de l’institution (`config.json`) | — |
| `knowledge/guide.ts`, `doctrine.ts`, `objectifs.ts` | Fiches du Guide, doctrine de la DG, objectifs de contrôle | Ajouter une fiche |
| `engine/controle.ts` | Cadre commun du contrôle guidé : délais, pénalités, pièces, verdict | Changer une règle de délai |
| `engine/is.ts` | IS 2026 et IBP (exercices antérieurs) | Nouvelle réintégration |
| `engine/irpp.ts` | IRPP salaires, PE forfait, micro, IPR (ancien régime) | Barème, réduction familiale |
| `engine/prelevements.ts` | Prélèvements (non-résidents, expatriés, RCM, plus-values, IBPPE, IM) et TVA | Taux réduit de TVA |
| `engine/modules.ts` | Liste des impôts du menu déroulant | Ajouter un impôt |
| `engine/avis.ts`, `penalites.ts`, `procedure.ts` | Avis de redressement, pénalités, intérêts, contrôle de la procédure | |
| `features/` | Écrans : Connexion, Dossiers et onglets, Calculateurs, Guide, Paramètres | Modifier un écran |
| `pdf/` | Rapport de vérification (NS 101) et avis en PDF | Modifier la présentation du rapport |
| `state/` | Dossiers, pièces, import et export Excel | |
| `storage/db.ts` | Coffre chiffré (AES-256, IndexedDB), un coffre par agent | **À ne modifier qu’avec prudence** |

### Ajouter un impôt au contrôle guidé
1. Créez un module (`Module`) dans un fichier de `engine/`, sur le modèle de `MODULE_PNR` (`prelevements.ts`) ou `MODULE_IS` (`is.ts`). Il contient :
   - `champs` : les données demandées ;
   - `pieces` : les pièces exigées ;
   - `calculer` : les étapes, les manquements et le verdict.
2. Ajoutez-le dans `MODULES_CONTROLE` (`engine/modules.ts`).
3. Citez uniquement des articles présents dans `knowledge/textes.ts` ou `knowledge/textes2026.ts`. Un test vérifie que chaque article cité existe.
4. Écrivez un test dans `engine/controle.test.ts`.

## Construire et publier

| Commande | Résultat |
|---|---|
| `npm run build` | Version web dans `dist/`. Envoyer sur la branche `main` de GitHub la publie automatiquement : https://khrysbaym-byte.github.io/verif-fisc-rdc/ |
| `npm run build:php` | Dossier `php/` complet (application et administration), prêt pour XAMPP ou un hébergeur |
| `npm run build:fichier` | Fichier unique `VERIF-FISC-RDC.html`, à utiliser hors ligne sur ordinateur |
| `npm run build:native` | Applications Android et iOS (voir README), APK compilé aussi par GitHub Actions |

## Règle de fond

L’application n’applique que des valeurs tirées d’un **texte lu**, avec sa source : document, page et article. Une valeur non vérifiée porte le statut « à confirmer ». Une contradiction entre documents est signalée dans `ECARTS` (`knowledge/rates.ts`), pas tranchée en silence.

## Import de questions (9.4)

`src/engine/importQuestions.ts` transforme des lignes ou un tableau en questions (jamais de réponse devinée) ; `src/state/lireDocument.ts` lit Word, Excel, CSV, texte et PDF sur l’appareil ; `src/features/examen/ImportQuestions.tsx` affiche la vérification. Le lecteur PDF (pdfjs-dist) est chargé à la demande et absent des versions en un seul fichier.

## Application Android sur le site

La branche `android` ne contient que `VERIF-FISC.apk` (signé hors de GitHub), `VERIF-FISC.apk.sha256` et `android.json` (`{"version","taille"}`). `pages.yml` vérifie l’empreinte puis copie le fichier sur le site. Après une nouvelle signature : remplacer ces trois fichiers, pousser la branche, puis relancer « Version web (GitHub Pages) ». Sans `android.json`, le bouton n’apparaît pas.

## Loi de finances 2027

`src/knowledge/projet2027.ts` contient le projet déposé en septembre 2026. Tant que `ETAT_2027` vaut `projet`, aucun moteur ne l’utilise. À la promulgation : comparer chaque mesure au Journal officiel, corriger, reporter les taux datés dans `rates.ts` et les articles dans les textes, puis passer l’état à `loi` (`baremeAu` applique alors le nouveau barème aux périodes 2027).

## Bibliothèque (10.0)

`src/knowledge/biblio/` : `catalogue.ts` (documents, liens officiels, services en ligne), `procedures.ts`, `lettres.ts`, `declarations.ts`. Un document non publié par son auteur porte `prive: true` et n’a jamais d’adresse : l’utilisateur ajoute son exemplaire. `src/state/biblio.ts` chiffre les fichiers ajoutés et lit les paquets. `src/state/rechercheWeb.ts` interroge le site de la DGI au clic seulement, refuse un Numéro Impôt et n’accepte que des adresses https de `dgi.gouv.cd` (seule adresse ajoutée à `connect-src`). Ne placez jamais de document interne ou de cours dans le dépôt public.

## Apprentissage lié au travail (10.6)

- `src/knowledge/quiz/liens.ts` : manquement d'un contrôle → identifiants de questions existantes, matières d'un contrôle, fiche d'une matière. Un nouveau manquement s'y ajoute ; sans lien, les questions portent sur l'impôt.
- `src/engine/apprentissage.ts` : choix pur des questions (régime et dates des taux compatibles avec la période, valeurs modifiées exclues) et des sujets à revoir.
- `src/features/entrainement/QuestionsDuDossier.tsx` et `PointsARevoir.tsx` : écrans. La série en cours est en mémoire seulement.
- Les réponses données dans un dossier vont dans `progression.travail`, à part : ni points, ni performances, ni historique envoyé au classement. Rien du dossier n'y est écrit.

## Saisie assistée et assistant du dossier (10.5)

- `src/engine/saisieTVA.ts` : ordre des cases, vérification du calcul imprimé (`calculDeclTVA`), montants qui seraient remplacés. `src/features/dossier/SaisieAssistee.tsx` : le document (photo ou PDF) reste en mémoire, il n'est ni enregistré ni envoyé. Aucune lecture automatique : un essai sur des déclarations manuscrites n'a donné aucun montant juste.
- `src/engine/assistant.ts` : `comprendre` rend une demande sûre, un choix (question ambiguë ou mot inattendu) ou rien ; `repondre` compose la réponse à partir du copilote, de l'agenda, des écarts et de l'avis. Pour un nouvel acte ajouté aux procédures, compléter `ACTES` et `CONNUS` : un test échoue tant que l'acte n'est pas compris.
- `src/features/dossier/Assistant.tsx` : onglet « Assistant ». Les questions ne sont pas gardées.

## Bilan pour le chef (10.4)

- `src/state/bilan.ts` : `bilanDossier` et `bilanMois` rassemblent les saisies (étape du copilote, avis, écarts, pièces, agenda). Les étapes et les montants sont ceux du jour : l'état passé d'un dossier n'est pas gardé. Le message et les dossiers retirés de chaque mois sont dans l'entrée chiffrée `bilan`.
- `src/pdf/bilan.ts` : les deux PDF. Présentation libre, sans logo ni mention de modèle officiel.
- `src/features/Bilan.tsx` : carte de l'accueil, écran du mois, encart de l'onglet « Rapport ».

## Écarts (10.3)

- `src/engine/ecarts.ts` : règles pures. `detecter` compare les contrôles guidés et la balance d'un dossier ; il rend les écarts, les comparaisons sans écart et celles qui sont impossibles, avec le motif. Aucun chiffre n'est estimé et seul l'arrondi au franc est toléré. Depuis la 10.7 : TVA déductible et compte 445 (hors crédit reporté), résultat avant impôt, stocks (603 et 73), amortissements (28 et 68).
- `src/features/dossier/Ecarts.tsx` : liste et détail. Le suivi (`dossier.ecarts`) garde la signature des chiffres : une note ou un redressement ne vaut plus si les chiffres changent.
- La balance porte son exercice (`balance.exercice`) ; à défaut, l'année du dossier quand il n'en couvre qu'une.

## Copilote (10.2)

- `src/engine/copilote.ts` : règles pures. `analyser` donne les conseils d'un dossier dans l'ordre et les points qui restent avant l'avis ; `situation` retire ceux que l'agent a traités ou masqués ; `trier` prépare « Aujourd'hui ».
- La clé d'un conseil contient la règle et la situation du dossier : si la situation change, un conseil masqué revient. `bloque` empêche de proposer la suite tant que l'agent n'a pas répondu (par exemple, l'AMR avant d'avoir vérifié l'absence de réponse).
- `src/state/copilote.ts` : conseils faits ou masqués, dans l'entrée chiffrée `copilote` (comprise dans la sauvegarde).
- `src/features/Copilote.tsx` : cartes de l'accueil et du dossier. Une lettre ouverte depuis un conseil reprend les informations du dossier, sans remplacer une saisie existante.

## Agenda des échéances (10.1)

- `src/engine/agenda.ts` : calculs purs. Les délais viennent des champs `calc` de `src/knowledge/biblio/procedures.ts` ; les dates fiscales sont dans `REGLES` et un test les compare aux fiches de `declarations.ts`.
- `src/state/agenda.ts` : délais ajoutés et échéances faites, dans l'entrée chiffrée `agenda` (comprise dans la sauvegarde).
- `src/features/Agenda.tsx` : carte de l'accueil, liste, détail, ajout.
- Pour ajouter un délai : l'écrire dans la procédure avec son article. Il apparaît seul dans « Ajouter un délai ».
