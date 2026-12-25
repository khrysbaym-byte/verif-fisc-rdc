import { afterAll, describe, expect, it } from 'vitest';
import { controler, depuisBanque, noter, nouvelExamen, nouvelleQuestion, periode, statistiques, sujetPour, type Examen } from '../../engine/examen';
import { banqueFixe } from '../../knowledge/quiz/banque';
import { accorder, codeDemande, codeValide, deverrouiller, inscrire, lireAccord, lireDemande, nouveauCode, nouvellePaire, verifierAccord } from './identite';
import { ClientParticipant, SalleExaminateur, type Stock } from './salle';
import { BusMemoire, correspond } from './transport';

const examen = (o: Partial<Examen> = {}): Examen => ({
  ...nouvelExamen(), titre: 'Examen TVA', consigne: 'Sans document.', etat: 'valide',
  questions: [
    { ...nouvelleQuestion('qcm'), id: 'q1', enonce: 'Taux normal ?', choix: ['SECRETBON 16 %', '18 %', '20 %'], bonne: 0, points: 2, secondes: 60, correction: 'SECRETCORRIGE' },
    { ...nouvelleQuestion('vraifaux'), id: 'q2', enonce: 'Vrai ou faux ?', bonne: 1, points: 1, secondes: 60 },
    { ...nouvelleQuestion('calcul'), id: 'q3', enonce: '16 % de 1 000 000 ?', reponse: 160000, points: 3, secondes: 60 },
    { ...nouvelleQuestion('libre'), id: 'q4', enonce: 'Expliquez la déduction.', points: 4, secondes: 60 },
  ], ...o,
});
const bonneReponse = (ex: Examen, pid: string, i: number) => { const s = sujetPour(ex, pid)[i], q = ex.questions.find((x) => x.id === s.id)!; return q.choix ? String(s.choix!.indexOf(q.choix[q.bonne!])) : q.type === 'calcul' ? '160 000' : 'Texte'; };

describe('Règles de l’examen', () => {
  it('sujet stable par participant, sans aucune bonne réponse', () => {
    const ex = examen();
    expect(sujetPour(ex, 'A')).toEqual(sujetPour(ex, 'A'));
    const cles = new Set(sujetPour(ex, 'A').flatMap((q) => Object.keys(q)));
    expect([...cles].sort()).toEqual(['choix', 'enonce', 'id', 'points', 'secondes', 'type']);
    expect(new Set(Array.from({ length: 30 }, (_, i) => sujetPour(ex, 'p' + i).map((q) => q.id).join())).size).toBeGreaterThan(5);
    expect(sujetPour({ ...ex, nombre: 2 }, 'A')).toHaveLength(2);
  });
  it('note malgré l’ordre mélangé, pondère et attend la note des réponses libres', () => {
    const ex = examen();
    for (const pid of ['A', 'B', 'C', 'D']) {
      const n = noter(ex, pid, [0, 1, 2, 3].map((i) => bonneReponse(ex, pid, i)));
      expect([n.points, n.total, n.attente]).toEqual([6, 10, 1]);
      expect(noter(ex, pid, [0, 1, 2, 3].map((i) => bonneReponse(ex, pid, i)), { q4: 3 }).sur20).toBe(18);
      expect(noter(ex, pid, []).points).toBe(0); expect(noter(ex, pid, []).attente).toBe(0);
    }
    const s = statistiques([noter(ex, 'A', [0, 1, 2, 3].map((i) => bonneReponse(ex, 'A', i)), { q4: 4 }), noter(ex, 'B', [])]);
    expect(s.moyenne).toBe(10); expect(s.questions.every((q) => q.reussite === 0.5)).toBe(true);
  });
  it('contrôles avant validation et horaires', () => {
    expect(controler(examen())).toEqual([]);
    expect(controler({ ...examen(), titre: '' }).length).toBe(1);
    expect(controler({ ...examen(), questions: [nouvelleQuestion('qcm')] }).length).toBeGreaterThanOrEqual(2);
    expect(controler({ ...examen(), nombre: 9 })[0]).toContain('4');
    const t = new Date('2027-01-10T10:00').getTime();
    expect([periode({ du: '2027-01-10T11:00', au: '' }, t), periode({ du: '2027-01-10T09:00', au: '2027-01-10T12:00' }, t), periode({ du: '', au: '2027-01-10T10:00' }, t)]).toEqual(['avant', 'ouvert', 'apres']);
  });
  it('questions de la banque : conversion fidèle', () => {
    const qs = banqueFixe().map(depuisBanque).filter((q) => q !== null);
    expect(qs.length).toBeGreaterThan(200);
    expect(controler({ ...examen(), questions: qs })).toEqual([]);
  });
});

describe('Identités', () => {
  it('inscription, accord, falsification, expiration', async () => {
    const admin = await nouvellePaire(), e = await inscrire({ nom: 'Examinateur Un', fonction: 'Formateur', mail: 'a@exemple.cd' }, 'motdepasse1');
    expect(await deverrouiller(e, 'faux')).toBeNull(); expect(await deverrouiller(e, 'motdepasse1')).not.toBeNull();
    const a = lireAccord(await accorder(lireDemande(codeDemande(e))!, admin))!;
    expect((await verifierAccord(a, e.pub, [admin.pub])).ok).toBe(true);
    expect((await verifierAccord(a, e.pub, [(await nouvellePaire()).pub])).ok).toBe(false);
    expect((await verifierAccord({ ...a, corps: a.corps.replace('Examinateur Un', 'Autre') }, e.pub, [admin.pub])).ok).toBe(false);
    expect((await verifierAccord(a, (await nouvellePaire()).pub, [admin.pub])).ok).toBe(false);
    expect((await verifierAccord(a, e.pub, [admin.pub], Date.now() + 400 * 864e5)).ok).toBe(false);
    expect((await verifierAccord(undefined, e.pub, [admin.pub])).ok).toBe(false);
    expect(codeValide(await nouveauCode(e.pub))).toBe(true); expect(codeValide('ABC')).toBe(false);
    expect(correspond('a/r/+', 'a/r/x')).toBe(true); expect(correspond('a/r/+', 'a/r/x/y')).toBe(false);
  });
});

const memoire = (): Stock & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, lire: (k) => m.get(k) ?? null, ecrire: (k, v) => void m.set(k, v), effacer: (k) => void m.delete(k) }; };
const jusqua = async (f: () => unknown, quoi: string, ms = 9000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('Attendu : ' + quoi); await new Promise((r) => setTimeout(r, 20)); } };

describe.concurrent('Salle en direct', () => {
  const ouverts: { fermer(): void }[] = [];
  afterAll(() => { ouverts.splice(0).forEach((x) => x.fermer()); });
  const monter = async (ex: Examen, admins?: string[]) => {
    const bus = new BusMemoire(), e = await inscrire({ nom: 'Prof', fonction: 'Formateur', mail: 'a@exemple.cd' }, 'motdepasse1'), prive = (await deverrouiller(e, 'motdepasse1'))!;
    const s = await SalleExaminateur.ouvrir(ex, e, prive, bus.client(), () => undefined); ouverts.push(s);
    const entrer = async (nom: string, stock = memoire()) => { const canal = bus.client(), p = await ClientParticipant.ouvrir(s.d.code, canal, stock, admins ?? []); ouverts.push(p); await jusqua(() => p.etat || p.refus, 'état de la salle'); if (!p.refus) await p.rejoindre(nom, 'M-' + nom); return { p, canal, stock }; };
    return { bus, e, s, entrer, prive };
  };
  it('trois participants : départ commun, coupure, temps ajouté, pause, clôture, notes', async () => {
    const ex = examen({ affichage: 'cloture' });
    const { s, bus, entrer } = await monter(ex);
    const a = await entrer('Alpha'), b = await entrer('Beta'), c = await entrer('Gamma');
    await jusqua(() => s.actifs().length === 3 && a.p.etat!.presents.length === 3, 'trois présents');
    expect(a.p.c!.sujet).toBeUndefined();
    await s.lancer();
    await jusqua(() => [a, b, c].every((x) => x.p.c!.sujet), 'sujets reçus');
    expect(a.p.avantDebut).toBeGreaterThan(0); a.p.repondre('0'); expect(a.p.c!.finQ).toBeUndefined();
    await jusqua(() => [a, b, c].every((x) => x.p.resteQ > 0), 'première question');
    // Beta perd le réseau et continue.
    b.canal.coupe = true;
    for (const x of [a, b]) for (let i = 0; i < 4; i++) { x.p.repondre(bonneReponse(ex, x.p.c!.pid, i)); if (!(x === a && i === 2)) x.p.valider(); else { // Alpha : pause et temps ajouté à la 3e question
      const r = x.p.resteQ; await s.pause(); await jusqua(() => a.p.etat!.phase === 'pause', 'pause'); a.p.repondre('zzz'); expect(a.p.c!.reponses[2]).not.toBe('zzz');
      await s.ajouter(2); await s.reprise(); await jusqua(() => a.p.etat!.phase === 'cours', 'reprise'); expect(a.p.resteQ).toBeGreaterThan(r + 110); x.p.valider(); } }
    await jusqua(() => s.d.participants[a.p.c!.pid].copie?.rendue && a.p.c!.recuN === a.p.c!.n, 'copie d’Alpha');
    expect(s.d.participants[b.p.c!.pid].copie).toBeUndefined();
    b.canal.coupe = false;
    await jusqua(() => s.d.participants[b.p.c!.pid].copie?.rendue, 'copie de Beta après coupure');
    c.p.visibilite(true); c.p.visibilite(false);
    await jusqua(() => s.d.participants[c.p.c!.pid].sorties === 1, 'sortie signalée');
    await s.message('Encore dix minutes'); await jusqua(() => c.p.etat!.msg?.t === 'Encore dix minutes', 'message');
    expect(a.p.c!.note).toBeUndefined();
    s.noterLibre(a.p.c!.pid, 'q4', 4);
    await s.clore();
    await jusqua(() => c.p.c!.rendue && s.d.participants[c.p.c!.pid].copie?.rendue, 'copie de Gamma ramassée');
    await jusqua(() => a.p.c!.note, 'note d’Alpha');
    expect(a.p.c!.note!.sur20).toBe(20); expect(a.p.c!.note!.lignes!.filter((l) => l.attendu)).toHaveLength(3);
    expect(b.p.c!.note).toBeUndefined(); // réponse libre pas encore notée
    // Le relais n'a vu ni nom, ni énoncé, ni corrigé, ni code.
    const vu = bus.journal.map((x) => x.s + x.t).join('');
    for (const secret of ['Alpha', 'SECRETBON', 'SECRETCORRIGE', 'Taux normal', s.d.code.replace(/-/g, '')]) expect(vu).not.toContain(secret);
  }, 30_000);
  it('le participant ne reçoit jamais les bonnes réponses avant la clôture ; reprise après fermeture', async () => {
    const { s, entrer, bus } = await monter(examen({ affichage: 'immediate', questions: examen().questions.slice(0, 3) }));
    const a = await entrer('Alpha');
    await jusqua(() => s.actifs().length === 1, 'présence'); await s.lancer(); await jusqua(() => a.p.resteQ > 0, 'départ');
    a.p.repondre(bonneReponse(s.d.examen, a.p.c!.pid, 0)); a.p.valider();
    a.p.fermer(); // téléphone fermé puis rouvert
    const p2 = await ClientParticipant.ouvrir(s.d.code, bus.client(), a.stock, []); ouverts.push(p2);
    expect(p2.c!.i).toBe(1); expect(p2.c!.pid).toBe(a.p.c!.pid);
    p2.valider(); p2.valider();
    await jusqua(() => p2.c!.note, 'note immédiate');
    expect(p2.c!.note!.lignes).toBeUndefined();
    const garde = [...a.stock.m.values()].join('');
    expect(garde).not.toContain('SECRETCORRIGE'); expect(garde).not.toMatch(/"(bonne|tolerance|correction|attendu)"/);
    await s.clore(); await jusqua(() => p2.c!.note!.lignes, 'corrigé après clôture');
  }, 30_000);
  it('accord exigé, intrus rejeté, exclusion et retard refusés, copie de secours', async () => {
    const admin = await nouvellePaire();
    const x = await monter(examen({ retard: false }), [admin.pub]);
    expect((await x.entrer('Alpha')).p.refus).toContain('accord');
    const y = await monter(examen({ retard: false }));
    const a = await y.entrer('Alpha'), b = await y.entrer('Beta');
    await jusqua(() => y.s.actifs().length === 2, 'présences');
    // Un participant connaît la clé de salle : il ne peut pourtant pas se faire passer pour l'examinateur.
    const faux = await inscrire({ nom: 'Faux', fonction: '', mail: '' }, 'motdepasse2');
    const fauxS = await SalleExaminateur.reprendre({ ...structuredClone(y.s.d), examen: { ...y.s.d.examen, titre: 'PIRATE' } }, faux, (await deverrouiller(faux, 'motdepasse2'))!, y.bus.client(), () => undefined); ouverts.push(fauxS);
    await new Promise((r) => setTimeout(r, 300)); expect(b.p.etat!.examen.titre).toBe('Examen TVA'); fauxS.fermer();
    await y.s.exclure(b.p.c!.pid); await jusqua(() => b.p.refus, 'exclusion');
    await y.s.lancer(); await jusqua(() => a.p.c!.sujet, 'sujet');
    const r = await y.entrer('Retard'); await jusqua(() => r.p.refus, 'retard refusé'); expect(r.p.refus).toContain('retardataires');
    a.canal.coupe = true; a.p.rendre();
    const code = await a.p.codeCopie(); expect(await y.s.importerCopie(code)).toBe(true); expect(y.s.d.participants[a.p.c!.pid].copie!.rendue).toBe(true);
    expect(await y.s.importerCopie('VFC.nimporte')).toBe(false);
  }, 30_000);
});
