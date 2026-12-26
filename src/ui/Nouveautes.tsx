// Nouveautés de la version : affichées une fois après la mise à jour, puis toujours disponibles dans les Paramètres.
import { useState } from 'react';

const EDITION = '9.4', CLE = 'verif-fisc:nouveautes';
const lue = () => { try { return localStorage.getItem(CLE) === EDITION; } catch { return false; } };

export function TexteNouveautes({ onExamens }: { onExamens: () => void }) {
  return <>
    <p><b>Mot de passe oublié.</b> Un code de secours permet de choisir un nouveau code d’accès sans perdre ses dossiers. Il se crée à la connexion, ou plus haut dans « Sécurité ». L’examinateur confirme son changement de mot de passe avec son code d’accès d’agent.</p>
    <p><b>Examens en ligne : importez vos questions depuis un fichier.</b></p>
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
export function Nouveautes({ onExamens }: { onExamens: () => void }) {
  const [vu, setVu] = useState(lue);
  const fermer = () => { try { localStorage.setItem(CLE, EDITION); } catch { /* stockage refusé : réaffiché à la prochaine ouverture */ } setVu(true); };
  if (vu) return null;
  return <section className="card" aria-label="Nouveautés"><h3>Nouveau : importez vos questions d’examen</h3>
    <p>L’examinateur peut choisir un fichier Word, Excel, PDF ou texte. Le mode d’emploi est dans les Réglages.</p>
    <div className="ent-duo"><button className="btn primary" onClick={() => { fermer(); onExamens(); }}>Ouvrir les examens</button><button className="btn" onClick={fermer}>J’ai compris</button></div></section>;
}
