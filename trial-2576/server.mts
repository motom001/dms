// Throwaway trial for #2576: Ablago's real drive code with made-up data, in memory, over HTTPS.
import https from 'node:https';
import { appendFileSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../server/src/anmeldung/apischluessel';
import { speicherDateien } from '../server/src/dateien/dateispeicher';
import { Dienst } from '../server/src/dienst/dienst';
import { speicherEinstellungen } from '../server/src/einstellungen/einstellungen';
import { Konten } from '../server/src/konten';
import { speicherKontoRepo } from '../server/src/konten/konto-repo';
import { speicherRepo } from '../server/src/repo/speicher';
import { Webdav } from '../server/src/webdav/webdav';
const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
d.verbindeKonten(konten.papierkorbHaken());
const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' });
const lena = (await konten.legeBenutzerAn({ email: 'lena@example.org', name: 'Lena' }, admin.id)).benutzer;
await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
const schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
const key = (await schluessel.lege(lena, { name: 'Laufwerk', recht: 'schreiben' })).schluessel;
const daten = { key: 'daten', name: 'Daten', art: 'felder' };
const dok = { key: 'dokumente', name: 'Dokumente', art: 'dokumente', versionierung: true };
const name = { key: 'name', label: 'Name', typ: 'text' };
const ref = (key: string, zielTyp: string, verweisart?: string) => ({ key, label: key, typ: 'referenz', zielTyp, verweisart });
const typ = (name_: string, mehrzahl: string, titelVorlage: string, felder: object[]) => d.mappentypen.legeTypAn({ name: name_, mehrzahl, titelVorlage, felder: [name, ...felder], register: [daten, dok] } as never);
const firma = await typ('Firma', 'Kontakte', '{name}', []);
const haus = await typ('Immobilie', 'Immobilien', '{name}', [ref('verwalter', firma.id)]);
const anlage = await typ('Anlage', 'Anlagen', '{name} – {haus}', [ref('haus', haus.id, 'zugehoerigkeit'), ref('fachbetrieb', firma.id)]);
const wartung = await typ('Wartung', 'Wartungen', '{name}', [ref('anlage', anlage.id, 'zugehoerigkeit'), ref('fachbetrieb', firma.id)]);
await d.sichtenVerwaltung.legeSichtAn({ name: 'Alles', typen: [firma.id, haus.id, anlage.id, wartung.id] });
const lege = async (typId: string, werte: object, ...dateien: string[]) => {
  const m = await d.mappen.legeMappeAn({ typId, werte: werte as never }, admin.id);
  for (const n of dateien) await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name: n }, Buffer.from('%PDF-1.4\n% x\n'), admin.id);
  return m;
};
const f = await lege(firma.id, { name: 'Wärme & Söhne – Fachbetrieb Müller' }, 'Visitenkarte.pdf');
const h = await lege(haus.id, { name: 'Musterweg 1', verwalter: f.id }, 'Grundriss.pdf');
const a = await lege(anlage.id, { name: 'Heizung', haus: h.id, fachbetrieb: f.id }, 'Handbuch.pdf');
await lege(wartung.id, { name: 'Wartung 2026', anlage: a.id, fachbetrieb: f.id }, 'Protokoll.pdf');
const wd = new Webdav({ dienst: d, konten, schluessel, einstellungen: speicherEinstellungen(), adresse: () => process.env.TRIAL_PORT === '443' ? 'https://ablago.example.org' : `https://ablago.example.org:${process.env.TRIAL_PORT}` });
await wd.speichere({ aktiv: true, stempel: null, aufbau: 'zugehoerigkeit' }, 'admin');
const { writeFileSync } = await import('node:fs');
writeFileSync('key.txt', key);
https.createServer({ pfx: readFileSync('trial.pfx'), passphrase: 'trial' }, async (q, r) => {
  try {
    const teile: Buffer[] = [];
    for await (const x of q) teile.push(x as Buffer);
    const kopf = (n: string) => [q.headers[n]].flat()[0];
    const url = q.url === '/' ? '/webdav/' : q.url!;
    const x = await wd.anfrage({ methode: q.method!, url, ip: '127.0.0.1', ursprung: `https://${q.headers.host}`, kopf, koerper: Buffer.concat(teile) });
    appendFileSync('access.log', `${q.method} ${decodeURIComponent(q.url!)} ${x.status} ua=${q.headers['user-agent']}\n`);
    const b = x.body instanceof Readable ? Buffer.concat(await x.body.toArray()) : Buffer.from(x.body ?? '');
    r.writeHead(x.status, { 'content-length': b.length, ...x.koepfe });
    r.end(q.method === 'HEAD' ? undefined : b);
  } catch (e) { appendFileSync('access.log', `ERR ${(e as Error).stack}\n`); r.writeHead(500); r.end(); }
}).listen(Number(process.env.TRIAL_PORT), '127.0.0.1', () => console.log('listening'));
