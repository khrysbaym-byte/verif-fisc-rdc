import { useState } from 'react';
import { CAS } from '../../knowledge/entrainement';
import { Alerte, Card, SaisieNombre, Sources } from '../../ui/kit';
import { fmt, lireNombre } from '../../engine/num';

export function CorrigesListe() {
  const [rep, setRep] = useState<Record<string, string>>({});
  const [vu, setVu] = useState<Record<string, boolean>>({});
  const score = CAS.filter((c) => vu[c.id] && Math.abs(lireNombre(rep[c.id]) - c.reponse) <= 1).length;
  return (
    <div>
      <Alerte niveau="info">Cas tirés des exercices corrigés ENF fournis (séries A et D, annexe 1). Saisissez votre réponse puis vérifiez. Score : {score} / {CAS.filter((c) => vu[c.id]).length} vérifié(s).</Alerte>
      {CAS.map((c, i) => {
        const ok = Math.abs(lireNombre(rep[c.id]) - c.reponse) <= 1;
        return (
          <Card key={c.id} title={`${i + 1}. ${c.titre}`}>
            <p>{c.enonce}</p>
            <p><b>{c.question}</b></p>
            <div className="row gap wrap">
              <SaisieNombre signe label="Votre réponse" className="w12" valeur={rep[c.id] ?? ''} onValeur={(v) => setRep({ ...rep, [c.id]: v })} placeholder="Votre réponse" />
              <button className="btn" onClick={() => setVu({ ...vu, [c.id]: true })}>Vérifier</button>
            </div>
            {vu[c.id] && (
              <>
                <Alerte niveau={ok ? 'ok' : 'erreur'}>{ok ? 'Exact.' : `Réponse du corrigé : ${fmt(c.reponse)}`}</Alerte>
                <ol className="pts">{c.correction.map((l, k) => <li key={k} className="mono-ish">{l}</li>)}</ol>
              </>
            )}
            <Sources sources={[c.source]} />
          </Card>
        );
      })}
    </div>
  );
}
