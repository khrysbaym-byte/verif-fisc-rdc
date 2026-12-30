// Nouveautés : annoncées une fois sur l'accueil après la mise à jour, puis toujours disponibles dans les Réglages.
import { useState } from 'react';

const EDITION = '10.7.2', CLE = 'verif-fisc:nouveautes';
const lue = () => { try { return localStorage.getItem(CLE) === EDITION; } catch { return false; } };

export function TexteNouveautes({ onExamens }: { onExamens: () => void }) {
  return <>
    <h4>Version 10.7.2 : précisions sur les impôts d’avant 2026</h4>
    <ul className="pts">
      <li><b>IBP, année sans chiffre d’affaires :</b> choisissez la taille de l’entreprise ; le forfait est alors calculé. Sans choix, il est seulement rappelé.</li>
      <li><b>IBP, acomptes :</b> saisissez l’impôt de l’année précédente pour voir les acomptes attendus et leurs dates, de 2020 à 2025.</li>
      <li><b>IPR :</b> une colonne « Type de paiement » : salaire, travail occasionnel (15 %) ou fin de contrat (10 %).</li>
      <li><b>Loi de l’année :</b> un contrôle d’avant 2026 cite les articles de l’époque. Pour l’IBP de 2020 et 2021, les pièces sont contresignées par le comptable ou le conseil ; l’expert-comptable est exigé depuis l’exercice 2022.</li>
      <li><b>TVA à 8 % :</b> ce taux n’existait pas en 2020 et 2021. En 2022, il vise 17 produits, sans les billets d’avion.</li>
      <li><b>Calculateurs :</b> liquidation d’une rémunération avec 4 courses de transport par jour avant 2023, 6 ensuite ; les impôts supprimés le 1er janvier 2026 sont signalés.</li>
      <li><b>Taux :</b> dans Paramètres, chaque taux indique sa période et, s’il y a lieu, la valeur écartée et le motif. Un contrôle signale un taux qui a changé depuis.</li>
      <li><b>Sécurité :</b> les nouveaux codes d’accès sont mieux protégés. Vos anciens codes et vos dossiers ne changent pas.</li>
    </ul>
    <h4>Correction 10.7.1 : impôts d’avant 2026</h4>
    <ul className="pts">
      <li><b>IPR :</b> part CNSS du salarié de 5 % depuis 2019 (et non 3,5 %), personnes à charge, minimum du mois et arrondi de la loi. Les anciens résultats étaient trop élevés dans beaucoup de cas.</li>
      <li><b>IBP :</b> choisissez d’abord le régime. Une petite entreprise paie 1 % ou 2 % du chiffre d’affaires, une micro-entreprise 30 000 FC. Pour une activité commencée dans l’année, le minimum se compte par douzième.</li>
      <li><b>IM et TVA :</b> redevances imposées après 30 % de charges, impôt pris en charge ajouté ; TVA à 8 % et exportations à 0 % admises avant 2026.</li>
      <li><b>Prudence :</b> s’il manque une donnée qui change l’impôt, ou si la période n’est pas couverte par un texte lu, aucun redressement n’est proposé.</li>
      <li><b>Vos anciens dossiers :</b> rien n’est changé. Un redressement qui ne correspond plus au calcul affiche « Calcul à refaire ».</li>
    </ul>
    <h4>Version 10.7 : quatre nouveaux contrôles dans « Écarts »</h4>
    <ul className="pts">
      <li><b>TVA déductible :</b> les déclarations sont comparées au compte 445, sans compter deux fois le crédit reporté.</li>
      <li><b>Résultat :</b> la balance est comparée au résultat comptable saisi à l’IBP ou à l’IS.</li>
      <li><b>Stocks et amortissements :</b> le bilan est comparé aux montants passés dans le résultat.</li>
      <li><b>Sans la donnée, pas de calcul :</b> la comparaison est dite impossible, avec le motif. Vos notes sont gardées.</li>
    </ul>
    <h4>Version 10.6 : apprendre sur ses dossiers</h4>
    <ul className="pts">
      <li><b>Après un contrôle :</b> trois questions facultatives sur le point relevé, sous le verdict. Le résultat indique l’article à relire.</li>
      <li><b>Dans Quiz :</b> « Vos points à revoir » part de vos réponses et des impôts de vos dossiers.</li>
      <li><b>Le chef ne voit rien :</b> les réponses données dans un dossier restent sur cet appareil et ne comptent pas dans le classement.</li>
      <li><b>Couleurs corrigées :</b> une réussite s’affiche en vert et une information en bleu. L’orange est gardé pour les avertissements.</li>
    </ul>
    <h4>Version 10.5 : saisie assistée et assistant du dossier</h4>
    <ul className="pts">
      <li><b>Saisie assistée de la TVA :</b> dans « Contrôle guidé », gardez la photo ou le PDF de la déclaration sous les yeux. L’application indique la ligne à lire et vérifie le calcul. C’est vous qui tapez les montants.</li>
      <li><b>Assistant :</b> dans un dossier, demandez ce qui manque, quoi faire ou quel délai s’applique. La réponse montre sa source.</li>
      <li><b>Rien n’est envoyé :</b> le document et vos questions ne sont pas gardés.</li>
    </ul>
    <h4>Correction 10.4.1 : lignes de la TVA</h4>
    <ul className="pts">
      <li><b>À vérifier dans vos dossiers :</b> le contrôle guidé de la TVA indiquait les numéros de ligne d’un ancien imprimé (9, 17, 22). Sur celui de 2025, ce sont les lignes 16, 26 et 32.</li>
      <li>Chaque case montre maintenant le libellé imprimé et sa ligne sur chaque imprimé. Vos montants saisis n’ont pas été changés.</li>
    </ul>
    <h4>Version 10.4 : le bilan pour le chef</h4>
    <ul className="pts">
      <li><b>Le mois :</b> à l’accueil, « Bilan pour le chef » résume vos dossiers, vos avis notifiés et vos échéances en PDF.</li>
      <li><b>Un dossier :</b> dans l’onglet « Rapport », « Bilan du dossier » tient en général sur une page.</li>
      <li><b>Rien n’est envoyé :</b> vous créez le fichier et vous le transmettez vous-même. Ce n’est pas un modèle officiel.</li>
    </ul>
    <h4>Version 10.3 : les écarts</h4>
    <ul className="pts">
      <li><b>Dans un dossier :</b> l’onglet « Écarts » compare les déclarations IBP ou IS, TVA et IPR avec la balance.</li>
      <li><b>Pour chaque écart :</b> le calcul, des pistes à vérifier, la source, et la lettre pour demander une explication.</li>
      <li><b>Il faut l’année entière :</b> sans les 12 mois, l’application dit ce qui manque et n’estime rien.</li>
    </ul>
    <h4>Version 10.2 : le copilote</h4>
    <ul className="pts">
      <li><b>À l’accueil :</b> « Aujourd’hui » montre les actions les plus urgentes de vos dossiers, avec la raison et l’article.</li>
      <li><b>Dans un dossier :</b> l’étape en cours, l’action suivante et ce qui manque avant l’avis.</li>
      <li><b>Vous décidez :</b> chaque conseil peut être masqué, puis réaffiché. Tout est calculé sur cet appareil, à partir de vos saisies.</li>
    </ul>
    <h4>Version 10.1 : agenda des échéances</h4>
    <ul className="pts">
      <li><b>À l’accueil :</b> une carte montre ce qui est en retard ou proche. Touchez-la pour ouvrir l’agenda.</li>
      <li><b>Dates fiscales :</b> la prochaine date de chaque déclaration, avec son article.</li>
      <li><b>Vos dossiers :</b> « Ajouter un délai » calcule la fin d’un délai après un AMR, un commandement, une réclamation… Tout reste chiffré sur cet appareil.</li>
    </ul>
    <h4>Version 10 : bibliothèque dans l’onglet Recherche</h4>
    <ul className="pts">
      <li><b>12 rubriques :</b> documents de la DGI, notes de service, lois, cours, procédures étape par étape avec calcul des délais.</li>
      <li><b>Modèles :</b> lettres, actes de l’Huissier du Trésor et déclarations, vierges, en exemple ou à remplir, en PDF, Word ou Excel.</li>
      <li><b>Vos documents :</b> « Ajouter un document » ou « Importer un paquet ». Ils sont chiffrés et restent sur cet appareil.</li>
      <li><b>Services en ligne :</b> le rôle de chaque site officiel et ce qu’il faut préparer.</li>
      <li><b>Document absent :</b> « Chercher sur Internet ». Rien ne part sans votre clic. N’écrivez jamais le nom ou le Numéro Impôt d’un contribuable.</li>
    </ul>
    <h4>Version 9.9 : lois de finances 2024 et 2025</h4>
    <p>Leurs articles fiscaux sont dans le Guide, la Recherche et le contrôle guidé. Les délais de poursuites, les seuils de dégrèvement et plusieurs amendes sont à jour. Le contrôle guidé applique l’IPR minimum de 2 500 FC par mois (2024 et 2025) et, depuis 2025, la perte de la TVA déductible en cas de déclaration non déposée.</p>
    <h4>Version 9.8 : Réglages allégés</h4>
    <p>Les réglages sont rangés en rubriques. Touchez un titre pour l’ouvrir ou le refermer. Les taux sont classés par impôt.</p>
    <h4>Version 9.7 : préparer 2027</h4>
    <p>Le projet de loi de finances 2027 est résumé dans le Guide, onglet « Réforme 2027 ». Dans Calculs, « Comparer 2026 et 2027 » montre l’effet du nouveau barème, de l’impôt sur les services numériques et du paiement tardif. Ce texte n’est pas confirmé comme loi : vos dossiers gardent les règles de 2026.</p>
    <h4>Version 9.6 : application Android</h4>
    <p>Elle se télécharge maintenant depuis le site, sur l’écran de connexion ou plus bas sur cette page. Dans l’application Android, le même endroit sert à prendre la dernière version.</p>
    <h4>Version 9.5 : mot de passe oublié</h4>
    <ul className="pts">
      <li><b>Agent :</b> créez votre code de secours dans « Sécurité », sur cette page. En cas d’oubli, touchez « Code d’accès oublié ? » à la connexion. Vos dossiers sont conservés.</li>
      <li><b>Examinateur :</b> touchez « Mot de passe oublié ? » dans l’espace examinateur, puis confirmez avec votre code d’accès d’agent.</li>
      <li><b>Sauvegarde :</b> le code de secours ouvre aussi les sauvegardes faites après sa création.</li>
    </ul>
    <p className="tiny">Sans code de secours, un code d’accès oublié ne peut pas être remplacé. Gardez-le secret et ailleurs que sur cet appareil.</p>
    <h4>Version 9.4 : importer ses questions d’examen</h4>
    <ol className="pts">
      <li>Onglet Quiz, « Examens en ligne », « Nouvel examen », puis « Questions ».</li>
      <li>Touchez « Importer mes questions » et choisissez votre fichier.</li>
      <li>Vérifiez les questions trouvées, puis ajoutez-les à l’examen.</li>
    </ol>
    <details><summary>Fichiers acceptés</summary><ul className="pts">
      <li>Word (.docx), Excel (.xlsx), CSV, texte, PDF contenant du texte, ou texte collé.</li>
      <li>Une photo, un PDF scanné ou un ancien fichier .doc ne peut pas être lu. Enregistrez le .doc en .docx.</li>
      <li>Deux modèles à remplir, Word et Excel, se téléchargent sur l’écran d’import.</li></ul></details>
    <details><summary>Indiquer la bonne réponse</summary><ul className="pts">
      <li>« Réponse : B » sous la question ;</li><li>ou un astérisque (*) à côté du bon choix ;</li><li>ou ce seul choix en gras ou surligné, dans Word ;</li><li>ou un corrigé à la fin : « 1-B, 2-C ».</li></ul>
      <p className="tiny">Une réponse absente ou douteuse n’est jamais devinée : la question est marquée « À compléter ».</p></details>
    <p className="tiny muted">Votre document est lu sur cet appareil et n’est envoyé nulle part. Pendant l’examen, les questions partent chiffrées vers les participants.</p>
    <button className="btn primary" onClick={onExamens}>Ouvrir les examens en ligne</button>
  </>;
}
export function Nouveautes({ onReglages }: { onReglages: () => void }) {
  const [vu, setVu] = useState(lue);
  const fermer = () => { try { localStorage.setItem(CLE, EDITION); } catch { /* stockage refusé : réaffiché à la prochaine ouverture */ } setVu(true); };
  if (vu) return null;
  return <section className="card" aria-label="Nouveautés"><h3>Nouveautés</h3>
    <ul className="pts"><li>Impôts d’avant 2026 (version 10.7.2) : forfait sans chiffre d’affaires, acomptes d’IBP, travail occasionnel et fin de contrat ; articles de loi et taux de TVA de l’année contrôlée ; dates des taux dans Paramètres.</li><li><b>Correction importante (version 10.7.1) :</b> l’IPR et l’IBP d’avant 2026 étaient calculés trop haut dans beaucoup de cas. Rouvrez les contrôles concernés ; vos dossiers n’ont pas été changés.</li><li>Quatre nouveaux contrôles dans « Écarts » (version 10.7) : TVA déductible, résultat, stocks et amortissements.</li><li>Apprendre sur ses dossiers (version 10.6) : trois questions facultatives après un contrôle, et vos points à revoir dans Quiz.</li><li>Saisie assistée de la TVA : la déclaration reste sous vos yeux et le calcul est vérifié.</li><li>Assistant du dossier : posez une question, la réponse montre sa source.</li><li>Bilan pour le chef : un résumé du mois et une page par dossier, en PDF.</li><li>Écarts : les déclarations et la balance d’un dossier comparées, avec les points à expliquer.</li><li>Copilote : ce qu’il y a à faire aujourd’hui, et l’étape suivante de chaque dossier.</li><li>Agenda des échéances : les dates fiscales et les délais de vos dossiers, avec le calcul et l’article de loi.</li><li>Recherche : une bibliothèque de documents, de procédures, de lettres et de déclarations, et la recherche sur Internet.</li><li>Lois de finances 2024 et 2025 : délais, seuils et amendes mis à jour.</li><li>Réforme 2027 : le projet de loi expliqué et un comparateur. Vos dossiers ne changent pas.</li><li>Application Android : elle se télécharge et se met à jour depuis le site.</li><li>Mot de passe oublié : un code de secours permet d’en choisir un autre sans perdre vos dossiers.</li><li>Examens : l’examinateur importe ses questions depuis un fichier Word, Excel, PDF ou texte.</li></ul>
    <div className="ent-duo"><button className="btn primary" onClick={() => { fermer(); onReglages(); }}>Voir comment faire</button><button className="btn" onClick={fermer}>J’ai compris</button></div></section>;
}
