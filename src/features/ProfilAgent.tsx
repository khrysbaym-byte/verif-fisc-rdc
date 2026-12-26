import { useState } from 'react';
import { Alerte, Pli, Txt } from '../ui/kit';
import { agentCourant, nomAgent, sauverAgent, type Agent } from '../state/store';
import { renommerProfil, supprimerProfilCourant } from '../storage/db';
import { confirmer } from '../ui/dialogue';

/** Fiche de l'agent connecté : signe les avis, rapports et feuilles de travail. */
export function ProfilAgent({ onSupprime }: { onSupprime: () => void }) {
  const [a, setA] = useState<Agent>(agentCourant());
  const [ok, setOk] = useState('');
  const set = (k: keyof Agent) => (v: string) => { setA({ ...a, [k]: v }); setOk(''); };
  return (
    <Pli icone="👤" titre="Mon profil d’agent DGI" resume={nomAgent() || 'À compléter'}>
      <Alerte niveau="info">Identification locale. Ces informations signent vos avis, rapports et feuilles de travail ; elles restent chiffrées sur cet appareil.</Alerte>
      <div className="grid">
        <Txt label="Nom" value={a.nom} onChange={set('nom')} />
        <Txt label="Post-nom" value={a.postnom} onChange={set('postnom')} />
        <Txt label="Prénom" value={a.prenom} onChange={set('prenom')} />
        <Txt label="Matricule" value={a.matricule} onChange={set('matricule')} />
        <Txt label="Grade" value={a.grade} onChange={set('grade')} />
        <Txt label="Fonction" value={a.fonction} onChange={set('fonction')} />
        <Txt label="Service / Direction" value={a.service} onChange={set('service')} />
        <Txt label="Brigade" value={a.brigade} onChange={set('brigade')} />
        <Txt label="Chef de brigade" value={a.chefBrigade} onChange={set('chefBrigade')} />
      </div>
      {ok && <Alerte niveau="ok">{ok}</Alerte>}
      <div className="row gap wrap">
        <button className="btn primary" onClick={async () => {
          await sauverAgent(a);
          await renommerProfil(`${a.nom} ${a.prenom}`.trim() + (a.matricule ? ` (${a.matricule})` : ''));
          setOk('Profil enregistré : ' + nomAgent(a));
        }}>Enregistrer</button>
        <button className="btn danger" onClick={async () => {
          if (!(await confirmer('Supprimer votre profil et TOUS vos dossiers sur cet appareil ? Action irréversible.', 'Supprimer mon profil', true))) return;
          await supprimerProfilCourant();
          onSupprime();
        }}>Supprimer mon profil</button>
      </div>
    </Pli>
  );
}
