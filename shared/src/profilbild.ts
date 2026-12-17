/**
 * Profilbild (#431): rundes Bild oben im Benutzermenü, sonst die Initialen auf einer Farbe aus dem Konto.
 *
 * - **Eigenes Bild:** Der Browser schneidet es rund zu und rechnet es auf {@link BILD_KANTE} × {@link BILD_KANTE}
 *   Pixel herunter (neu kodiert als PNG, dabei fallen EXIF und Standort weg). Der Server nimmt nur PNG, JPEG und WebP
 *   bis {@link BILD_MAX} Bytes und höchstens {@link KANTE_MAX} Pixel Kantenlänge und entfernt noch einmal alles, was nicht
 *   zum Bild gehört (`ohneMetadaten`). SVG nie.
 * - **Vom Anmelde-Anbieter:** dieselbe Prüfung; der Server lädt es bei der Anmeldung selbst herunter, der Browser holt
 *   nie etwas von fremden Servern.
 * - Nicht versioniert: Austauschen ersetzt, Entfernen löscht endgültig. Nicht in der Ablage, im Papierkorb oder Verlauf.
 */

/** Kantenlänge, auf die der Browser ein eigenes Bild herunterrechnet (Pixel). */
export const BILD_KANTE = 256;
/** Größte erlaubte Kantenlänge (Pixel) – auch für Bilder vom Anbieter (Microsoft liefert bis 648). */
const KANTE_MAX = 1024;
/** Größte erlaubte Datei (Bytes). */
export const BILD_MAX = 512 * 1024;

export type BildArt = 'image/png' | 'image/jpeg' | 'image/webp';
/** Woher das Bild kommt: selbst hochgeladen, vom Anmelde-Anbieter oder von der Verwaltung gesetzt. */
export type BildQuelle = 'eigen' | 'anbieter' | 'verwaltung';

/** Einstellungen der Verwaltung (Werkbank → Benutzer und Zusammenarbeit → Benutzerprofile). */
export interface ProfilbildRegeln {
  /** Profilbilder verwenden; aus = überall nur Initialen, gespeicherte Bilder werden nicht gezeigt. */
  an: boolean;
  /** Benutzer dürfen ihr Bild selbst ändern; aus = nur die Verwaltung oder der Anbieter setzt es. */
  selbst: boolean;
}
/** Regeln aus der Einstellung; ohne Eintrag gilt die Vorgabe: Profilbilder an, jeder setzt sein Bild selbst. */
export function liesRegeln(v: unknown): ProfilbildRegeln {
  const x = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { an: x.an !== false, selbst: x.selbst !== false };
}

/** Stand für die Oberfläche: Regeln und das eigene Bild (Kennung des Stands für die Adresse, Quelle). */
export interface ProfilbildStand extends ProfilbildRegeln {
  /** Stand des Bilds (für `?v=` in der Adresse); null = keines oder Bilder aus. */
  bild: string | null;
  quelle: BildQuelle | null;
}

/** Adresse des Bilds einer Person; der Stand macht sie bei jedem Wechsel neu (kein altes Bild aus dem Zwischenspeicher). */
export const bildAdresse = (id: string, stand: string) => `/api/profilbild/${encodeURIComponent(id)}?v=${encodeURIComponent(stand)}`;

type Info = { art: BildArt; breite: number; hoehe: number } | null;
const u32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const u16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

/** WebP: Größe aus dem ersten Block (VP8X, VP8 oder VP8L). */
function webpInfo(b: Uint8Array): Info {
  const art = ascii(b, 12, 4);
  if (art === 'VP8X') return { art: 'image/webp', breite: u24le(b, 24) + 1, hoehe: u24le(b, 27) + 1 };
  if (art === 'VP8 ') return { art: 'image/webp', breite: u16le(b, 26) & 0x3fff, hoehe: u16le(b, 28) & 0x3fff };
  if (art === 'VP8L') {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { art: 'image/webp', breite: (bits & 0x3fff) + 1, hoehe: ((bits >>> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** JPEG: bis zum ersten Rahmen (SOF0–SOF15 außer DHT, JPG, DAC) laufen – dort stehen Höhe und Breite. */
function jpegInfo(b: Uint8Array): Info {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) {
      i += 2;
      continue;
    }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
      return { art: 'image/jpeg', hoehe: u16(b, i + 5), breite: u16(b, i + 7) };
    i += 2 + u16(b, i + 2);
  }
  return null;
}

/** Art und Größe aus den ersten Bytes; null = kein erlaubtes Bild. */
export function bildInfo(b: Uint8Array): Info {
  if (b.length > 24 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' && ascii(b, 12, 4) === 'IHDR')
    return { art: 'image/png', breite: u32(b, 16), hoehe: u32(b, 20) };
  if (b.length > 30 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return webpInfo(b);
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) return jpegInfo(b);
  return null;
}

/**
 * Prüft ein Bild für das Profil; liefert den Grund, warum nicht, oder die Art. Erlaubt: PNG, JPEG, WebP bis
 * {@link BILD_MAX} Bytes und {@link KANTE_MAX} Pixel; SVG und alles andere nicht.
 */
export function pruefeBild(b: Uint8Array): { art: BildArt } | { fehler: 'leer' | 'gross' | 'art' | 'kante' } {
  if (!b.length) return { fehler: 'leer' };
  if (b.length > BILD_MAX) return { fehler: 'gross' };
  const i = bildInfo(b);
  if (!i) return { fehler: 'art' };
  if (!i.breite || !i.hoehe || i.breite > KANTE_MAX || i.hoehe > KANTE_MAX) return { fehler: 'kante' };
  return { art: i.art };
}

/**
 * Entfernt, was nicht zum Bild gehört: in PNG alle Abschnitte außer IHDR, PLTE, tRNS, IDAT, IEND (also auch eXIf,
 * tEXt, iTXt, zTXt, tIME); in JPEG die Segmente APP1–APP15 und Kommentare (EXIF, XMP, Standort, Vorschaubild; APP0
 * mit JFIF bleibt); in WebP die Abschnitte EXIF und XMP (Merker in VP8X gelöscht). Bilddaten bleiben unverändert.
 */
export function ohneMetadaten(b: Uint8Array, art: BildArt): Uint8Array {
  if (art === 'image/png') {
    const behalten = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);
    const teile: Uint8Array[] = [b.subarray(0, 8)];
    for (let i = 8; i + 12 <= b.length;) {
      const laenge = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      const typ = String.fromCharCode(...b.subarray(i + 4, i + 8));
      const ende = i + 12 + laenge;
      if (ende > b.length) break;
      if (behalten.has(typ)) teile.push(b.subarray(i, ende));
      i = ende;
      if (typ === 'IEND') break;
    }
    return verbinde(teile);
  }
  if (art === 'image/jpeg') {
    const teile: Uint8Array[] = [b.subarray(0, 2)];
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const m = b[i + 1];
      if (m === 0xda) {
        // Ab dem Bildbeginn (SOS) bis zum Ende alles unverändert.
        teile.push(b.subarray(i));
        return verbinde(teile);
      }
      const ende = i + 2 + ((b[i + 2] << 8) | b[i + 3]);
      if (ende > b.length) break;
      if (!((m >= 0xe1 && m <= 0xef) || m === 0xfe)) teile.push(b.subarray(i, ende));
      i = ende;
    }
    return verbinde(teile);
  }
  // WebP: RIFF-Abschnitte; EXIF und XMP weg, in VP8X die Merker dafür löschen, Größe im Kopf neu.
  const teile: Uint8Array[] = [];
  for (let i = 12; i + 8 <= b.length;) {
    const typ = String.fromCharCode(...b.subarray(i, i + 4));
    const laenge = b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24);
    const ende = i + 8 + laenge + (laenge % 2);
    if (ende > b.length) break;
    if (typ === 'VP8X') {
      const x = b.slice(i, ende);
      x[8] &= ~(0x08 | 0x04); // EXIF- und XMP-Merker
      teile.push(x);
    } else if (typ !== 'EXIF' && typ !== 'XMP ') teile.push(b.subarray(i, ende));
    i = ende;
  }
  const rumpf = verbinde(teile);
  const kopf = new Uint8Array(12);
  kopf.set(b.subarray(0, 12));
  const n = rumpf.length + 4;
  kopf[4] = n & 0xff;
  kopf[5] = (n >> 8) & 0xff;
  kopf[6] = (n >> 16) & 0xff;
  kopf[7] = (n >> 24) & 0xff;
  return verbinde([kopf, rumpf]);
}

function verbinde(teile: Uint8Array[]): Uint8Array {
  const aus = new Uint8Array(teile.reduce((a, x) => a + x.length, 0));
  let i = 0;
  for (const x of teile) {
    aus.set(x, i);
    i += x.length;
  }
  return aus;
}

/** Initialen für den Kreis ohne Bild: „Lena Muster“ → „LM“, „lena@example.org“ → „L“. */
export function initialen(name: string): string {
  const woerter = name
    .replace(/@.*$/, '')
    .split(/[\s._-]+/)
    .filter((w) => /\p{L}|\p{N}/u.test(w));
  if (!woerter.length) return '?';
  const erster = (w: string) => [...w].find((z) => /\p{L}|\p{N}/u.test(z)) ?? '';
  return (erster(woerter[0]) + (woerter.length > 1 ? erster(woerter[woerter.length - 1]) : '')).toLocaleUpperCase();
}

/** Farbton (0–359) aus der Kennung des Kontos: immer derselbe für dieselbe Person. */
export function farbtonVon(id: string): number {
  let h = 0;
  for (const z of id) h = (h * 31 + z.charCodeAt(0)) >>> 0;
  return h % 360;
}
