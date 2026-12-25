import { useEffect, useState } from 'react';
import { fmt } from '../../engine/num';
import { ecrire, lire } from '../../storage/db';
import { nomAgent } from '../../state/store';
import { Alerte } from '../../ui/kit';
import { lienMail, mailValide, ouvrirMail, partagerFichier } from './envoi';
import { MATIERES } from '../../knowledge/quiz/types';
import type { Releve } from '../../pdf/resultats';
import type { ResultatSession } from './Session';

const CLE = 'examen.mailExaminateur';

/** Bloc commun : adresse de l'examinateur, bouton « Envoyer les résultats », partage du relevé PDF. */
export function BlocEnvoi({ objet, lignes, releve, fichier, adresse = '', titre = 'Envoyer les résultats à l’examinateur', destinataire = 'Adresse mail de l’examinateur' }: { titre?: string; destinataire?: string; objet: string; lignes: string[]; releve: Releve; fichier: string; adresse?: string }) {
  const [mail, setMail] = useState(adresse);
  const [msg, setMsg] = useState<{ n: 'ok' | 'erreur' | 'info'; t: string } | null>(null);
  useEffect(() => { if (!adresse) lire<string>(CLE).then((m) => m && setMail((x) => x || m)).catch(() => undefined); }, [adresse]);
  const envoyer = () => {
    if (!mailValide(mail)) return setMsg({ n: 'erreur', t: 'Adresse mail invalide. Exemple : examinateur@exemple.cd' });
    void ecrire(CLE, mail.trim()).catch(() => undefined);
    ouvrirMail(lienMail(mail, objet, lignes));
    setMsg({ n: 'info', t: 'Votre messagerie s’ouvre avec les résultats déjà écrits : appuyez sur « Envoyer » dans la messagerie. Rien ne s’ouvre ? Utilisez « Partager le relevé PDF ».' });
  };
  const partager = async () => {
    const { relevePDF } = await import('../../pdf/resultats');
    const ok = await partagerFichier(fichier, relevePDF(releve));
    setMsg(ok ? { n: 'ok', t: 'Relevé PDF prêt.' } : { n: 'info', t: 'Partage annulé.' });
  };
  return (
    <div className="envoi">
      <h3>✉️ {titre}</h3>
      <label className="field"><span className="lbl">{destinataire}</span>
        <input type="email" inputMode="email" autoComplete="email" placeholder="examinateur@exemple.cd" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
      <div className="ent-duo">
        <button className="btn primary" onClick={envoyer}>Envoyer les résultats</button>
        <button className="btn" onClick={partager}>Partager le relevé PDF</button>
      </div>
      {msg && <Alerte niveau={msg.n}>{msg.t}</Alerte>}
    </div>
  );
}

/** Résultats d'un examen de l'Entraînement. */
export function EnvoiMail({ r }: { r: ResultatSession }) {
  const [nom, setNom] = useState(nomAgent());
  const note = r.total ? (20 * r.bonnes) / r.total : 0;
  const date = new Date().toLocaleString('fr-FR');
  const duree = `${Math.floor(r.dureeS / 60)} min ${r.dureeS % 60} s`;
  const etat = (x: ResultatSession['reponses'][number]) => (x.ok ? 'Juste' : x.reponse === '' ? 'Sans réponse' : 'Faux');
  const infos: [string, string][] = [['Candidat', nom || 'non précisé'], ['Date', date], ['Note', `${fmt(note, 1)} / 20`], ['Bonnes réponses', `${r.bonnes} sur ${r.total}`], ['Durée', duree]];
  return (
    <>
      <label className="field" style={{ marginTop: 12 }}><span className="lbl">Nom du candidat</span><input value={nom} onChange={(e) => setNom(e.target.value)} /></label>
      <BlocEnvoi objet={`Résultats – ${r.config.titre} – ${nom || 'candidat'}`} fichier="resultats-examen.pdf"
        lignes={[...infos.map(([a, b]) => `${a} : ${b}`), '', ...r.reponses.map((x, i) => `${i + 1}. ${MATIERES[x.q.matiere]} – ${etat(x)}`), '', 'Résultats établis sur l’appareil du candidat (VÉRIF-FISC RDC, entraînement).']}
        releve={{ titre: r.config.titre, infos, tableaux: [{ titre: 'Détail', entetes: ['N°', 'Matière', 'Question', 'Résultat', 'Référence'], lignes: r.reponses.map((x, i) => [String(i + 1), MATIERES[x.q.matiere], x.q.titre ?? x.q.enonce.slice(0, 160), etat(x), [x.q.fiche.texte, x.q.fiche.article && 'art. ' + x.q.fiche.article].filter(Boolean).join(', ')]) }], note: 'Résultats établis sur l’appareil du candidat : ils ont une valeur d’entraînement.' }} />
    </>
  );
}
