// Déroulement d'un examen en direct, des deux côtés, sans interface.
// Examinateur : signe chaque état de la salle, envoie son sujet à chacun, corrige sur son appareil.
// Participant : vérifie la signature, garde tout sur son téléphone, renvoie sa copie jusqu'à l'accusé de réception.
import { chiffrer, dechiffrer, type Enveloppe } from '../../storage/crypto';
import { dureeSujet, noter, periode, sujetPour, type Affichage, type Examen, type NoteCopie, type QuestionSujet } from '../../engine/examen';
import { ADMINS_EXAMENS, cleCommune, codeValide, deurl, empreinte, nettoyer, nouveauCode, nouvellePaire, ouvrirCode, pidDe, signer, url, verifier, verifierAccord, type Autorisation, type Examinateur, type Paire } from './identite';
import type { EtatReseau, Transport } from './transport';

export type Phase = 'salle' | 'cours' | 'pause' | 'clos';
export interface EtatSalle {
  seq: number; phase: Phase; examinateur: { nom: string; fonction: string; mail: string }; pub: string; ecdh: string; accord?: Autorisation;
  examen: { id: string; titre: string; consigne: string; nb: number; dureeS: number; affichage: Affichage; corriges: boolean; au: string };
  debutA: number; finA: number; extraS: number; msg?: { id: number; t: string }; presents: string[]; publie: boolean;
}
export interface Copie { n: number; reponses: string[]; temps: number[]; rendue: boolean; tardive?: boolean }
export interface ParticipantSalle {
  pid: string; pub: string; nom: string; matricule: string; arriveA: number; vuA: number; i: number; sorties: number; horsS: number;
  aSujet: boolean; noteV: string; copie?: Copie; manuelles: Record<string, number>; exclu?: boolean;
}
export interface SalleSauvee {
  id: string; examen: Examen; code: string; ecdh: Paire; phase: Phase; debutA: number; finA: number; resteMs: number; extraS: number;
  msg?: { id: number; t: string }; publie: boolean; participants: Record<string, ParticipantSalle>; ouverteLe: string; clotureLe?: string; essai?: boolean;
}
export interface NoteRecue { v: string; points: number; total: number; sur20: number; lignes?: { enonce: string; reponse: string; attendu: string; points: number; sur: number; correction?: string }[] }

type VersExaminateur =
  | { k: 'pouls'; nom: string; matricule: string; t0: number; i: number; sujet: boolean; sorties: number; hors: number; note: string }
  | { k: 'copie'; nom: string; matricule: string; i: number; sorties: number; hors: number; copie: Copie };
type VersParticipant = { k: 'pong'; t0: number; t1: number } | { k: 'sujet'; q: QuestionSujet[] } | { k: 'recu'; n: number } | { k: 'note'; note: NoteRecue } | { k: 'refus'; motif: string };

const RACINE = 'vfrdc/x1/';
const court = (s: string, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

abstract class Observable {
  private suivis = new Set<() => void>();
  version = 0;
  abonner = (f: () => void) => { this.suivis.add(f); return () => { this.suivis.delete(f); }; };
  instantane = () => this.version;
  protected change() { this.version++; this.suivis.forEach((f) => f()); }
}
/** Même message reçu par les deux relais : traité une seule fois. */
class DejaVu { private s = new Set<string>(); nouveau(id: string) { if (this.s.has(id)) return false; this.s.add(id); if (this.s.size > 4000) this.s = new Set([...this.s].slice(-1500)); return true; } }

export class SalleExaminateur extends Observable {
  reseau: EtatReseau = 'connexion';
  private cles = new Map<string, Promise<CryptoKey>>();
  private vus = new DejaVu();
  private seq = Date.now();
  private minuteur: ReturnType<typeof setInterval> | undefined;
  private dernierEtat = 0;
  private fermee = false;
  private constructor(public d: SalleSauvee, private qui: Examinateur, private prive: JsonWebKey, private canal: Transport, private salle: string, private cle: CryptoKey, private sauver: (d: SalleSauvee) => void) { super(); }

  static async ouvrir(examen: Examen, qui: Examinateur, prive: JsonWebKey, canal: Transport, sauver: (d: SalleSauvee) => void, essai = false): Promise<SalleExaminateur> {
    const code = await nouveauCode(qui.pub);
    return SalleExaminateur.reprendre({ id: nettoyer(code).slice(0, 6) + Date.now().toString(36), examen: structuredClone(examen), code, ecdh: await nouvellePaire('ECDH'), phase: 'salle', debutA: 0, finA: 0, resteMs: 0, extraS: 0, publie: false, participants: {}, ouverteLe: new Date().toISOString(), essai }, qui, prive, canal, sauver);
  }
  static async reprendre(d: SalleSauvee, qui: Examinateur, prive: JsonWebKey, canal: Transport, sauver: (d: SalleSauvee) => void): Promise<SalleExaminateur> {
    const { salle, cle } = await ouvrirCode(d.code);
    const s = new SalleExaminateur(d, qui, prive, canal, salle, cle, sauver);
    canal.surEtat((e) => { s.reseau = e; if (e === 'connecte') void s.emettre(); s.change(); });
    s.reseau = canal.etat;
    canal.abonner(`${RACINE}${salle}/c`, (_, t) => void s.recevoir(t));
    canal.abonner(`${RACINE}${salle}/r/+`, (_, t) => void s.recevoir(t));
    s.minuteur = setInterval(() => s.pas(), 1000);
    await s.emettre(); s.enregistrer();
    return s;
  }

  private enregistrer() { this.sauver(this.d); this.change(); }
  private get etat(): EtatSalle {
    const { examen: x, phase, debutA, finA, extraS, msg, publie } = this.d;
    return {
      seq: (this.seq = Math.max(this.seq + 1, Date.now())), phase, examinateur: { nom: this.qui.nom, fonction: this.qui.fonction, mail: this.qui.mail }, pub: this.qui.pub, ecdh: this.d.ecdh.pub, accord: this.qui.autorisation,
      examen: { id: x.id, titre: x.titre, consigne: x.consigne, nb: x.nombre > 0 ? Math.min(x.nombre, x.questions.length) : x.questions.length, dureeS: dureeSujet(x), affichage: x.affichage, corriges: x.corriges, au: x.au },
      debutA, finA, extraS, msg, publie, presents: this.actifs().map((p) => p.nom).slice(0, 200),
    };
  }
  private async emettre() {
    if (this.fermee) return;
    this.dernierEtat = Date.now();
    const corps = JSON.stringify(this.etat);
    const env = await chiffrer(this.cle, { corps, sig: await signer(this.prive, 'salle:' + corps) });
    if (!this.fermee) this.canal.publier(`${RACINE}${this.salle}/e`, JSON.stringify(env), true);
  }
  private pas() {
    const t = Date.now();
    if (this.d.phase === 'cours' && t >= this.d.finA) void this.clore();
    else if (this.d.phase !== 'clos' && periode({ du: '', au: this.d.examen.au }, t) === 'apres') void this.clore();
    if (t - this.dernierEtat > 5000) void this.emettre();
    this.change();
  }
  private clePour(pub: string) { let k = this.cles.get(pub); if (!k) { k = cleCommune(this.d.ecdh.prive, pub); this.cles.set(pub, k); } return k; }
  private async repondre(p: { pid: string; pub: string }, m: VersParticipant) {
    if (!this.fermee) this.canal.publier(`${RACINE}${this.salle}/p/${p.pid}`, JSON.stringify(await chiffrer(await this.clePour(p.pub), m)));
  }
  private async recevoir(texte: string): Promise<boolean> {
    if (!texte) return false;
    try {
      const env = JSON.parse(texte) as Enveloppe;
      if (!this.vus.nouveau(env.iv)) return false;
      const { pub, e } = await dechiffrer<{ pub: string; e: Enveloppe }>(this.cle, env);
      const m = await dechiffrer<VersExaminateur>(await this.clePour(pub), e);
      await this.traiter(await pidDe(pub), pub, m);
      return true;
    } catch { return false; } // message étranger ou altéré
  }
  private async traiter(pid: string, pub: string, m: VersExaminateur) {
    let p = this.d.participants[pid];
    const nouveau = !p;
    if (!p) {
      if (m.k !== 'copie') {
        const per = periode(this.d.examen);
        const motif = this.d.phase === 'clos' ? 'Cet examen est terminé.' : per === 'avant' ? `L’examen ouvre le ${new Date(this.d.examen.du).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}.` : this.d.phase !== 'salle' && !this.d.examen.retard ? 'L’épreuve a commencé : les retardataires ne sont pas admis.' : '';
        if (motif) return this.repondre({ pid, pub }, { k: 'refus', motif });
      }
      if (Object.keys(this.d.participants).length >= 500) return;
      p = this.d.participants[pid] = { pid, pub, nom: court(m.nom, 80) || 'Sans nom', matricule: court(m.matricule, 40), arriveA: Date.now(), vuA: 0, i: 0, sorties: 0, horsS: 0, aSujet: false, noteV: '', manuelles: {} };
    }
    if (p.exclu) return this.repondre(p, { k: 'refus', motif: 'L’examinateur vous a retiré de la salle.' });
    p.vuA = Date.now(); p.sorties = Math.max(p.sorties, Number(m.sorties) || 0); p.horsS = Math.max(p.horsS, Number(m.hors) || 0);
    if (m.k === 'copie') {
      const c = m.copie;
      if (c && Array.isArray(c.reponses) && (!p.copie || c.n > p.copie.n)) {
        // Une copie rendue ne change plus.
        if (!p.copie?.rendue) p.copie = { n: Number(c.n) || 1, reponses: c.reponses.slice(0, 500).map((x) => String(x ?? '').slice(0, 6000)), temps: (c.temps ?? []).slice(0, 500).map(Number), rendue: !!c.rendue, tardive: this.d.phase === 'clos' && !!this.d.clotureLe && Date.now() - new Date(this.d.clotureLe).getTime() > 60_000 };
        p.i = Number(m.i) || 0; p.aSujet = true;
        this.enregistrer();
      }
      await this.repondre(p, { k: 'recu', n: c.n });
      await this.envoyerNote(p);
    } else {
      p.i = Math.max(p.i, Number(m.i) || 0); p.aSujet = m.sujet;
      if (m.note) p.noteV = m.note;
      await this.repondre(p, { k: 'pong', t0: m.t0, t1: Date.now() });
      if (!m.sujet && this.d.phase !== 'salle' && this.d.phase !== 'clos') await this.repondre(p, { k: 'sujet', q: sujetPour(this.d.examen, pid) });
      await this.envoyerNote(p);
      if (nouveau) this.enregistrer();
    }
    if (nouveau) void this.emettre();
    this.change();
  }
  noteDe(p: ParticipantSalle): NoteCopie { return noter(this.d.examen, p.pid, p.copie?.reponses ?? [], p.manuelles); }
  private noteVisible(p: ParticipantSalle): NoteRecue | null {
    if (!p.copie?.rendue) return null;
    const { affichage, corriges } = this.d.examen, clos = this.d.phase === 'clos';
    if (!(affichage === 'immediate' || (affichage === 'cloture' && clos) || this.d.publie)) return null;
    const n = this.noteDe(p);
    if (n.attente) return null; // réponses libres à noter d'abord
    const detail = corriges && clos; // jamais de corrigé avant la clôture
    return { v: `${n.points}/${n.total}${detail ? 'c' : ''}`, points: n.points, total: n.total, sur20: n.sur20, lignes: detail ? n.lignes.map((l) => ({ enonce: l.q.enonce, reponse: l.lisible, attendu: l.attendu, points: l.points ?? 0, sur: l.q.points, correction: l.q.correction })) : undefined };
  }
  private async envoyerNote(p: ParticipantSalle) { const n = this.noteVisible(p); if (n && n.v !== p.noteV) await this.repondre(p, { k: 'note', note: n }); }
  private envoyerNotes() { for (const p of Object.values(this.d.participants)) void this.envoyerNote(p); }

  // ---- commandes de l'examinateur
  actifs() { return Object.values(this.d.participants).filter((p) => !p.exclu); }
  enLigne(p: ParticipantSalle) { return Date.now() - p.vuA < 25_000; }
  get resteS() { return this.d.phase === 'pause' ? Math.round(this.d.resteMs / 1000) : this.d.phase === 'cours' ? Math.max(0, Math.ceil((this.d.finA - Date.now()) / 1000)) : 0; }
  async lancer() {
    if (this.d.phase !== 'salle') return;
    this.d.phase = 'cours'; this.d.debutA = Date.now() + 5000; this.d.finA = this.d.debutA + dureeSujet(this.d.examen) * 1000;
    this.enregistrer(); await this.emettre();
    for (const p of this.actifs()) await this.repondre(p, { k: 'sujet', q: sujetPour(this.d.examen, p.pid) });
  }
  async pause() { if (this.d.phase !== 'cours') return; this.d.resteMs = this.d.finA - Date.now(); this.d.phase = 'pause'; this.enregistrer(); await this.emettre(); }
  async reprise() { if (this.d.phase !== 'pause') return; this.d.finA = Date.now() + this.d.resteMs; this.d.phase = 'cours'; this.enregistrer(); await this.emettre(); }
  async ajouter(minutes: number) { const s = Math.round(minutes * 60); if (this.d.phase === 'cours') this.d.finA += s * 1000; else if (this.d.phase === 'pause') this.d.resteMs += s * 1000; else return; this.d.extraS += s; this.enregistrer(); await this.emettre(); }
  async message(t: string) { const x = court(t, 400); if (!x) return; this.d.msg = { id: Date.now(), t: x }; this.enregistrer(); await this.emettre(); }
  async clore() { if (this.d.phase === 'clos') return; this.d.phase = 'clos'; this.d.clotureLe = new Date().toISOString(); this.enregistrer(); await this.emettre(); this.envoyerNotes(); }
  async publier() { this.d.publie = true; this.enregistrer(); await this.emettre(); this.envoyerNotes(); }
  noterLibre(pid: string, qid: string, points: number | undefined) { const p = this.d.participants[pid]; if (!p) return; if (points === undefined) delete p.manuelles[qid]; else p.manuelles[qid] = points; this.enregistrer(); void this.envoyerNote(p); }
  async exclure(pid: string) { const p = this.d.participants[pid]; if (!p) return; p.exclu = true; this.enregistrer(); await this.repondre(p, { k: 'refus', motif: 'L’examinateur vous a retiré de la salle.' }); await this.emettre(); }
  /** Copie de secours reçue par mail ou messagerie. */
  importerCopie(code: string): Promise<boolean> { try { return this.recevoir(new TextDecoder().decode(deurl(code.replace(/\s/g, '').replace(/^VFC\./, '')))); } catch { return Promise.resolve(false); } }
  /** Quitte l'écran de suivi ; `effacer` retire aussi les messages gardés par les relais. */
  fermer(effacer = false) {
    this.fermee = true; clearInterval(this.minuteur);
    if (effacer) { this.canal.publier(`${RACINE}${this.salle}/e`, '', true); for (const p of Object.values(this.d.participants)) this.canal.publier(`${RACINE}${this.salle}/r/${p.pid}`, '', true); }
    const c = this.canal; setTimeout(() => c.fermer(), effacer ? 400 : 0);
  }
}

// ------------------------------------------------------------------------------------------------ participant
interface Carnet {
  nom: string; matricule: string; paire: Paire; pid: string; sujet?: QuestionSujet[]; i: number; finQ?: number; resteQ?: number; debutQ?: number;
  reponses: string[]; temps: number[]; sorties: number; horsS: number; rendue: boolean; n: number; recuN: number; extraVu: number; bonusMs?: number; decalage: number; etat?: EtatSalle; note?: NoteRecue;
}
export interface Stock { lire(k: string): string | null; ecrire(k: string, v: string): void; effacer(k: string): void }
export const stockLocal: Stock = {
  lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } }, effacer: (k) => { try { localStorage.removeItem(k); } catch { /* idem */ } },
};

export class ClientParticipant extends Observable {
  reseau: EtatReseau = 'connexion';
  etat: EtatSalle | null = null;
  c: Carnet | null = null;
  refus = ''; // examen refusé (accord absent, exclusion, retard…)
  verifie = false; // examinateur accepté par l'administrateur
  vuExaminateur = 0;
  private cleExam: Promise<CryptoKey> | null = null;
  private vus = new DejaVu();
  private minuteur: ReturnType<typeof setInterval> | undefined;
  private dernierPouls = 0;
  private cache = 0;
  private bloque = false;
  private file: Promise<void> = Promise.resolve();
  private constructor(public code: string, private canal: Transport, private salle: string, private cle: CryptoKey, private emp: string, private stock: Stock, private admins: string[]) { super(); }

  static async ouvrir(code: string, canal: Transport, stock: Stock = stockLocal, admins = ADMINS_EXAMENS): Promise<ClientParticipant> {
    if (!codeValide(code)) throw new Error('Code incomplet : il compte 16 lettres ou chiffres.');
    const { salle, cle, empreinte: emp } = await ouvrirCode(code);
    const s = new ClientParticipant(nettoyer(code), canal, salle, cle, emp, stock, admins);
    const garde = stock.lire(s.cleStock);
    if (garde) try { s.c = JSON.parse(garde) as Carnet; s.etat = s.c.etat ?? null; if (s.etat) await s.controler(s.etat); } catch { s.c = null; }
    canal.surEtat((e) => { s.reseau = e; if (e === 'connecte') { s.dernierPouls = 0; } s.change(); });
    s.reseau = canal.etat;
    // Les messages sont traités dans l'ordre d'arrivée.
    canal.abonner(`${RACINE}${salle}/e`, (_, t) => { s.file = s.file.then(() => s.recevoirEtat(t)); });
    if (s.c) s.ecouter();
    s.minuteur = setInterval(() => s.pas(), 250);
    return s;
  }
  private get cleStock() { return 'verif-fisc.examen.' + this.salle; }
  private garder() { if (this.c) { this.c.etat = this.etat ?? undefined; this.stock.ecrire(this.cleStock, JSON.stringify(this.c)); } this.change(); }
  /** Heure de l'examinateur. */
  maintenant() { return Date.now() + (this.c?.decalage ?? 0); }
  get enDirect() { return Date.now() - this.vuExaminateur < 25_000; }
  get question(): QuestionSujet | undefined { return this.c?.sujet?.[this.c.i]; }
  get resteQ() { const c = this.c; if (!c) return 0; return c.resteQ !== undefined ? Math.ceil(c.resteQ / 1000) : c.finQ ? Math.max(0, Math.ceil((c.finQ - this.maintenant()) / 1000)) : 0; }
  get resteTotal() { return this.etat ? Math.max(0, Math.ceil((this.etat.finA - this.maintenant()) / 1000)) : 0; }
  get avantDebut() { return this.etat?.phase === 'cours' ? Math.max(0, Math.ceil((this.etat.debutA - this.maintenant()) / 1000)) : 0; }

  private async controler(e: EtatSalle): Promise<boolean> {
    if (!this.admins.length) return true; // version d'essai : signalé « non vérifié » à l'écran
    const v = await verifierAccord(e.accord, e.pub, this.admins);
    if (!v.ok) { this.refus = v.motif; this.bloque = true; this.change(); return false; }
    this.verifie = true; this.bloque = false;
    e.examinateur = { ...e.examinateur, nom: v.nom, fonction: v.fonction }; // nom accepté par l'administrateur, et non nom déclaré
    return true;
  }
  private async recevoirEtat(t: string) {
    if (!t) return;
    try {
      const env = JSON.parse(t) as Enveloppe;
      if (!this.vus.nouveau(env.iv)) return;
      const { corps, sig } = await dechiffrer<{ corps: string; sig: string }>(this.cle, env);
      const e = JSON.parse(corps) as EtatSalle;
      if (this.etat && (e.seq <= this.etat.seq || e.pub !== this.etat.pub)) return;
      if ((await empreinte(e.pub)) !== this.emp || !(await verifier(e.pub, 'salle:' + corps, sig)) || !(await this.controler(e))) return;
      const avant = this.etat;
      this.etat = e;
      if (avant && avant.ecdh !== e.ecdh) this.cleExam = null;
      const c = this.c;
      if (c) {
        if (e.extraS > c.extraVu) { const d = (e.extraS - c.extraVu) * 1000; if (c.resteQ !== undefined) c.resteQ += d; else if (c.finQ) c.finQ += d; else c.bonusMs = (c.bonusMs ?? 0) + d; c.extraVu = e.extraS; }
        if (e.phase === 'pause' && c.finQ && c.resteQ === undefined) c.resteQ = Math.max(0, c.finQ - this.maintenant());
        if (e.phase === 'cours' && c.resteQ !== undefined) { c.finQ = this.maintenant() + c.resteQ; c.resteQ = undefined; }
        if (e.phase === 'clos' && c.sujet && !c.rendue) this.rendre();
        if (avant?.phase !== e.phase) this.dernierPouls = 0;
        this.garder();
      }
      this.change();
    } catch { /* message étranger */ }
  }
  private ecouter() { this.canal.abonner(`${RACINE}${this.salle}/p/${this.c!.pid}`, (_, t) => { this.file = this.file.then(() => this.recevoirPerso(t)); }); }
  private commune() { return (this.cleExam ??= cleCommune(this.c!.paire.prive, this.etat!.ecdh)); }
  private async recevoirPerso(t: string) {
    const c = this.c;
    if (!c || !this.etat) return;
    try {
      const env = JSON.parse(t) as Enveloppe;
      if (!this.vus.nouveau(env.iv)) return;
      const m = await dechiffrer<VersParticipant>(await this.commune(), env);
      this.vuExaminateur = Date.now();
      if (m.k === 'pong') { const rtt = Date.now() - m.t0; if (rtt < 8000) c.decalage = Math.round(m.t1 - (m.t0 + rtt / 2)); if (this.refus && !this.bloque) this.refus = ''; }
      else if (m.k === 'sujet' && !c.sujet) { c.sujet = m.q; c.reponses = m.q.map(() => ''); c.temps = m.q.map(() => 0); c.extraVu = this.etat.extraS; this.dernierPouls = 0; }
      else if (m.k === 'recu') c.recuN = Math.max(c.recuN, m.n);
      else if (m.k === 'note') { c.note = m.note; this.dernierPouls = 0; }
      else if (m.k === 'refus') this.refus = m.motif;
      this.garder();
    } catch { /* message étranger */ }
  }
  private async paquet(m: VersExaminateur): Promise<string> {
    return JSON.stringify(await chiffrer(this.cle, { pub: this.c!.paire.pub, e: await chiffrer(await this.commune(), m) }));
  }
  async rejoindre(nom: string, matricule: string) {
    if (!this.c) {
      const paire = await nouvellePaire('ECDH');
      this.c = { nom: court(nom, 80), matricule: court(matricule, 40), paire, pid: await pidDe(paire.pub), i: 0, reponses: [], temps: [], sorties: 0, horsS: 0, rendue: false, n: 0, recuN: 0, extraVu: 0, decalage: 0 };
      this.ecouter();
    }
    this.garder(); this.dernierPouls = 0; this.pas();
  }
  private copie(): VersExaminateur { const c = this.c!; return { k: 'copie', nom: c.nom, matricule: c.matricule, i: c.i, sorties: c.sorties, hors: c.horsS, copie: { n: c.n, reponses: c.reponses, temps: c.temps, rendue: c.rendue } }; }
  private async envoyerCopie() { if (this.c && this.etat) this.canal.publier(`${RACINE}${this.salle}/r/${this.c.pid}`, await this.paquet(this.copie()), true); }
  private async pouls() {
    const c = this.c;
    if (!c || !this.etat || this.bloque) return;
    this.canal.publier(`${RACINE}${this.salle}/c`, await this.paquet({ k: 'pouls', nom: c.nom, matricule: c.matricule, t0: Date.now(), i: c.i, sujet: !!c.sujet, sorties: c.sorties, hors: c.horsS, note: c.note?.v ?? '' }));
    if (c.n > c.recuN) await this.envoyerCopie();
  }
  private pas() {
    const c = this.c, e = this.etat, t = Date.now();
    if (c && e && !this.bloque && t - this.dernierPouls > (e.phase === 'clos' && c.recuN >= c.n && c.note ? 20_000 : 6000)) { this.dernierPouls = t; void this.pouls().catch(() => undefined); }
    if (c?.sujet && e?.phase === 'cours' && !c.rendue && !this.refus) {
      const m = this.maintenant();
      if (m >= e.finA) this.rendre();
      else if (m >= e.debutA) {
        if (c.finQ === undefined) this.demarrerQuestion();
        else if (m >= c.finQ) this.valider();
      }
    }
    this.change();
  }
  private demarrerQuestion() { const c = this.c!, m = this.maintenant(); c.debutQ = m; c.finQ = m + c.sujet![c.i].secondes * 1000 + (c.bonusMs ?? 0); c.bonusMs = undefined; this.garder(); }
  repondre(r: string) { const c = this.c; if (!c?.sujet || c.rendue || this.etat?.phase !== 'cours') return; c.reponses[c.i] = r.slice(0, 6000); this.garder(); }
  /** Passe à la question suivante ; la dernière réponse choisie ou écrite est retenue. Pas de retour en arrière. */
  valider() {
    const c = this.c;
    if (!c?.sujet || c.rendue) return;
    c.temps[c.i] = Math.round((this.maintenant() - (c.debutQ ?? this.maintenant())) / 1000);
    if (c.i + 1 >= c.sujet.length) return this.rendre();
    c.i++; c.finQ = undefined; c.resteQ = undefined; c.n++;
    if (this.etat?.phase === 'cours') this.demarrerQuestion();
    this.garder(); void this.envoyerCopie().catch(() => undefined);
  }
  rendre() { const c = this.c; if (!c || c.rendue) return; c.rendue = true; c.finQ = undefined; c.resteQ = undefined; c.n++; this.garder(); void this.envoyerCopie().catch(() => undefined); }
  /** Sorties d'écran : signalées à l'examinateur (seulement pendant l'épreuve). */
  visibilite(cachee: boolean) {
    const c = this.c;
    if (!c?.sujet || c.rendue) { this.cache = 0; return; }
    if (cachee && this.etat?.phase === 'cours') { c.sorties++; this.cache = Date.now(); this.dernierPouls = 0; void this.pouls().catch(() => undefined); }
    else if (!cachee && this.cache) { c.horsS += Math.round((Date.now() - this.cache) / 1000); this.cache = 0; this.dernierPouls = 0; }
    this.garder();
  }
  async codeCopie(): Promise<string> { return 'VFC.' + url(new TextEncoder().encode(await this.paquet(this.copie()))); }
  oublier() { this.stock.effacer(this.cleStock); }
  fermer() { clearInterval(this.minuteur); this.canal.fermer(); }
}
