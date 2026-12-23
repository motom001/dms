import { Symbol } from '../Symbol';
import { usePakete } from './paketeZustand';
import { automatisierungWarnungen, useAutomatisierungen } from './Automatisierungen';
import { useMemo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useKonto } from '../konto';
import { Dreiteilung } from '../bereiche';
import { useDaten } from '../daten';
import {
  darfOffeneSeite,
  darfSeite,
  hatMitte,
  hatRecht,
  wartungsPlakette,
  werkbankEbene,
  type Bereichskennung,
} from '../../../shared/src/werkbankansicht';
import { StufenKontext } from './stufe';
import { t, tn } from '../sprache';
import { useHandbuch } from '../Hilfe';
import { AnsichtPanel, type BereichZustand } from './Ansicht';
import { WerkbankNavigation, type WerkbankEintrag } from './Uebersicht';
import { useWerkbankSprung, useWerkbankZustaende1, useWerkbankZustaende2, useWerkbankZustaende3, useWiederLaden } from './rahmen/zustaende';
import type { Kontext } from './rahmen/inhalt';
import { seiteVon } from './rahmen/seiten';
import { leistenEintraege } from './rahmen/leiste';
import { HandyKopf } from './rahmen/handykopf';
import { Detailsuche } from './suche/Detailsuche';
import type { SucheBereich } from './suche/eintraege';
import { useWerkbankHandy, WERKBANK_SCHMAL } from './rahmen/schmal';
import { useAuftragFertig, type Fertig } from '../auftrag-fertig';

/**
 * Umgezogen (#717, #725): /werkbank/darfweg → aufbewahrung, /werkbank/suche → texterkennung#suche,
 * /werkbank/wiederherstellung → sicherung#wiederherstellen, /werkbank/technik → systemzustand#version,
 * /werkbank/wartungsmodus → wartung#wartungsmodus (`UMGEZOGEN` in werkbankansicht.ts).
 *
 * Werkbank im Verwaltungsmodus (#819), aufgebaut wie die Ablage. Leiste und Seiten nur für die eigenen Bereiche (#818);
 * der Server prüft dasselbe je Schnittstelle (verwaltungsbereiche.ts):
 *   Bereiche  →  Elemente des Bereichs  →  Bearbeitung
 *
 * /werkbank                        Übersicht: was zu tun ist (#68), zweigeteilt wie die Startseite der Ablage (#1284)
 * /werkbank/typen[/:id|/neu]
 * /werkbank/benutzer[/:id|/neu]
 * /werkbank/sichten[/:id|/neu]       Sichten der Ablage (#38)
 * /werkbank/demodaten               Demo-Daten (#1918, vorher Beispiel-Ablage #988)
 * /werkbank/protokoll[/:nr]
 * /werkbank/designs[/:id|/neu]
 * /werkbank/betrieb                 E-Mail-Versand und Adresse des DMS (#37)
 * /werkbank/verschluesselung        Schlüssel für Passwörter (#39)
 * /werkbank/papierkorb[/:id]        Papierkorb aller Benutzer und Aufbewahrung (#43)
 * /werkbank/texterkennung           früher Suche und Volltext (#45, #356, #725); seit #1570 → /werkbank/pakete/ablago.text
 * /werkbank/pakete/ablago.<name>    Von Ablago mitgeliefert (#1570): Schalter, Tätigkeiten, umgezogene Einstellungen
 * /werkbank/woerter[/:id|/neu[?kopie=:id]]  Gleichbedeutende Wörter (#992), dreiteilig
 * /werkbank/aufgaben[/:id][?filter] Aufgaben aller Benutzer mit Filter (#54, #366, #354; seit #725 „Aufgaben“)
 * /werkbank/wartung                 Wartung: Wartungsmodus und Wartungsoperationen, z. B. Volltext neu erzeugen (#45, #458, #725)
 * /werkbank/fehlermeldungen[/:id]  Fehlermeldungen der Benutzer (#70)
 * /werkbank/region                Sprache und Region (#2308): Abschnitte Region und Sprachen; /werkbank/sprachen leitet hierher
 * /werkbank/benutzerregeln        Einstellungen → Benutzer (#2305): was Benutzer selbst dürfen, Profil, Aufgaben ohne
 *                                  Empfänger, Anmeldeart; /werkbank/benutzerprofile leitet hierher
 * /werkbank/organisation          Eigene Organisation, oben die Nutzung (#995, #1170; früher /werkbank/nutzung, leitet um)
 * /werkbank/sicherung              Sicherung, Zeitplan, Probe, darunter Wiederherstellen (#103–#109, #725)
 * /werkbank/verschluesselung#notfallblatt  Notfallblatt (#106), seit #993 nur hier
 * /werkbank/verschluesselung#notfallkontakte  Notfallkontakte (#812) für „Wen fragen?“ auf dem Notfallblatt
 * /werkbank/anbindung[?offen=:id] Datenbank-Anbindung (#119), darunter lange Zugriffe, aufklappbar,
 *                                 und was gerade läuft (#407; früher /werkbank/datenbank, leitet weiter)
 * /werkbank/systemzustand         Systemzustand: Speicherplatz je Ordner mit Warnschwelle und Grenze als Wert
 *                                 (#115, #116; #408, früher /werkbank/speicherplatz, leitet weiter)
 * /werkbank/grenzen               Grenzen und Warnungen (#1603): Schwellen, lange Datenbankzugriffe, Preise und Budget der KI
 * /werkbank/webdav                WebDAV-Laufwerk an/aus, Stand, letzte Zugriffe (#346, rechts seit #366)
 * /werkbank/automatisierungen[/:id|/neu|/ziele]  Automatisierungen Wenn – Und – Dann (#675), dreiteilig; Ziele nach außen (#671)
 * /werkbank/stempel[/:id|/neu]     Vorlagen für Stempel beim Weitergeben (#394), dreiteilig seit #990
 * /werkbank/auskuenfte[/:id|/neu][?mappe=]  Datenschutz-Auskünfte (#396, #668), dreiteilig;
 *                                  früher /werkbank/datenschutz (leitet um); /einstellungen leitet seit #1183 auf
 *                                  /werkbank/organisation#auskunft-vorgaben
 * /werkbank/loeschkonzept          Löschkonzept, Personendaten in Mappentypen (#469, #668), Gruppe Datenschutz (#1184)
 * /werkbank/rundgaenge[/:schluessel|/neu[?kopie=:schluessel]]  Rundgänge (#941), dreiteilig
 * /werkbank/tipps[/:schluessel|/neu]  Tipps (#942), dreiteilig
 * /werkbank/loeschprotokoll        Löschprotokoll (#470; seit #1184 eigener Bereich, früher …/loeschkonzept#loeschprotokoll)
 *
 * Die Mitte bekommt jede Sammlung, in der man etwas anlegt und bearbeitet (#366, seit #990 auch kleine; `hatMitte`);
 * alle anderen Bereiche sind zweiteilig: links die Bereiche, rechts die ganze Seite.
 *
 * Am Handy (#1204, bis 767 px – das iPad hoch und quer zeigt die volle Werkbank) steht immer genau eine Spalte da,
 * Schritt für Schritt wie in den Einstellungen eines Handys:
 *   /werkbank?bereiche[=<gruppe>]   die Bereiche: oben der Handy-Schwerpunkt, darunter „Alle Bereiche“ mit den Gruppen
 *   Liste oder Seite                ohne die Bereiche darüber, oben nur der Weg zurück (`HandyKopf`)
 */
export function Werkbank({ teile, suchplatz }: { teile: string[]; suchplatz: HTMLElement | null }) {
  const d = useDaten();
  const handbuch = useHandbuch();
  const [, bereich = 'uebersicht', id] = teile;
  const { verwaltungsmodus } = useKonto();
  const { fertig } = useAuftragFertig();
  /**
   * Verwaltungsrecht (#818): eigener Bereich? `bereiche: null` = Gesamte Verwaltung; die Übersicht hat jeder. Weitere
   * Bereiche, die eine Seite öffnen, stehen in der Liste (`auchMit`, #1184: das Löschprotokoll mit dem Löschkonzept).
   */
  const darf = (pfad: string) => darfSeite(verwaltungsmodus.bereiche, pfad);
  const recht = (pfad: Bereichskennung) => hatRecht(verwaltungsmodus.bereiche, pfad);
  // Seiten der mitgelieferten Anbieter (#1570) öffnet auch das Recht der Bereiche, die dorthin umgezogen sind.
  const darfHier = darfOffeneSeite(verwaltungsmodus.bereiche, bereich, id);
  const z1 = useWerkbankZustaende1(bereich, darf, id);
  // Pakete: Installation über einen Link (?installieren=…) steht rechts, auch ohne gewähltes Paket.
  const installieren = bereich === 'pakete' && !id ? new URLSearchParams(location.search).get('installieren') : null;
  const automatisierungen = useAutomatisierungen(bereich === 'automatisierungen');
  const z2 = useWerkbankZustaende2(bereich, darf);
  // Herkunft und Paketfilter (#978) in Mappentypen, Ansichten und Nummernkreisen – nur mit Recht auf die Pakete (#818),
  // sonst gilt die Kennung des Typs (`typ.paket`).
  const pakete = usePakete(
    ['pakete', 'typen', 'sichten', 'nummernkreise', 'automatisierungen', 'ablaufvorlagen'].includes(bereich) && darf('pakete'),
  );
  const z3 = useWerkbankZustaende3(bereich, recht);
  const z = { ...z1, automatisierungen, ...z2, pakete, ...z3 };
  const { uebersicht, wartungsmodus, ansicht } = z;
  useWiederLaden(bereich, z);
  // Am Handy die Bereiche als eigener Schritt (#1204): /werkbank?bereiche, mit Gruppe ?bereiche=ablage.
  const h = useWerkbankHandy(bereich);
  const ebene = werkbankEbene(bereich, id, !!installieren);
  const umleitung = useWerkbankSprung(bereich, id, z.benutzer);
  // Hintergrundarbeit ruht nur im aktiven Wartungsmodus (#366: Hinweis bei Texterkennung und Volltext).
  const wartungAn = wartungsPlakette(wartungsmodus.stand?.stufe ?? 'aus', wartungsmodus.stand?.aktivAb ?? null) === 'an';

  const inhalt = inhaltVon({ bereich, id, d, z, installieren, wartungAn, darf, recht });
  let liste = inhalt.liste;
  let rechts = inhalt.rechts;

  const eintraege = leistenEintraege({
    d,
    z,
    uz: uebersicht.stand?.zahlen,
    wartungAn,
    automatisierung: {
      zahl: automatisierungen.stand?.automatisierungen.length,
      warn: automatisierungWarnungen(automatisierungen.stand),
    },
  });
  const zustand: Record<string, BereichZustand> = Object.fromEntries(eintraege.map((e) => [e.pfad, { warn: e.warn }]));
  if (bereich === 'ansicht') {
    rechts = <AnsichtPanel z={ansicht} zustand={zustand} />;
  }
  // Ohne Recht auf den Bereich (#818): weder Liste noch Seite – auch nicht über einen alten Link.
  if (!darfHier && !umleitung) {
    liste = null;
    rechts = (
      <div className="leer">
        <p>{t('konten.verwaltung.fehler.bereich')}</p>
      </div>
    );
  }
  // Die Leiste entsteht nach einer Regel (#1319): Stufe und eigene Einblendungen – Datenschutz hängt nicht mehr am Merkmal „beruflich“.
  // Reihenfolge der Leiste (#1957): Gruppen und Bereiche, wie unter „Werkbank anpassen“ für alle festgelegt.
  // Fertige Aufträge (#2181): „fertig“ am Bereich, in dem man sie angestoßen hat, bis man ihn öffnet.
  const eigene = eintraege
    .filter((e) => darfEintrag(e, darf))
    .sort((x, y) => ansicht.rang(x.pfad) - ansicht.rang(y.pfad))
    .map((e) => mitAuftrag(e, fertig));
  const suchbereiche = useSuchbereiche(eigene);

  return (
    <>
      {suchplatz && createPortal(<Detailsuche key={bereich} bereich={darfHier ? bereich : null} bereiche={suchbereiche} />, suchplatz)}
      <Dreiteilung
        ort="werkbank"
        ebene={h.bereiche ? 'bereiche' : ebene}
        mitte={hatMitte(bereich)}
        rechts={bereich !== 'uebersicht'}
        offen={id}
        schmalBis={WERKBANK_SCHMAL}>
        <aside className="spalte sichten" aria-label={t('werkbank.werkbank.bereiche')} data-anker="werkbank.navigation">
          <WerkbankNavigation
            bereich={bereich}
            eintraege={eigene}
            gruppen={ansicht.gruppen}
            zeigen={ansicht.zeigen}
            benutzt={ansicht.stand?.benutzt}
            laedt={ansicht.laedt}
            handy={h.handy}
          />
          {/* Freiwillig, ohne Gebühren für beide Seiten (GitHub Sponsors von persönlichen Konten). */}
          <a className="unterstuetzen" href="https://github.com/sponsors/motom001" target="_blank" rel="noreferrer">
            {tn('werkbank.werkbank.projekt-unterstuetzen', {
              symbol: <Symbol name="herz" />,
              span: <span className="leise klein">{t('werkbank.werkbank.freiwillig-betrag-frei-waehlbar')}</span>,
            })}
          </a>
          <a className="unterstuetzen handbuchlink" href={handbuch('admin')} target="_blank" rel="noreferrer">
            {t('werkbank.handbuch.link')} <Symbol name="extern" />
          </a>
        </aside>
        <section className="spalte liste" aria-label={t('werkbank.werkbank.elemente')} data-anker="werkbank.mitte">
          <HandyKopf an={h.schmal} bereich={bereich} ebene="liste" />
          {liste}
        </section>
        <section className="spalte mappe" aria-label={t('werkbank.werkbank.bearbeitung')}>
          <HandyKopf an={h.schmal} bereich={bereich} ebene="mappe" />
          <StufenKontext.Provider value={ansicht.stand?.installation.vorlage ?? 'einsteiger'}>{rechts}</StufenKontext.Provider>
        </section>
      </Dreiteilung>
    </>
  );
}

/** Die eigenen Bereiche für die ausführliche Suche; bleibt gleich, solange sich keiner ändert – sonst suchte sie bei jeder Zahl neu. */
function useSuchbereiche(eigene: readonly WerkbankEintrag[]): readonly SucheBereich[] {
  const stand = JSON.stringify(eigene.map(({ pfad, name, weg }) => ({ pfad, name, weg })));
  return useMemo(() => JSON.parse(stand) as SucheBereich[], [stand]);
}

/** Eintrag mit „fertig“ oder „Fehler“, wenn ein dort angestoßener Auftrag zu Ende ist (#2181); ein Fehlschlag geht vor. */
function mitAuftrag(e: WerkbankEintrag, fertig: Fertig[]): WerkbankEintrag {
  const hier = fertig.filter((f) => f.bereich === e.pfad);
  if (!hier.length) return e;
  return { ...e, auftrag: hier.some((f) => !f.gut) ? 'fehler' : 'fertig' };
}

/**
 * Ein Eintrag der Leiste mit Recht (#818); auf die Seite eines mitgelieferten Anbieters umgezogene (#1570) findet die Suche
 * auch mit dem Recht auf die Pakete.
 */
const darfEintrag = (e: WerkbankEintrag, darf: (pfad: string) => boolean) =>
  darf(e.pfad) || (!!e.weg?.startsWith('/werkbank/pakete/') && darf('pakete'));

/**
 * Inhalt des offenen Bereichs (#1281): die Seite aus der Tabelle in rahmen/seiten.ts, zur Liste der Werkbank-Seiten.
 * Ohne Inhalt rechts: „Wähle in der Liste“.
 */
function inhaltVon(k: Kontext): { liste: ReactNode; rechts: ReactNode } {
  const inhalt = seiteVon(k.bereich)?.(k);
  return {
    liste: inhalt?.liste ?? null,
    rechts: inhalt?.rechts ?? (
      <div className="platzhalter">
        <p>{t('werkbank.werkbank.waehle-in-der-liste')}</p>
      </div>
    ),
  };
}
