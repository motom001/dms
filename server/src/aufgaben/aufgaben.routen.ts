/**
 * Aufgaben (#960: aus routen.ts): Aufgaben, Fristen und Termine, Erinnerungen, persönliche Zeiten der täglichen Zusammenfassung.
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { pruefeZeit } from './aufgabenmail';
import { AufgabenRollen } from './rollen';
import { feiertagsquelle } from '../../../shared/src/feiertagsquelle';
import { L, ok, leer, b, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

export function aufgabenRouten(k: RoutenKontext): Route[] {
  return [
    ...aufgabenMappeRouten(k),
    ...aufgabenWeitergebenRouten(k),
    ...fristenRouten(k),
    ...ablaeufeRouten(k),
    ...ablaufvorlagenRouten(k),
    ...zusammenfassungRouten(k),
  ];
}

/** Aufgaben (#54, #56): Liste, an der Mappe vergeben, erledigen und rückgängig. */
function aufgabenMappeRouten(k: RoutenKontext): Route[] {
  const { dienst, zg, empfaengerSichtbar, leseHinweis, darf } = k;
  return [
    // Aufgaben (#54, #56)
    {
      methode: 'GET',
      pfad: '/api/aufgaben',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.vertretung.meineAufgaben(ich(a), await zg(a))),
    },
    {
      methode: 'GET',
      pfad: '/api/mappen/:id/aufgaben',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, a.params.id, 'R');
        return ok(await dienst.ohneLeserecht.aufgabenVon(a.params.id));
      },
    },
    // Aufgabe vergeben (#54) – seit #1044 die Automatisierungsvorlage „Aufgabe vergeben“ (sofort, in dieser Anfrage).
    {
      methode: 'POST',
      pfad: '/api/mappen/:id/aufgaben',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, a.params.id, 'R');
        await empfaengerSichtbar(a, b(a).empfaengerId);
        await empfaengerSichtbar(a, b(a).rolle);
        const auf = (await dienst.ablaeufe.anwenden(a.params.id, 'aufgabe_vergeben', b(a), ich(a).id, { zugriff: await zg(a) }))
          .aufgaben[0];
        return ok({ ...auf, ...(await leseHinweis(auf.empfaengerId, a.params.id, auf.rolle)) }, 201);
      },
    },
    // Vor dem Zuweisen (#798): Darf dieser Benutzer die Mappe lesen? Nur ja/nein, für den Hinweis mit „Trotzdem zuweisen“.
    {
      methode: 'GET',
      pfad: '/api/mappen/:id/leserecht/:benutzer',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, a.params.id, 'R');
        await empfaengerSichtbar(a, a.params.benutzer);
        // Eine Rolle (#2244): wie viele ihrer Mitglieder.
        if (await dienst.aufgabenRollen.istRolle(a.params.benutzer)) {
          const { mitglieder, lesen } = await dienst.ohneLeserecht.leserechtRolle(a.params.benutzer, a.params.id);
          return ok({ lesen: lesen > 0, mitglieder, lesend: lesen });
        }
        return ok({ lesen: await dienst.rechtepruefung.kannLesen(a.params.benutzer, a.params.id) });
      },
    },
    // „Ich kümmere mich“ (#2244): Aus der Aufgabe für eine Rolle wird eine eigene.
    {
      methode: 'POST',
      pfad: '/api/aufgaben/:id/uebernehmen',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.vertretung.uebernehmen(a.params.id, ich(a))),
    },
    // Rollen, die Aufgaben und Post bekommen können (#2244): eigene Rollen mit aktiven Mitgliedern.
    {
      methode: 'GET',
      pfad: '/api/aufgaben/rollen',
      zugang: 'angemeldet',
      handler: async (a) => {
        const rollen = (await dienst.aufgabenRollen.empfaengerRollen()).filter((r) => r.mitglieder.length);
        const sieht = await dienst.rechtepruefung.lesbare(
          await zg(a),
          rollen.map((r) => r.id),
        );
        return ok(rollen.filter((r) => sieht.has(r.id)).map((r) => ({ id: r.id, name: r.name, mitglieder: r.mitglieder.length })));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/aufgaben/:id/erledigt',
      zugang: 'angemeldet',
      handler: async (a) => {
        const r = await dienst.vertretung.erledigeAufgabe(a.params.id, ich(a));
        // „Passt“ an „Automatisch zugeordnet – bitte prüfen“ gilt auch unter „Zum Nachsehen“ (#1568).
        await dienst.nachsehen.passtAusAufgabe(a.params.id, ich(a).id);
        return ok(r);
      },
    },
    // Automatisch zugeordnet (#337): Rückgängig direkt aus der Aufgabe – „Zum Nachsehen“ zieht mit (#1568).
    {
      methode: 'POST',
      pfad: '/api/aufgaben/:id/rueckgaengig',
      zugang: 'angemeldet',
      handler: async (a) => {
        const z = await zg(a);
        const r = await dienst.post.automatikRueckgaengig(a.params.id, ich(a), z);
        // Auch die Felder, die Ablago aus dieser Post gefüllt hat (#1568); was bleibt, steht im Hinweis.
        const hinweis = await dienst.nachsehen.rueckgaengigAusAufgabe(a.params.id, { ich: ich(a), z });
        return ok(hinweis ? { ...r, hinweis } : r);
      },
    },
  ];
}

/** Aufgaben weitergeben, delegieren und in der Werkbank (#415, #419, #798). */
function aufgabenWeitergebenRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, zg, empfaengerSichtbar, leseHinweis } = k;
  return [
    // „Bei anderen“ (#2473): was ich vergeben oder weitergegeben habe, mit Stand.
    {
      methode: 'GET',
      pfad: '/api/aufgaben/bei-anderen',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.aufgabenWeitergabe.beiAnderen(ich(a), await zg(a), await konten.personen())),
    },
    // Wer diese Aufgabe bekommen kann (#2473): nur für den, der sie weitergeben darf.
    {
      methode: 'GET',
      pfad: '/api/aufgaben/:id/empfaenger',
      zugang: 'angemeldet',
      handler: async (a) => {
        const aufgabe = await dienst.vertretung.eigeneAufgabe(a.params.id, ich(a));
        return ok(await dienst.aufgabenWeitergabe.ziele(aufgabe, ich(a), await zg(a), await konten.personen()));
      },
    },
    // Sammel-Weitergabe und -Erledigen (#415, #419): Werkbank → Benutzer-Aufgaben und Profil → Abwesenheit.
    {
      methode: 'POST',
      pfad: '/api/aufgaben/weitergeben',
      zugang: 'angemeldet',
      handler: async (a) => {
        await empfaengerSichtbar(a, b(a).empfaengerId);
        await empfaengerSichtbar(a, b(a).rolle);
        return ok(await dienst.vertretung.aufgabenWeitergeben(b(a).ids, AufgabenRollen.zielAusEingabe(b(a)), ich(a)));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/aufgaben/erledigt',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.vertretung.aufgabenErledigen(b(a).ids, ich(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/aufgaben/:id/delegieren',
      zugang: 'angemeldet',
      handler: async (a) => {
        await empfaengerSichtbar(a, b(a).empfaengerId);
        await empfaengerSichtbar(a, b(a).rolle);
        const auf = await dienst.vertretung.delegiereAufgabe(a.params.id, AufgabenRollen.zielAusEingabe(b(a)), ich(a));
        return ok({ ...auf, ...(await leseHinweis(auf.empfaengerId, auf.mappeId, auf.rolle)) });
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/aufgaben',
      zugang: 'admin',
      handler: async (a) => {
        // Aufgaben, deren Empfänger die Mappe nicht lesen darf (#129, #131; seit #798 jede Art, über die Fälle).
        await dienst.ohneLeserecht.faelleAbgleichen();
        return ok({
          aufgaben: await dienst.ohneLeserecht.alleAufgaben(a.query.erledigt !== undefined),
          // Rollen (#2244), für die gerade niemand da ist – für den Filter „abwesend, ohne Vertretung“.
          rollenOhneVertretung: await dienst.aufgabenRollen.verwaiste(),
          unlesbar: (await dienst.ohneLeserecht.offeneFaelle()).map((f) => f.aufgabeId),
        });
      },
    },
    // Aufgaben bei Personen ohne Leserecht (#798): offene und vergangene Fälle; Leserecht auf Zeit gibt nur der Admin.
    {
      methode: 'GET',
      pfad: '/api/werkbank/aufgaben/ohne-leserecht',
      zugang: 'admin',
      handler: async () => ok(await dienst.ohneLeserecht.faelleUebersicht()),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/aufgaben/ohne-leserecht/:id/leserecht',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ohneLeserecht.leserechtAufZeitGeben(a.params.id, ich(a).id)),
    },
  ];
}

/** Fristen (#129–#132), Termine (#725) und Erinnerungen (#131). */
function fristenRouten(k: RoutenKontext): Route[] {
  const { dienst, x, zg, empfaengerSichtbar, leseHinweis, darf } = k;
  return [
    // Fristen (#129–#132)
    {
      methode: 'POST',
      pfad: '/api/aufgaben/:id/folgetermin',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.fristen.setzeFolgetermin(a.params.id, ich(a), await zg(a))),
    },
    // Termine für „Zu erledigen“ → Monat und Jahr (?von=&bis=&favoriten=1, #528, #725) – mit den Feiertagen der Region (#726).
    {
      methode: 'GET',
      pfad: '/api/termine',
      zugang: 'angemeldet',
      handler: async (a) =>
        ok(
          await dienst.fristen.termine(
            await zg(a),
            { von: a.query.von, bis: a.query.bis, favoriten: a.query.favoriten },
            // Feiertage über die Feiertagsquelle (#1696): Regionspaket, sonst der eingebaute Rechner.
            x.region ? feiertagsquelle(await dienst.kern.repo.listePakete(), await x.region.lies()) : null,
          ),
        ),
    },
    // Startseite (#725): Kachel „Nächster Termin“.
    {
      methode: 'GET',
      pfad: '/api/termine/naechster',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.fristen.naechsterTermin(await zg(a))),
    },
    // Alte Adresse (#725): „Anstehend“ gibt es nicht mehr.
    {
      methode: 'GET',
      pfad: '/api/anstehend',
      zugang: 'angemeldet',
      handler: async () => {
        throw new Fachfehler(410, t('meldungen.routen.anstehend-gibt-es-nicht'));
      },
    },
    // Erinnern (#131) – seit #1044 die Automatisierungsvorlage „Erinnern“; die alten Adressen bleiben (API v1).
    {
      methode: 'POST',
      pfad: '/api/mappen/:id/erinnerungen',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, a.params.id, 'R');
        await empfaengerSichtbar(a, b(a).empfaengerId);
        const e = (await dienst.ablaeufe.anwenden(a.params.id, 'erinnern', b(a), ich(a).id, { zugriff: await zg(a) })).ablauf!;
        return ok({ ...e, ...(await leseHinweis(e.empfaengerId, a.params.id)) }, 201);
      },
    },
    ...(['/api/erinnerungen/:id', '/api/ablaeufe/:id'] as const).flatMap((pfad): Route[] => [
      {
        methode: 'PUT',
        pfad,
        zugang: 'angemeldet',
        handler: async (a) => {
          const mappeId = await dienst.ablaeufe.ablaufMappe(a.params.id);
          await darf(a, mappeId, 'R');
          await empfaengerSichtbar(a, b(a).empfaengerId);
          const e = await dienst.ablaeufe.aendere(a.params.id, b(a), ich(a));
          return ok({ ...e, ...(await leseHinweis(e.empfaengerId, mappeId)) });
        },
      },
      {
        methode: 'DELETE',
        pfad,
        zugang: 'angemeldet',
        handler: async (a) => {
          await darf(a, await dienst.ablaeufe.ablaufMappe(a.params.id), 'R');
          await dienst.ablaeufe.loesche(a.params.id, ich(a));
          return leer;
        },
      },
    ]),
  ];
}

/** Mappen-Abläufe (#1044). */
function ablaeufeRouten(k: RoutenKontext): Route[] {
  const { dienst, zg, empfaengerSichtbar, leseHinweis, darf } = k;
  return [
    // Mappen-Abläufe (#1044): Vorlagen dieser Mappe und was geplant ist; anwenden mit den Antworten auf die Fragen.
    {
      methode: 'GET',
      pfad: '/api/mappen/:id/ablaeufe',
      zugang: 'angemeldet',
      handler: async (a) => {
        const m = await darf(a, a.params.id, 'R');
        return ok({ geplant: await dienst.ablaeufe.anMappe(m.id), vorlagen: await dienst.ablaeufe.zumAnwenden(m.typId) });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/mappen/:id/ablaeufe',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, a.params.id, 'R');
        await empfaengerSichtbar(a, b(a).empfaengerId);
        await empfaengerSichtbar(a, b(a).rolle);
        const r = await dienst.ablaeufe.anwenden(a.params.id, b(a).vorlage, b(a), ich(a).id, { zugriff: await zg(a) });
        const an = r.aufgaben[0]?.empfaengerId ?? r.ablauf?.empfaengerId ?? null;
        return ok({ ...r, ...(await leseHinweis(an, a.params.id, r.aufgaben[0]?.rolle)) }, 201);
      },
    },
    // Angehaltene Abläufe fortsetzen (Werkbank): prüft die Rechte der Person erneut.
    {
      methode: 'POST',
      pfad: '/api/werkbank/ablaeufe/:id/fortsetzen',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.fortsetzen(a.params.id, ich(a).id)),
    },
  ];
}

/** Werkbank → Automatisierungsvorlagen (#1044). */
function ablaufvorlagenRouten(k: RoutenKontext): Route[] {
  const { dienst, zg } = k;
  return [
    // Werkbank → Automatisierungsvorlagen (#1044).
    {
      methode: 'GET',
      pfad: '/api/werkbank/ablaufvorlagen',
      zugang: 'admin',
      handler: async () => ok({ vorlagen: await dienst.ablaeufe.uebersicht(), ...(await dienst.ablaeufe.warnungen()) }),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/ablaufvorlagen',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.legeVorlage(a.body, ich(a).id), 201),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.ansicht(a.params.kennung)),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.aendereVorlage(a.params.kennung, a.body, ich(a).id)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung',
      zugang: 'admin',
      handler: async (a) => {
        await dienst.ablaeufe.loescheVorlage(a.params.kennung);
        return leer;
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung/aktiv',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.schalteVorlage(a.params.kennung, b(a).aktiv === true, ich(a).id)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung/kopieren',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.kopiere(a.params.kennung, ich(a).id), 201),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung/zuruecksetzen',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.zuruecksetzen(a.params.kennung)),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung/verlauf',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.verlauf(a.params.kennung, Number((a.query as { anzahl?: unknown }).anzahl) || 50)),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung/benutzt',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.benutzt(a.params.kennung, await zg(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/ablaufvorlagen/:kennung/ausprobieren',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ablaeufe.ausprobieren(a.params.kennung, b(a).mappeId, b(a), ich(a), await zg(a))),
    },
  ];
}

/** Tägliche Zusammenfassung je Benutzer. */
function zusammenfassungRouten(k: RoutenKontext): Route[] {
  const { konten, zusammenfassung } = k;
  return [
    // Tägliche Zusammenfassung je Benutzer: Uhrzeit, Wochentage, Feiertage (#92, #94)
    { methode: 'GET', pfad: '/api/konto/zusammenfassung', zugang: 'angemeldet', handler: async (a) => ok(await zusammenfassung(ich(a))) },
    {
      methode: 'PUT',
      pfad: '/api/konto/zusammenfassung',
      zugang: 'angemeldet',
      handler: async (a) => {
        const z = pruefeZeit(b(a));
        if (b(a).aktiv !== undefined) await konten.setzeEinstellung(ich(a), 'aufgaben_mail', b(a).aktiv === false ? false : null);
        await konten.setzeEinstellung(ich(a), 'aufgaben_mail_zeit', z);
        L.konto.info('Tägliche Zusammenfassung eingestellt', {
          uhrzeit: z.uhrzeit ?? 'Standard',
          tage: z.tage.join(','),
          feiertage: z.feiertage,
        });
        return ok(await zusammenfassung(ich(a)));
      },
    },
  ];
}
