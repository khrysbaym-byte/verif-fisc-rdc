// Provinces et chefs-lieux : loi organique n° 15/006 du 25 mars 2015 fixant les limites des provinces et celles de la
// ville de Kinshasa (Journal officiel, n° spécial du 28 mars 2015). Coordonnées des villes : Wikidata (domaine public).
// Sert uniquement à placer les dossiers sur la carte ; aucune règle fiscale n'en dépend.
export interface Lieu { ville: string; province: string; lon: number; lat: number }

const L = (ville: string, province: string, lon: number, lat: number): Lieu => ({ ville, province, lon, lat });
/** Chef-lieu de chaque province. */
export const CHEFS_LIEUX: Lieu[] = [
  L('Buta', 'Bas-Uele', 24.73, 2.79), L('Mbandaka', 'Équateur', 18.26, 0.05), L('Lubumbashi', 'Haut-Katanga', 27.48, -11.66),
  L('Kamina', 'Haut-Lomami', 25.0, -8.74), L('Isiro', 'Haut-Uele', 27.62, 2.78), L('Bunia', 'Ituri', 30.25, 1.57),
  L('Tshikapa', 'Kasaï', 20.79, -6.42), L('Kananga', 'Kasaï-Central', 22.42, -5.9), L('Mbuji-Mayi', 'Kasaï-Oriental', 23.6, -6.13),
  L('Matadi', 'Kongo-Central', 13.48, -5.82), L('Kenge', 'Kwango', 16.98, -4.87), L('Bandundu', 'Kwilu', 17.38, -3.32),
  L('Kabinda', 'Lomami', 24.48, -6.14), L('Kolwezi', 'Lualaba', 25.47, -10.72), L('Inongo', 'Mai-Ndombe', 18.28, -1.94),
  L('Kindu', 'Maniema', 25.92, -2.95), L('Lisala', 'Mongala', 21.51, 2.14), L('Goma', 'Nord-Kivu', 29.22, -1.67),
  L('Gbadolite', 'Nord-Ubangi', 21.0, 4.28), L('Lusambo', 'Sankuru', 23.44, -4.97), L('Bukavu', 'Sud-Kivu', 28.84, -2.49),
  L('Gemena', 'Sud-Ubangi', 19.77, 3.25), L('Kalemie', 'Tanganyika', 29.19, -5.95), L('Kisangani', 'Tshopo', 25.19, 0.52),
  L('Boende', 'Tshuapa', 20.88, -0.28), L('Kinshasa', 'Kinshasa', 15.31, -4.32),
];
/** Autres villes reconnues. */
export const AUTRES_VILLES: Lieu[] = [
  L('Boma', 'Kongo-Central', 13.05, -5.85), L('Moanda', 'Kongo-Central', 12.35, -5.93), L('Mbanza-Ngungu', 'Kongo-Central', 14.87, -5.25),
  L('Kikwit', 'Kwilu', 18.82, -5.03), L('Likasi', 'Haut-Katanga', 26.73, -10.98), L('Kasumbalesa', 'Haut-Katanga', 27.8, -12.27),
  L('Butembo', 'Nord-Kivu', 29.3, 0.13), L('Beni', 'Nord-Kivu', 29.47, 0.49), L('Uvira', 'Sud-Kivu', 29.14, -3.4),
  L('Mwene-Ditu', 'Lomami', 23.45, -7.0), L('Lodja', 'Sankuru', 23.6, -3.52), L('Bumba', 'Mongala', 22.46, 2.19),
  L('Mahagi', 'Ituri', 30.99, 2.3), L('Aru', 'Ituri', 30.85, 2.87),
];
export const LIEUX = [...CHEFS_LIEUX, ...AUTRES_VILLES];
export const SUGGESTIONS = LIEUX.map((l) => (l.ville === l.province ? l.ville : `${l.ville}, ${l.province}`)).sort((a, b) => a.localeCompare(b, 'fr'));

const net = (s: string) => ' ' + s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';

/** Lieu écrit dans le champ libre « Ville et province ». Rend null si rien n'est reconnu ou si le texte désigne deux lieux : on ne devine pas. */
export function situer(texte: string): Lieu | null {
  let t = net(texte ?? '');
  // Du nom le plus long au plus court : « Kasaï-Central » ne doit pas être lu « Kasaï ».
  const prov: string[] = [];
  for (const c of [...CHEFS_LIEUX].sort((a, b) => b.province.length - a.province.length)) {
    const n = net(c.province);
    if (c.province !== 'Kinshasa' && t.includes(n)) { prov.push(c.province); t = t.split(n).join('  '); }
  }
  const villes = LIEUX.filter((l) => t.includes(net(l.ville)));
  if (villes.length > 1 || prov.length > 1) return null;
  if (villes.length === 1) return prov.length && prov[0] !== villes[0].province ? null : villes[0];
  return prov.length ? CHEFS_LIEUX.find((c) => c.province === prov[0])! : null;
}
