import { istTeiltyp } from '../../../../shared/src/teile';
import { SprachText } from '../../einrichtung/Beschriftung';
import { useState } from 'react';
import type { Mappentyp } from '../../../../shared/src/model';
import { feldLabel } from '../../../../shared/src/beschriftung';
import {
  jeFeldVon,
  kinderVon,
  mitNachkommen,
  typenDerSicht,
  zeigtAlleTypen,
  ALLE_TYPEN,
  type Sicht,
  type SichtDaten,
} from '../../../../shared/src/sichten';
import { useDaten } from '../../daten';
import { Link } from '../../ort';
import { Speicherleiste } from '../../Speicherleiste';
import type { SpeicherleisteLoeschen } from '../../bausteine';
import { SichtBerechtigungen, SichtTestlauf } from '../SichtRechte';
import { t, tn } from '../../sprache';
import { gebietsschema } from '../../../../shared/src/sprache';
import { Bereich, Fassungen, Feld, HakenFeld, Knopf, Schalter, useBereiche, type Klappe } from '../../bausteine';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';
import { werkbankApi } from '../../api/werkbank';
import { paketVonSicht } from '../listensuche';
import { TypenWahl } from '../TypenWahl';
import { baumzeilen } from './baum';
import {
  liveFehler,
  sichtAktionen,
  SICHT_BEREICHE,
  useSichtEntwurf,
  useSichtVorschau,
  type SichtBereich,
  type SichtEntwurf,
} from './sicht-editor-zustand';
import { SymbolWahl } from './SymbolWahl';
import { TrefferlistenWahl } from './TrefferlistenWahl';
import { Bedingungen } from './Bedingungen';
import { JeFeldWahl } from './JeFeldWahl';
import { NeueMappeWerte } from './NeueMappeWerte';

type Daten = ReturnType<typeof useDaten>;

async function schalteAnsicht(d: Daten, id: string, an: boolean) {
  await werkbankApi.sichtSchalten(id, an);
  await d.neuLaden();
}

/** Ansicht aus einem Paket (#2314): abschalten statt löschen – wirkt sofort und übersteht Updates. */
function AktivSchalter({ sicht, pakete }: { sicht: Sicht; pakete: InstalliertesPaket[] }) {
  const d = useDaten();
  if (!sicht.aus && !paketVonSicht(sicht, pakete)) return null;
  return (
    <Schalter
      an={!sicht.aus}
      beschriftung={t('werkbank.sichten.aktiv')}
      hinweis={sicht.aus ? t('werkbank.sichten.aus-text') : undefined}
      setze={(an) => schalteAnsicht(d, sicht.id, an)}
    />
  );
}

export function SichtEditor({ id, pakete = [] }: { id: string; pakete?: InstalliertesPaket[] }) {
  const d = useDaten();
  const x = useSichtEntwurf(id, d);
  const { neu, vorhanden, e, setE, ent, vorschau } = x;
  // Bereiche (#148) wie am Mappentyp: neu offen, bestehend eingeklappt bzw. wie zuletzt.
  const b = useBereiche(neu ? SICHT_BEREICHE.filter(([k]) => k !== 'fassungen') : SICHT_BEREICHE, 'sicht', neu ? null : id);
  const [fehlerOrte, setFehlerOrte] = useState<Set<SichtBereich>>(new Set());
  const hatFehler = (k: SichtBereich) => fehlerOrte.has(k) || liveFehler(k, e, d);
  const klappe = (k: SichtBereich): Klappe => b.klappe(k, hatFehler(k));

  const alleIds = d.typen.map((mappentyp) => mappentyp.id);
  const eigeneTypen = typenDerSicht(e, alleIds)
    .map((text) => d.typ(text))
    .filter((eintrag): eintrag is Mappentyp => !!eintrag);
  // Eine neue Sicht ist im Baum noch nicht da; für die Auswahl der Elternsicht zählt sie als Blatt.
  const ausgeschlossen = new Set(neu ? [] : mitNachkommen(d.sichten, id).map((s) => s.id));
  const geschwister = kinderVon(d.sichten, vorhanden?.elternId ?? null);
  const stelle = vorhanden ? geschwister.findIndex((s) => s.id === id) : -1;
  const untersichten = neu ? 0 : mitNachkommen(d.sichten, id).length - 1;
  // Wirksame Typen: eigene und die der Untersichten – sie bestimmen, welche Trefferlisten es gibt (#75).
  const wirksam = [
    ...new Set([
      ...typenDerSicht(e, alleIds),
      ...(neu
        ? []
        : mitNachkommen(d.sichten, id)
            .filter((s) => s.id !== id)
            .flatMap((s) => typenDerSicht(s, alleIds))),
    ]),
  ]
    .map((text) => d.typ(text))
    .filter((eintrag): eintrag is Mappentyp => !!eintrag);

  useSichtVorschau(x, id, d);

  if (!neu && !vorhanden)
    return (
      <div className="leer">
        <p>{t('werkbank.sichten.diese-ansicht-gibt-es')}</p>
      </div>
    );

  const a = sichtAktionen(x, { id, d, b, setFehlerOrte, geschwister, stelle });

  return (
    <form
      className="editorform"
      onSubmit={(ev) => {
        ev.preventDefault();
        void a.speichern();
      }}
      onKeyDown={ent.tasten}
      noValidate>
      <div className="seitenkopf">
        <div>
          <p className="ueber">{t('werkbank.sichten.ansicht')}</p>
          <h1>{e.name || (neu ? t('werkbank.sichten.neue-ansicht') : t('werkbank.sichten.ohne-namen'))}</h1>
          {!neu && (
            <p className="leise">
              <Link to={`/ablage/${id}`} className="verweis tippziel">
                {t('werkbank.sichten.in-der-ablage-oeffnen')}
              </Link>
            </p>
          )}
          {vorhanden && <AktivSchalter sicht={vorhanden} pakete={pakete} />}
        </div>
      </div>

      {b.leiste(hatFehler, t('werkbank.sichten.bereiche-der-ansicht'))}

      {grunddaten({ x, d, klappe: klappe('grunddaten'), ausgeschlossen, geschwister, stelle, verschiebe: a.verschiebe })}

      <Mappentypen x={x} d={d} pakete={pakete} klappe={klappe('mappentypen')} eigeneTypen={eigeneTypen} untersichten={untersichten} />

      <TrefferlistenWahl e={e} setE={setE} typen={wirksam} klappe={klappe('trefferliste')} />

      <Bedingungen e={e} setE={setE} typen={eigeneTypen} klappe={klappe('bedingungen')} />

      <NeueMappeWerte e={e} setE={setE} typen={wirksam} klappe={klappe('neue-mappe')} />

      <SichtBerechtigungen e={e} setE={setE} alle={d.sichten.filter((s) => !ausgeschlossen.has(s.id))} klappe={klappe('berechtigungen')} />

      <SichtTestlauf id={neu ? null : id} e={e} klappe={klappe('testlauf')} />
      {vorhanden && (
        <Fassungen
          art="sicht"
          eintrag={vorhanden.id}
          stand={vorhanden.geaendert}
          nachher={() => d.neuLaden()}
          klappe={klappe('fassungen')}
        />
      )}

      {vorschauHinweis(vorschau, untersichten)}

      <Speicherleiste
        ent={ent}
        anker="werkbank.sicht.speichern"
        gegenstand={t('werkbank.sichten.ansicht')}
        sendet={x.sendet}
        meldung={x.meldung}
        loeschen={vorhanden && loeschAngaben(vorhanden, { d, pakete, untersichten, loeschen: a.loeschen })}
      />
    </form>
  );
}

/** „Ansicht löschen“ mit Rückfrage; aus einem Paket (#2643) steht das Abschalten daneben: Es genügt meist und übersteht Updates. */
function loeschAngaben(
  s: Sicht,
  o: { d: Daten; pakete: InstalliertesPaket[]; untersichten: number; loeschen: () => void | Promise<void> },
): SpeicherleisteLoeschen {
  const paketId = paketVonSicht(s, o.pakete);
  const paket = s.aus ? undefined : o.pakete.find((p) => p.id === paketId);
  const unter = o.untersichten ? t('werkbank.sichten.ihre-unteransichten-ruecken-eine', { anzahl: o.untersichten }) : '';
  const text = t('werkbank.sichten.mappen-werden-nicht-geloescht', { hinweis: unter });
  return {
    text: t('werkbank.sichten.ansicht-loeschen-2'),
    rueckfrage: {
      titel: t('werkbank.sichten.ansicht-loeschen', { name: s.name }),
      text: paket ? `${text}\n\n${t('werkbank.sichten.lieber-abschalten', { paket: paket.name })}` : text,
      ja: t('werkbank.sichten.loeschen'),
      ...(paket ? { stattdessen: { text: t('werkbank.sichten.abschalten'), tu: () => schalteAnsicht(o.d, s.id, false) } } : {}),
    },
    onClick: o.loeschen,
  };
}

/** Grunddaten: Name, Elternsicht, Beschreibung, Symbol und die Stelle auf der Ebene. */
function grunddaten({
  x: { neu, vorhanden, e, setE, ent },
  d,
  klappe,
  ausgeschlossen,
  geschwister,
  stelle,
  verschiebe,
}: {
  x: SichtEntwurf;
  d: Daten;
  klappe: Klappe;
  ausgeschlossen: Set<string>;
  geschwister: Sicht[];
  stelle: number;
  verschiebe: (r: number) => Promise<void>;
}) {
  const { geaendert } = ent;
  const elternWahl = baumzeilen(d.sichten).filter(({ s }) => !ausgeschlossen.has(s.id));
  const setzeBeschriftungen = (b: unknown) => setE({ ...e, beschriftungen: (b ?? null) as SichtDaten['beschriftungen'] });
  return (
    <Bereich
      id="grunddaten"
      anker="werkbank.sicht.grunddaten"
      titel={t('werkbank.sichten.grunddaten')}
      klappe={klappe}
      kurz={e.elternId ? t('werkbank.sichten.unter-2', { wert: d.sicht(e.elternId)?.name ?? '…' }) : t('werkbank.sichten.oberste-ebene')}>
      <div className="raster">
        {/* Name und Beschreibung je Sprache (#728). */}
        <SprachText
          beschriftung={t('werkbank.sichten.name')}
          id="sicht-name"
          wert={e.name}
          placeholder={t('werkbank.sichten.z-b-vertraege-mit')}
          autoFocus={neu}
          teil="name"
          beschriftungen={e.beschriftungen ?? undefined}
          setzeWert={(name) => setE({ ...e, name })}
          setzeBeschriftungen={setzeBeschriftungen}
        />
        <Feld beschriftung={t('werkbank.sichten.liegt-unter')} hinweis={t('werkbank.sichten.elternsicht-im-baum')}>
          <select value={e.elternId ?? ''} onChange={(x) => setE({ ...e, elternId: x.target.value || null })}>
            <option value="">{t('werkbank.sichten.oberste-ebene-2')}</option>
            {elternWahl.map(({ s, tiefe }) => (
              <option key={s.id} value={s.id}>
                {'  '.repeat(tiefe)}
                {s.name}
              </option>
            ))}
          </select>
        </Feld>
      </div>
      <SprachText
        beschriftung={t('werkbank.sichten.beschreibung')}
        hinweis={t('werkbank.sichten.steht-in-der-ablage')}
        optional
        id="sicht-beschreibung"
        wert={e.beschreibung}
        teil="beschreibung"
        beschriftungen={e.beschriftungen ?? undefined}
        setzeWert={(beschreibung) => setE({ ...e, beschreibung })}
        setzeBeschriftungen={setzeBeschriftungen}
      />
      <SymbolWahl wert={e.symbol ?? null} setze={(symbol) => setE({ ...e, symbol })} />
      {!neu && geschwister.length > 1 && (
        <div className="knoepfe">
          <span className="leise klein">
            {t('werkbank.sichten.reihenfolge-auf-dieser-ebene', { wert: stelle + 1, geschwister: geschwister.length })}
          </span>
          <Knopf
            symbol="sortiert-auf"
            gesperrt={geaendert ? t('werkbank.sichten.erst-speichern') : stelle <= 0}
            onClick={() => verschiebe(-1)}>
            {t('werkbank.sichten.nach-oben')}
          </Knopf>
          <Knopf
            symbol="sortiert-ab"
            gesperrt={geaendert ? t('werkbank.sichten.erst-speichern') : stelle >= geschwister.length - 1}
            onClick={() => verschiebe(1)}>
            {t('werkbank.sichten.nach-unten')}
          </Knopf>
        </div>
      )}
      {!neu && vorhanden && e.elternId !== vorhanden.elternId && (
        <p className="hinweis info klein">
          {e.elternId
            ? t('werkbank.sichten.nach-dem-speichern-erbt', { wert: d.sicht(e.elternId)?.name ?? '…' })
            : t('werkbank.sichten.nach-dem-speichern-erbt-2')}
        </p>
      )}
    </Bereich>
  );
}

/** Mappentypen der Ansicht: alle oder eine Auswahl; Teile (#1031) nur, wenn schon gewählt. */
function Mappentypen({
  x: { e, setE },
  d,
  pakete,
  klappe,
  eigeneTypen,
  untersichten,
}: {
  x: SichtEntwurf;
  d: Daten;
  pakete: InstalliertesPaket[];
  klappe: Klappe;
  eigeneTypen: Mappentyp[];
  untersichten: number;
}) {
  const alleTypen = zeigtAlleTypen(e);
  const jeFeld = jeFeldVon(e, new Map(eigeneTypen.map((x) => [x.id, x] as const)));
  // „Alle Mappentypen“ aus Versehen an- und wieder abgewählt: Die Auswahl davor ist noch da.
  const [vorher, setVorher] = useState<string[]>([]);
  const setzeAlle = (an: boolean) => {
    if (an) setVorher(e.typen);
    setE((x) => ({ ...x, typen: an ? [ALLE_TYPEN] : vorher }));
  };
  // Das Feld gehört zum einen Mappentyp (#2652): Mit einem anderen gilt es nicht mehr.
  const setzeTypen = (typen: string[]) =>
    setE((x) => ({ ...x, typen, jeFeld: typen.length === 1 && typen[0] === x.typen[0] ? x.jeFeld : null }));
  return (
    <Bereich
      id="mappentypen"
      anker="werkbank.sicht.mappentypen"
      titel={t('werkbank.sichten.mappentypen')}
      klappe={klappe}
      kurz={
        alleTypen
          ? t('werkbank.sichten.alle-mappentypen')
          : jeFeld
            ? t('werkbank.sichten.je-feld.kurz', { name: eigeneTypen[0].name, feld: feldLabel(jeFeld) })
            : eigeneTypen.length
              ? `${eigeneTypen.length}: ${eigeneTypen.map((mappentyp) => mappentyp.name).join(', ')}`
              : t('werkbank.sichten.nur-zum-gruppieren')
      }
      beschreibung={
        <>
          {t('werkbank.sichten.mappen-dieser-mappentypen-zeigt', {
            wert:
              untersichten > 0
                ? t('werkbank.sichten.dazu-kommen-die-mappen', { anzahl: untersichten })
                : t('werkbank.sichten.ohne-mappentyp-dient-sie'),
          })}
        </>
      }>
      <HakenFeld beschriftung={t('werkbank.sichten.alle-mappentypen-2')} hinweis={t('werkbank.sichten.auch-kuenftige-z-b')}>
        <input type="checkbox" checked={alleTypen} onChange={(x) => setzeAlle(x.target.checked)} />
      </HakenFeld>
      {!alleTypen && (
        <TypenWahl
          id="sicht-typen"
          beschriftung={t('werkbank.sichten.typen-gewaehlt')}
          // Teile (#1031) stehen in keiner Ansicht – nur an ihrer übergeordneten Mappe.
          typen={d.typen.filter((mappentyp) => !istTeiltyp(mappentyp) || e.typen.includes(mappentyp.id))}
          gewaehlt={e.typen}
          setze={setzeTypen}
          pakete={pakete}
        />
      )}
      {!alleTypen && eigeneTypen.length === 1 && <JeFeldWahl e={e} setE={setE} typ={eigeneTypen[0]} />}
      {(alleTypen || e.typen.length > 1) && <p className="leise klein">{t('werkbank.sichten.mehrere-mappentypen')}</p>}
    </Bereich>
  );
}

/** Wie viele Mappen die Ansicht mit dem Entwurf zeigt. */
function vorschauHinweis(vorschau: number | null, untersichten: number) {
  return (
    <div className="hinweis info" role="status">
      <p>
        {vorschau === null ? (
          t('werkbank.sichten.vorschau-wird-berechnet')
        ) : (
          <>
            {tn('werkbank.sichten.diese-ansicht-zeigt-zurzeit', {
              b: (
                <strong>
                  {vorschau.toLocaleString(gebietsschema())} {t('werkbank.sichten.mappen-2', { anzahl: vorschau })}
                </strong>
              ),
              wert: untersichten > 0 ? t('werkbank.sichten.mit-unteransichten') : '',
            })}
          </>
        )}
      </p>
    </div>
  );
}
