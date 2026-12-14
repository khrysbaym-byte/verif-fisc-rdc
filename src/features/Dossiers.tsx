import { useEffect, useRef, useState } from 'react';
import { confirmer } from '../ui/dialogue';
import { listerDossiers, nouveauDossier, sauverDossier, supprimerDossier, type Dossier, type Parametres } from '../state/store';
import { Alerte, Card, Tabs } from '../ui/kit';
import { OngletIdentification, OngletProcedure } from './dossier/Identification';
import { OngletCSP } from './dossier/CSP';
import { OngletBalance } from './dossier/Balance';
import { OngletSurPlace } from './dossier/SurPlace';
import { OngletChefs } from './dossier/Chefs';
import { OngletAvis } from './dossier/Avis';
import { OngletControle } from './dossier/Controle';
import { OngletPieces } from './dossier/Pieces';
import { OngletRapport } from './dossier/Rapport';

type Ong = 'ident' | 'pieces' | 'controle' | 'proc' | 'csp' | 'balance' | 'place' | 'chefs' | 'avis' | 'rapport';

export function Dossiers({ params }: { params: Parametres }) {
  const [liste, setListe] = useState<Dossier[] | null>(null);
  const [courant, setCourant] = useState<Dossier | null>(null);
  const charger = () => listerDossiers().then(setListe);
  useEffect(() => {
    charger();
  }, []);

  if (courant) return <DossierVue initial={courant} params={params} onFermer={() => { setCourant(null); charger(); }} />;
  return (
    <div>
      <div className="row between">
        <h2 className="h2">Dossiers de contrôle</h2>
        <button className="btn primary" onClick={async () => {
          const d = nouveauDossier();
          await sauverDossier(d);
          setCourant(d);
        }}>+ Nouveau dossier</button>
      </div>
      {liste === null && <p>Chargement…</p>}
      {liste?.length === 0 && (
        <Alerte niveau="info">Aucun dossier. Créez un dossier pour suivre une mission : identification du contribuable (NIF), pièces, contrôle guidé par impôt, procédure, chefs de redressement, avis et rapport de vérification (PDF).</Alerte>
      )}
      <div className="cards">
        {liste?.map((d) => (
          <button key={d.id} className="dcard" onClick={() => setCourant(d)}>
            <b>{d.nom || '(dossier sans nom)'}</b>
            <span className="muted tiny">{d.numeroImpot ? 'NIF ' + d.numeroImpot + ' · ' : ''}{libType(d.typeControle)} · {d.periodeDebut || '…'} → {d.periodeFin || '…'}</span>
            <span className="tiny">{d.chefs.length} chef(s) de redressement · modifié le {new Date(d.modifieLe).toLocaleDateString('fr-FR')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export const libType = (t: Dossier['typeControle']) =>
  ({ csp: 'Contrôle sur pièces', general: 'Vérification générale', ponctuel: 'Vérification ponctuelle', inopine: 'Vérification inopinée', contre: 'Contre-vérification (art. 45)' })[t];

function DossierVue({ initial, params, onFermer }: { initial: Dossier; params: Parametres; onFermer: () => void }) {
  const [d, setD] = useState<Dossier>(initial);
  const [ong, setOng] = useState<Ong>('ident');
  const [etat, setEtat] = useState<'ok' | 'enregistrement' | 'erreur'>('ok');
  const t = useRef<number | undefined>(undefined);
  const premier = useRef(true);

  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    setEtat('enregistrement');
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => {
      sauverDossier(d).then(() => setEtat('ok')).catch(() => setEtat('erreur'));
    }, 400);
  }, [d]);

  const maj = (p: Partial<Dossier> | ((x: Dossier) => Partial<Dossier>)) => setD((x) => ({ ...x, ...(typeof p === 'function' ? p(x) : p) }));

  return (
    <div>
      <div className="row between wrap">
        <button className="btn small" onClick={async () => { window.clearTimeout(t.current); await sauverDossier(d); onFermer(); }}>← Dossiers</button>
        <span className={'tiny ' + (etat === 'erreur' ? 'err' : 'muted')}>{etat === 'ok' ? '✓ Enregistré (chiffré)' : etat === 'enregistrement' ? 'Enregistrement…' : 'Erreur d’enregistrement'}</span>
      </div>
      <h2 className="h2">{d.nom || 'Nouveau dossier'}</h2>
      <Tabs value={ong} onChange={setOng} tabs={[
        { v: 'ident', l: 'Contribuable' }, { v: 'pieces', l: `Pièces et données (${d.pieces.length})` }, { v: 'controle', l: 'Contrôle guidé' },
        { v: 'proc', l: 'Procédure' }, { v: 'csp', l: 'Contrôle sur pièces' }, { v: 'balance', l: 'Balance' },
        { v: 'place', l: 'Sur place' }, { v: 'chefs', l: `Redressements (${d.chefs.length})` }, { v: 'avis', l: 'Avis' }, { v: 'rapport', l: 'Rapport' }]} />
      {ong === 'ident' && <OngletIdentification d={d} maj={maj} params={params} />}
      {ong === 'pieces' && <OngletPieces d={d} maj={maj} />}
      {ong === 'controle' && <OngletControle d={d} maj={maj} params={params} />}
      {ong === 'rapport' && <OngletRapport d={d} maj={maj} params={params} />}
      {ong === 'proc' && <OngletProcedure d={d} maj={maj} params={params} />}
      {ong === 'csp' && <OngletCSP d={d} maj={maj} params={params} />}
      {ong === 'balance' && <OngletBalance d={d} maj={maj} />}
      {ong === 'place' && <OngletSurPlace d={d} maj={maj} />}
      {ong === 'chefs' && <OngletChefs d={d} maj={maj} params={params} />}
      {ong === 'avis' && <OngletAvis d={d} maj={maj} params={params} />}
      <Card title="Supprimer le dossier">
        <button className="btn danger small" onClick={async () => {
          if (await confirmer('Supprimer définitivement ce dossier ?', 'Supprimer')) {
            window.clearTimeout(t.current);
            await supprimerDossier(d.id);
            onFermer();
          }
        }}>Supprimer</button>
      </Card>
    </div>
  );
}
