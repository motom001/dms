/**
 * Sicherung als selbsterklärende ZIP (#1721). Beim Herunterladen packt Ablago die Sicherung in eine Hülle – ohne sie
 * abzulegen, Stück für Stück beim Ausliefern:
 *
 *   <name>.dms-sicherung   unverändert, verschlüsselt
 *   angaben.json           die Metadaten ohne persönliche Angaben (`ausgeloestVon` fehlt), dazu der Platzbedarf
 *   LIESMICH.txt           für Menschen: Datum, Anlass, Version, Umfang, Fingerabdruck, Platz, Prüfsumme, nächste Schritte
 *
 * Die Hülle ist unverschlüsselt; was darin steht, kann jeder lesen, der den Stick findet. Darum keine E-Mail-Adresse.
 * Beim Einspielen nimmt Ablago die ZIP genauso wie die nackte Datei: `huellenImOrdner` findet sie im Sicherungsordner,
 * gelesen wird die Sicherung an ihrer Stelle in der ZIP (unkomprimiert, am Stück) – nichts wird entpackt.
 */
import { createHash } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { oeffneStrom } from '../dateien/dateispeicher';
import { zipHuelle, liesZipVerzeichnis, ZipFehler, type ZipVerzeichnisEintrag } from '../formate/zip-huelle';
import { PLATZ_RESERVE } from '../grundlagen/grenzen';
import type { Abrufbar } from '../http/teilabruf';
import { t } from '../sprache/sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { datumsformat, zahlformat } from '../../../shared/src/region';
import { handbuchOnlineUrl, installierenUrl } from '../../../shared/src/hilfe';
import { huellenDateiname } from '../../../shared/src/sicherungshuelle';
import { ENDUNG, type Metadaten } from './sicherung-hilfen';
import type { Ort } from './sicherungsformat';

const ANGABEN = 'angaben.json';
/** Höchstgröße von angaben.json beim Einspielen – die echte hat wenige KB. */
const ANGABEN_MAX = 1024 * 1024;

/** Platz zum Wiederherstellen (#1721): die Sicherung selbst und was das Einspielen auf dem Zielgerät dazu braucht. */
export interface Platzbedarf {
  sicherungBytes: number;
  dateienBytes: number;
  datenbankBytes: number;
  /** Dateien und Datenbank entpackt, dazu ein Zehntel und die Reserve – zusätzlich zur Sicherung selbst. */
  benoetigtBytes: number;
}
export function platzbedarf(g: Metadaten['groessen']): Platzbedarf {
  const entpackt = g.dateienBytes + g.datenbankBytes;
  return { ...g, benoetigtBytes: Math.ceil(entpackt * 1.1) + PLATZ_RESERVE };
}

/** angaben.json: die Metadaten ohne persönliche Angaben, dazu der Platzbedarf. */
type Angaben = Omit<Metadaten, 'ausgeloestVon'> & { platz: Platzbedarf };
function angabenAus(m: Metadaten): Angaben {
  const { ausgeloestVon: _ohne, ...rest } = m;
  return { ...rest, platz: platzbedarf(m.groessen) };
}

/** Bytes lesbar: „350 MB“, „1,2 GB“ in der Sprache der Installation. */
function lesbareGroesse(b: number): string {
  const gb = b / 1024 ** 3;
  const zahl = (n: number, stellen: number) =>
    zahlformat(gebietsschema(), { minimumFractionDigits: stellen, maximumFractionDigits: stellen }).format(n);
  return gb >= 1 ? `${zahl(gb, 1)} GB` : `${zahl(Math.max(1, Math.round(b / 1024 ** 2)), 0)} MB`;
}

const art = (a: Metadaten['art']) =>
  a === 'automatisch'
    ? t('meldungen.sicherung.huelle.art.automatisch')
    : a === 'vor-wiederherstellung'
      ? t('meldungen.sicherung.huelle.art.vor-wiederherstellung')
      : t('meldungen.sicherung.huelle.art.manuell');

/** LIESMICH.txt: alles, was jemand ohne Ablago über diese Sicherung wissen muss, und wie es weitergeht. */
function liesmich(m: Metadaten): string {
  const p = platzbedarf(m.groessen);
  const zahl = (n: number) => n.toLocaleString(gebietsschema());
  const datum = datumsformat(gebietsschema(), { dateStyle: 'long', timeStyle: 'short' }).format(new Date(m.beginn));
  const wh = handbuchOnlineUrl('admin', 'wiederherstellen/');
  const titel = t('meldungen.sicherung.huelle.titel', { datum });
  const zeilen = [
    titel,
    '='.repeat(titel.length),
    '',
    t('meldungen.sicherung.huelle.einleitung', { datei: m.datei, angaben: ANGABEN }),
    '',
    `${t('meldungen.sicherung.huelle.datum')}: ${datum}`,
    `${t('meldungen.sicherung.huelle.art')}: ${art(m.art)}${m.nachgeholt ? ` (${t('meldungen.sicherung.huelle.nachgeholt')})` : ''}`,
    ...(m.wozu ? [`${t('meldungen.sicherung.huelle.wozu')}: ${m.wozu}`] : []),
    `${t('meldungen.sicherung.huelle.version')}: ${m.umgebung.dms}`,
    `${t('meldungen.sicherung.huelle.umfang')}: ${t('meldungen.sicherung.huelle.umfang.wert', { mappen: zahl(m.anzahl.mappen), dokumente: zahl(m.anzahl.dokumente) })}`,
    `${t('meldungen.sicherung.huelle.fingerabdruck')}: ${m.verschluesselung.fingerabdruck}`,
    `  ${t('meldungen.sicherung.huelle.fingerabdruck.notfallblatt')}`,
    '',
    t('meldungen.sicherung.huelle.platz'),
    `- ${t('meldungen.sicherung.huelle.platz.sicherung', { groesse: lesbareGroesse(p.sicherungBytes) })}`,
    `- ${t('meldungen.sicherung.huelle.platz.einspielen', {
      groesse: lesbareGroesse(p.benoetigtBytes),
      dateien: lesbareGroesse(p.dateienBytes),
      datenbank: lesbareGroesse(p.datenbankBytes),
    })}`,
    '',
    t('meldungen.sicherung.huelle.pruefsumme', { datei: m.datei }),
    m.sha256,
    '',
    t('meldungen.sicherung.huelle.weiter'),
    `1. ${t('meldungen.sicherung.huelle.weiter.installieren', { url: installierenUrl() })}`,
    `2. ${t('meldungen.sicherung.huelle.weiter.ordner')}`,
    `3. ${t('meldungen.sicherung.huelle.weiter.assistent')}`,
    `4. ${t('meldungen.sicherung.huelle.weiter.schluessel')}`,
    '',
    t('meldungen.sicherung.huelle.handbuch'),
    `- ${t('meldungen.sicherung.huelle.handbuch.wiederherstellen')}: ${wh}`,
    `- ${t('meldungen.sicherung.huelle.handbuch.neues-nas')}: ${wh}#neues-nas-alte-sicherung`,
    `- ${t('meldungen.sicherung.huelle.handbuch.notfallblatt')}: ${handbuchOnlineUrl('admin', 'verschluesselung/')}#notfallblatt`,
    '',
  ];
  // Mit BOM und CRLF: So zeigt auch ein älterer Editor unter Windows Umlaute und Zeilen richtig.
  return `﻿${zeilen.join('\r\n')}`;
}

/** Name der Textdatei in der ZIP, in der Sprache der Installation (LIESMICH.txt, README.txt). */
const liesmichName = () => t('meldungen.sicherung.huelle.datei');

/**
 * Die ZIP zum Herunterladen (#1721) als `Abrufbar`: Bei gleichen Angaben byte-gleich, darum mit Weiterlesen nach Abbruch
 * (Range). Der ETag fasst die Prüfsumme der Sicherung und die beiden Texte zusammen – ändert sich „Wozu?“ oder die
 * Sprache, ist es eine andere ZIP, und `If-Range` liefert sie ganz.
 */
export function huelle(pfad: string, m: Metadaten, groesse: number): Abrufbar & { zip64: boolean } {
  const angaben = Buffer.from(`${JSON.stringify(angabenAus(m), null, 2)}\n`, 'utf8');
  const text = Buffer.from(liesmich(m), 'utf8');
  const z = zipHuelle(
    [
      { name: liesmichName(), daten: text },
      { name: ANGABEN, daten: angaben },
    ],
    {
      name: m.datei,
      groesse,
      crc32: typeof m.crc32 === 'number' ? m.crc32 : null,
      lies: ({ start, ende }) => oeffneStrom(pfad, { start, end: ende }),
    },
    new Date(m.beginn),
  );
  const etag = createHash('sha256').update(`${m.sha256}\n${z.groesse}\n${liesmichName()}\n`).update(text).update(angaben).digest('hex');
  return {
    dateiname: huellenDateiname(m.datei.slice(0, -ENDUNG.length), m),
    groesse: z.groesse,
    etag,
    mime: 'application/zip',
    zip64: z.zip64,
    oeffne: async (b) => z.oeffne(b),
  };
}

/* ---------- Einspielen: ZIPs im Sicherungsordner ---------- */

/** Eine Sicherung in ihrer ZIP im Sicherungsordner – oder der Grund, warum sie sich nicht lesen lässt. */
export interface HuellenFund {
  /** Name der ZIP im Ordner. */
  zip: string;
  /** Name der Sicherung (aus dem Eintrag `<name>.dms-sicherung`); fehlt, wenn die ZIP keine lesbare Sicherung enthält. */
  name?: string;
  ort?: Exclude<Ort, string>;
  angaben?: Angaben | null;
  /** Warum sie sich nicht einspielen lässt (unvollständig, gepackt, ohne Sicherung). */
  problem?: string;
}

/** angaben.json aus der ZIP (klein, unkomprimiert); unlesbar → null, dann gilt die Sicherung wie eine nackte Datei. */
async function liesAngaben(pfad: string, e: ZipVerzeichnisEintrag | undefined): Promise<Angaben | null> {
  if (!e || e.methode !== 0 || e.groesse > ANGABEN_MAX) return null;
  const teile: Buffer[] = [];
  if (e.groesse) for await (const b of await oeffneStrom(pfad, { start: e.start, end: e.start + e.groesse - 1 })) teile.push(b as Buffer);
  try {
    const j = JSON.parse(Buffer.concat(teile).toString('utf8')) as Angaben;
    return j && typeof j === 'object' && typeof j.datei === 'string' ? j : null;
  } catch {
    // Unlesbar: wie ohne Angaben – Fingerabdruck und Inhalt liest Ablago dann aus der Sicherung selbst.
    return null;
  }
}

/** Eine ZIP untersuchen: Liegt darin genau eine Sicherung, unkomprimiert? */
async function untersuche(ordner: string, zip: string): Promise<HuellenFund | null> {
  const pfad = join(ordner, zip);
  let liste: ZipVerzeichnisEintrag[];
  try {
    liste = await liesZipVerzeichnis(pfad);
  } catch (x) {
    if (x instanceof ZipFehler && x.art === 'unvollstaendig') return { zip, problem: t('meldungen.sicherung.huelle.unvollstaendig') };
    // Keine ZIP von Ablago (oder gar keine ZIP): nicht in die Liste.
    return null;
  }
  const sicherungen = liste.filter((e) => e.name.endsWith(ENDUNG) && !e.name.includes('/'));
  if (sicherungen.length !== 1) return sicherungen.length ? { zip, problem: t('meldungen.sicherung.huelle.mehrere') } : null;
  const s = sicherungen[0];
  const name = s.name.slice(0, -ENDUNG.length);
  if (!/^[\w.-]+$/.test(name) || name.startsWith('.')) return null;
  // Neu gepackt (komprimiert oder verschlüsselt): dann lässt sie sich nicht an Ort und Stelle lesen.
  if (s.methode !== 0 || s.flags & 0x0001 || s.komprimiert !== s.groesse)
    return { zip, name, problem: t('meldungen.sicherung.huelle.gepackt', { datei: s.name }) };
  const angaben = await liesAngaben(
    pfad,
    liste.find((e) => e.name === ANGABEN),
  );
  return { zip, name, ort: { pfad, start: s.start, groesse: s.groesse }, angaben: angaben?.datei === s.name ? angaben : null };
}

/** ZIPs im Sicherungsordner mit einer Sicherung darin; die nackte Datei gleichen Namens geht vor (`vorhanden`). */
export async function huellenImOrdner(ordner: string, vorhanden: Set<string>): Promise<HuellenFund[]> {
  let namen: string[];
  try {
    namen = await readdir(ordner);
  } catch {
    // Kein Ordner: keine ZIPs (die Liste der Sicherungen meldet das schon).
    return [];
  }
  const funde: HuellenFund[] = [];
  for (const zip of namen.filter((n) => /\.zip$/i.test(n) && !n.startsWith('.')).sort()) {
    const f = await untersuche(ordner, zip);
    if (f && !(f.name && vorhanden.has(f.name)) && !funde.some((x) => x.name && x.name === f.name)) funde.push(f);
  }
  return funde;
}
