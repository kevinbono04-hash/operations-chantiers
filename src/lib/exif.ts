// Date de prise de vue lue dans les métadonnées EXIF d'un JPEG (calcul pur,
// testé). Sert aux photos choisies dans la photothèque : une photo prise hier
// sur le chantier garde sa vraie date dans la galerie et le fil (D-051).

const FUSEAU = "Europe/Paris";
const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_MODIF = 0x0132; // DateTime (IFD0), à défaut de l'originale
const TAG_DATE_ORIGINALE = 0x9003; // DateTimeOriginal
const TAG_DECALAGE_ORIGINAL = 0x9011; // OffsetTimeOriginal, ex. « +02:00 »

/** Décalage (ms) entre l'heure de Paris et l'heure universelle à un instant donné. */
function decalageParis(instant: number): number {
  const parties = new Intl.DateTimeFormat("en-GB", {
    timeZone: FUSEAU,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const v = (t: string) => Number(parties.find((p) => p.type === t)?.value);
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - Math.floor(instant / 1000) * 1000;
}

/** Heure affichée sur une horloge de Paris → instant UTC. */
export function heureParisVersUtc(an: number, mois: number, jour: number, h: number, mi: number, s: number): Date {
  const local = Date.UTC(an, mois - 1, jour, h, mi, s);
  let instant = local - decalageParis(local);
  instant = local - decalageParis(instant); // changement d'heure : on recale une fois
  return new Date(instant);
}

/** « AAAA:MM:JJ HH:MM:SS » (+ décalage éventuel) → date ISO en UTC, ou null. */
export function lireDateExif(texte: string, decalage?: string | null): string | null {
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(texte);
  if (!m) return null;
  const [an, mois, jour, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  if (an < 1990 || mois < 1 || mois > 12 || jour < 1 || jour > 31 || h > 23 || mi > 59 || s > 59) return null;
  const d = decalage ? /^([+-])(\d{2}):(\d{2})$/.exec(decalage.trim()) : null;
  const date = d
    ? new Date(Date.UTC(an, mois - 1, jour, h, mi, s) - (d[1] === "-" ? -1 : 1) * (Number(d[2]) * 60 + Number(d[3])) * 60_000)
    : heureParisVersUtc(an, mois, jour, h, mi, s);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

type Entree = { type: number; nombre: number; valeur: number };

function lireIfd(vue: DataView, tiff: number, position: number, le: boolean): Map<number, Entree> {
  const entrees = new Map<number, Entree>();
  if (position + 2 > vue.byteLength) return entrees;
  const n = vue.getUint16(position, le);
  for (let i = 0; i < n; i++) {
    const p = position + 2 + i * 12;
    if (p + 12 > vue.byteLength) break;
    const type = vue.getUint16(p + 2, le);
    const nombre = vue.getUint32(p + 4, le);
    // Valeur sur 4 octets ou moins : stockée sur place ; sinon, adresse relative au TIFF.
    const valeur = type === 2 && nombre <= 4 ? p + 8 : type === 2 ? tiff + vue.getUint32(p + 8, le) : vue.getUint32(p + 8, le);
    entrees.set(vue.getUint16(p, le), { type, nombre, valeur });
  }
  return entrees;
}

function texte(vue: DataView, e: Entree | undefined): string | null {
  if (!e || e.type !== 2 || e.valeur + e.nombre > vue.byteLength) return null;
  let s = "";
  for (let i = 0; i < e.nombre; i++) {
    const c = vue.getUint8(e.valeur + i);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s;
}

/**
 * Date de prise de vue d'un JPEG, en ISO UTC. Sans EXIF lisible, ou date
 * invraisemblable (dans le futur), renvoie null : on prendra alors l'heure
 * de l'envoi.
 */
export function datePriseDeVue(octets: ArrayBuffer, maintenant: Date = new Date()): string | null {
  const vue = new DataView(octets);
  if (vue.byteLength < 4 || vue.getUint16(0) !== 0xffd8) return null;
  let p = 2;
  while (p + 4 <= vue.byteLength) {
    const marqueur = vue.getUint16(p);
    if ((marqueur & 0xff00) !== 0xff00 || marqueur === 0xffda) return null;
    const longueur = vue.getUint16(p + 2);
    if (marqueur === 0xffe1 && p + 10 <= vue.byteLength && vue.getUint32(p + 4) === 0x45786966 /* « Exif » */) {
      const tiff = p + 10;
      if (tiff + 8 > vue.byteLength) return null;
      const le = vue.getUint16(tiff) === 0x4949; // « II » : petit-boutiste
      const ifd0 = lireIfd(vue, tiff, tiff + vue.getUint32(tiff + 4, le), le);
      const pointeur = ifd0.get(TAG_EXIF_IFD);
      const exif = pointeur ? lireIfd(vue, tiff, tiff + pointeur.valeur, le) : new Map<number, Entree>();
      const brute = texte(vue, exif.get(TAG_DATE_ORIGINALE)) ?? texte(vue, ifd0.get(TAG_DATE_MODIF));
      const date = brute ? lireDateExif(brute, texte(vue, exif.get(TAG_DECALAGE_ORIGINAL))) : null;
      if (!date || new Date(date).getTime() > maintenant.getTime() + 86_400_000) return null;
      return date;
    }
    p += 2 + longueur;
  }
  return null;
}
