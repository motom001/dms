/**
 * Suche (#960: aus routen.ts): Vektoren, Sucheinstellungen, Erkennung und „Frag deine Ablage“.
 */
import { PassThrough } from 'node:stream';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { ok, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { katalogTypen } from '../../../shared/src/postdiagnose';

export function sucheRouten(k: RoutenKontext): Route[] {
  const { dienst, x, zg } = k;
  return [
    // Vektoren (#442): Stand der Berechnung, Einstellung „Ähnliche Treffer in der Suche“, neu berechnen.
    // Suche (#356): Tippfehler an/aus, gleichbedeutende Wörter, Wörterverzeichnis.
    { methode: 'GET', pfad: '/api/werkbank/suche', zugang: 'admin', handler: async () => ok(await dienst.suche.sucheStand()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/suche',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.suche.setzeSuche(a.body, ich(a).email)),
    },
    // Nur die Wörter der Gruppen (#1548): Die Symbolauswahl einer Ansicht sucht auch mit ihnen.
    {
      methode: 'GET',
      pfad: '/api/werkbank/suche/synonyme',
      zugang: 'admin',
      handler: async () => ok(await dienst.suche.gleichbedeutendeWoerter()),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/suche/synonyme',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.suche.legeSynonymAn(a.body, ich(a).email)),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/suche/synonyme/:id',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.suche.aendereSynonym(a.params.id, a.body, ich(a).email)),
    },
    // Gruppe eines Pakets ein- oder abschalten (#2314); übersteht Updates des Pakets.
    {
      methode: 'PUT',
      pfad: '/api/werkbank/suche/synonyme/:id/aktiv',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.suche.schalteSynonym(a.params.id, a.body, ich(a).email)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/suche/synonyme/:id',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.suche.loescheSynonym(a.params.id, ich(a).email)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/suche/woerter',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.suche.woerterNeu(ich(a).email)),
    },
    { methode: 'GET', pfad: '/api/werkbank/vektoren', zugang: 'admin', handler: async () => ok(await dienst.suche.vektorStand()) },
    // „Aus Dokument ausfüllen“ per Paket (#511): Standard-Erkennung (eingebaut oder Paket mit dms:erkennen).
    { methode: 'GET', pfad: '/api/werkbank/erkennung', zugang: 'admin', handler: async () => ok(await dienst.erkennung.engineStand()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/erkennung',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erkennung.setzeStandard(a.body)),
    },
    // Gelerntes (#1681): aus Korrekturen gelernt – ansehen, je Eintrag löschen, alles für einen Absender vergessen.
    {
      methode: 'GET',
      pfad: '/api/werkbank/erkennung/gelerntes',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erkennung.gelerntes.liste(await zg(a))),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/erkennung/gelerntes/:id',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erkennung.gelerntes.loesche(a.params.id, ich(a).email)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/erkennung/gelerntes/absender/:id',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erkennung.gelerntes.vergiss(a.params.id, ich(a).email)),
    },
    // Selbsttest (#1675): Erkennung an der eigenen Ablage messen – als Auftrag, nur lesen, Ergebnis nur Zahlen.
    {
      methode: 'GET',
      pfad: '/api/werkbank/erkennung/selbsttest',
      zugang: 'admin',
      handler: async (a) => {
        const e = await dienst.erkennung.selbsttest.letztes(await zg(a));
        // Ohne Rückfrage ablegen je Mappentyp (#1695): ob und warum (nicht).
        return ok(e ? { ...e, ohneRueckfrage: await dienst.erkennung.ohneRueckfrage(e.jeTyp.map((x) => x.typId)) } : null);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/erkennung/selbsttest',
      zugang: 'admin',
      handler: async (a) => {
        const i = ich(a);
        const auftrag = dienst.erkennung.selbsttest.starte(a.body, await zg(a), { id: i.id, email: i.email });
        return ok(await dienst.auftraege.angemeldet(auftrag), 202);
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/erkennung/selbsttest',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.erkennung.selbsttest.loesche(ich(a).email);
        return ok({ geloescht: true });
      },
    },
    // „Warum liegt das in Neue Post?“ (#1879): Gründe je Post – als Auftrag, nur lesen, Ergebnis nur Kennungen und Zahlen.
    // Den Katalog ruft der Start ab (wie „Katalog abrufen“); ist er nicht erreichbar oder nicht gültig signiert, läuft die
    // Prüfung ohne ihn.
    {
      methode: 'GET',
      pfad: '/api/werkbank/erkennung/neue-post',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erkennung.postdiagnose.letztes(await zg(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/erkennung/neue-post',
      zugang: 'admin',
      handler: async (a) => {
        const i = ich(a);
        const installiert = new Set((await dienst.kern.repo.listePakete()).map((p) => p.id));
        const katalog = await k.pakete
          .katalog()
          // Nur ein gültig signierter offizieller Katalog zählt; sonst wie „nicht erreichbar“.
          .then((x) => (x.pruefung.offiziell ? katalogTypen(x.katalog, installiert) : null))
          .catch((e: Error) => {
            protokoll.modul('werkbank').warn('Neue Post – Diagnose: Katalog nicht erreichbar', { grund: e.message.slice(0, 200) });
            return null;
          });
        const auftrag = dienst.erkennung.postdiagnose.starte(await zg(a), { id: i.id, email: i.email }, katalog);
        return ok(await dienst.auftraege.angemeldet(auftrag), 202);
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/erkennung/neue-post',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.erkennung.postdiagnose.loesche(ich(a).email);
        return ok({ geloescht: true });
      },
    },
    // Korrektur-Protokoll (#1676): Trefferquote der letzten 30 Tage; alles löschen.
    {
      methode: 'GET',
      pfad: '/api/werkbank/erkennung/korrekturen',
      zugang: 'admin',
      handler: async () => ok(await dienst.erkennung.korrekturen.quote()),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/erkennung/korrekturen',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erkennung.korrekturen.loesche(ich(a).email)),
    },
    // „Frag deine Ablage“ (#444): Höchstmenge je Frage (Ausschnitte, Zeichen).
    { methode: 'GET', pfad: '/api/werkbank/fragen', zugang: 'admin', handler: async () => ok(await dienst.fragen.stand()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/fragen',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.fragen.setzeGrenzen(a.body);
        return ok(await dienst.fragen.stand());
      },
    },
    {
      methode: 'GET',
      pfad: '/api/fragen',
      zugang: 'angemeldet',
      handler: async () => {
        const s = await dienst.fragen.stand();
        return ok({ verfuegbar: s.verfuegbar, paket: s.paket });
      },
    },
    // Frage stellen: Antwort als NDJSON-Strom (Ausschnitte, Teile, fertig/fehler). Inhalt steht nirgends im Protokoll.
    {
      methode: 'POST',
      pfad: '/api/fragen',
      zugang: 'angemeldet',
      handler: async (a) => {
        const z = await zg(a);
        const strom = new PassThrough();
        const zeile = (x: unknown) => {
          if (!strom.destroyed && !strom.writableEnded) strom.write(`${JSON.stringify(x)}\n`);
        };
        // Fehler vor dem ersten Ausschnitt (keine Frage, kein Paket, schon eine Frage offen) kommen als normale Antwort.
        let erste: (() => void) | null = null;
        const bereit = new Promise<void>((ok) => {
          erste = ok;
        });
        const lauf = dienst.fragen.frage(z, a.body, (x) => {
          zeile(x);
          erste?.();
          erste = null;
        });
        await Promise.race([bereit, lauf]);
        void lauf
          .catch(() => {})
          .finally(() => {
            if (!strom.destroyed) strom.end();
          });
        return { strom };
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/vektoren',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.suche.setzeVektorEinstellung(a.body);
        return ok(await dienst.suche.vektorStand());
      },
    },
    // „Vektoren von“ (#1707): nur auf ausdrücklichen Wunsch; der Paket-Läufer rechnet nach, die Suche bleibt beim bisherigen.
    {
      methode: 'PUT',
      pfad: '/api/werkbank/vektoren/paket',
      zugang: 'admin',
      handler: async (a) => {
        const paket = (a.body as { paket?: unknown } | null)?.paket;
        if (typeof paket !== 'string' || !paket) throw new Fachfehler(422, t('meldungen.routen.vektor-paket-fehlt'));
        if (!x.paketlaeufer) throw new Fachfehler(404, t('meldungen.routen.pakete-mit-code-laufen'));
        try {
          await x.paketlaeufer.waehleVektorPaket(paket);
        } catch (e) {
          throw e instanceof Fachfehler ? e : new Fachfehler(409, (e as Error).message);
        }
        protokoll.modul('werkbank').info('Vektoren von', { von: ich(a).email, paket });
        return ok(await dienst.suche.vektorStand());
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/vektoren/neu',
      zugang: 'admin',
      handler: async () => {
        if (!x.paketlaeufer) throw new Fachfehler(404, t('meldungen.routen.pakete-mit-code-laufen'));
        try {
          return ok(await x.paketlaeufer.vektorenNeu());
        } catch (e) {
          throw e instanceof Fachfehler ? e : new Fachfehler(409, (e as Error).message);
        }
      },
    },
  ];
}
