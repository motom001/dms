/**
 * Wartung (#960: aus routen.ts): Nummernkreise, Datenpflege (Nummern, Absender, Formate, Volltext, Vorschaubilder) und
 * Wartungsmodus.
 */
import { ok, b, ich, verlangeFrisch } from '../http/routen-hilfen';
import { archivNeuAuswahl, type ArchivNeuAuswahl } from '../dokumente';
import { t } from '../sprache/sprache';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

/**
 * „Archivfassungen neu erstellen“ als Auftrag (#1165): gedrosselt, mit Fortschritt, abbrechbar. Auch nach einem
 * Paket-Update mit Haken in der Vorschau (#1864) – dann mit dem Update als Grund in der Historie.
 */
export function starteArchivNeu(dienst: RoutenKontext['dienst'], auswahl: ArchivNeuAuswahl, o: { von: string; grund?: string }) {
  return dienst.auftraege.starte(
    'archiv-neu',
    t('pakete.archiv.neu.titel'),
    (fortschritt, signal) => dienst.dokumentArchiv.archivNeu(auswahl, { fortschritt, signal, ...o }),
    [{ key: 'dokumente', name: t('pakete.archiv.neu.phase'), einheit: t('pakete.archiv.neu.einheit') }],
    { abbrechbar: true },
  );
}

export function wartungRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, wartung } = k;
  return [
    {
      // Auswahl für das Feld „Archivnummern“ am Ablageort (#2283): Ablageorte pflegt nicht nur, wer die Werkbank darf.
      methode: 'GET',
      pfad: '/api/nummernkreise/auswahl',
      zugang: 'angemeldet',
      handler: async () => ok(await dienst.nummernkreise.auswahl()),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/nummernkreise',
      zugang: 'admin',
      handler: async () => ok(await dienst.nummernkreise.listeNummernkreise()),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/nummernkreise',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.nummernkreise.speichereNummernkreis({ ...(a.body as object), neu: true }, ich(a).email);
        return ok(await dienst.nummernkreise.listeNummernkreise(), 201);
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/nummernkreise/:schluessel',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.nummernkreise.speichereNummernkreis(
          { ...(a.body as object), schluessel: a.params.schluessel, neu: false },
          ich(a).email,
        );
        return ok(await dienst.nummernkreise.listeNummernkreise());
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/nummernkreise/:schluessel',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.nummernkreise.loescheNummernkreis(a.params.schluessel, ich(a).email);
        return ok(await dienst.nummernkreise.listeNummernkreise());
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/nummernkreise/:schluessel/zaehler',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.nummernkreise.setzeZaehler(a.params.schluessel, a.body, ich(a).email);
        return ok(await dienst.nummernkreise.listeNummernkreise());
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/wartung/nummern',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.nummernkreise.nummernVorschau(a.query.typ ?? '', a.query.feld ?? '')),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/nummern',
      zugang: 'admin',
      handler: async (a) =>
        ok(
          await dienst.auftraege.angemeldet(
            dienst.nummernkreise.nummernNachtragen(
              String((a.body as { typId?: unknown })?.typId ?? ''),
              String((a.body as { feldKey?: unknown })?.feldKey ?? ''),
              ich(a).email,
            ),
          ),
          202,
        ),
    },
    // Absender bereinigen (#494): Vorschau, dann nur die gewählten Posts.
    {
      methode: 'GET',
      pfad: '/api/werkbank/wartung/absender',
      zugang: 'admin',
      handler: async () => ok(await dienst.mappenTitel.absenderVorschau()),
    },
    // Angaben, die nicht zum Format passen (#535): je Mappentyp und Feld, mit Sprung zur Mappe.
    {
      methode: 'GET',
      pfad: '/api/werkbank/wartung/formate',
      zugang: 'admin',
      handler: async () => ok({ typen: await dienst.mappenEingaben.unpassendeFormate() }),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/absender',
      zugang: 'admin',
      handler: async (a) =>
        ok(await dienst.mappenTitel.absenderBereinigen((a.body as { ids?: unknown })?.ids, { id: ich(a).id, email: ich(a).email })),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/volltext',
      zugang: 'admin',
      handler: async () => ok({ eingereiht: await dienst.volltexte.volltextNachholen() }),
    },
    // „Volltext neu erzeugen“ (#458): erst die Anzahl für die Rückfrage, dann als Auftrag mit Fortschritt (abbrechbar).
    {
      methode: 'GET',
      pfad: '/api/werkbank/wartung/volltext-neu',
      zugang: 'admin',
      handler: async (a) =>
        ok({ ...(await dienst.volltexte.volltextNeuAnzahl(a.query.umfang)), paket: await dienst.volltexte.texterkennungPaket() }),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/volltext-neu',
      zugang: 'admin',
      handler: async (a) =>
        ok(await dienst.auftraege.angemeldet(dienst.volltexte.volltextNeu((b(a) as { umfang?: unknown }).umfang, ich(a).email)), 202),
    },
    // „Archivfassungen neu erstellen“ (#1165): erst Anzahl, Versionen und Paket für die Rückfrage, dann mit frischer
    // Anmeldung als Auftrag mit Fortschritt (abbrechbar). Keine neue Texterkennung.
    {
      methode: 'GET',
      pfad: '/api/werkbank/wartung/archiv-neu',
      zugang: 'admin',
      handler: async (a) => {
        const r = await dienst.dokumentArchiv.archivNeuKandidaten(archivNeuAuswahl(a.query));
        return ok({ anzahl: r.dokumente.length, versionen: r.versionen, paket: r.paket });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/archiv-neu',
      zugang: 'admin',
      handler: async (a) => {
        verlangeFrisch(konten, a, 'archivfassungen-neu');
        return ok(await dienst.auftraege.angemeldet(starteArchivNeu(dienst, archivNeuAuswahl(b(a)), { von: ich(a).email })), 202);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/vorschau',
      zugang: 'admin',
      handler: async () => ok({ eingereiht: await dienst.dokumente.vorschauNachholen() }),
    },

    /* ---------- Verschlüsselung (#39) ---------- */
    /* ---------- Wartungsmodus (#102) ---------- */
    {
      methode: 'GET',
      pfad: '/api/werkbank/wartung',
      zugang: 'admin',
      handler: async (a) =>
        ok({
          ...wartung().stand,
          ...wartung().oeffentlich(),
          sitzungen: await konten.alleSitzungen(a.sitzungsDaten?.id),
        }),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/ein',
      zugang: 'admin',
      handler: async (a) => ok(await wartung().einschalten(b(a), ich(a), a.sitzungsDaten?.id ?? null)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/jetzt',
      zugang: 'admin',
      handler: async (a) => ok(await wartung().jetztAktiv(ich(a), a.sitzungsDaten?.id ?? null)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/wartung/aus',
      zugang: 'admin',
      handler: async (a) => ok(await wartung().ausschalten(ich(a).email)),
    },
  ];
}
