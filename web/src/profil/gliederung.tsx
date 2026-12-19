import { useEffect, useState, type ReactNode } from 'react';
import { t } from '../sprache';
import { useDaten } from '../daten';
import { ApiSchluesselBlatt } from './ApiSchluessel';
import { DokumentPasswoerter } from './DokumentPasswoerter';
import { ProfilbildBlatt } from './ProfilbildBlatt';
import { useKonto } from '../konto';
import { EmailBlatt, MeineRechte, NameBlatt, SpracheWaehlen } from './KontoTeil';
import { AnmeldungBlatt, KennworthinweisBlatt } from './Anmeldung';
import { LaufwerkBereich } from './Laufwerk';
import { PasskeyBlatt } from './Passkeys';
import { MeineGeraete, PapierkorbBlatt, PasswortBlatt, papierkorbZeigen } from './SicherheitTeil';
import { ZweifaktorBlatt } from './Zweifaktor';
import {
  DesignBlatt,
  EntwicklerBlatt,
  BrowserBlatt,
  FavoritenBlatt,
  HervorhebenBlatt,
  SchriftWahl,
  SpaltenBlatt,
  StartseiteBlatt,
  ZusammenfassungBlatt,
} from './DarstellungTeil';
import { MeineAbwesenheit } from './Abwesenheit';
import { MeineGeraeteSeite } from './MeineGeraete';
import { MeinExport } from './MeinExport';
import { FehlerMelden } from './FehlerMelden';
import type { ProfilZustand } from './useProfil';
import { PaketBereich } from './PaketBereich';
import { paketeApi } from '../api/pakete';
import type { BenutzerPaket } from '../../../shared/src/benutzereinstellungen';

/**
 * Gliederung von Mein Konto in der Dreiteilung (#1826, Grundsatz 1 der Bedienung):
 *
 *   links die Gruppe  →  in der Mitte ihre Unterpunkte  →  rechts das Formular
 *
 *   /profil                         am Handy die Gruppen (eigener Schritt), am Rechner Konto → Name
 *   /profil/<gruppe>                am Handy die Unterpunkte, am Rechner rechts der erste Unterpunkt
 *   /profil/<gruppe>/<punkt>        rechts das Formular des Unterpunkts
 *
 * Gruppen mit nur einer Seite (Abwesenheit, Meine Daten, Fehler melden) haben keine Mitte – wie die zweiteiligen
 * Bereiche der Werkbank. Frühere Adressen gelten weiter: /profil/<gruppe> wie bisher, /profil/laufwerk führt zu
 * Schnittstellen → Laufwerk (`FRUEHER`).
 */
interface Punkt {
  k: string;
  titel: string;
  unter: string;
  inhalt: (z: ProfilZustand) => ReactNode;
}
export interface Gruppe {
  k: string;
  name: string;
  /** Satz über der Liste der Unterpunkte. */
  beschreibung?: string;
  /** Leer: eine einzelne Seite ohne Mitte (`seite`). */
  punkte: Punkt[];
  seite?: () => ReactNode;
  /** Ankerpunkt in der Leiste; sonst `konto.bereich:<gruppe>` (#831). */
  anker?: string;
}

const p = (k: string, inhalt: Punkt['inhalt']): Punkt => ({
  k,
  titel: t.frei(`profil.gliederung.${k}`),
  unter: t.frei(`profil.gliederung.${k}.unter`),
  inhalt,
});

/** Frühere Adressen (vor #1826): eigene Gruppe → jetzt Gruppe und Unterpunkt. */
const FRUEHER: Record<string, [string, string]> = { laufwerk: ['schnittstellen', 'laufwerk'] };

/**
 * Pakete mit Einstellungen je Benutzer (#2163), die diese Person nutzen darf – je ein Unterpunkt unter Schnittstellen
 * (`paket-<id>`). Ohne Antwort (Fehler, alter Server) gibt es eben keine.
 */
function useMeinePakete(): [BenutzerPaket[], (s: BenutzerPaket) => void] {
  const [liste, setListe] = useState<BenutzerPaket[]>([]);
  useEffect(() => {
    let aktuell = true;
    paketeApi
      .meinePakete()
      .then((l) => aktuell && setListe(l))
      .catch(() => {});
    return () => {
      aktuell = false;
    };
  }, []);
  const aendere = (s: BenutzerPaket) => setListe((l) => l.map((x) => (x.paket.id === s.paket.id ? s : x)));
  return [liste, aendere];
}

/** Unterpunkt eines Pakets: Name des Bereichs aus dem Manifest, darunter verbunden oder nicht. */
const paketPunkt = (x: BenutzerPaket, aendere: (s: BenutzerPaket) => void): Punkt => ({
  k: `paket-${x.paket.id}`,
  titel: x.bereich.name,
  unter: x.verbunden
    ? x.stand && !x.stand.ok
      ? t('profil.paketbereich.unter-fehler')
      : t('profil.paketbereich.unter-verbunden')
    : t('profil.paketbereich.unter-nicht', { paket: x.paket.name }),
  inhalt: () => <PaketBereich anfang={x} geaendert={aendere} />,
});

/** Gruppen für diese Person: Papierkorb nur mit Papierkorb (#420), Laufwerk nur, wenn eingeschaltet (#720). */
export function useGliederung(laufwerk: boolean): Gruppe[] {
  const d = useDaten();
  const [pakete, aenderePaket] = useMeinePakete();
  // Profilbild (#431) nur, wenn die Verwaltung Profilbilder eingeschaltet hat.
  const bilder = !!useKonto().profilbild?.an;
  return [
    {
      k: 'konto',
      name: t('profil.profil.konto'),
      beschreibung: t('profil.gliederung.konto.beschreibung'),
      punkte: [
        p('name', (z) => <NameBlatt z={z} />),
        ...(bilder ? [p('profilbild', () => <ProfilbildBlatt />)] : []),
        p('sprache', () => <SpracheWaehlen />),
        p('e-mail', (z) => <EmailBlatt z={z} />),
        p('anmeldung', () => <AnmeldungBlatt />),
        p('rechte', () => <MeineRechte />),
      ],
    },
    {
      k: 'sicherheit',
      name: t('profil.profil.sicherheit'),
      beschreibung: t('profil.gliederung.sicherheit.beschreibung'),
      punkte: [
        p('passwort', (z) => (
          <>
            <PasswortBlatt z={z} />
            <KennworthinweisBlatt />
          </>
        )),
        p('passkeys', () => <PasskeyBlatt />),
        p('zwei-faktor', () => <ZweifaktorBlatt />),
        p('geraete', () => <MeineGeraete />),
        p('dokument-passwoerter', () => <DokumentPasswoerter />),
        ...(papierkorbZeigen(d) ? [p('papierkorb', () => <PapierkorbBlatt />)] : []),
      ],
    },
    {
      k: 'darstellung',
      name: t('profil.profil.darstellung'),
      beschreibung: t('profil.gliederung.darstellung.beschreibung'),
      punkte: [
        p('design', () => <DesignBlatt />),
        p('schrift', () => <SchriftWahl />),
        p('startseite', () => <StartseiteBlatt />),
        p('hervorheben', () => <HervorhebenBlatt />),
        p('spalten', (z) => <SpaltenBlatt z={z} />),
        p('entwicklermodus', (z) => <EntwicklerBlatt z={z} />),
      ],
    },
    {
      k: 'benachrichtigungen',
      name: t('profil.profil.benachrichtigungen'),
      beschreibung: t('profil.gliederung.benachrichtigungen.beschreibung'),
      punkte: [
        p('zusammenfassung', () => <ZusammenfassungBlatt />),
        p('favoriten', () => <FavoritenBlatt />),
        // #2196: Benachrichtigung des Browsers – vorher unter Darstellung → Neues hervorheben.
        p('browser', () => <BrowserBlatt />),
      ],
    },
    { k: 'abwesenheit', name: t('profil.profil.abwesenheit'), anker: 'konto.abwesenheit', punkte: [], seite: () => <MeineAbwesenheit /> },
    // Meine Geräte (#1922): verbundene Programme und „Neues Gerät verbinden“; frei gewählte Schlüssel bleiben unter
    // Schnittstellen (für Fachleute).
    { k: 'meine-geraete', name: t('profil.geraete.titel'), anker: 'konto.meine-geraete', punkte: [], seite: () => <MeineGeraeteSeite /> },
    {
      k: 'schnittstellen',
      name: t('profil.gliederung.schnittstellen'),
      beschreibung: t('profil.gliederung.schnittstellen.beschreibung'),
      punkte: [
        p('api-schluessel', () => <ApiSchluesselBlatt />),
        ...(laufwerk ? [p('laufwerk', () => <LaufwerkBereich />)] : []),
        ...pakete.map((x) => paketPunkt(x, aenderePaket)),
      ],
    },
    { k: 'meine-daten', name: t('profil.gliederung.meine-daten'), punkte: [], seite: () => <MeinExport /> },
    // #1331: eigener Bereich, hervorgehoben wie die übrigen; dorthin führen Benutzermenü und Fehlerseite.
    {
      k: 'fehler-melden',
      name: t('oberflaeche.app.fehler-melden'),
      punkte: [],
      seite: () => <FehlerMelden />,
    },
  ];
}

/**
 * Wo bin ich? Aus der Adresse die Gruppe, den Unterpunkt (am Rechner ohne Wahl der erste) und die Ebene für die
 * Dreiteilung am Handy: `bereiche` (die Gruppen), `liste` (die Unterpunkte) oder `mappe` (das Formular).
 */
export function ort(gliederung: Gruppe[], teile: string[]) {
  const [, g0, p0] = teile;
  const [gk, pk] = g0 && FRUEHER[g0] ? FRUEHER[g0] : [g0, p0];
  const gruppe = gliederung.find((g) => g.k === gk);
  if (!gruppe) {
    const konto = gliederung[0];
    return { gruppe: konto, punkt: konto.punkte[0], gewaehlt: false, ebene: 'bereiche' as const };
  }
  const gewaehlt = gruppe.punkte.find((x) => x.k === pk);
  const ebene = !gruppe.punkte.length || gewaehlt ? ('mappe' as const) : ('liste' as const);
  return { gruppe, punkt: gewaehlt ?? gruppe.punkte[0], gewaehlt: !!gewaehlt, ebene };
}
