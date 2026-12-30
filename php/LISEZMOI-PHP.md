# VÉRIF-FISC RDC : installation avec PHP (XAMPP, WAMP ou hébergeur)

Ce dossier contient deux éléments :

| Dossier | Rôle |
|---|---|
| `app/` | L’application elle-même : les agents l’ouvrent dans leur navigateur et peuvent l’installer sur leur téléphone. |
| `admin/` | L’**espace d’administration** en PHP. On y modifie, sans programmer : les taux et les délais, le barème IRPP, les textes des articles de loi et les pièces exigées. |

**Ce que le serveur contient.** Il ne stocke que cette configuration, dans le fichier `app/config/config.json`. Les dossiers des contribuables restent **chiffrés sur l’appareil de chaque agent** et ne passent jamais par le serveur.

---

## 1. Installation sur un ordinateur avec XAMPP (Windows, Mac ou Linux)

1. Installez XAMPP depuis apachefriends.org. Il faut PHP 8.0 ou plus récent.
2. Copiez le dossier `php` dans `C:\xampp\htdocs\` et renommez-le `verif-fisc`.
3. Ouvrez le « XAMPP Control Panel », puis démarrez **Apache**.
4. Ouvrez dans le navigateur :
   - l’application : **http://localhost/verif-fisc/app/**
   - l’administration : **http://localhost/verif-fisc/admin/**
5. À la première ouverture de l’administration, créez le compte administrateur (nom et mot de passe). La page demande aussi un **code d’installation** : ouvrez le fichier `admin/data/code-installation.php` avec un éditeur de texte et recopiez les 16 signes. Ce fichier apparaît dès que la page a été ouverte une fois.

Avec WAMP, la démarche est la même, dans le dossier `C:\wamp64\www\`.

> Le chiffrement des dossiers (WebCrypto), le mode hors ligne et l’installation sur téléphone exigent une adresse **https://**, ou `localhost`. Avec une simple adresse `http://192.168…` en réseau local, le navigateur bloque le chiffrement : la création ou l’ouverture d’un profil d’agent échoue.

## 2. Installation chez un hébergeur (accès des agents par Internet)

1. Envoyez le contenu du dossier `php` sur l’hébergement par FTP, par exemple dans `public_html/verif-fisc/`.
2. Activez **HTTPS**, avec le certificat gratuit proposé par l’hébergeur. C’est obligatoire.
3. Vérifiez que PHP peut écrire dans :
   - `app/config/` : il y écrit `config.json` ;
   - `admin/data/` : il y écrit le compte, le journal et l’historique.

   En cas d’erreur « Écriture impossible », donnez à ces dossiers les droits 755 ou 775.
4. Vérifiez que ces adresses sont **refusées**, avec une erreur 403 :
   - `https://…/verif-fisc/admin/data/compte.json`
   - `https://…/verif-fisc/admin/inc/boot.php`

   Le fichier `.htaccess` fourni s’en charge sur Apache. Sur Nginx, ajoutez une règle qui refuse l’accès à `admin/data/` et `admin/inc/`.

5. Créez **tout de suite** le compte administrateur. Le **code d’installation** se lit dans `admin/data/code-installation.php`, avec le gestionnaire de fichiers de l’hébergeur ou par FTP. Sans ce code, un visiteur ne peut pas créer le compte à votre place. Le fichier disparaît une fois le compte créé.

## 3. Essai rapide sans Apache (PHP en ligne de commande)

```bash
cd php
php -S localhost:8080 -t . router.php
```

Ouvrez ensuite http://localhost:8080/app/ et http://localhost:8080/admin/.

---

## 4. Utiliser l’espace d’administration

| Page | Ce qu’on y fait |
|---|---|
| **Taux et délais** | Modifier un taux ou un délai : valeur, dates de validité, statut, texte de référence, note. Le bouton « Rétablir » remet la valeur d’origine. |
| **Barème IRPP** | Modifier les tranches et les taux du barème annuel. Le barème mensuel s’en déduit (÷ 12). |
| **Textes et articles** | Corriger le texte d’un article, ou **ajouter un article**, par exemple d’une nouvelle loi de finances. Il apparaît dans le Guide de l’application. |
| **Pièces exigées** | Modifier le libellé, les articles ou la sanction d’une pièce, ou ne plus l’exiger. |
| **Journal** | Historique de chaque modification : qui, quand, avant, après, et motif. |
| **Sauvegardes** | Télécharger ou importer `config.json`, restaurer une version précédente, revenir aux valeurs du code. |

Règles de fonctionnement :
- **Motif obligatoire.** Chaque modification exige un motif, qui est inscrit au journal. Citez le texte : loi, article, page.
- **Mise à jour des agents.** Les agents reçoivent les nouvelles valeurs à la **prochaine ouverture de l’application avec Internet**. Hors ligne, l’application garde la dernière configuration reçue.
- **Signalement dans l’application.** Dans l’application, Guide › Taux signale « Modifié par l’administration », avec la valeur d’origine. Le contrôle guidé avertit lui aussi quand un taux de l’impôt contrôlé a été modifié.
- **Ordre de priorité.** Si un agent a lui-même modifié un taux dans ses Paramètres, sa valeur reste prioritaire sur son appareil.

## 5. Sécurité

- **Mot de passe d’un utilisateur de la plateforme.** En cas d’oubli : `plateforme/admin.php`, onglet des utilisateurs, « Nouveau mot de passe ». Il s’affiche une seule fois ; transmettez-le à la personne.
- **Mot de passe administrateur.** Il est enregistré sous forme chiffrée irréversible (`password_hash`). En cas d’oubli, supprimez `admin/data/compte.json` sur le serveur, ouvrez la page d’administration, puis créez un nouveau compte avec le nouveau code écrit dans `admin/data/code-installation.php`.
- **Blocage des essais.** Après 5 mots de passe erronés depuis la même adresse, la connexion est bloquée 10 minutes.
- **Session.** Elle se ferme après 30 minutes d’inactivité.
- **Protection des formulaires.** Tous les formulaires sont protégés contre les requêtes forgées (jeton CSRF).
- **Sauvegardes.** Sauvegardez régulièrement le dossier `admin/data/`, qui contient le journal et l’historique, ainsi que `app/config/config.json`.

## 6. Ce qui ne se modifie pas ici

Les **formules de calcul**, les **nouveaux impôts**, les **nouvelles conditions** (par exemple « pièce exigée seulement si… ») et les **écrans** demandent de modifier le code TypeScript de l’application. Le fichier `DEVELOPPEUR.md` explique comment faire, puis comment reconstruire ce dossier avec `npm run build:php`.

Le fichier `app/config/defaults.json` contient les valeurs du code. Ne le modifiez pas : il est régénéré à chaque reconstruction.

## Plateforme d’entraînement en ligne (dossier `plateforme/`) – facultative

Elle sert au classement entre agents, aux duels à distance, au compte commun téléphone et ordinateur, aux abonnements et aux questions ajoutées par votre équipe pédagogique.
**Elle ne reçoit aucune donnée de contribuable** : seulement le pseudonyme, les points et les résultats des quiz.
Les **examens en direct** de l’application ne passent pas par elle : ils utilisent deux relais publics (`broker.emqx.io` et `broker.hivemq.com`), avec des échanges chiffrés.

1. Copiez le dossier `plateforme/` avec le reste. Le serveur doit avoir PHP 8.1 ou plus avec l’extension `pdo_sqlite` (présente par défaut sur XAMPP, WAMP et la plupart des hébergeurs).
2. Le dossier `plateforme/data/` doit être modifiable par PHP. La base `plateforme.sqlite` s’y crée toute seule, et elle est interdite d’accès depuis le navigateur (`.htaccess` et `router.php`).
3. Ouvrez `https://votre-serveur/plateforme/` et créez le **premier compte administrateur**, avec le code d’installation écrit dans `plateforme/data/code-installation.php`.
4. Dans l’application, allez dans **Entraînement → Profil professionnel**. Saisissez l’adresse `https://votre-serveur/plateforme`, puis créez un compte ou connectez-vous.

**Espace d’administration :**
- **Questions.** Le circuit est : proposer → valider (par une autre personne) → publier. Une question sans fiche source (texte, document, article ou page) est refusée, ici comme dans l’application.
- **Rôles.** Administrateur, validateur, contributeur juridique, apprenant.
- **Abonnements.** L’administrateur les active à la main **après réception du paiement** (montant et référence notés). Aucun prestataire de paiement n’est branché : l’interface `Paiement` (dans `inc/base.php`) est prête pour un prestataire agréé, dont l’utilisateur fournira le compte et les clés.
- Statistiques et journal.
