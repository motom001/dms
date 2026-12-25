import { Fenster } from '../../bausteine';
import { paketeApi, type PaketVorschau } from '../../api/pakete';
import { useDaten } from '../../daten';
import { geheZu } from '../../ort';
import { paketRunde, usePaketRunde, zeigeRunde, type PaketRunde } from '../../paket-runde';
import { t } from '../../sprache';
import { frischSichern } from '../../verwaltungsmodus';
import { archivNeuText } from '../paket-vorschau/teile';
import { brauchtFrisch, VorschauBlock, type VorschauAntwort } from '../PaketVorschau';
import { aktualisierePaket, RUNDEN_HELFER, type Aktualisiert } from './aktualisieren';
import { starteRunde, vergissRunde, type Auftrag } from './alle-runde';
import type { DetailZustand } from './detail-zustand';
import { RundeFenster } from './runde-fenster';

/** Das Update als Auftrag der Runde; das Paket danach landet in `fertig`. */
function alsAuftrag(x: DetailZustand, id: string, v: PaketVorschau, antwort: VorschauAntwort, fertig: { paket?: Aktualisiert }): Auftrag {
  return {
    id,
    neueId: v.paket.id,
    name: x.inst?.name ?? v.paket.name,
    von: x.inst?.version ?? '',
    auf: v.paket.version,
    abhaengigkeiten: {},
    frisch: brauchtFrisch(antwort),
    spaeter: false,
    aktualisiere: () => aktualisierePaket(id, v.paket.version, antwort, (p) => (fertig.paket = p)),
  };
}

/** Das Ergebnis auf der Paketseite: gelungen mit Version, sonst der Grund; nach Abbrechen steht die Vorschau wieder da. */
function zeigeErgebnis(x: DetailZustand, id: string, r: PaketRunde, neu: Aktualisiert | undefined) {
  if (neu) {
    x.setVorschau(null);
    // Umzug (#1084): Das Paket heißt jetzt anders – dorthin.
    if (neu.id !== id) geheZu(`/werkbank/pakete/${neu.id}`);
    const text = [t('werkbank.pakete.ist-jetzt-auf-version', { name: neu.name, version: neu.version }), archivNeuText(neu.archivNeu)];
    x.setMeldung({ art: 'gut', text: text.filter(Boolean).join(' ') });
    return;
  }
  const lauf = r.pakete[0]?.lauf;
  if (r.sicherung?.fehler) x.setMeldung({ art: 'schlecht', text: r.sicherung.fehler });
  else if (lauf?.zustand === 'fehler') x.setMeldung({ art: 'schlecht', text: lauf.text ?? '', gruende: lauf.gruende });
}

/**
 * Ein einzelnes Update als Runde mit einem Paket (#2501): gleiche Sicherung, gleiche Bestätigung vorab, gleiches Fenster wie
 * „Alle aktualisieren“. Bleibt das Fenster offen, steht das Ergebnis danach wie bisher auf der Paketseite.
 */
function useAktualisieren(x: DetailZustand, id: string) {
  const d = useDaten();
  return async (vorschau: PaketVorschau, antwort: VorschauAntwort) => {
    if (brauchtFrisch(antwort) && !(await frischSichern())) return;
    const pfad = `/werkbank/pakete/${id}`;
    const fertig: { paket?: Aktualisiert } = {};
    x.setMeldung(undefined);
    const auftraege = [alsAuftrag(x, id, vorschau, antwort, fertig)];
    if (!(await starteRunde({ pfad, auftraege, sichern: !!antwort.sichern, nicht: [], danach: [] }, RUNDEN_HELFER))) return;
    await d.neuLaden();
    const r = paketRunde();
    // Fenster zu oder woanders: Die Zeile oben meldet das Ergebnis.
    if (!r?.fenster || r.pfad !== pfad || location.pathname !== pfad) return;
    vergissRunde();
    zeigeErgebnis(x, id, r, fertig.paket);
  };
}

/** Vorschau vor Installieren bzw. Update aus dem Katalog; nach einem Umzug (#1084) zur neuen Id. */
export function Update({ x: zustand, id, quelle }: { x: DetailZustand; id: string; quelle?: string }) {
  const { vorschau, offiziell, inst, kp, tu, setVorschau, laeuft } = zustand;
  const runde = usePaketRunde();
  const aktualisieren = useAktualisieren(zustand, id);
  // Das laufende Update (#2501): Es geht weiter, auch wenn das Fenster zu ist; die Zeile oben führt hierher zurück.
  if (runde?.fenster && runde.pfad === `/werkbank/pakete/${id}`)
    return (
      <RundeFenster
        r={runde}
        schliessen={() => {
          zeigeRunde(false);
          vergissRunde();
          setVorschau(null);
        }}
      />
    );
  if (!vorschau) return null;
  const fremd = !offiziell && vorschau.pruefung?.bestaetigen !== false;
  const installiere = (x: VorschauAntwort) =>
    tu(async () => {
      const r = await paketeApi.paketInstallieren({ id, version: vorschau.paket.version, quelle, ...x });
      return t('werkbank.pakete.ist-installiert', { name: r.name, version: r.version });
    });
  // Im großen Fenster (#2208); solange die Installation läuft, lässt es sich nicht schließen.
  return (
    <Fenster
      verlauf={false}
      titel={t('werkbank.pakete.vorschau-von', { name: inst?.name ?? kp?.name ?? vorschau.paket.name })}
      schliessen={laeuft ? undefined : () => setVorschau(null)}>
      <VorschauBlock
        v={vorschau}
        warnung={
          fremd
            ? t('werkbank.pakete.aus-dem-katalog', { wert: String(inst?.herkunft.art === 'katalog' ? inst.herkunft.url : quelle) })
            : null
        }
        abbrechen={() => setVorschau(null)}
        sichertSelbst={!!vorschau.update}
        los={(x) => (vorschau.update ? aktualisieren(vorschau, x) : installiere(x))}
      />
    </Fenster>
  );
}
