# VÉRIF-FISC RDC : guide d'essai (version 2)

Ce guide sert à tester l'application vous-même et à noter vos remarques.
**N'utilisez que des données fictives pendant l'essai** : par exemple « Société Test SARL » et le NIF « TEST-001 ».

---

## 1. Installation

### Ordinateur (hors ligne, sans installation)
1. Copiez le fichier **`VERIF-FISC-RDC.html`** où vous voulez, par exemple dans « Documents ».
2. Ouvrez-le d'un double-clic avec **Google Chrome** ou **Microsoft Edge**, ou faites un clic droit puis « Ouvrir avec ».
3. L'application fonctionne sans Internet.

Points d'attention :
- Les dossiers sont enregistrés, chiffrés, **dans le navigateur qui a ouvert le fichier**. Ouvrez toujours le fichier avec le même navigateur, et sans le déplacer : un autre emplacement donne un espace de stockage vide.
- Effacer les données de navigation (cookies et données de sites) efface les dossiers. Faites des **sauvegardes `.vfisc`** depuis Paramètres.
- Chrome est le seul navigateur testé. Je n'ai pas pu tester Firefox ni Safari.

### iPhone (web app hors ligne)
1. Ouvrez l'adresse de la version web dans **Safari** (pas dans Chrome sur iPhone).
2. Touchez **Partager** (le carré avec une flèche), puis **« Sur l'écran d'accueil »**, puis **Ajouter**.
3. Ouvrez l'icône « Vérif-Fisc » **une première fois avec Internet**. Ensuite, l'application marche en mode avion.

Points d'attention :
- Les données de la web app sont propres à l'icône de l'écran d'accueil : elles sont séparées de celles de Safari.
- Faites des sauvegardes `.vfisc` régulièrement.

### Android
Installez le fichier **`VERIF-FISC-RDC-test.apk`**. Il faut autoriser l'installation depuis cette source. Le README détaille la marche à suivre.

---

## 2. Scénario d'essai (environ 20 minutes)

| # | Action | Résultat attendu |
|---|---|---|
| 1 | Onglet **Nouvel agent** : nom, matricule, grade et code (8 caractères minimum, lettres et chiffres). | Le nom et le grade s'affichent en haut, avec le bouton « Déconnexion ». |
| 2 | **Dossiers › + Nouveau dossier** : nom « Société Test SARL », NIF « TEST-001 ». | La fiche est enregistrée. Un lien « Vérifier sur e-NIF » est proposé. |
| 3 | Onglet **Pièces et données** : charger un PDF quelconque et le rattacher à « IS : Bilan ». | La pièce apparaît avec sa taille. « Ouvrir » la rouvre. |
| 4 | **Exporter la fiche (.xlsx)**, puis **Télécharger le modèle** IS 2026. | Deux fichiers Excel lisibles. |
| 5 | **Contrôle guidé** : période 2026, impôt « Impôt sur les sociétés ». Déclaration souscrite : Oui ; dépôt le 20/04/2027 ; IS déclaré 22 000 000 ; CA déclaré 1 000 000 000 ; résultat comptable 100 000 000 ; CA comptable 1 000 000 000 ; frais de représentation 10 000 000 ; solde payé 22 000 000 le 20/04/2027. | Le calcul étape par étape donne **104 000 000** de bénéfice imposable et **31 200 000 FC** d'IS. L'insuffisance est de 9 200 000 FC. Le verdict est « Redressement contradictoire ». Toucher un article (§) affiche son texte. |
| 6 | **Créer les chefs de redressement**, puis l'onglet **Avis** : date de notification. Générer le PDF. | L'avis PDF reprend les chefs, les pénalités et les intérêts, avec votre signature. |
| 7 | Onglet **Rapport** : générer le PDF. | Le rapport contient les sections I à VII et une feuille de travail normalisée. |
| 8 | **Déconnexion** et création d'un 2e agent. | Le 2e agent ne voit **pas** les dossiers du 1er. |
| 9 | Se reconnecter avec le 1er agent. | Ses dossiers sont là. |
| 10 | **Calculateurs › Calcul guidé par impôt** : essayer IRPP, TVA, IBP 2025… | Les calculs se font hors dossier, sans enregistrement. |
| 11 | Passer en **mode avion** et rouvrir l'application. | Elle fonctionne. |
| 12 | **Paramètres › Sauvegarde** : créer une sauvegarde `.vfisc`. | Le fichier est téléchargé ou partagé. |

---

## 3. Grille de retours

Recopiez ce tableau et remplissez une ligne par remarque. Joignez des captures d'écran si possible.

| Appareil (PC, iPhone, Android) | Écran ou onglet | Ce que j'ai fait | Ce que j'attendais | Ce que j'ai constaté | Gravité (bloquant, gênant, détail) |
|---|---|---|---|---|---|
| | | | | | |

Pour les règles fiscales (taux, articles, délais, pièces exigées), indiquez si possible **le texte et l'article** qui justifient la correction. L'application n'applique que des règles tirées d'un texte lu.
