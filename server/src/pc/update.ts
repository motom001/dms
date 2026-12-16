/**
 * Updates von Ablago am PC (#1961). Der Installer (deploy/windows/installer/ablago.iss) legt jede Fassung in einen
 * eigenen Unterordner der Installation und trägt sie in `fassungen.ini` als „naechste“ ein; das Taskleisten-Programm
 * schaltet beim nächsten Start um und fällt auf die vorige Fassung zurück, wenn die neue nicht bereit wird.
 *
 *   <Installation>\Ablago.exe            Startprogramm (wählt die Fassung)
 *   <Installation>\fassungen.ini         aktuell, vorige, naechste, geprueft, fehlgeschlagen
 *   <Installation>\fassungen\<Version>\  eine Fassung: node, server, web, pgsql, poppler, qpdf, Ablago.exe …
 *
 * Der Starter sucht beim Start und danach täglich nach einer neuen stabilen Version (GitHub-Release „Latest“, wie der
 * Hinweis „neue Version“ in Ablago), lädt den Installer, prüft Prüfsumme und – wenn die laufende Fassung signiert ist –
 * dieselbe Signatur, und installiert ihn still. Danach meldet er „update-bereit“: Die neue Fassung gilt ab dem
 * nächsten Start von Ablago.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

/** Releases von Ablago; für Tests nennt ABLAGO_PC_UPDATE_QUELLE eine andere Adresse (nur https oder 127.0.0.1). */
const QUELLE = 'https://api.github.com/repos/motom001/dms/releases/latest';
const TAEGLICH_MS = 24 * 60 * 60_000;

export interface Fassungen {
  aktuell?: string;
  vorige?: string;
  naechste?: string;
  geprueft?: string;
  fehlgeschlagen?: string;
}

/** fassungen.ini lesen (Schlüssel=Wert, Abschnitte und Kommentare übergangen); fehlt sie, leer. */
export async function liesFassungen(installation: string): Promise<Fassungen> {
  const text = await readFile(join(installation, 'fassungen.ini'), 'utf8').catch(() => '');
  const f: Record<string, string> = {};
  for (const zeile of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const m = /^\s*([a-z]+)\s*=\s*(.*?)\s*$/i.exec(zeile);
    if (m) f[m[1].toLowerCase()] = m[2];
  }
  return f;
}

/** Versionen vergleichen (1.2.10 > 1.2.9; eine Vorabversion 1.2.0-rc.1 liegt vor 1.2.0). */
export function vergleiche(a: string, b: string): number {
  const teile = (v: string) => {
    const [kern, vorab] = v.replace(/^v/, '').split('-', 2);
    return { n: kern.split('.').map((x) => Number.parseInt(x, 10) || 0), vorab: vorab ?? null };
  };
  const x = teile(a);
  const y = teile(b);
  for (let i = 0; i < Math.max(x.n.length, y.n.length); i++) {
    const d = (x.n[i] ?? 0) - (y.n[i] ?? 0);
    if (d) return Math.sign(d);
  }
  if (x.vorab === y.vorab) return 0;
  if (x.vorab === null) return 1;
  if (y.vorab === null) return -1;
  return x.vorab < y.vorab ? -1 : 1;
}

/** Version dieser Fassung aus `fassung.json` im Programmordner (der Bau schreibt sie); null beim Entwickeln. */
export async function eigeneFassung(programm: string): Promise<{ version: string; commit?: string; gebaut?: string } | null> {
  try {
    const f = JSON.parse(await readFile(join(programm, 'fassung.json'), 'utf8')) as {
      version?: unknown;
      commit?: unknown;
      gebaut?: unknown;
    };
    if (typeof f.version !== 'string' || !/^\d+\.\d+\.\d+/.test(f.version)) return null;
    return {
      version: f.version,
      commit: typeof f.commit === 'string' ? f.commit : undefined,
      gebaut: typeof f.gebaut === 'string' ? f.gebaut : undefined,
    };
  } catch {
    return null;
  }
}

export interface Angebot {
  version: string;
  installer: string;
  pruefsumme: string;
}

type Abruf = (url: string) => Promise<Response>;

function quelleErlaubt(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost'));
  } catch {
    return false;
  }
}

/**
 * Gibt es eine neuere stabile Version mit Windows-Installer? Übergeht die Version, die schon einmal nicht startete
 * (`fehlgeschlagen`), und eine, die schon als „naechste“ installiert ist.
 */
export async function suche(
  installiert: string,
  f: Fassungen,
  {
    quelle = QUELLE,
    abruf = (u: string) => fetch(u, { headers: { 'user-agent': 'Ablago', accept: 'application/vnd.github+json' } }) as Promise<Response>,
  }: { quelle?: string; abruf?: Abruf } = {},
): Promise<Angebot | null> {
  if (!quelleErlaubt(quelle)) throw new Error(`Update-Quelle nicht erlaubt: ${quelle}`);
  const r = await abruf(quelle);
  if (!r.ok) throw new Error(`Update-Quelle antwortet mit ${r.status}`);
  const rel = (await r.json()) as { tag_name?: unknown; assets?: Array<{ name?: unknown; browser_download_url?: unknown }> };
  const version = typeof rel.tag_name === 'string' ? rel.tag_name.replace(/^v/, '') : '';
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version) || vergleiche(version, installiert) <= 0) return null;
  if (version === f.fehlgeschlagen || version === f.naechste) return null;
  const anhang = (name: string) => {
    const a = rel.assets?.find((x) => x.name === name);
    return typeof a?.browser_download_url === 'string' && quelleErlaubt(a.browser_download_url) ? a.browser_download_url : null;
  };
  const installer = anhang(`Ablago-Setup-${version}.exe`);
  const summe = anhang(`Ablago-Setup-${version}.exe.sha256`);
  if (!installer || !summe) return null;
  const s = await abruf(summe);
  if (!s.ok) throw new Error(`Prüfsumme nicht abrufbar (${s.status})`);
  const pruefsumme = /^[0-9a-f]{64}/i.exec((await s.text()).trim())?.[0]?.toLowerCase();
  if (!pruefsumme) throw new Error('Prüfsumme des Installers unlesbar');
  return { version, installer, pruefsumme };
}

function sha256(datei: string): Promise<string> {
  return new Promise((ok, nein) => {
    const h = createHash('sha256');
    createReadStream(datei)
      .on('error', nein)
      .on('data', (d) => h.update(d))
      .on('end', () => ok(h.digest('hex')));
  });
}

/** Installer laden (erst unter .teil, nach geprüfter Prüfsumme unter seinem Namen). */
export async function lade(a: Angebot, ordner: string, abruf: Abruf = (u) => fetch(u) as Promise<Response>): Promise<string> {
  await mkdir(ordner, { recursive: true });
  const ziel = join(ordner, basename(new URL(a.installer).pathname));
  const teil = `${ziel}.teil`;
  const r = await abruf(a.installer);
  if (!r.ok) throw new Error(`Installer nicht abrufbar (${r.status})`);
  await writeFile(teil, Buffer.from(await r.arrayBuffer()));
  const ist = await sha256(teil);
  if (ist !== a.pruefsumme) {
    await rm(teil, { force: true });
    throw new Error(`Prüfsumme des Installers stimmt nicht (${ist} statt ${a.pruefsumme})`);
  }
  await rename(teil, ziel);
  return ziel;
}

function lauf(befehl: string, args: string[]): Promise<{ code: number | null; aus: string }> {
  return new Promise((ok, nein) => {
    const k = spawn(befehl, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let aus = '';
    k.stdout.on('data', (d: Buffer) => (aus += d.toString()));
    k.stderr.on('data', (d: Buffer) => (aus += d.toString()));
    k.on('error', nein);
    k.on('exit', (code) => setTimeout(() => ok({ code, aus }), 100).unref());
  });
}

/** Authenticode-Signatur unter Windows: Status und Unterzeichner (PowerShell, ohne Adminrechte). */
async function signatur(datei: string): Promise<{ gueltig: boolean; von: string }> {
  const skript =
    "$s = Get-AuthenticodeSignature -LiteralPath $env:ABLAGO_DATEI; [Console]::Out.Write(('' + $s.Status) + '|' + $s.SignerCertificate.Subject)";
  const k = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', skript], {
    windowsHide: true,
    env: { ...process.env, ABLAGO_DATEI: datei },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  let aus = '';
  k.stdout.on('data', (d: Buffer) => (aus += d.toString()));
  await new Promise((ok) => k.on('exit', ok));
  const [status, ...rest] = aus.trim().split('|');
  return { gueltig: status === 'Valid', von: rest.join('|') };
}

/**
 * Ist die laufende Installation signiert (Ablago.exe), muss der neue Installer gültig und vom selben Unterzeichner
 * signiert sein. Ohne Signatur der Installation (vor SignPath) genügt die Prüfsumme aus dem Release.
 */
export async function pruefeSignatur(installer: string, installation: string, pruefe = signatur): Promise<void> {
  if (process.platform !== 'win32' && pruefe === signatur) return;
  const bezug = await pruefe(join(installation, 'Ablago.exe'));
  if (!bezug.gueltig) return;
  const neu = await pruefe(installer);
  if (!neu.gueltig || neu.von !== bezug.von) throw new Error(`Signatur des Installers ungültig oder fremd (${neu.von || 'ohne'})`);
}

/** Still installieren; danach steht die neue Version als „naechste“ in fassungen.ini. */
async function installiere(installer: string, installation: string, version: string): Promise<void> {
  const protokoll = join(dirname(installer), `installer-${version}.log`);
  const { code, aus } = await lauf(installer, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/NOCANCEL', '/SP-', `/LOG=${protokoll}`]);
  if (code !== 0)
    throw new Error(`Installer endete mit ${code}${aus.trim() ? `: ${aus.trim().slice(-500)}` : ''} (Protokoll: ${protokoll})`);
  const f = await liesFassungen(installation);
  if (f.naechste !== version || !existsSync(join(installation, 'fassungen', version))) {
    throw new Error(`Nach dem Installer ist ${version} nicht als nächste Fassung eingetragen (Protokoll: ${protokoll})`);
  }
}

export interface Updater {
  stopp(): void;
}

/**
 * Prüfen, laden, installieren – beim Start (nach `verzoegerung`) und danach täglich. `bereit(version)` meldet eine
 * installierte neue Fassung, `fehler(text)` einen gescheiterten Versuch (der nächste folgt am nächsten Tag).
 */
export function starteUpdater(d: {
  installation: string;
  version: string;
  ordner: string;
  quelle?: string;
  verzoegerung?: number;
  bereit: (version: string) => void;
  fehler: (text: string) => void;
}): Updater {
  let laeuft = false;
  const einmal = async () => {
    if (laeuft) return;
    laeuft = true;
    try {
      const f = await liesFassungen(d.installation);
      if (f.naechste && existsSync(join(d.installation, 'fassungen', f.naechste))) return d.bereit(f.naechste);
      const a = await suche(d.version, f, { quelle: d.quelle });
      if (!a) return;
      const datei = await lade(a, d.ordner);
      await pruefeSignatur(datei, d.installation);
      await installiere(datei, d.installation, a.version);
      await rm(datei, { force: true });
      d.bereit(a.version);
    } catch (e) {
      d.fehler((e as Error).message);
    } finally {
      laeuft = false;
    }
  };
  const start = setTimeout(() => void einmal(), d.verzoegerung ?? 10_000);
  const tag = setInterval(() => void einmal(), TAEGLICH_MS);
  start.unref();
  tag.unref();
  return {
    stopp: () => {
      clearTimeout(start);
      clearInterval(tag);
    },
  };
}
