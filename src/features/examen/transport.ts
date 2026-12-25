// Transport des examens en direct : relais MQTT publics et gratuits (wss), utilisés tous les deux en même temps.
// Le relais ne voit que des messages chiffrés et des noms de salle calculés. À remplacer ici le jour où un serveur existera.
export type EtatReseau = 'connexion' | 'connecte' | 'coupe';
export interface Transport {
  publier(sujet: string, texte: string, retenu?: boolean): void;
  abonner(filtre: string, recu: (sujet: string, texte: string) => void): void;
  surEtat(f: (e: EtatReseau) => void): void;
  readonly etat: EtatReseau;
  fermer(): void;
}
export const RELAIS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
/** Le fichier hors ligne et l'aperçu n'ont pas d'accès réseau : seule la salle d'essai y fonctionne. */
export const RESEAU_POSSIBLE = typeof __CIBLE__ === 'undefined' || __CIBLE__ === 'web' || __CIBLE__ === 'native';

const enc = new TextEncoder(), dec = new TextDecoder();
const chaine = (s: string) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function paquet(type: number, corps: number[] | Uint8Array): Uint8Array<ArrayBuffer> {
  const l: number[] = []; let n = corps.length;
  do { let o = n % 128; n = Math.floor(n / 128); if (n) o |= 128; l.push(o); } while (n);
  const u = new Uint8Array(new ArrayBuffer(1 + l.length + corps.length));
  u[0] = type; u.set(l, 1); u.set(corps, 1 + l.length);
  return u;
}
export const correspond = (filtre: string, sujet: string) => { const f = filtre.split('/'), s = sujet.split('/'); return f.length === s.length && f.every((x, i) => x === '+' || x === s[i]); };

/** Client MQTT 3.1.1 réduit au nécessaire (QoS 0, messages retenus). Les pertes sont couvertes par les renvois de `salle.ts`. */
class Relais {
  etat: EtatReseau = 'connexion';
  private ws: WebSocket | null = null;
  private tampon = new Uint8Array(0);
  private essais = 0; private ping = 0; private relance = 0; private vu = 0; private fini = false;
  constructor(private adresse: string, private filtres: Set<string>, private recu: (s: string, t: string) => void, private change: () => void) { this.ouvrir(); }
  private maj(e: EtatReseau) { if (this.etat !== e) { this.etat = e; this.change(); } }
  private ouvrir() {
    if (this.fini) return;
    let ws: WebSocket;
    try { ws = new WebSocket(this.adresse, 'mqtt'); } catch { this.perdu(); return; }
    this.ws = ws; ws.binaryType = 'arraybuffer'; this.tampon = new Uint8Array(0);
    const garde = setTimeout(() => ws.readyState !== 1 && ws.close(), 12_000);
    ws.onopen = () => {
      clearTimeout(garde);
      const id = 'vf' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
      ws.send(paquet(0x10, [...chaine('MQTT'), 4, 2, 0, 40, ...chaine(id)]));
    };
    ws.onmessage = (m) => this.lire(new Uint8Array(m.data as ArrayBuffer));
    ws.onclose = () => { clearTimeout(garde); if (this.ws === ws) this.perdu(); };
    ws.onerror = () => undefined; // suivi d'onclose
  }
  private perdu() {
    clearInterval(this.ping); this.ws = null; this.maj('coupe');
    if (this.fini) return;
    clearTimeout(this.relance);
    this.relance = setTimeout(() => this.ouvrir(), Math.min(15_000, 1000 * 2 ** this.essais++)) as unknown as number;
  }
  /** Retour du réseau : on n'attend pas la prochaine tentative. */
  reveiller() { if (!this.fini && !this.ws) { this.essais = 0; clearTimeout(this.relance); this.ouvrir(); } }
  private lire(u: Uint8Array) {
    const t = new Uint8Array(this.tampon.length + u.length); t.set(this.tampon); t.set(u, this.tampon.length); this.tampon = t; this.vu = Date.now();
    for (;;) {
      const b = this.tampon; let n = 0, m = 1, i = 1;
      if (b.length < 2) return;
      for (;;) { if (i >= b.length) return; const o = b[i++]; n += (o & 127) * m; m *= 128; if (!(o & 128)) break; if (i > 4) { this.ws?.close(); return; } }
      if (b.length < i + n) return;
      this.traiter(b[0], b.slice(i, i + n)); this.tampon = b.slice(i + n);
    }
  }
  private traiter(type: number, c: Uint8Array) {
    if (type >> 4 === 2) {
      if (c[1] !== 0) { this.ws?.close(); return; }
      this.essais = 0;
      for (const f of this.filtres) this.demander(f);
      clearInterval(this.ping);
      this.ping = setInterval(() => { if (Date.now() - this.vu > 50_000) this.ws?.close(); else this.envoyer(paquet(0xc0, [])); }, 18_000) as unknown as number;
      this.maj('connecte'); this.change();
    } else if (type >> 4 === 3) {
      const l = (c[0] << 8) | c[1], s = dec.decode(c.slice(2, 2 + l));
      this.recu(s, dec.decode(c.slice(2 + l + ((type >> 1) & 3 ? 2 : 0))));
    }
  }
  private envoyer(p: Uint8Array<ArrayBuffer>) { if (this.ws?.readyState === 1) this.ws.send(p); }
  demander(f: string) { this.envoyer(paquet(0x82, [0, 1, ...chaine(f), 0])); }
  publier(sujet: string, texte: string, retenu: boolean) {
    if (this.etat !== 'connecte') return;
    const s = chaine(sujet), t = enc.encode(texte), c = new Uint8Array(s.length + t.length);
    c.set(s); c.set(t, s.length); this.envoyer(paquet(0x30 | (retenu ? 1 : 0), c));
  }
  fermer() { this.fini = true; clearInterval(this.ping); clearTimeout(this.relance); this.envoyer(paquet(0xe0, [])); this.ws?.close(); this.etat = 'coupe'; }
}

export class DoubleRelais implements Transport {
  private filtres = new Set<string>();
  private recus: { f: string; r: (s: string, t: string) => void }[] = [];
  private suivis: ((e: EtatReseau) => void)[] = [];
  private relais: Relais[];
  private reveil = () => this.relais.forEach((r) => r.reveiller());
  constructor(adresses = RELAIS) {
    this.relais = adresses.map((a) => new Relais(a, this.filtres, (s, t) => this.recus.forEach((x) => correspond(x.f, s) && x.r(s, t)), () => this.suivis.forEach((f) => f(this.etat))));
    if (typeof window !== 'undefined') window.addEventListener('online', this.reveil);
  }
  get etat(): EtatReseau { return this.relais.some((r) => r.etat === 'connecte') ? 'connecte' : this.relais.some((r) => r.etat === 'connexion') ? 'connexion' : 'coupe'; }
  surEtat(f: (e: EtatReseau) => void) { this.suivis.push(f); }
  publier(s: string, t: string, retenu = false) { this.relais.forEach((r) => r.publier(s, t, retenu)); }
  abonner(f: string, r: (s: string, t: string) => void) { this.recus.push({ f, r }); if (!this.filtres.has(f)) { this.filtres.add(f); this.relais.forEach((x) => x.etat === 'connecte' && x.demander(f)); } }
  fermer() { if (typeof window !== 'undefined') window.removeEventListener('online', this.reveil); this.relais.forEach((r) => r.fermer()); }
}

/** Relais en mémoire : salle d'essai sur un seul appareil et tests. `coupe` simule une panne de réseau. */
export class BusMemoire {
  private retenus = new Map<string, string>();
  private clients = new Set<ClientMemoire>();
  journal: { s: string; t: string }[] = [];
  client(): ClientMemoire { const c = new ClientMemoire(this); this.clients.add(c); return c; }
  diffuser(s: string, t: string, retenu: boolean) { if (this.journal.length < 5000) this.journal.push({ s, t }); if (retenu) { if (t) this.retenus.set(s, t); else this.retenus.delete(s); } this.clients.forEach((c) => c.recevoir(s, t)); }
  rejouer(c: ClientMemoire, f: string) { this.retenus.forEach((t, s) => correspond(f, s) && queueMicrotask(() => c.recevoir(s, t, f))); }
  oublier(c: ClientMemoire) { this.clients.delete(c); }
}
export class ClientMemoire implements Transport {
  private abos: { f: string; r: (s: string, t: string) => void }[] = [];
  private suivis: ((e: EtatReseau) => void)[] = [];
  private _coupe = false;
  constructor(private bus: BusMemoire) {}
  get etat(): EtatReseau { return this._coupe ? 'coupe' : 'connecte'; }
  set coupe(v: boolean) { this._coupe = v; if (!v) this.abos.forEach((a) => this.bus.rejouer(this, a.f)); this.suivis.forEach((f) => f(this.etat)); }
  surEtat(f: (e: EtatReseau) => void) { this.suivis.push(f); }
  publier(s: string, t: string, retenu = false) { if (!this._coupe) this.bus.diffuser(s, t, retenu); }
  abonner(f: string, r: (s: string, t: string) => void) { this.abos.push({ f, r }); if (!this._coupe) this.bus.rejouer(this, f); }
  recevoir(s: string, t: string, seul?: string) { if (!this._coupe) this.abos.forEach((a) => (!seul || seul === a.f) && correspond(a.f, s) && a.r(s, t)); }
  fermer() { this.bus.oublier(this); }
}
