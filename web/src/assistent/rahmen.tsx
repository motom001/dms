import { SETUP_SUMMARY, SetupCodeAsk, SetupFileButton, SetupFileErrors, SetupFrame, type StepBarStep } from '@basis-app/ui';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { HILFE, hilfeOnlineUrl, type Hilfeort } from '../../../shared/src/hilfe';
import { einrichtungscodeVerlangt } from '../api/anfrage';
import { Marke } from '../Marke';
import { rueckfrage } from '../rueckfrage';
import { t } from '../sprache';
import { pruefeCode } from './code';
import { ladeDatei, merkeDatei } from './datei';
import type { Ansicht, Antworten } from './sammlung';
import { setzeAntworten, useAssistent } from './stand';
import { TEXTE } from './texte';

/**
 * Einrichtungsassistent (#119, #804): erst sammeln, dann eine Zusammenfassung, dann „Jetzt einrichten“. Karte, Schrittleiste
 * und Kopf kommen aus `@basis-app/ui` (`SetupFrame`, #2563); hier stehen Ablagos Schritte.
 *
 *   1 Sprache · 2 Code · 3 Datenbank · 4 Neu oder Sicherung       – sofort, weil technisch nötig
 *   5 Ablage · 6 Dein Konto · 7 Nutzung · 8 Was darf Ablago? · 9 Pakete · 10 Optionales  – nur gesammelt, jederzeit änderbar
 *   11 Zusammenfassung → „Jetzt einrichten“ (mit Fortschritt) · 12 Fertig: Notfallblatt, Zwei-Faktor anbieten, abschließen
 *
 * Seit #821 gibt es nur „Dein Konto“: die Person, die einrichtet, mit „Gesamte Verwaltung“ – kein Administrator und
 * kein erster Benutzer daneben. Eine zweite Person mit Verwaltungsrecht empfiehlt danach ein Hinweis in der Werkbank.
 *
 * Im Assistenten gibt es keine einzelnen Speichern-Knöpfe (#803): „Weiter“ übernimmt alles, was im Schritt sichtbar
 * steht – auch Vorschläge, die man nicht geändert hat. Die Knöpfe stehen in jedem Schritt unten an derselben Stelle.
 */
export type SchrittId = 'sprache' | 'code' | 'datenbank' | 'wahl' | Ansicht | 'fertig';

/** Alle Schritte in ihrer Reihenfolge, mit ihrem Abschnitt im Handbuch (#278, mit Bildern). */
const SCHRITTE: ReadonlyArray<{ id: SchrittId; name: string; hilfe: Hilfeort }> = [
  { id: 'sprache', name: t('einrichtung.schritt.sprache'), hilfe: 'einrichtung.sprache' },
  { id: 'code', name: t('einrichtung.schritt.code'), hilfe: 'einrichtung.code' },
  { id: 'datenbank', name: t('einrichtung.schritt.datenbank'), hilfe: 'einrichtung.datenbank' },
  { id: 'wahl', name: t('einrichtung.schritt.wahl'), hilfe: 'einrichtung.wahl' },
  { id: 'ablage', name: t('einrichtung.schritt.ablage'), hilfe: 'einrichtung.mandant' },
  { id: 'konto', name: t('einrichtung.schritt.konto'), hilfe: 'einrichtung.konto' },
  { id: 'nutzung', name: t('einrichtung.schritt.nutzung'), hilfe: 'einrichtung.nutzung' },
  { id: 'darf', name: t('einrichtung.schritt.darf'), hilfe: 'einrichtung.darf' },
  { id: 'pakete', name: t('einrichtung.schritt.pakete'), hilfe: 'einrichtung.pakete' },
  { id: 'optional', name: t('einrichtung.schritt.optional'), hilfe: 'einrichtung.optional' },
  { id: SETUP_SUMMARY, name: t('einrichtung.schritt.zusammenfassung'), hilfe: 'einrichtung.zusammenfassung' },
  { id: 'fertig', name: t('einrichtung.schritt.fertig'), hilfe: 'einrichtung.fertig' },
];
const schritt = (id: SchrittId) => SCHRITTE.find((s) => s.id === id)!;
export const schrittname = (id: SchrittId) => schritt(id).name;
export const REPO = 'https://github.com/motom001/dms';

/**
 * Schrittleiste: was ein Klick auf einen Schritt tut bzw. warum er gesperrt ist (Leitsatz 6). Einen Haken haben ohne Angabe alle
 * Schritte vor dem aktuellen.
 */
export type Leiste = (id: SchrittId) => Pick<StepBarStep, 'done' | 'onOpen' | 'locked'>;

/**
 * Ausgelassen (#1996): „Code“ und „Datenbank“, wenn diese Einrichtung sie nicht zeigt, und am PC (#2484) „Neu oder
 * Sicherung“ und „Dein Konto“ – sie fehlen in Leiste und Zählung.
 */
const ausgelassen = (id: SchrittId, technisch: Antworten['technisch']) =>
  (id === 'code' && technisch?.code === false) ||
  (id === 'datenbank' && technisch?.datenbank === false) ||
  (!!technisch?.pc && (id === 'wahl' || id === 'konto'));

/**
 * „Aus Konfigurationsdatei laden“ (#806), klein oben rechts. Auf dem Schritt „Einrichtungscode“ prüft Ablago die Datei
 * erst nach dem Code – ohne Code nimmt der Server nichts an.
 */
function DateiLaden({ ohneCode, imEinrichtungsmodus }: { ohneCode?: boolean; imEinrichtungsmodus?: boolean }) {
  const [meldung, setMeldung] = useState<string>();
  const { visited } = useAssistent();
  async function gewaehlt(f: File) {
    setMeldung(undefined);
    if (f.size > 64 * 1024) {
      setMeldung(t('einrichtung.datei.zugross'));
      return;
    }
    const text = await f.text();
    if (ohneCode) {
      merkeDatei(text);
      setMeldung(t('einrichtung.datei.nachcode', { name: f.name }));
      return;
    }
    if (
      visited.length &&
      !(await rueckfrage({
        titel: t('einrichtung.datei.ersetzen.titel'),
        text: t('einrichtung.datei.ersetzen.text'),
        ja: t('einrichtung.datei.ersetzen.ja'),
      }))
    )
      return;
    try {
      await ladeDatei(text, !!imEinrichtungsmodus);
    } catch (e) {
      setMeldung((e as Error).message);
    }
  }
  return (
    <span title={t('einrichtung.datei.laden.titel')}>
      <SetupFileButton onLoad={(f) => void gewaehlt(f)} texts={TEXTE} />
      {meldung && (
        <span className="leise klein" role="status">
          {' '}
          {meldung}
        </span>
      )}
    </span>
  );
}

/**
 * Code im aktuellen Schritt (#2265): Lehnt der Server eine Anfrage ab, weil der Einrichtungscode fehlt – das Zeitfenster
 * nach dem Start ist vorbei und dieser Browser hat keinen Ausweis (anderer Browser, Sitzung weg) –, steht das Feld für den
 * Code hier im Schritt, statt dass man nicht weiterkommt. Der Schritt bleibt, wie er ist: keine Eingabe geht verloren.
 */
function CodeNachfrage() {
  const verlangt = useSyncExternalStore(einrichtungscodeVerlangt.abonniere, einrichtungscodeVerlangt.lies, einrichtungscodeVerlangt.lies);
  return (
    <SetupCodeAsk
      asked={verlangt}
      check={pruefeCode}
      where={<p className="klein">{t('einrichtung.code.nachfrage.wo', { datei: '/data/geheim/EINRICHTUNGSCODE' })}</p>}
      texts={TEXTE}
    />
  );
}

export function Rahmen({
  aktiv,
  titel,
  unter,
  children,
  leiste,
  datei,
}: {
  aktiv: SchrittId;
  titel: string;
  unter?: ReactNode;
  children: ReactNode;
  leiste?: Leiste;
  /** „Aus Konfigurationsdatei laden“ zeigen (#806). */
  datei?: { ohneCode?: boolean; imEinrichtungsmodus?: boolean };
}) {
  const { technisch, dateiFehler } = useAssistent().answers;
  return (
    <SetupFrame
      brand={<Marke logo={null} schriftzug="Ablago" gross />}
      steps={SCHRITTE.filter((s) => s.id === aktiv || !ausgelassen(s.id, technisch)).map((s) => ({
        id: s.id,
        label: s.name,
        ...leiste?.(s.id),
      }))}
      current={aktiv}
      title={titel}
      lead={unter}
      helpHref={hilfeOnlineUrl(HILFE[schritt(aktiv).hilfe])}
      aside={datei && <DateiLaden {...datei} />}
      notice={
        datei && (
          <SetupFileErrors
            errors={dateiFehler.map((f) => ({ line: f.zeile, field: f.feld, text: f.text }))}
            onClose={() => setzeAntworten((x) => ({ ...x, dateiFehler: [] }))}
            texts={TEXTE}
          />
        )
      }
      texts={TEXTE}>
      <div className="stapel">
        {/* Nicht im Schritt „Code“ selbst. */}
        {aktiv !== 'code' && <CodeNachfrage />}
        {children}
      </div>
    </SetupFrame>
  );
}

/** Zurück zum ersten Schritt (#729): Sprache wählen. */
export const zurSprache = () => setzeAntworten((x) => ({ ...x, spracheGewaehlt: false }));
