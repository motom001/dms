/**
 * Postfächer (#960: aus routen.ts): Postfächer und ihre Anmeldung per OAuth 2.0. Dazu eine abgelegte Mail-Datei als
 * Post (#1884), wie aus dem Postfach.
 */
import { auswahlText, MAX_DATEIGROESSE, POST_KANAL, POST_STAND } from '../../../shared/src/model';
import { EINLIEFERN } from '../anmeldung/apischluessel';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { postAusMaildatei } from './maildatei';
import { RueckrufFehler, VERSAND_OAUTH_ID } from './postfach-oauth';
import { L, ok, leer, b, ich, leseCookie, POSTFACH_BINDUNG_COOKIE, kurzCookie } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Anfrage, Route } from '../http/routen-typen';

export function postfaecherRouten(k: RoutenKontext): Route[] {
  const { x, betrieb, postfaecher, pfOAuth, pfRueckruf, oauthPostfach } = k;
  const idAus = (a: Anfrage) => (typeof (b(a) as { id?: unknown }).id === 'string' ? (b(a) as { id: string }).id : null);
  return [
    // Postfächer (#196): nur Administratoren; Passwörter verlassen den Server nie.
    { methode: 'GET', pfad: '/api/werkbank/postfaecher', zugang: 'admin', handler: async () => ok(await postfaecher().ansicht()) },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher',
      zugang: 'admin',
      handler: async (a) => ok(await postfaecher().speichere(a.body, null, ich(a).email)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/testen',
      zugang: 'admin',
      handler: async (a) => ok(await postfaecher().teste(a.body, idAus(a))),
    },
    // Probe (#2495): was Ablago holen würde; liest nur Kopfdaten und ändert nichts.
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/probe',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok(await postfaecher().probe(a.body, idAus(a))),
    },
    // Server zum Abholen aus der Adresse finden (#2495): Regeln wie beim Versand (#2500), im Netz erst mit `nachfragen`.
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/finden',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok(await betrieb().findeServer(b(a), 'imap')),
    },
    // Hat der Versand für diese Adresse schon ein Passwort (#2535)? Nur ja oder nein, das Passwort bleibt im Server.
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/versandpasswort',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok({ passt: postfaecher().versandPasswortPasst(b(a)) }),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/postfaecher/:id',
      zugang: 'admin',
      handler: async (a) => ok(await postfaecher().speichere(a.body, a.params.id, ich(a).email)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/postfaecher/:id',
      zugang: 'admin',
      handler: async (a) => {
        await postfaecher().loesche(a.params.id, ich(a).email);
        return leer;
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/:id/abrufen',
      zugang: 'admin',
      handler: async (a) => ok({ uebernommen: await postfaecher().abrufen(a.params.id) }),
    },
    /* ---------- Postfächer: Anmeldung per OAuth 2.0 (#358) ---------- */
    // Gerätecode-Status wird alle paar Sekunden abgefragt: lesend (#373); die erfolgreiche Anmeldung protokolliert postfach-oauth.ts selbst.
    {
      methode: 'GET',
      pfad: '/api/werkbank/postfaecher-oauth',
      zugang: 'admin',
      handler: async () => ok({ apps: await pfOAuth().appsAnsicht(), rueckruf: pfRueckruf() }),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/postfaecher-oauth/:anbieter',
      zugang: 'admin',
      handler: async (a) =>
        ok({
          // Neuer Mandant bzw. Token-Endpunkt: Postfächer dieses Anbieters abmelden (Sicherheits-Review #358).
          // Auch die Anmeldung des E-Mail-Versands (#813), wenn sie diesen Anbieter nutzt.
          apps: await pfOAuth().speichereApp(a.params.anbieter, a.body, ich(a).email, async (an) => [
            ...(x.postfaecher
              ? (await x.postfaecher.liste()).filter((p) => p.anmeldung === 'oauth' && p.anbieter === an).map((p) => p.id)
              : []),
            ...(x.betrieb?.ansicht?.().mail.anmeldung === 'oauth' && x.betrieb.ansicht().mail.anbieter === an ? [VERSAND_OAUTH_ID] : []),
          ]),
          rueckruf: pfRueckruf(),
        }),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/:id/oauth/start',
      zugang: 'admin',
      handler: async (a) => {
        const s = await pfOAuth().start(await oauthPostfach(a.params.id), { id: ich(a).id, email: ich(a).email }, pfRueckruf());
        return { body: { url: s.url }, cookies: [kurzCookie(POSTFACH_BINDUNG_COOKIE, s.bindung, 600, '/api/oauth/postfach')] };
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/:id/oauth/geraet',
      zugang: 'admin',
      handler: async (a) => ok(await pfOAuth().geraetStart(await oauthPostfach(a.params.id), { id: ich(a).id, email: ich(a).email })),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/:id/oauth/geraet/pruefen',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok(await pfOAuth().geraetPruefen(a.params.id, { id: ich(a).id })),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/postfaecher/:id/oauth/abmelden',
      zugang: 'admin',
      handler: async (a) => {
        await postfaecher().hole(a.params.id);
        await pfOAuth().abmelden(a.params.id, ich(a).email);
        return ok(await postfaecher().ansicht());
      },
    },
    // Rückruf des Anbieters: nur für den Administrator, der die Anmeldung begonnen hat (state, Sitzung, Bindungs-Cookie).
    // Ziel der Rückkehr ist immer ein fester Pfad in der Werkbank – das Postfach stammt aus dem gespeicherten state.
    {
      methode: 'GET',
      pfad: '/api/oauth/postfach/rueckruf',
      zugang: 'offen',
      handler: async (a) => {
        const raus = [kurzCookie(POSTFACH_BINDUNG_COOKIE, '', 0, '/api/oauth/postfach')];
        // Im Verwaltungsmodus mit Recht auf Postfächer oder – für den Versand (#813) – auf E-Mail und Adresse. Welches der
        // beiden gemeint war, steht erst nach dem Rückruf fest; die Bindung an den Start (Cookie, Person) prüft PostfachOAuth.
        const admin =
          a.benutzer?.rolle === 'admin' && (darfBereich(a.benutzer, 'postfaecher') || darfBereich(a.benutzer, 'betrieb'))
            ? { id: a.benutzer.id }
            : null;
        try {
          const r = await pfOAuth().rueckruf(a.query, admin, leseCookie(a.cookieKopf, POSTFACH_BINDUNG_COOKIE));
          // E-Mail-Versand (#813): zurück zu E-Mail und Adresse.
          if (r.postfachId === VERSAND_OAUTH_ID) return { weiterleiten: '/werkbank/betrieb?oauth=angemeldet', cookies: raus };
          return { weiterleiten: `/werkbank/postfaecher/${encodeURIComponent(r.postfachId)}?oauth=angemeldet`, cookies: raus };
        } catch (e) {
          const text = (e as Error).message;
          L.ablage.warn('Postfach: OAuth-Rückruf abgelehnt', { ip: a.ip, grund: text });
          // Nur ein fester Fehlercode in der Adresse – die Texte stehen in der Oberfläche (kein fremder Text als Meldung).
          const id = e instanceof RueckrufFehler && e.postfachId && admin ? `/${encodeURIComponent(e.postfachId)}` : '';
          const code = e instanceof RueckrufFehler ? e.code : 'unbekannt';
          if (e instanceof RueckrufFehler && e.postfachId === VERSAND_OAUTH_ID && admin)
            return { weiterleiten: `/werkbank/betrieb?oauthfehler=${code}`, cookies: raus };
          return { weiterleiten: `/werkbank/postfaecher${id}?oauthfehler=${code}`, cookies: raus };
        }
      },
    },
  ];
}

/**
 * Mail-Datei als Post (#1884): `.eml` oder Outlook-`.msg`, in „Neue Post“ gezogen. Der Körper sind die rohen Bytes,
 * `name` der Dateiname. Recht wie beim Anlegen von Post (`legePostAn` prüft es).
 */
export function maildateiRouten(k: RoutenKontext): Route[] {
  const { dienst, zg } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/post/maildatei',
      zugang: 'angemeldet',
      roh: MAX_DATEIGROESSE,
      handler: async (a) => {
        if (!Buffer.isBuffer(a.body)) throw new Fachfehler(422, t('meldungen.dienst.die-datei-ist-leer'));
        // Überlastschutz je Schlüssel „Post einliefern“ (#1921): ein Mailprogramm, das sich verschluckt, füllt
        // „Neue Post“ nicht unbegrenzt.
        if (a.apiSchluessel?.recht === EINLIEFERN) {
          const n = await dienst.kurzzustand.zaehle('einliefern', a.apiSchluessel.id, EINLIEFERN_FENSTER_MS);
          if (n.anzahl > EINLIEFERN_MAX) throw new Fachfehler(429, t('api.geraete.einliefern-zu-viele', { anzahl: EINLIEFERN_MAX }));
        }
        const i = ich(a);
        const r = await postAusMaildatei(
          dienst,
          a.body,
          { name: a.query.name ?? '', kanal: a.apiSchluessel ? POST_KANAL.api : POST_KANAL.email },
          { id: i.id, name: i.name },
          await zg(a),
        );
        L.dokumente.info('Mail-Datei als Post abgelegt', { mappe: r.post.id, dokumente: r.dokumente });
        return ok(r.post, 201);
      },
    },
    // Stand einer selbst eingelieferten Post (#1921): Rückmeldung „Liegt in Neue Post“ mit Link im Mailprogramm. Nur
    // eigene Post – auch mit „Post einliefern“ liest niemand darüber fremde Mappen.
    {
      methode: 'GET',
      pfad: '/api/post/maildatei/:id',
      zugang: 'angemeldet',
      handler: async (a) => {
        const post = (
          await dienst.mappen.holeMappe(a.params.id, await zg(a)).catch(() => {
            // Unbekannt oder nicht lesbar: dieselbe Antwort wie für fremde Post (404 unten), ohne mehr zu verraten.
            return null;
          })
        )?.mappe;
        if (!post || post.erstelltVon !== ich(a).id || post.typId !== (await dienst.kern.system()).post.id)
          throw new Fachfehler(404, t('meldungen.dienst.diese-mappe-gibt-es'));
        return ok({
          id: post.id,
          titel: post.titel ?? '',
          neu: auswahlText(post.werte.stand) === POST_STAND.neu,
          link: `/ablage/${post.typId}/${post.id}`,
        });
      },
    },
  ];
}

/** Überlastschutz je Schlüssel „Post einliefern“: höchstens so viele Mails … */
const EINLIEFERN_MAX = 100;
/** … in diesem Fenster. */
const EINLIEFERN_FENSTER_MS = 10 * 60_000;
