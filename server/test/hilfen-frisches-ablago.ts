/** Ein frisches Ablago mit einem Satz Sicherungen im Ordner, um sie zurückzuspielen. */
import { cp, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { pgEinstellungen } from '../src/einstellungen/einstellungen';
import { Tresor } from '../src/geheimnisse/tresor';
import { pgDatenquelle } from '../src/sicherung/datenbankabzug';
import { Sicherung } from '../src/sicherung/sicherung';
import { Wiederherstellung } from '../src/sicherung/wiederherstellung';
import type { WiederherstellungsQuellen } from '../src/sicherung/wiederherstellung-hilfen';
import { eigeneDatenbank, MIGRATIONEN } from './hilfe-db';

/** Die Ablage des neuen Systems. */
export const HIER = '00000000-0000-4000-8000-000000000001';

const wurzeln: string[] = [];
after(async () => {
  for (const w of wurzeln) await rm(w, { recursive: true, force: true });
});

/** Ein frisches Ablago mit dem Satz im Sicherungsordner. */
export async function frischesAblago(satz: string, name: string, mehr: Partial<WiederherstellungsQuellen> = {}) {
  const { sql, url: adresse } = await eigeneDatenbank(name, { jeTest: true });
  const wurzel = await mkdtemp(join(tmpdir(), `dms-${name}-`));
  wurzeln.push(wurzel);
  await cp(satz, join(wurzel, 'sicherung'), { recursive: true });
  await mkdir(join(wurzel, 'files'));
  const einstellungen = pgEinstellungen(sql, HIER);
  const tresor = new Tresor(einstellungen, join(wurzel, 'geheim', 'dms.schluessel'), () => null);
  await tresor.laden();
  const sicherung = new Sicherung(join(wurzel, 'sicherung'), join(wurzel, 'files'), HIER, {
    tresor,
    einstellungen,
    daten: pgDatenquelle(sql),
    mountinfo: '/gibt-es-nicht',
    umgebung: async () => ({ dms: '9.0.0', node: process.versions.node, system: 'Linux', architektur: 'x64' }),
  });
  const mandanten: string[] = [];
  const w = new Wiederherstellung({
    url: adresse,
    sql,
    migrationen: MIGRATIONEN,
    dateiWurzel: join(wurzel, 'files'),
    sicherung,
    tresor,
    laufzeit: async () => ({
      dms: '9.0.0',
      postgres: '18.0',
      architektur: 'x64',
      haushaltId: HIER,
      migrationen: (await readdir(MIGRATIONEN)).filter((f) => f.endsWith('.sql')).sort(),
    }),
    wartungAktiv: () => false,
    einrichtungNoetig: async () => true,
    neustart: () => {},
    mandantUebernehmen: async (id) => void mandanten.push(id),
    ...mehr,
  });
  sicherung.sperre = () => w.laeuft();
  return { sql, wurzel, tresor, sicherung, w, mandanten };
}
/** Bis die Wiederherstellung fertig ist oder scheitert. */
export const warteAufLauf = async (w: Wiederherstellung) => {
  for (let i = 0; i < 3000 && w.aktuellerLauf()?.status === 'laeuft'; i++) await new Promise((r) => setTimeout(r, 20));
  return w.aktuellerLauf()!;
};
