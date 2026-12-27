/**
 * Verknüpfungen für den Windows-Explorer (#2576): eine `.lnk`-Datei nach [MS-SHLLINK], die auf einen Ordner desselben
 * WebDAV-Laufwerks zeigt. Ein Doppelklick öffnet diesen Ordner – der Pfad wächst dabei nicht, anders als bei Ordnern in
 * Ordnern. Das Ziel steht als Netzpfad (`\\host@SSL\DavWWWRoot\webdav\…`) darin; der Laufwerksbuchstabe spielt keine Rolle.
 *
 * Der Netzpfad steht dreifach darin, weil Explorer und andere Programme verschiedene Stellen lesen: in LinkInfo, als
 * Umgebungsblock und als Liste von Ordnern. Unter Windows 11 geprüft (Ergebnisse im Issue).
 */

/** Längster Pfad, den der Explorer öffnet (MAX_PATH ohne die abschließende Null). */
export const MAX_PFAD = 259;
/** Kennung des WebDAV-Clients von Windows im Kopf `User-Agent`. */
const WINDOWS = /^Microsoft-WebDAV-MiniRedir\//i;
export const istWindows = (kennung: string | undefined) => WINDOWS.test(kennung ?? '');

const KENNUNG = '0114020000000000c000000000000046';
/** „Dieser PC“/Netzwerk: Wurzel der Ordnerliste. */
const NETZWERK = '1f58602c8d20ea3a6910a2d708002b30309d';
const ANBIETER = 'Web Client Network';
const WNNC_NET_DAV = 0x2e0000;
const FILE_ATTRIBUTE_DIRECTORY = 0x10;
/** Das Ordnersymbol; der Explorer legt den Pfeil selbst darüber. */
const SYMBOL = { datei: '%SystemRoot%\\System32\\shell32.dll', nummer: 3 };
const FLAGS = { linkInfo: 0x2, symbol: 0x40, unicode: 0x80, umgebung: 0x200 };

/** Windows-1252 für 0x80–0x9f; der Rest entspricht Latin-1. */
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const u16 = (s: string) => Buffer.from(s, 'utf16le');
const u16z = (s: string) => u16(`${s}\0`);
const ansi = (s: string) =>
  Buffer.from(
    [...s].map((z) => {
      const i = CP1252.indexOf(z);
      const c = z.codePointAt(0)!;
      return i >= 0 ? 0x80 + i : c < 0x80 || (c >= 0xa0 && c <= 0xff) ? c : 0x5f;
    }),
  );
const ansiz = (s: string) => Buffer.concat([ansi(s), Buffer.alloc(1)]);
const kurz = (n: number) => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
};

/** Zusatzblock: Länge, Kennung, Inhalt. */
function block(kennung: number, inhalt: Buffer): Buffer {
  const k = Buffer.alloc(8);
  k.writeUInt32LE(8 + inhalt.length, 0);
  k.writeUInt32LE(kennung, 4);
  return Buffer.concat([k, inhalt]);
}

function umgebung(pfad: string): Buffer {
  const b = Buffer.alloc(260 + 520);
  ansi(pfad).copy(b, 0, 0, 259);
  u16(pfad).copy(b, 260, 0, 518);
  return block(0xa0000001, b);
}

const eintrag = (b: Buffer) => Buffer.concat([kurz(b.length + 2), b]);

function ordnerEintrag(name: string): Buffer {
  const haupt = Buffer.concat([Buffer.from([0x35, 0]), Buffer.alloc(8), Buffer.from([FILE_ATTRIBUTE_DIRECTORY, 0]), u16z(name)]);
  const n = u16z(name);
  const kopf = Buffer.alloc(46);
  kopf.writeUInt16LE(kopf.length + n.length + 2, 0);
  kopf.writeUInt16LE(9, 2);
  kopf.writeUInt32LE(0xbeef0004, 4);
  kopf.writeUInt16LE(kopf.length, 16);
  return eintrag(Buffer.concat([haupt, kopf, n, kurz(haupt.length + 2)]));
}

function ordnerliste(freigabe: string, ordner: string[]): Buffer {
  const netz = Buffer.concat([Buffer.from([0xc3, 0x01, 0xa5]), ansiz(freigabe), ansiz(ANBIETER), Buffer.from([0x2e, 0])]);
  return block(
    0xa000000c,
    Buffer.concat([eintrag(Buffer.from(NETZWERK, 'hex')), eintrag(netz), ...ordner.map(ordnerEintrag), Buffer.alloc(2)]),
  );
}

function linkInfo(freigabe: string, rest: string): Buffer {
  const KOPF = 0x24;
  const NETZ = 0x14;
  const f = ansiz(freigabe);
  const r = ansiz(rest);
  // Der Unicode-Teil beginnt auf einer geraden Stelle.
  const luecke = Buffer.alloc((KOPF + NETZ + f.length + r.length) % 2);
  const ru = u16z(rest);
  const h = Buffer.alloc(KOPF + NETZ);
  h.writeUInt32LE(h.length + f.length + r.length + luecke.length + ru.length, 0);
  h.writeUInt32LE(KOPF, 4);
  h.writeUInt32LE(2, 8); // CommonNetworkRelativeLinkAndPathSuffix
  h.writeUInt32LE(KOPF, 20);
  h.writeUInt32LE(h.length + f.length, 24);
  h.writeUInt32LE(h.length + f.length + r.length + luecke.length, 32);
  h.writeUInt32LE(NETZ + f.length, KOPF);
  h.writeUInt32LE(2, KOPF + 4); // ValidNetType
  h.writeUInt32LE(NETZ, KOPF + 8);
  h.writeUInt32LE(WNNC_NET_DAV, KOPF + 16);
  return Buffer.concat([h, f, r, luecke, ru]);
}

/** Verknüpfung auf den Ordner `ordner` unterhalb der Freigabe (`\\host@SSL\DavWWWRoot`). */
export function verknuepfungsdatei(freigabe: string, ordner: string[]): Buffer {
  const rest = ordner.join('\\');
  const kopf = Buffer.alloc(76);
  kopf.writeUInt32LE(kopf.length, 0);
  Buffer.from(KENNUNG, 'hex').copy(kopf, 4);
  kopf.writeUInt32LE(FLAGS.linkInfo | FLAGS.symbol | FLAGS.unicode | FLAGS.umgebung, 20);
  kopf.writeUInt32LE(FILE_ATTRIBUTE_DIRECTORY, 24);
  kopf.writeInt32LE(SYMBOL.nummer, 56);
  kopf.writeUInt32LE(1, 60); // normales Fenster
  return Buffer.concat([
    kopf,
    linkInfo(freigabe, rest),
    kurz(SYMBOL.datei.length),
    u16(SYMBOL.datei),
    umgebung(`${freigabe}\\${rest}`),
    ordnerliste(freigabe, ordner),
    Buffer.alloc(4),
  ]);
}

/**
 * Netzpfad des Servers, wie ihn Windows für ein WebDAV-Laufwerk bildet: `\\host@SSL\DavWWWRoot`, mit Port `host@SSL@8443`
 * bzw. `host@8080`. Maßgeblich ist die Adresse, über die das Laufwerk gerade verbunden ist (`ursprung`) – dort ist Windows
 * schon angemeldet. Kennt der Reverse-Proxy das Schema nicht, zählt das der eingetragenen Adresse. null = nicht möglich (IPv6).
 */
export function freigabeVon(ursprung: string | undefined, adresse: string | undefined): string | null {
  const lies = (s: string | undefined) => (s && URL.canParse(s) ? new URL(s) : null);
  const eingetragen = lies(adresse);
  const da = lies(ursprung) ?? eingetragen;
  if (!da || !/^https?:$/.test(da.protocol) || !da.hostname || da.hostname.startsWith('[')) return null;
  const u = eingetragen && eingetragen.host === da.host ? eingetragen : da;
  const https = u.protocol === 'https:';
  return `\\\\${u.hostname}${https ? '@SSL' : ''}${u.port ? `@${u.port}` : ''}\\DavWWWRoot`;
}
