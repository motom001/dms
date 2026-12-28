/**
 * Teile des Routen-Kontexts, die beim Bau entstehen (#1278, Schritt 6b-1: aus `routenKontext` verschoben, unverändert):
 * Fotostapel, Paketverwaltung und -erstellung, „Ablago entdecken“, Rundgänge der Werkbank und Umwandlung – in dieser
 * Reihenfolge gebaut.
 */
import { liesRegion } from '../../../shared/src/region';
import { darfErstellen } from '../../../shared/src/model';
import { anVielen } from '../aufgaben';
import type { Dienst } from '../dienst/dienst';
import type { Konten } from '../konten';
import { Paketverwaltung } from '../pakete/verwaltung/index';
import { Paketerstellung } from '../pakete/erstellung/index';
import { Umwandlung } from '../pakete/umwandlung';
import { Entdecken } from '../entdecken/entdecken';
import { KENNENLERNEN_ZEICHEN, KennenlernenDienst } from '../entdecken/kennenlernen';
import { KennenlernenPaketeDienst } from '../entdecken/kennenlernen-pakete';
import { RundgaengeWerkbank, WERKBANK_EINSTELLUNG } from '../entdecken/entdecken-werkbank';
import { heuteIn } from '../../../shared/src/sichten';
import { eigeneVersion } from '../system/system';
import { darfStand } from '../pakete/index';
import { speicherEinstellungen, type Einstellungen } from '../einstellungen/einstellungen';
import { Fotostapel } from '../post/fotostapel';
import { L } from './routen-hilfen';
import type { RoutenExtras } from './routen-extras';

/** Fotostapel, Pakete, Entdecken, Rundgänge der Werkbank und Umwandlung – je einmal je Aufruf von routen(). */
export function kontextTeile(dienst: Dienst, konten: Konten, x: RoutenExtras) {
  const fotostapel = x.fotostapel ?? new Fotostapel();
  const pakete =
    x.pakete ??
    new Paketverwaltung(dienst, {
      version: eigeneVersion,
      benutzer: async () =>
        (await konten.listeBenutzer()).filter((b) => b.aktiv !== false).map((b) => ({ id: b.id, name: b.name || b.email })),
    });
  const paketerstellung = new Paketerstellung(dienst, {
    version: eigeneVersion,
    ...(x.automatisierungen ? { automatisierungen: async () => (await x.automatisierungen!.uebersicht()).automatisierungen } : {}),
  });
  const entdecken = x.entdecken ?? baueEntdecken(dienst, konten, x);
  const rundgaengeWerkbank = baueRundgaengeWerkbank(dienst, entdecken);
  /** Ohne Datenbank bleibt es im Speicher. */
  let gemerkt: Einstellungen | undefined;
  const kennenlernen = new KennenlernenDienst({
    einstellungen: (b) => konten.einstellungen(b),
    setzeEinstellung: (b, k, w) => konten.setzeEinstellung(b, k, w, KENNENLERNEN_ZEICHEN),
    pakete: () => dienst.kern.repo.listePakete(),
    benenne: (b, name) => konten.aendereProfil(b, { name }),
    mappen: async (typId) => (await dienst.kern.repo.listeMappen(typId)).filter((m) => !m.demo),
    felder: async (typId) => (await dienst.kern.repo.holeTyp(typId))?.felder ?? [],
    legeAn: async (b, typId, werte) => dienst.mappen.legeMappeAn({ typId, werte }, b.id, false, await dienst.rechtepruefung.zugriff(b)),
    aendere: async (b, id, werte) => dienst.mappen.aendereMappe(id, { werte }, b.id, await dienst.rechtepruefung.zugriff(b)),
    setzeLand: async (b, id, land) => dienst.mappen.setzeLand(await dienst.rechtepruefung.zugriff(b), id, land, b.id),
    nutzer: async () => (await konten.listeBenutzer()).filter((b) => b.aktiv !== false),
    rechte: async (b) => {
      const alle = await dienst.mappentypen.rechteUebersicht(await dienst.rechtepruefung.zugriff(b));
      const darf = (recht: 'R' | 'C') => new Set(alle.filter((x) => x.rechte[recht] !== 'nie').map((x) => x.typId));
      return { lesen: darf('R'), anlegen: darf('C') };
    },
    wendeAn: async (b, kennung, liste) =>
      anVielen({ repo: dienst.kern.repo, ablaeufe: dienst.ablaeufe }, kennung, liste, b.id, await dienst.rechtepruefung.zugriff(b)),
    lesbar: async (b, ids) => dienst.rechtepruefung.lesbare(await dienst.rechtepruefung.zugriff(b), ids),
  });
  const kennenlernenPakete = new KennenlernenPaketeDienst({
    kennenlernen,
    pakete,
    installierte: () => dienst.kern.repo.listePakete(),
    typen: () => dienst.kern.repo.listeTypen(),
    katalog: dienst.erkennung.fehlendePakete,
    grenze: async () => (await darfStand(dienst.kern.einstellungen)).pakete,
    einstellungen: () => (gemerkt ??= dienst.kern.einstellungen ?? speicherEinstellungen()),
    kurzzustand: () => dienst.kurzzustand,
    land: async () => liesRegion(await dienst.kern.einstellungen?.lies('region')).land,
    beruflich: async () => (await dienst.kern.merkmale()).beruflich,
    benutzer: async (id) => (await konten.listeBenutzer()).find((b) => b.id === id && b.aktiv !== false),
  });
  x.imTakt?.('kennenlernen-warten', 60_000, () => kennenlernenPakete.versucheWartende());
  const umwandlung = new Umwandlung(dienst);
  return { fotostapel, pakete, paketerstellung, entdecken, kennenlernen, kennenlernenPakete, rundgaengeWerkbank, umwandlung };
}

/** Ablago entdecken (#831, #832): Rundgänge und Tipps je Person; Funktionen, nach denen Tipps gefiltert werden. */
function baueEntdecken(dienst: Dienst, konten: Konten, x: RoutenExtras): Entdecken {
  return new Entdecken({
    einstellungen: (b) => konten.einstellungen(b),
    setzeEinstellung: (b, k, w) => konten.setzeEinstellung(b, k, w),
    version: eigeneVersion,
    heute: () => heuteIn(),
    funktionen: async () => {
      const f = new Set<'fragen' | 'laufwerk' | 'mail'>();
      if ((await dienst.fragen.stand()).verfuegbar) f.add('fragen');
      if (x.webdav && (await x.webdav.einstellung()).aktiv) f.add('laufwerk');
      if (konten.mailAktiv) f.add('mail');
      return f;
    },
    // „Zum Nachsehen“ stellt sich vor, sobald dort etwas für die Person liegt (#2398).
    gilt: async (b, wenn) =>
      wenn === 'nachsehen' && (await dienst.nachsehen.offene({ ich: b, z: await dienst.rechtepruefung.zugriff(b) })) > 0,
    // Rundgänge aus Paketen (#831): Pakete, Mappentypen und die Rechte der Person daran.
    pakete: () => dienst.kern.repo.listePakete(),
    typen: async () =>
      (await dienst.kern.repo.listeTypen()).map((x) => ({
        kennung: x.schluessel ?? x.id,
        felder: x.felder.map((f) => f.key),
        register: x.register.map((r) => r.key),
      })),
    lesbareTypen: async (b) => {
      const z = await dienst.rechtepruefung.zugriff(b);
      const lesbar = new Set((await dienst.mappentypen.rechteUebersicht(z)).filter((x) => x.rechte.R !== 'nie').map((x) => x.typId));
      return new Set([...z.typen.values()].filter((x) => lesbar.has(x.id)).map((x) => x.schluessel ?? x.id));
    },
    oeffnen: async (b, kennung, art) => {
      const z = await dienst.rechtepruefung.zugriff(b);
      const alle = await dienst.mappentypen.typenFuer(z);
      // Ohne Kennung (#1307, Tipp an „Mappe ▾“): Mappen aller eigenen Typen und Typen aus Paketen, die die Person sieht –
      // ohne Systemtypen wie Post, die eine eigene Ansicht ohne „Mappe ▾“ haben.
      const typen = kennung === null ? alle.filter((x) => !x.system) : alle.filter((x) => (x.schluessel ?? x.id) === kennung);
      if (!typen.length || (art === 'neu' && kennung === null)) return null;
      if (art === 'neu') return darfErstellen(typen[0]) ? `/ablage/${typen[0].id}/neu` : null;
      // Die erste Mappe, die die Person lesen darf – zuletzt geänderte zuerst.
      const mappen = (await Promise.all(typen.map((t) => dienst.kern.repo.listeMappen(t.id))))
        .flat()
        .sort((a, b2) => b2.geaendert.localeCompare(a.geaendert));
      const lesbar = await dienst.rechtepruefung.lesbare(
        z,
        mappen.slice(0, 500).map((m) => m.id),
      );
      const m = mappen.find((x) => lesbar.has(x.id));
      return m ? `/ablage/${m.typId}/${m.id}` : null;
    },
    werkbank: async () => dienst.kern.einstellungen?.lies(WERKBANK_EINSTELLUNG) ?? null,
    log: L.konto,
  });
}

/** Werkbank → Rundgänge (#941): eigene Rundgänge und An/aus in der Einstellung der Ablage. */
function baueRundgaengeWerkbank(dienst: Dienst, entdecken: Entdecken): RundgaengeWerkbank {
  return new RundgaengeWerkbank({
    speicher: {
      lies: async () => dienst.kern.einstellungen?.lies(WERKBANK_EINSTELLUNG) ?? null,
      schreibe: async (w) => {
        await dienst.kern.einstellungen?.schreibe(WERKBANK_EINSTELLUNG, w);
      },
      ...(dienst.kern.einstellungen?.tausche
        ? { tausche: (alt: unknown, neu: unknown) => dienst.kern.einstellungen!.tausche!(WERKBANK_EINSTELLUNG, alt, neu) }
        : {}),
    },
    pruefung: async () => {
      const typen = new Map(
        (await dienst.kern.repo.listeTypen()).map((x) => [
          x.schluessel ?? x.id,
          { kennung: x.schluessel ?? x.id, felder: x.felder.map((f) => f.key), register: x.register.map((r) => r.key) },
        ]),
      );
      return { anker: entdecken.ablago().anker, typ: (k: string) => typen.get(k) ?? null };
    },
  });
}
