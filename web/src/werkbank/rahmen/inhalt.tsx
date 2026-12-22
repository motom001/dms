import type { ReactNode } from 'react';
import { RundgaengeListe, RundgaengeRechts } from '../Rundgaenge';
import { TippsListe, TippsRechts } from '../TippsWerkbank';
import { NummernkreisEditor, NummernkreiseListe } from '../Nummernkreise';
import { StempelEditor, StempelListe } from '../Stempel';
import { DarfWegPanel } from '../Archiv';
import { AuskuenfteListe, AuskunftRechts } from '../Datenschutz';
import { LoeschkonzeptPanel } from '../Loeschkonzept';
import { LoeschprotokollPanel } from '../Loeschprotokoll';
import { AblaufvorlageEditor, AblaufvorlagenListe } from '../Ablaufvorlagen';
import type { useDaten } from '../../daten';
import { Link } from '../../ort';
import { t } from '../../sprache';
import { BenutzerDetail, BenutzerListe, BenutzerNeu, SystemkontoDetail } from '../Benutzer';
import { SichtEditor, SichtenListe } from '../Sichten';
import { DemodatenPanel } from '../Demodaten';
import { DesignEditor, DesignListe } from '../Designs';
import { ProtokollDetail, ProtokollListe } from '../Protokoll';
import { TresorPanel } from '../Verschluesselung';
import { BenutzerRegelnPanel } from '../BenutzerRegeln';
import { UebersichtSeite } from '../Uebersicht';
import { FehlermeldungDetail, FehlermeldungenListe } from '../Fehlermeldungen';
import type { WerkbankZustaende } from './zustaende';
import type { PaketeZustand } from '../paketeZustand';
import type { useAutomatisierungen } from '../Automatisierungen';
import type { Bereichskennung } from '../../../../shared/src/werkbankansicht';

/*
 * Inhalte der Bereiche (#819): Liste in der Mitte und Seite rechts. Seit #1281 eine Tabelle Kennung → Seite statt einer
 * Wenn-dann-Kette; die Kennungen kommen aus der Liste der Werkbank-Seiten (shared/src/werkbankansicht.ts), die
 * Tabelle setzt seiten.ts aus den Teilen je Gruppe zusammen.
 */

/** Was ein Bereich in der Mitte (Liste) und rechts zeigt; `rechts` leer = „Wähle in der Liste“. */
interface Inhalt {
  liste?: ReactNode;
  rechts?: ReactNode;
}
/** Alles, was die Bereiche zum Zeichnen brauchen. */
export interface Kontext {
  bereich: string;
  id: string | undefined;
  d: ReturnType<typeof useDaten>;
  z: WerkbankZustaende & { pakete: PaketeZustand; automatisierungen: ReturnType<typeof useAutomatisierungen> };
  installieren: string | null;
  wartungAn: boolean;
  /** Verwaltungsrecht auf einen Bereich (#818). */
  darf: (pfad: string) => boolean;
  /** Genau dieses Verwaltungsrecht (#2305): für Abschnitte einer Seite, die an verschiedenen Rechten hängen. */
  recht: (pfad: Bereichskennung) => boolean;
}
/** Eine Seite der Werkbank: zeichnet Liste und rechte Seite des offenen Bereichs. */
export type Seite = (k: Kontext) => Inhalt;
/** Kennung einer Seite: ein Bereich aus der Liste oder die Übersicht. */
export type Seitenkennung = Bereichskennung | 'uebersicht';
/** Ein Teil der Tabelle; `satisfies Seiten` meldet unbekannte Kennungen. */
export type Seiten = Partial<Record<Seitenkennung, Seite>>;

/** Hinweis rechts, solange in der Liste nichts gewählt ist. */
const waehle = (text: string) => (
  <div className="platzhalter">
    <p>{text}</p>
  </div>
);

/** Übersicht, Fehlermeldungen, Demo, Demo-Daten, Designs, Protokoll, Verschlüsselung. */
export const pflegeSeiten = {
  // Zweigeteilt wie die Startseite der Ablage (#1284): die Seite steht breit in der Mitte, rechts nichts.
  uebersicht: ({ z }) => ({ liste: <UebersichtSeite u={z.uebersicht} />, rechts: null }),
  fehlermeldungen: ({ id, z: { meldungen, uebersicht } }) => ({
    liste: <FehlermeldungenListe z={meldungen} offen={id} />,
    rechts: id ? (
      <FehlermeldungDetail
        key={id}
        id={id}
        z={meldungen}
        neuLaden={async () => {
          await meldungen.laden();
          await uebersicht.laden();
        }}
      />
    ) : (
      waehle(t('werkbank.werkbank.waehle-links-eine-meldung'))
    ),
  }),
  demodaten: () => ({ rechts: <DemodatenPanel /> }),
  designs: ({ id }) => ({
    liste: <DesignListe offen={id} />,
    rechts: id ? <DesignEditor key={id} id={id} /> : waehle(t('werkbank.werkbank.waehle-ein-design-zum')),
  }),
  protokoll: ({ id, z }) => ({ liste: <ProtokollListe p={z.protokoll} offen={id} />, rechts: <ProtokollDetail p={z.protokoll} nr={id} /> }),
  verschluesselung: ({ z }) => ({ rechts: <TresorPanel t={z.tresor} /> }),
} satisfies Seiten;

/**
 * Schlüssel eines Editors, der seinen Stand aus der Liste nimmt: Ein bestehender Eintrag baut sich neu auf, sobald die
 * Liste da ist; ein neuer nicht – sonst gingen Eingaben verloren, die vor dem Laden der Liste kamen (#1418, wie das
 * Postfach in #1409). Ein Wechsel des Eintrags baut den Editor ebenso neu auf. Genutzt von Nummernkreisen, Stempeln und
 * Postfächern (inhalt-betrieb.tsx).
 */
export const editorSchluessel = (id: string, listeDa: boolean) => (id === 'neu' ? id : `${id}-${listeDa ? 1 : 0}`);

/** Ansichten, Nummernkreise, Stempel. */
export const listenSeiten = {
  sichten: ({ id, d, z }) => ({
    liste: <SichtenListe offen={id} pakete={z.pakete.stand?.installiert ?? []} />,
    rechts: id ? (
      <SichtEditor key={`${id}-${d.sicht(id)?.geaendert ?? ''}`} id={id} pakete={z.pakete.stand?.installiert ?? []} />
    ) : (
      waehle(t('werkbank.werkbank.waehle-links-eine-ansicht'))
    ),
  }),
  nummernkreise: ({ id, z: { nummernkreise, pakete } }) => ({
    liste: <NummernkreiseListe z={nummernkreise} offen={id} pakete={pakete.stand?.installiert ?? []} />,
    rechts: id ? (
      <NummernkreisEditor key={editorSchluessel(id, !!nummernkreise.liste)} z={nummernkreise} schluessel={id} />
    ) : (
      waehle(t('werkbank.werkbank.waehle-links-einen-nummernkreis'))
    ),
  }),
  // Dreiteilig seit #990: Vorlagen in der Mitte, rechts die gewählte mit Live-Vorschau (#799).
  stempel: ({ id, z: { stempel } }) => ({
    liste: <StempelListe z={stempel} offen={id} />,
    rechts: id ? <StempelEditor key={editorSchluessel(id, !!stempel.liste)} z={stempel} id={id} /> : waehle(t('werkbank.stempel.waehle')),
  }),
} satisfies Seiten;

/** Automatisierungsvorlagen, Rundgänge, Tipps, Datenschutz, Aufbewahrung. */
export const vorlagenSeiten = {
  // Automatisierungsvorlagen (#1044): dreiteilig wie die Automatisierungen.
  ablaufvorlagen: ({ id, z: { ablaufvorlagen, pakete } }) => {
    const kennung = id ? decodeURIComponent(id) : undefined;
    return {
      liste: <AblaufvorlagenListe z={ablaufvorlagen} offen={kennung} pakete={pakete.stand?.installiert ?? []} />,
      rechts: kennung ? (
        <AblaufvorlageEditor key={`${kennung}-${ablaufvorlagen.stand ? 1 : 0}`} z={ablaufvorlagen} kennung={kennung} />
      ) : (
        waehle(t('automatisierung.vorlage.ui.waehlen'))
      ),
    };
  },
  // Rundgänge (#941): alle in der Mitte, rechts der gewählte (eigene als YAML zum Bearbeiten).
  rundgaenge: ({ id, z: { rundgaenge } }) => {
    const schluessel = id ? decodeURIComponent(id) : undefined;
    return {
      liste: <RundgaengeListe z={rundgaenge} offen={schluessel} />,
      rechts: <RundgaengeRechts z={rundgaenge} schluessel={schluessel} />,
    };
  },
  // Tipps (#942): alle in der Mitte, rechts das Formular.
  tipps: ({ id, z: { tipps } }) => {
    const schluessel = id ? decodeURIComponent(id) : undefined;
    return { liste: <TippsListe z={tipps} offen={schluessel} />, rechts: <TippsRechts z={tipps} schluessel={schluessel} /> };
  },
  // Datenschutz-Auskünfte (#668): Liste in der Mitte, rechts Auskunft, Assistent („neu“) oder Einstellungen.
  auskuenfte: ({ id, z: { datenschutz } }) => ({
    liste: <AuskuenfteListe z={datenschutz} offen={id} />,
    rechts: <AuskunftRechts z={datenschutz} id={id} />,
  }),
  loeschkonzept: ({ z }) => ({ rechts: <LoeschkonzeptPanel z={z.datenschutz} /> }),
  loeschprotokoll: () => ({ rechts: <LoeschprotokollPanel /> }),
  aufbewahrung: ({ z }) => ({ rechts: <DarfWegPanel z={z.darfWeg} /> }),
} satisfies Seiten;

/** Benutzer: Liste, neu, Systemkonto oder ein Benutzer; was für alle gilt, unter Einstellungen → Benutzer (#2305). */
export const benutzerSeiten = {
  benutzer: ({ id, z: { benutzer, aufgabenEmpfaenger } }) => {
    let rechts: ReactNode;
    const liste = <BenutzerListe liste={benutzer.liste} offen={id} alltag={aufgabenEmpfaenger.stand?.benutzerId ?? null} />;
    // Ohne Auswahl der Weg zu dem, was für alle Benutzer gilt (#2305; bis dahin stand es hier).
    if (!id)
      rechts = (
        <div className="platzhalter">
          <p>{t('werkbank.benutzer.waehle')}</p>
          <p>
            <Link to="/werkbank/benutzerregeln" className="verweis">
              {t('werkbank.benutzer.zu-den-einstellungen')}
            </Link>
          </p>
        </div>
      );
    else if (id === 'neu') rechts = <BenutzerNeu key="neu" neuLaden={benutzer.laden} />;
    else if (id?.startsWith('konto-')) rechts = <SystemkontoDetail key={id} id={id.slice(6)} />;
    else if (id) {
      const b = benutzer.liste.find((x) => x.id === id);
      rechts = b ? (
        <BenutzerDetail key={b.id} b={b} neuLaden={benutzer.laden} />
      ) : benutzer.geladen ? (
        <div className="leer">
          <p>{t('werkbank.werkbank.diesen-benutzer-gibt-es')}</p>
        </div>
      ) : (
        <p className="leise">{t('werkbank.werkbank.lade')}</p>
      );
    }
    return { liste, rechts };
  },
  // Einstellungen → Benutzer (#2305): je Abschnitt mit seinem Verwaltungsrecht.
  benutzerregeln: ({ z: { benutzer, aufgabenEmpfaenger, daten }, recht }) => ({
    rechts: (
      <BenutzerRegelnPanel
        benutzer={benutzer.liste}
        aufgabenEmpfaenger={aufgabenEmpfaenger}
        daten={daten}
        regeln={recht('benutzerregeln') || recht('benutzer')}
        profil={recht('benutzerregeln') || recht('benutzerprofile')}
      />
    ),
  }),
  // Seit #2305 der Abschnitt „Profil“ davon; die alte Adresse leitet dorthin (werkbankUmleitung), bis dahin leer.
  benutzerprofile: () => ({ rechts: null }),
} satisfies Seiten;
