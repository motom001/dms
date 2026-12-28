/**
 * Nachholen (#2487): Wer „Was Ablago darf“ lockert, sieht danach, was Ablago mit der neuen Antwort gleich erledigen
 * könnte – Punkte zum Ankreuzen mit Anzahl und Namen. Nichts davon läuft ohne Klick; jeder Punkt läuft für sich, ein
 * Fehler hält die übrigen nicht auf.
 *
 * Außen vor bleibt, was eine Person entscheiden muss: von Hand angehaltene und entfernte Pakete, hochgeladene
 * beschädigte Pakete und Paket-Updates (mit Vorschau unter Werkbank → Pakete).
 */
import type { NachholArt, NachholErgebnis, NachholPunkt } from '../../../shared/src/nachholen';
import { EMPFOHLENE_PAKETE, fehlendeTeile, istBeschaedigt, type InstalliertesPaket } from '../../../shared/src/pakete';
import type { Kern } from '../kern';
import { Fachfehler } from '../grundlagen/fehler';
import { bedarfLage, darfStand, entferntePakete, REGIONSPAKET, regionspaketLage, ueberGrenze } from '../pakete/index';
import { t } from '../sprache/sprache';

interface Von {
  id: string | null;
  email: string | null;
}
/** Was das Nachholen braucht: Teile des Dienstes, die Handlungen der Paketverwaltung und die Texterkennung. */
export interface NachholKontext {
  dienst: {
    kern: Pick<Kern, 'repo' | 'einstellungen'>;
    mappentypen: { listeTypen(): Promise<Array<{ id: string }>> };
    sichtenVerwaltung: { listeSichten(): Promise<Array<{ id: string }>> };
    volltexte: { texterkennungPaket(): Promise<unknown> };
    erkennung: { nachzubearbeiten(): Promise<string[]>; alleNachbearbeiten(): Promise<{ anzahl: number }> };
  };
  pakete: {
    mitSperre<T>(tu: () => Promise<T>): Promise<T>;
    setzeFort(id: string, von: Von): Promise<unknown>;
    repariere(id: string, von: Von): Promise<unknown>;
    installiereRegionspaket(von: Von): Promise<unknown>;
    beiBedarf: { gewaehlt(id: string, von: Von): Promise<void> };
  };
  texterkennung?: { zaehler(): Promise<{ fehler: number }>; fehlerNeuStarten(von: string): Promise<{ eingereiht: number }> };
}
/** Ein Paket, das ein Punkt betrifft. */
type Ziel = { id: string; name: string };

const installierte = (k: NachholKontext) => k.dienst.kern.repo.listePakete();

/** Angehalten, weil es nicht erlaubt war, und jetzt erlaubt. */
async function fortzusetzen(k: NachholKontext): Promise<InstalliertesPaket[]> {
  const alle = await installierte(k);
  const { pakete } = await darfStand(k.dienst.kern.einstellungen);
  const nein = new Set(ueberGrenze(alle, pakete).map((p) => p.id));
  return alle.filter((p) => p.angehalten?.grund === 'darf' && !nein.has(p.id));
}

/** Beschädigt (#1551) und aus einem Katalog, also mit Quelle für die fehlenden Teile. */
async function zuReparieren(k: NachholKontext): Promise<InstalliertesPaket[]> {
  const typen = new Set((await k.dienst.mappentypen.listeTypen()).map((x) => x.id));
  const sichten = new Set((await k.dienst.sichtenVerwaltung.listeSichten()).map((x) => x.id));
  return (await installierte(k)).filter((p) => p.herkunft.art === 'katalog' && istBeschaedigt(fehlendeTeile(p, typen, sichten)));
}

/** Empfohlene Pakete, die fehlen: das beigelegte Regionspaket – und, wenn Ablago Pakete selbst holen darf, die aus dem Katalog. */
async function zuInstallieren(k: NachholKontext): Promise<Ziel[]> {
  const einst = k.dienst.kern.einstellungen;
  const ziele: Ziel[] = [];
  if ((await bedarfLage(einst)) === 'an') {
    const da = new Set((await installierte(k)).map((p) => p.id));
    const entfernt = await entferntePakete(einst);
    const texterkennung = !!(await k.dienst.volltexte.texterkennungPaket());
    for (const id of EMPFOHLENE_PAKETE)
      if (!da.has(id) && !entfernt.includes(id) && !(id === 'texterkennung' && texterkennung))
        ziele.push({ id, name: t(`werkbank.uebersicht.empfohlen.${id}`) });
  }
  const region = await regionspaketLage(einst, () => installierte(k));
  if (region === 'anbieten' || region === 'installieren') ziele.push({ id: REGIONSPAKET.id, name: t('werkbank.darf.nachholen.region') });
  return ziele;
}

/** Neue Post, die sich durchgehen lässt – bei „Nichts von sich aus“ keine. */
async function post(k: NachholKontext): Promise<number> {
  const { selbst } = await darfStand(k.dienst.kern.einstellungen);
  return selbst === 'nichts' ? 0 : (await k.dienst.erkennung.nachzubearbeiten()).length;
}

const namen = (l: ReadonlyArray<{ name: string }>) => ({ anzahl: l.length, namen: l.map((x) => x.name) });

/**
 * Was gerade ansteht, in der Reihenfolge, in der es läuft: erst die Pakete, dann die Texterkennung, zuletzt die Post –
 * so nutzt jeder Punkt, was die vorigen gebracht haben. Punkte ohne etwas zu tun fehlen.
 */
export async function nachholbar(k: NachholKontext): Promise<NachholPunkt[]> {
  const punkte: NachholPunkt[] = [
    { art: 'fortsetzen', ...namen(await fortzusetzen(k)) },
    { art: 'reparieren', ...namen(await zuReparieren(k)) },
    { art: 'pakete', ...namen(await zuInstallieren(k)) },
    { art: 'texterkennung', anzahl: (await k.texterkennung?.zaehler())?.fehler ?? 0 },
    { art: 'post', anzahl: await post(k) },
  ];
  return punkte.filter((p) => p.anzahl > 0);
}

/** Je Paket einzeln: Scheitert eines, stehen Name und Grund im Ergebnis, die übrigen laufen weiter. */
async function jePaket(liste: readonly Ziel[], tu: (p: Ziel) => Promise<unknown>): Promise<NachholErgebnis> {
  const erg: NachholErgebnis = { anzahl: 0, nicht: [] };
  for (const p of liste) {
    try {
      await tu(p);
      erg.anzahl++;
    } catch (e) {
      erg.nicht.push({ name: p.name, grund: e instanceof Fachfehler ? e.message : t('werkbank.darf.nachholen.grund') });
    }
  }
  return erg;
}

/** Einen Punkt erledigen. Was zu tun ist, liest Ablago frisch – nie aus der Anfrage. */
export async function holeNach(k: NachholKontext, art: NachholArt, von: Von): Promise<NachholErgebnis> {
  const { pakete, dienst } = k;
  switch (art) {
    case 'fortsetzen':
      return jePaket(await fortzusetzen(k), (p) => pakete.mitSperre(() => pakete.setzeFort(p.id, von)));
    case 'reparieren':
      return jePaket(await zuReparieren(k), (p) => pakete.mitSperre(() => pakete.repariere(p.id, von)));
    case 'pakete':
      return jePaket(await zuInstallieren(k), (p) =>
        p.id === REGIONSPAKET.id ? pakete.mitSperre(() => pakete.installiereRegionspaket(von)) : pakete.beiBedarf.gewaehlt(p.id, von),
      );
    case 'texterkennung':
      return { anzahl: (await k.texterkennung?.fehlerNeuStarten(von.email ?? ''))?.eingereiht ?? 0, nicht: [] };
    case 'post':
      return { anzahl: (await post(k)) ? (await dienst.erkennung.alleNachbearbeiten()).anzahl : 0, nicht: [] };
  }
}
