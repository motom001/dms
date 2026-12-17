import { useEffect, useRef, useState, type FormEvent } from 'react';
import { liesAnrede, textDritte, type Anrede, type TextDritte } from '../../shared/src/anrede';
import { HOCHLADELINK_NAME_MAX, type HochladeSeite } from '../../shared/src/hochladelinks';
import { sprache, gebietsschema } from '../../shared/src/sprache';
import { Feld, Knopf } from './bausteine';
import s from './hochladen.module.css';

/**
 * Öffentliche Hochladeseite eines Hochlade-Links (#2004, „Dokumente anfordern“): ohne Anmeldung, ohne Menü, ohne Logo.
 * Sie zeigt nur den Namen der Ablage, Titel und Text der anfordernden Person und ein Feld zum Hochladen – nichts aus
 * der Ablage selbst. Der Schlüssel steht im Fragment der Adresse (/hochladen#…): Der Browser schickt ihn nie von
 * selbst mit, er geht nur im Körper eines POST an den Server. Danach gibt es ein Ticket, mit dem jede Datei einzeln
 * hochgeht (Kopf, nicht in der Adresse). Texte für Dritte in der Anrede der Ablage (du oder Sie), shared/src/anrede.ts.
 */

const schluesselAus = () => {
  let s = location.hash.replace(/^#/, '');
  try {
    s = decodeURIComponent(s);
  } catch {
    /* kaputtes Fragment: so lassen, der Server lehnt es ab */
  }
  return s.trim();
};

type Antwort = { ok: boolean; status: number; daten: Record<string, unknown> | null };
const post = async (url: string, body: BodyInit, koepfe: Record<string, string>): Promise<Antwort> => {
  const r = await fetch(url, {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    headers: { 'x-dms': '1', 'x-sprache': sprache(), ...koepfe },
    body,
  });
  return { ok: r.ok, status: r.status, daten: (await r.json().catch(() => null)) as Record<string, unknown> | null };
};

type Zustand =
  | { art: 'laedt' }
  | { art: 'unvollstaendig' }
  | { art: 'passwort'; falsch: boolean }
  | { art: 'bereit'; seite: HochladeSeite }
  | { art: 'fehler'; text: TextDritte };

interface Ergebnis {
  name: string;
  ok: boolean;
  text: string;
}

const mb = (b: number) => `${Math.round(b / 1024 / 1024)} MB`;

export function Hochladeseite() {
  const [schluessel] = useState(schluesselAus);
  // Den Schlüssel nicht im Verlauf des Browsers stehen lassen – er bleibt nur im Speicher dieser Seite.
  useEffect(() => {
    try {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* egal */
    }
  }, []);
  const [anrede, setAnrede] = useState<Anrede | null>(null);
  const eintrag = (k: TextDritte, w?: Record<string, string | number>) => textDritte(anrede ?? 'du', k, w);
  const [zustand, setZustand] = useState<Zustand>({ art: schluessel ? 'laedt' : 'unvollstaendig' });
  const ticket = useRef<string | null>(null);
  const passwortRef = useRef('');
  const [name, setName] = useState('');
  const [dateien, setDateien] = useState<File[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  const [ergebnisse, setErgebnisse] = useState<Ergebnis[]>([]);
  const eingabe = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = textDritte('du', 'hochladen.titel');
    // Kein Hinweis auf Ablago im Tab: das Symbol des Designs bleibt außen vor.
    document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', 'data:,');
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    fetch('/api/abruf/anrede', { credentials: 'omit', cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (d: { anrede?: unknown }) => setAnrede(liesAnrede(d?.anrede)),
        () => setAnrede('du'),
      );
  }, []);

  /** Link öffnen (mit Passwort, falls nötig): Seite und Ticket – oder der passende Zustand. */
  async function oeffnen(pw: string): Promise<boolean> {
    try {
      const r = await post('/api/hochladen', JSON.stringify({ schluessel, ...(pw ? { passwort: pw } : {}) }), {
        'content-type': 'application/json',
      });
      const details = (r.daten?.details ?? {}) as { passwort?: boolean; falsch?: boolean };
      if (r.ok && typeof r.daten?.ticket === 'string') {
        ticket.current = r.daten.ticket;
        passwortRef.current = pw;
        setZustand({ art: 'bereit', seite: r.daten.seite as HochladeSeite });
        return true;
      }
      if (r.status === 401 && details.passwort) setZustand({ art: 'passwort', falsch: !!details.falsch });
      else if (r.status === 429) setZustand({ art: 'fehler', text: 'hochladen.fehler.zuviele' });
      else if (r.status === 404) setZustand({ art: 'fehler', text: 'hochladen.fehler.ungueltig' });
      else setZustand({ art: 'fehler', text: 'hochladen.fehler' });
    } catch {
      setZustand({ art: 'fehler', text: 'hochladen.fehler.verbindung' });
    }
    return false;
  }
  useEffect(() => {
    if (schluessel) void oeffnen('');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- nur einmal beim Laden; der Schlüssel ändert sich nicht

  async function senden(datei: File, seite: HochladeSeite, nochmal = true): Promise<Ergebnis> {
    const q = new URLSearchParams({ name: datei.name, ...(name.trim() ? { von: name.trim() } : {}) });
    const r = await post(`/api/hochladen/datei?${q}`, datei, {
      'content-type': 'application/octet-stream',
      'x-hochladen-ticket': ticket.current ?? '',
    });
    if (r.ok) {
      const rest = typeof r.daten?.rest === 'number' ? r.daten.rest : seite.rest;
      setZustand({ art: 'bereit', seite: { ...seite, rest } });
      return { name: datei.name, ok: true, text: eintrag('hochladen.ok', { name: datei.name }) };
    }
    // Ticket abgelaufen (Seite lange offen): den Link still neu öffnen und einmal wiederholen.
    if (r.status === 401 && nochmal && (await oeffnen(passwortRef.current))) return senden(datei, seite, false);
    if (r.status === 404) setZustand({ art: 'fehler', text: 'hochladen.fehler.ungueltig' });
    if (r.status === 429) setZustand({ art: 'fehler', text: 'hochladen.fehler.zuviele' });
    if (r.status === 413)
      return { name: datei.name, ok: false, text: eintrag('hochladen.zu-gross', { name: datei.name, groesse: mb(seite.maxGroesse) }) };
    return { name: datei.name, ok: false, text: eintrag('hochladen.fehler.datei', { name: datei.name }) };
  }

  async function hochladen(e: FormEvent, seite: HochladeSeite) {
    e.preventDefault();
    setLaeuft(true);
    const neu: Ergebnis[] = [];
    let rest = seite.rest;
    try {
      // Eine nach der anderen: Die Dateien kommen in dieselbe Post, und der Server zählt jede einzeln.
      for (const datei of dateien) {
        if (rest <= 0) break;
        if (datei.size > seite.maxGroesse) {
          neu.push({
            name: datei.name,
            ok: false,
            text: eintrag('hochladen.zu-gross', { name: datei.name, groesse: mb(seite.maxGroesse) }),
          });
          continue;
        }
        const r = await senden(datei, { ...seite, rest }).catch(() => ({
          name: datei.name,
          ok: false,
          text: eintrag('hochladen.fehler.verbindung'),
        }));
        neu.push(r);
        if (r.ok) rest--;
      }
    } finally {
      setErgebnisse((x) => [...x, ...neu]);
      setDateien([]);
      if (eingabe.current) eingabe.current.value = '';
      setLaeuft(false);
    }
  }

  const bis = (iso: string) => new Date(iso).toLocaleDateString(gebietsschema(), { dateStyle: 'long' });
  const geschafft = ergebnisse.filter((x) => x.ok).length;

  return (
    <main className="kartenseite abruf-seite">
      <div className="karte abruf-karte">
        {zustand.art === 'bereit' && zustand.seite.ablage && (
          <p className="leise klein">{eintrag('hochladen.ablage', { ablage: zustand.seite.ablage })}</p>
        )}
        <h1>{zustand.art === 'bereit' ? zustand.seite.titel : eintrag('hochladen.titel')}</h1>
        {!anrede || zustand.art === 'laedt' ? (
          <p className="leise" aria-busy="true">
            …
          </p>
        ) : zustand.art === 'unvollstaendig' ? (
          <p className="hinweis schlecht">{eintrag('hochladen.unvollstaendig')}</p>
        ) : zustand.art === 'fehler' ? (
          <p className="hinweis schlecht" role="alert">
            {eintrag(zustand.text)}
          </p>
        ) : zustand.art === 'passwort' ? (
          <PasswortFormular eintrag={eintrag} falsch={zustand.falsch} oeffnen={oeffnen} />
        ) : (
          <form className="abruf-form" onSubmit={(e) => void hochladen(e, zustand.seite)}>
            {/* Text der anfordernden Person: nur als Text (React escapt), Zeilenumbrüche bleiben. */}
            {zustand.seite.text && <p className={s.text}>{zustand.seite.text}</p>}
            {zustand.seite.rest > 0 ? (
              <p className="leise klein">{eintrag('hochladen.rest', { anzahl: zustand.seite.rest, bis: bis(zustand.seite.bis) })}</p>
            ) : (
              <p className="hinweis">{eintrag('hochladen.voll')}</p>
            )}
            {zustand.seite.rest > 0 && (
              <>
                <Feld beschriftung={eintrag('hochladen.name')} hinweis={eintrag('hochladen.name.hinweis')} optional>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={HOCHLADELINK_NAME_MAX} autoComplete="name" />
                </Feld>
                <Feld
                  beschriftung={eintrag('hochladen.dateien')}
                  hinweis={eintrag('hochladen.dateien.hinweis', { groesse: mb(zustand.seite.maxGroesse) })}>
                  <input ref={eingabe} type="file" multiple onChange={(e) => setDateien([...(e.target.files ?? [])])} />
                </Feld>
                <Knopf art="haupt" type="submit" laeuft={laeuft} laeuftText={eintrag('hochladen.knopf.laeuft')} gesperrt={!dateien.length}>
                  {eintrag('hochladen.knopf')}
                </Knopf>
              </>
            )}
          </form>
        )}
        {ergebnisse.length > 0 && (
          <div role="status" className={s.ergebnisse}>
            {geschafft > 0 && <p className="hinweis gut">{eintrag('hochladen.fertig')}</p>}
            <ul>
              {ergebnisse.map((x, i) => (
                <li key={`${i}-${x.name}`} className={x.ok ? undefined : 'fehlertext'}>
                  {x.text}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}

/** Passwort eines geschützten Links; erst danach zeigt die Seite Titel und Text. */
function PasswortFormular({
  eintrag,
  falsch,
  oeffnen,
}: {
  eintrag: (k: TextDritte) => string;
  falsch: boolean;
  oeffnen: (pw: string) => Promise<boolean>;
}) {
  const [passwort, setPasswort] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  return (
    <form
      className="abruf-form"
      onSubmit={(e) => {
        e.preventDefault();
        setLaeuft(true);
        void oeffnen(passwort).finally(() => setLaeuft(false));
      }}>
      <p>{eintrag('hochladen.passwort.einleitung')}</p>
      <Feld beschriftung={eintrag('hochladen.passwort')}>
        <input type="password" value={passwort} onChange={(e) => setPasswort(e.target.value)} required maxLength={200} autoFocus />
      </Feld>
      {falsch && (
        <p className="hinweis schlecht" role="alert">
          {eintrag('hochladen.passwort.falsch')}
        </p>
      )}
      <Knopf art="haupt" type="submit" laeuft={laeuft} gesperrt={!passwort}>
        {eintrag('hochladen.passwort.knopf')}
      </Knopf>
    </form>
  );
}
