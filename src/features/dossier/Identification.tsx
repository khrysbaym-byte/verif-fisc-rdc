import { pctCourt } from '../../engine/num';
import { SUGGESTIONS } from '../../knowledge/villes';
import type { Dossier, Parametres } from '../../state/store';
import { taux } from '../../state/store';
import { Alerte, Card, Sel, Sources, Txt } from '../../ui/kit';
import { impotsPour } from '../../engine/avis';
import { alerteFerie } from '../../engine/dates';
import { controlerProcedure, CAUSES_TAXATION_OFFICE, finDelaiMois, finDelaiJours } from '../../engine/procedure';

type P = { d: Dossier; maj: (p: Partial<Dossier>) => void; params: Parametres };

export function OngletIdentification({ d, maj, params }: P) {
  const mc = (p: Partial<Dossier['contribuable']>) => maj({ contribuable: { ...d.contribuable, ...p } });
  const impotsDispo = impotsPour(d.regime, d.impotsControles);
  return (
    <>
      <Card title="Contribuable (avis de redressement, champs 1 à 4)">
        <div className="grid">
          <Txt label="Nom complet / dénomination (1)" value={d.nom} onChange={(v) => maj({ nom: v })} />
          <Txt label="Sigle" value={d.sigle ?? ''} onChange={(v) => maj({ sigle: v })} />
          <Txt label="NIF – numéro impôt (2)" value={d.numeroImpot} onChange={(v) => maj({ numeroImpot: v })} hint="Format libre : le format officiel du NIF n’a pas été vérifié." />
          <Txt label="Adresse du siège (3)" value={d.adresse} onChange={(v) => maj({ adresse: v })} />
          <Txt label="Ville et province (4)" value={d.ville} onChange={(v) => maj({ ville: v })} liste={SUGGESTIONS} />
          <Txt label="Forme juridique" value={d.formeJuridique} onChange={(v) => maj({ formeJuridique: v })} hint="Société par actions, autre que par actions, droit étranger… (incidences IM)" />
          <Txt label="Activité / secteur" value={d.activite ?? ''} onChange={(v) => maj({ activite: v })} />
        </div>
      </Card>
      <Card title="Identification complémentaire du contribuable">
        <div className="grid">
          <Sel label="Type de personne" value={d.contribuable.typePersonne} onChange={(v) => mc({ typePersonne: v })} options={[{ v: 'morale', l: 'Personne morale (IS)' }, { v: 'physique', l: 'Personne physique (IRPP)' }]} />
          <Sel label="Catégorie" value={d.contribuable.taille} onChange={(v) => mc({ taille: v })} options={[{ v: '', l: '—' }, { v: 'GE', l: 'Grande entreprise' }, { v: 'ME', l: 'Moyenne entreprise' }, { v: 'PE', l: 'Petite entreprise (25 000 001 à 300 000 000 FC)' }, { v: 'micro', l: 'Micro-entreprise (≤ 25 000 000 FC)' }]} />
          <Txt label="RCCM" value={d.contribuable.rccm} onChange={(v) => mc({ rccm: v })} />
          <Txt label="Identification nationale" value={d.contribuable.idNat} onChange={(v) => mc({ idNat: v })} />
          <Txt label="Service gestionnaire (DGE, DPI, CDI…)" value={d.contribuable.centre} onChange={(v) => mc({ centre: v })} />
          <Txt label="Représentant légal" value={d.contribuable.representant} onChange={(v) => mc({ representant: v })} />
          <Txt label="Téléphone" value={d.contribuable.telephone} onChange={(v) => mc({ telephone: v })} />
          <Txt label="E-mail" value={d.contribuable.email} onChange={(v) => mc({ email: v })} />
          <Txt label="Début d’activité" type="date" value={d.contribuable.dateDebutActivite} onChange={(v) => mc({ dateDebutActivite: v })} />
        </div>
        <p className="tiny">
          Vérification du NIF sur le site officiel de la DGI (ouverture dans le navigateur ; aucune donnée n’est transmise par l’application) :{' '}
          <a href="https://e-nif.dgirdc.cd" target="_blank" rel="noopener noreferrer">e-nif.dgirdc.cd</a> (« Rechercher un NIF »). La fiche peut aussi être importée depuis Excel (onglet Pièces et données).
        </p>
        <Sources sources={[{ doc: 'CI2023', loc: 'p. 423', art: 'art. 1er Loi 004/2003 (Numéro Impôt)' }]} />
      </Card>
      <Card title="Régime d’imposition de la période contrôlée">
        <Sel label="Régime" value={d.regime} onChange={(v) => maj({ regime: v, impotsControles: [] })} options={[
          { v: 'OL69', l: 'Impôts cédulaires – OL 69/009 (IBP, IPR, IM, IBPPE)' }, { v: 'L23053', l: 'Loi n° 23/053 du 30/11/2023 (IS, IRPP)' }]} />
        {d.regime === 'L23053' && !params.dateLoi23053 && <Alerte niveau="alerte">Date d’entrée en vigueur de la Loi 23/053 non renseignée (Paramètres) : je ne peux pas confirmer que la période relève de ce régime.</Alerte>}
        {params.dateLoi23053 && d.periodeDebut && (
          (d.regime === 'OL69' && d.periodeDebut >= params.dateLoi23053) || (d.regime === 'L23053' && d.periodeFin && d.periodeFin < params.dateLoi23053)
        ) && <Alerte niveau="alerte">La période saisie ne semble pas correspondre au régime choisi (date d’entrée en vigueur saisie : {params.dateLoi23053}).</Alerte>}
        <Sources sources={[{ doc: 'LOI23053', loc: 'p. 44', art: 'art. 153' }, { doc: 'ISIRPP' }]} />
      </Card>
      <Card title="Mission">
        <div className="grid">
          <Sel label="Type de contrôle" value={d.typeControle} onChange={(v) => maj({ typeControle: v })} options={[
            { v: 'csp', l: 'Contrôle sur pièces' }, { v: 'general', l: 'Vérification générale' }, { v: 'ponctuel', l: 'Vérification ponctuelle' },
            { v: 'inopine', l: 'Vérification inopinée' }, { v: 'contre', l: 'Contre-vérification (2nd degré, art. 45)' }]} />
          <Txt label="Période contrôlée – du (13)" type="date" value={d.periodeDebut} onChange={(v) => maj({ periodeDebut: v })} />
          <Txt label="au (14)" type="date" value={d.periodeFin} onChange={(v) => maj({ periodeFin: v })} />
        </div>
        <div className="field"><span className="lbl">Impôts contrôlés (15)</span>
          <div className="chips">
            {impotsDispo.map((i) => (
              <label key={i.id} className={'chip' + (d.impotsControles.includes(i.id) ? ' on' : '')}>
                <input type="checkbox" checked={d.impotsControles.includes(i.id)} onChange={(e) => maj({ impotsControles: e.target.checked ? [...d.impotsControles, i.id] : d.impotsControles.filter((x) => x !== i.id) })} />
                {i.id}
              </label>
            ))}
          </div>
        </div>
        <div className="grid">
          <Txt label="Ordre de vérification n° (5)" value={d.ordreRef} onChange={(v) => maj({ ordreRef: v })} />
          <Txt label="du (6)" type="date" value={d.ordreDate} onChange={(v) => maj({ ordreDate: v })} />
          <Txt label="Qualité de l’autorité signataire (7)" value={d.ordreAutorite} onChange={(v) => maj({ ordreAutorite: v })} />
          <Txt label="Avis de vérification n° (8)" value={d.avisRef} onChange={(v) => maj({ avisRef: v })} />
          <Txt label="du (9)" type="date" value={d.avisDate} onChange={(v) => maj({ avisDate: v })} />
          <Txt label="Réceptionné le (10)" type="date" value={d.avisRecu} onChange={(v) => maj({ avisRecu: v })} />
          <Txt label="Début de la vérification sur place (11)" type="date" value={d.debutVerif} onChange={(v) => maj({ debutVerif: v })} />
          <Txt label="Dernière intervention (12)" type="date" value={d.finVerif} onChange={(v) => maj({ finVerif: v })} />
          <Txt label="Première intervention (16)" type="date" value={d.premiereIntervention} onChange={(v) => maj({ premiereIntervention: v })} />
          <Txt label="Responsable présent (17)" value={d.responsable} onChange={(v) => maj({ responsable: v })} />
          <Txt label="Qualité du responsable (19)" value={d.responsableQualite} onChange={(v) => maj({ responsableQualite: v })} />
          <Txt label="Conseil présent (18)" value={d.conseil} onChange={(v) => maj({ conseil: v })} />
          <Txt label="Qualité du conseil (20)" value={d.conseilQualite} onChange={(v) => maj({ conseilQualite: v })} />
          <Txt label="Réunion de synthèse le (22)" type="date" value={d.syntheseDate} onChange={(v) => maj({ syntheseDate: v })} />
          <Txt label="Présents à la synthèse (23-24)" value={d.synthesePresents} onChange={(v) => maj({ synthesePresents: v })} />
        </div>
      </Card>
      <Card title="Notes de travail">
        <textarea rows={5} value={d.notes} onChange={(e) => maj({ notes: e.target.value })} placeholder="Constats, pistes issues du contrôle sur pièces, documents demandés…" />
      </Card>
      <p className="tiny muted">Taux IBP/IS utilisé : {pctCourt(taux(params, d.regime === 'OL69' ? 'ibp.taux' : 'is.taux'))}.</p>
    </>
  );
}

export function OngletProcedure({ d, maj, params }: P) {
  const constats = controlerProcedure(
    { ...d, avisRecuContribuable: undefined },
    { avis: taux(params, 'proc.delai.avis'), inopineMois: taux(params, 'proc.inopine.periode'), rappelAns: taux(params, 'proc.rappel'), observations: taux(params, 'proc.delai.observations') },
  );
  return (
    <>
      <Card title="Contrôles de procédure">
        <div className="grid">
          <label className="field row gap"><input type="checkbox" checked={d.dejaVerifieGeneral} onChange={(e) => maj({ dejaVerifieGeneral: e.target.checked })} /> La période a déjà fait l’objet d’une vérification générale</label>
          {d.typeControle === 'contre' && <Txt label="Fondement de l’art. 45 (décision judiciaire / enquête)" value={d.motifArt45} onChange={(v) => maj({ motifArt45: v })} />}
          <Txt label="Date de notification de l’avis de redressement" type="date" value={d.notification} onChange={(v) => maj({ notification: v })} />
        </div>
        {constats.map((c, i) => <Alerte key={i} niveau={c.niveau}>{c.texte} <span className="tiny muted">— {c.source}</span></Alerte>)}
      </Card>
      <Card title="Taxation d’office : cas de l’article 41">
        <ul className="pts">{CAUSES_TAXATION_OFFICE.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className="tiny">Procédure unilatérale (avis de taxation d’office, art. 42), sans le délai de 20 jours de l’article 37 ; pénalité de 50 % (100 % en récidive).</p>
        <Sources sources={[{ doc: 'JJL' }, { doc: 'ANX1', loc: 'I. Procédures' }]} />
      </Card>
      {d.notification && (
        <Card title="Échéancier après notification (indicatif)">
          <ul className="pts">
            <li>Observations motivées : 20 jours à compter du premier jour ouvrable qui suit la réception de l’avis (art. 37 et 110 bis), soit le {finDelaiJours(d.notification, 20).split('-').reverse().join('/')} si l’avis est reçu le jour de la notification.</li>
            <li>Après mise en recouvrement : paiement dans les 15 jours de la réception de l’AMR.</li>
            <li>Réclamation : trois mois à partir de la déclaration ou de la réception de l’AMR, sous peine de déchéance (art. 104). Exemple pour un AMR reçu le jour de la notification : {finDelaiMois(d.notification, 3).split('-').reverse().join('/')}.{alerteFerie(finDelaiMois(d.notification, 3)) && ' ' + alerteFerie(finDelaiMois(d.notification, 3)) + '.'}</li>
            <li>Rejet de la réclamation (décision, ou silence de trois mois) : recours devant la Cour administrative d’appel dans les trois mois, sous peine de déchéance (art. 105 et 108).</li>
            <li>Jours fériés : la date limite passe au premier jour ouvrable suivant (art. 110 bis). L’application ne déplace la date que pour les samedis et dimanches.</li>
            <li>Sursis de recouvrement : versement d’un dixième du supplément contesté ; exclu en cas de taxation d’office (art. 110).</li>
          </ul>
          <Sources sources={[{ doc: 'CI2023', loc: 'p. 440, 454, 473 à 478', art: 'art. 37, 60, 104, 105, 108, 110, 110 bis Loi 004/2003' }, { doc: 'JJL' }]} />
        </Card>
      )}
    </>
  );
}
