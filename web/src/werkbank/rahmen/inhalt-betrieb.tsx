import { WoerterListe, WoerterRechts } from '../Woerter';
import { AnmeldeschutzPanel } from '../Anmeldeschutz';
import { SpracheUndRegionPanel } from '../SpracheUndRegion';
import { PapierkorbAufbewahrung } from '../DatenEinstellungen';
import { OrganisationPanel } from '../Organisation';
import { VollexportPanel } from '../Vollexport';
import { PostfachEditor, PostfaecherListe } from '../Postfaecher';
import { EingangsordnerPanel } from '../Eingangsordner';
import { WebdavPanel } from '../Webdav';
import { t } from '../../sprache';
import { BetriebPanel } from '../Betrieb';
import { GrenzenPanel } from '../Grenzen';
import { DatenbankAbschnitte, Md5Hinweis } from '../Datenbank';
import { ExterneDiensteAbschnitt, KiKostenAbschnitt } from '../ExterneDienste';
import { TechnikPanel } from '../Technik';
import { AufgabenListe, AufgabenPanel } from '../Aufgaben';
import { WartungPanel } from '../Texterkennung';
import { WartungsmodusPanel } from '../Wartungsmodus';
import { SicherungPanel } from '../Sicherung';
import { AnbindungPanel } from '../Anbindung';
import { SpeicherplatzPanel } from '../Speicherplatz';
import { AbschirmungHinweis, WerkzeugeHinweis } from '../Werkzeuge';
import { AuslastungAbschnitt, ErweiterungenHinweis } from '../Auslastung';
import { PapierkorbDetail, PapierkorbListe } from '../../ablage/Papierkorb';
import { editorSchluessel, type Seiten } from './inhalt';

/* Inhalte der Bereiche, zweiter Teil (#819, Tabelle seit #1281): Einstellungen, Post, Wartung, Sichern, Systemzustand. */

/** E-Mail-Versand, Aufgaben, Anbindung, Region, Organisation, Sprachen, Anmeldeschutz, Vollexport. */
export const einstellungenSeiten = {
  betrieb: ({ z }) => ({ rechts: <BetriebPanel b={z.betrieb} /> }),
  // Grenzen und Warnungen (#1603): die Einstellungen, die vorher im Systemzustand standen.
  grenzen: ({ z: { speicherplatz, datenbank, uebersicht, wartungsmodus } }) => ({
    rechts: (
      <GrenzenPanel
        speicherplatz={speicherplatz}
        datenbank={datenbank}
        nachAenderung={() => {
          void uebersicht.laden();
          void wartungsmodus.laden();
        }}
      />
    ),
  }),
  aufgaben: ({ id, z: { aufgaben, aufgabenFilter } }) => ({
    liste: <AufgabenListe z={aufgaben} filter={aufgabenFilter} offen={id} />,
    rechts: <AufgabenPanel z={aufgaben} id={id} />,
  }),
  anbindung: ({ z: { anbindung, uebersicht } }) => ({
    rechts: <AnbindungPanel z={anbindung} nachAenderung={() => void uebersicht.laden()} />,
  }),
  // Sprache und Region (#2308): zwei Abschnitte, je mit eigenem Verwaltungsrecht; „Sprachen“ ab seiner bisherigen Stufe
  // oder wenn ein Link bzw. die Suche dorthin führt.
  region: ({ z, recht }) => ({
    rechts: (
      <SpracheUndRegionPanel
        region={recht('region') ? z.region : null}
        sprachen={
          recht('sprachen') && (z.ansicht.zeigen('sprachen') || !recht('region') || location.hash === '#sprachen') ? z.sprachen : null
        }
      />
    ),
  }),
  // Nutzung und Eigene Organisation auf einer Seite (#1170).
  organisation: ({ z: { organisation, nutzung, datenschutzRecht, datenschutz, ansicht } }) => ({
    rechts: (
      <OrganisationPanel
        z={organisation}
        nutzung={nutzung}
        datenschutz={datenschutzRecht ? datenschutz : null}
        nachNutzung={() => void ansicht.laden()}
      />
    ),
  }),
  // Seit #2308 ein Abschnitt von „Sprache und Region“; die alte Adresse leitet dorthin (werkbankUmleitung), bis dahin leer.
  sprachen: () => ({ rechts: null }),
  anmeldeschutz: ({ z }) => ({ rechts: <AnmeldeschutzPanel z={z.anmeldeschutz} /> }),
  vollexport: ({ z }) => ({ rechts: <VollexportPanel z={z.vollexport} /> }),
} satisfies Seiten;

/** Wörter, Wartung, Sicherung, Postfächer, Eingangsordner, WebDAV, Papierkorb (Texterkennung leitet um, #1570). */
export const postUndWartungSeiten = {
  // Suche und Volltext (#725) steht seit #1570 als „Text aus PDF und Texterkennung“ unter Pakete → Von Ablago
  // mitgeliefert; die alte Adresse leitet dorthin (werkbankUmleitung), bis dahin bleibt die Seite leer.
  texterkennung: () => ({ rechts: null }),
  // Gleichbedeutende Wörter (#992): Gruppen in der Mitte, rechts die Wörter einer Gruppe.
  woerter: ({ id, z: { woerter } }) => ({ liste: <WoerterListe z={woerter} offen={id} />, rechts: <WoerterRechts z={woerter} id={id} /> }),
  // Wartung (#725): Wartungsmodus und Wartungsoperationen auf einer Seite.
  wartung: ({ z, wartungAn }) => ({
    rechts: (
      <>
        <WartungsmodusPanel w={z.wartungsmodus} />
        <WartungPanel t={z.ocr} wartungAn={wartungAn} abschnitt />
      </>
    ),
  }),
  // Sicherung mit Wiederherstellen als Abschnitt (#725).
  sicherung: ({ z }) => ({
    rechts: <SicherungPanel z={z.sicherung} />,
  }),
  postfaecher: ({ id, z: { postfaecher } }) => ({
    liste: <PostfaecherListe z={postfaecher} offen={id} />,
    // Ein bestehendes Postfach baut sich neu auf, sobald die Liste da ist (Stand aus der Liste); ein neues nicht –
    // sonst gingen Eingaben und Fehler verloren, die vor dem Laden der Liste kamen (#1409). Schlüssel wie die übrigen
    // Editoren der Werkbank (editorSchluessel).
    rechts: id ? (
      <PostfachEditor key={editorSchluessel(id, !!postfaecher.liste)} z={postfaecher} id={id} />
    ) : (
      <div className="platzhalter">
        <p>{t('werkbank.werkbank.waehle-links-ein-postfach')}</p>
      </div>
    ),
  }),
  eingangsordner: ({ z }) => ({ rechts: <EingangsordnerPanel z={z.eingang} /> }),
  webdav: ({ z }) => ({ rechts: <WebdavPanel z={z.webdav} /> }),
  // Ohne Auswahl steht rechts die Aufbewahrung (#1603: die Einstellung beim Papierkorb, vorher „Daten sichern → Einstellungen“).
  papierkorb: ({ id, z: { papierkorb, daten } }) => ({
    liste: <PapierkorbListe z={papierkorb} werkbank offen={id} />,
    rechts: id ? <PapierkorbDetail key={id} id={id} werkbank /> : <PapierkorbAufbewahrung z={daten} />,
  }),
} satisfies Seiten;

/** Systemzustand (#725): Speicherplatz, Auslastung, Datenbank, externe Dienste, Version. */
export const systemSeiten = {
  // Systemzustand (#725) nimmt Version und Updates (früher „Technik“) und die Auslastung der Datenbank auf.
  systemzustand: ({ z: { datenbank, externeDienste, technik, uebersicht, wartungsmodus, speicherplatz, systemlast } }) => ({
    rechts: (
      <SpeicherplatzPanel
        z={speicherplatz}
        nachAenderung={() => {
          void uebersicht.laden();
          void wartungsmodus.laden();
        }}
        hinweise={
          <>
            <WerkzeugeHinweis werkzeuge={technik.u?.werkzeuge} pruefen={() => technik.laden(true)} />
            <AbschirmungHinweis a={technik.u?.abschirmung} container={technik.u?.laufzeit.container} />
            <Md5Hinweis md5={uebersicht.stand?.anbindung?.md5} />
          </>
        }
        auslastung={
          <>
            <ErweiterungenHinweis liste={systemlast.stand?.erweiterungen} />
            <AuslastungAbschnitt z={systemlast} />
          </>
        }
        unten={
          <>
            <div id="datenbank">
              <DatenbankAbschnitte z={datenbank} offen={new URLSearchParams(location.search).get('offen') ?? undefined} />
            </div>
            {/* Externe Dienste und KI-Kosten (#565); Preise und Budget stellt man unter Grenzen und Warnungen ein (#1603). */}
            <ExterneDiensteAbschnitt z={externeDienste} />
            <KiKostenAbschnitt sichtbar />
            <TechnikPanel t={technik} abschnitt />
          </>
        }
      />
    ),
  }),
} satisfies Seiten;
