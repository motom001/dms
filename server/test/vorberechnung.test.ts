/**
 * Erkennung vorberechnen (#1567): Nach dem Volltext rechnet Ablago „Wohin gehört das?“ und für die wahrscheinlichsten
 * Typen „Aus Dokument ausfüllen“ und den Abgleich im Hintergrund; beim Öffnen wird nur gelesen. Texte und Firmen sind
 * erfunden (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import { fasseZusammen, SELBSTTEST_EINSTELLUNG } from '../../shared/src/selbsttest';
import type { Register } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { volleSicht, type Vorberechnet } from '../src/erkennung/vorberechnung';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };

/** Ein Selbsttest, der den Typ bestätigt (#1695): `n` Mappen, alle richtig und „sicher“ erkannt. */
const selbsttestMit = (typId: string, n: number) =>
  fasseZusammen(
    Array.from({ length: n }, (_, i) => ({ mappe: `m${i}`, typ: typId, bekommen: typId, sicherheit: 0.9, top3: true, felder: [] })),
    0.3,
    { am: new Date().toISOString(), von: null, umfang: 'alle', mitKi: false, dauerMs: 1, bestand: n, uebersprungen: 0 },
  );
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };

const RECHNUNG = `Beispiel Handwerk GmbH · Werkstraße 1 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort

Rechnung
Rechnungsnummer RE-2026-0815
Betrag 119,00 EUR, zahlbar bis 15.12.2026. Fragen: info@example.org`;

async function aufbau(darf?: { pakete: string; selbst: string }, datei = 'brief.pdf') {
  const einst = speicherEinstellungen();
  if (darf) await einst.schreibe(DARF_EINSTELLUNG, { ...darf, hoechstens: {}, herkunft: 'neu' });
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    erkennbarAn: 'Rechnungsnummer, Betrag, zahlbar bis',
    felder: [
      { key: 'nr', label: 'Rechnungsnummer', typ: 'text', erkennung: { art: 'nummer' }, wiederfinden: true },
      { key: 'betrag', label: 'Betrag', typ: 'betrag', erkennung: {} },
    ],
    register: [{ ...FELDER, felder: ['nr', 'betrag'] }, DOKS],
  });
  await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    felder: [{ key: 'vnr', label: 'Vertragsnummer', typ: 'text' }],
    register: [{ ...FELDER, felder: ['vnr'] }, DOKS],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const post = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
  const dok = (
    await d.dokumente.ladeHoch(post.id, { register: 'dokumente', name: datei, typ: 'application/pdf' }, Buffer.from('%PDF-1.4 x'), lena.id)
  ).dokument;
  await d.volltexte.schreibeVolltext(dok.id, { text: RECHNUNG }, { id: lena.id, herkunft: 'Test', paket: false });
  await d.erkennung.vorberechnung.fertig();
  const vorberechnet = async () =>
    ((await d.kern.repo.erkennungLies(post.id))?.ergebnis as { vorberechnet?: Vorberechnet } | undefined)?.vorberechnet;
  return { d, konten, lena, A, rechnung, post, dok, vorberechnet };
}

describe('Erkennung vorberechnen (#1567)', () => {
  it('nach dem Volltext liegt das Ergebnis an der Post; beim Öffnen dasselbe wie live gerechnet', async () => {
    const x = await aufbau();
    const v = await x.vorberechnet();
    assert.ok(v, 'vorberechnet');
    assert.deepEqual(v.dokumente, [x.dok.id]);
    assert.equal(v.klass.vorschlag?.typId, x.rechnung.id);
    assert.ok(v.je[x.rechnung.id]?.vorschlaege, 'Felder für den wahrscheinlichsten Typ');
    const eingabe = { dokumente: [x.dok.id] };
    const gelesen = await x.d.erkennung.vorberechnung.klass(eingabe, x.A);
    assert.deepEqual(gelesen, await x.d.erkennung.klassifizierung.klassifiziere(eingabe, x.A));
    const felder = await x.d.erkennung.vorberechnung.felder(x.rechnung.id, eingabe, x.A);
    assert.deepEqual(felder, await x.d.erkennung.fuerTyp(x.rechnung.id, eingabe, x.A));
    assert.equal((felder?.vorschlaege.nr as { wert?: unknown } | undefined)?.wert, 'RE-2026-0815');
    assert.ok(await x.d.erkennung.vorberechnung.abgleich({ ...eingabe, typ: x.rechnung.id }, x.A));
  });

  it('nicht für andere Dokumente, mit Text, für fremde Typen oder ohne volle Sicht', async () => {
    const x = await aufbau();
    const v = x.d.erkennung.vorberechnung;
    assert.equal(await v.klass({ dokumente: [] }, x.A), null);
    assert.equal(await v.felder(x.rechnung.id, { dokumente: [x.dok.id], text: 'x' }, x.A), null);
    assert.equal(await v.felder('unbekannt', { dokumente: [x.dok.id] }, x.A), null);
    const mitglied = await x.d.rechtepruefung.zugriff({ id: x.lena.id, rolle: 'mitglied' });
    assert.equal(volleSicht(mitglied), false);
    assert.equal(await v.klass({ dokumente: [x.dok.id] }, mitglied), null, 'Mitglied rechnet live wie bisher');
  });

  it('veraltet, sobald sich ein Mappentyp ändert; „neu starten“ rechnet wieder', async () => {
    const x = await aufbau();
    const eingabe = { dokumente: [x.dok.id] };
    assert.ok(await x.d.erkennung.vorberechnung.klass(eingabe, x.A));
    await x.d.mappentypen.legeTypAn({
      name: 'Mahnung',
      felder: [{ key: 'nr', label: 'Nr', typ: 'text' }],
      register: [{ ...FELDER, felder: ['nr'] }, DOKS],
    });
    assert.equal(await x.d.erkennung.vorberechnung.klass(eingabe, x.A), null, 'veraltet: live rechnen');
    assert.equal(await x.d.erkennung.vorberechnung.rechne(x.post.id), true);
    assert.ok(await x.d.erkennung.vorberechnung.klass(eingabe, x.A));
  });

  it('Felder wie die Oberfläche sie fragt (mit `positionen`) kommen aus der Vorberechnung, ohne neu zu rechnen (#2348)', async () => {
    const x = await aufbau();
    const v = await x.vorberechnet();
    const felder = await x.d.erkennung.vorberechnung.felder(x.rechnung.id, { dokumente: [x.dok.id], positionen: true }, x.A);
    assert.deepEqual(felder, v!.je[x.rechnung.id].vorschlaege);
  });

  it('neue Mappe des Typs seit der Rechnung: Felder und Abgleich mit dem Stand von jetzt, die Dublette fällt auf (#2348)', async () => {
    const x = await aufbau();
    const eingabe = { dokumente: [x.dok.id], typ: x.rechnung.id };
    assert.ok(await x.d.erkennung.vorberechnung.abgleich(eingabe, x.A));
    await new Promise((ok) => setTimeout(ok, 5));
    await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'RE-2026-0815' } }, x.lena.id);
    assert.equal(await x.d.erkennung.vorberechnung.abgleich(eingabe, x.A), null, 'live rechnen');
    assert.equal((await x.d.erkennung.abgleichDokumente(eingabe, x.A)).doppelt.length, 1);
    assert.ok(await x.d.erkennung.vorberechnung.klass(eingabe, x.A), '„Wohin gehört das?“ bleibt gültig');
    const felder = await x.d.erkennung.vorberechnung.felder(x.rechnung.id, { dokumente: [x.dok.id] }, x.A);
    assert.equal(felder?.vorschlaege.nr?.wert, 'RE-2026-0815');
  });

  it('hat eine KI die Felder gelesen, bleiben ihre Werte auch mit neuen Mappen, ohne sie noch einmal zu fragen (#2348)', async () => {
    const x = await aufbau();
    const ergebnis = (await x.d.kern.repo.erkennungLies(x.post.id))!.ergebnis as { vorberechnet: Vorberechnet };
    const je = ergebnis.vorberechnet.je[x.rechnung.id].vorschlaege!;
    je.engine = { art: 'paket', id: 'ki', name: 'KI' };
    je.vorschlaege.nr = { wert: 'VON-DER-KI', sicherheit: 'hoch', fundstelle: 'x' };
    await x.d.kern.repo.erkennungSchreibe(x.post.id, ergebnis, null);
    await new Promise((ok) => setTimeout(ok, 5));
    await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'RE-1' } }, x.lena.id);
    const r = await x.d.erkennung.vorberechnung.felder(x.rechnung.id, { dokumente: [x.dok.id] }, x.A);
    assert.equal(r?.vorschlaege.nr?.wert, 'VON-DER-KI');
    assert.equal(r?.engine?.art, 'paket');
  });

  it('auffrischen (#2348): Veraltetes rechnet Ablago nach, wenn der Stand zur Ruhe kam – nur einmal, ohne etwas abzulegen', async () => {
    const x = await aufbau();
    const v = x.d.erkennung.vorberechnung;
    const eingabe = { dokumente: [x.dok.id] };
    let danach = 0;
    v.danach = async () => void danach++;
    const lauf = () => v.frischeAuf(() => x.d.erkennung.nachzubearbeiten(), { pause: async () => {} });
    assert.equal(await lauf(), 0, 'erster Lauf merkt sich nur den Stand');
    assert.equal(await lauf(), 0, 'nichts veraltet');
    v.fassung = '99.0.0';
    assert.equal(await v.klass(eingabe, x.A), null, 'andere Version: veraltet');
    assert.equal(await lauf(), 0, 'Stand eben geändert: abwarten');
    assert.equal(await lauf(), 1);
    assert.ok(await v.klass(eingabe, x.A));
    assert.equal(await lauf(), 0);
    assert.equal(danach, 0);
  });

  it('auffrischen fragt keinen KI-Dienst; der Brief wird gerechnet, wenn er an die Reihe kommt (#2348)', async () => {
    const x = await aufbau();
    const v = x.d.erkennung.vorberechnung;
    const k = x.d.erkennung.klassifizierung;
    k.kiKlassifiziert = async () => true;
    const echt = k.klassifiziere.bind(k);
    let mitKi = 0;
    k.klassifiziere = async (e, z, o) => {
      if (!o?.ohneNetz) mitKi++;
      const r = await echt(e, z, o);
      return { ...r, typen: r.typen.map((t) => ({ ...t, sicherheit: 0.3 })) };
    };
    v.fassung = '99.0.0';
    const lauf = () => v.frischeAuf(() => x.d.erkennung.nachzubearbeiten(), { pause: async () => {} });
    await lauf();
    assert.equal(await lauf(), 0);
    assert.equal(mitKi, 0);
    assert.equal(await v.bereiteVor(x.post.id, x.A), true);
    assert.equal(mitKi, 1);
    assert.equal((await x.vorberechnet())?.ki, 'gefragt');
    await v.bereiteVor(x.post.id, x.A);
    assert.equal(mitKi, 1, 'liegt schon bereit');
  });

  it('„Nichts von sich aus“: nichts im Hintergrund, nur auf ausdrücklichen Wunsch', async () => {
    const x = await aufbau({ pakete: 'lokal', selbst: 'nichts' });
    assert.equal(await x.vorberechnet(), undefined);
    assert.equal(await x.d.erkennung.vorberechnung.rechne(x.post.id), false);
    assert.equal(await x.d.erkennung.vorberechnung.bereiteVor(x.post.id, x.A), false);
    // Wie „Neu erkennen“ (POST /api/mappen/:id/erkennung): erst die Erkennung der Post, dann die Vorberechnung.
    await x.d.erkennung.fuerPost(x.post.id);
    assert.equal(await x.d.erkennung.vorberechnung.rechne(x.post.id, { auchWennAus: true }), true);
    assert.ok(await x.vorberechnet());
  });

  it('„Alles erledigen“ (#1568): sicher erkannter Mappentyp ohne passende Mappe → neue Mappe, Rückgängig legt sie in den Papierkorb', async () => {
    const x = await aufbau(undefined, 'Scan_0001.pdf');
    // „Sicher“ geht nur, wenn es schon eine Mappe dieses Typs gibt (#1673).
    await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'RE-2026-0001' } }, x.lena.id);
    await x.d.kern.einstellungen!.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', hoechstens: {}, herkunft: 'neu' });
    // Wie nach der Einrichtung (#1639): der Mappentyp folgt „Was Ablago darf“.
    const typ = (await x.d.mappentypen.typenFuer(x.A)).find((t) => t.id === x.rechnung.id)!;
    await x.d.mappentypen.aendereTyp(x.rechnung.id, { ...typ, autoZuordnen: true });
    // „Sicher“ (ab 0,75) braucht mehrere Wege, etwa Absender und Gelerntes – hier vorgegeben; geprüft wird, was danach geschieht.
    const k = x.d.erkennung.klassifizierung;
    const echt = k.klassifiziere.bind(k);
    k.klassifiziere = async (e, z) => {
      const r = await echt(e, z);
      return r.vorschlag ? { ...r, vorschlag: { ...r.vorschlag, sicherheit: 0.9 } } : r;
    };
    // Ohne Selbsttest (#1695) legt Ablago vor, statt selbst anzulegen.
    assert.equal(await x.d.erkennung.vorberechnung.rechne(x.post.id), true);
    const v = await x.vorberechnet();
    assert.ok((v?.klass.vorschlag?.sicherheit ?? 0) >= 0.75, `sicher: ${JSON.stringify(v?.klass.vorschlag)}`);
    assert.equal((await x.d.mappen.holeMappe(x.post.id)).mappe.werte.stand, 'Neu');
    // Der Selbsttest bestätigt den Typ: genug Beispiele, nie „sicher, aber falsch“.
    await x.d.kern.einstellungen!.schreibe(SELBSTTEST_EINSTELLUNG, selbsttestMit(x.rechnung.id, 20));
    assert.equal(await x.d.erkennung.vorberechnung.rechne(x.post.id), true);
    const post = (await x.d.mappen.holeMappe(x.post.id)).mappe;
    assert.equal(post.werte.stand, 'Zugeordnet');
    const neu = (post.werte.bezug as string[])[0];
    const m = (await x.d.mappen.holeMappe(neu)).mappe;
    assert.equal(m.typId, x.rechnung.id);
    assert.equal(m.werte.nr, 'RE-2026-0815');
    assert.equal((await x.d.dokumente.holeDokument(x.dok.id)).mappeId, neu);
    const w = { ich: { id: x.lena.id, rolle: 'admin' }, z: x.A };
    // Die Felder der Post selbst (#2186) stehen als eigener Eintrag daneben.
    const ohnePost = async () => (await x.d.nachsehen.liste(w)).filter((y) => y.mappe !== x.post.id);
    const [name, e] = await ohnePost();
    assert.equal(name.art, 'benannt', 'statt des Scannernamens (#2608)');
    assert.equal((await x.d.dokumente.holeDokument(x.dok.id)).name, name.texte[x.dok.id]);
    assert.match(name.texte[x.dok.id], /Rechnung/);
    assert.equal(e.art, 'angelegt');
    assert.equal(e.mappe, neu);
    assert.ok(e.felder.some((f) => f.key === 'nr'));
    // Noch einmal rechnen legt nichts doppelt an.
    await x.d.erkennung.vorberechnung.rechne(x.post.id);
    assert.equal((await ohnePost()).length, 2);
    const r = await x.d.nachsehen.rueckgaengig(e.id, w);
    assert.equal(r.hinweis, undefined);
    const zurueck = await x.d.dokumente.holeDokument(x.dok.id);
    assert.deepEqual([zurueck.mappeId, zurueck.name], [x.post.id, 'Scan_0001.pdf']);
    await assert.rejects(x.d.mappen.holeMappe(neu), (f: Error & { status?: number }) => f.status === 404);
    assert.deepEqual(await ohnePost(), [], 'Mappe im Papierkorb: Eintrag ausgeblendet');
  });

  it('„Alles erledigen“: darf der Empfänger der Post die neue Mappe nicht lesen, legt Ablago keine an (wie #337)', async () => {
    const x = await aufbau();
    await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'RE-2026-0001' } }, x.lena.id);
    const { benutzer: ben } = await x.konten.legeBenutzerAn({ email: 'ben@example.org', name: 'Ben' }, x.lena.id);
    await x.d.postSystemmappen.gleicheBenutzerAb(await x.konten.listeBenutzer());
    await x.d.mappen.aendereMappe(x.post.id, { werte: { an: ben.id } }, x.lena.id, x.A);
    // Rechnungen sieht nur, wer sie angelegt hat – Ben also keine neue Mappe ohne Ersteller.
    await x.d.berechtigungen.setzeBerechtigungen(
      x.rechnung.id,
      { grund: { C: true, R: false, U: false, D: false, P: false }, regeln: [] },
      true,
    );
    await x.d.kern.einstellungen!.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', hoechstens: {}, herkunft: 'neu' });
    await x.d.kern.einstellungen!.schreibe(SELBSTTEST_EINSTELLUNG, selbsttestMit(x.rechnung.id, 20));
    const typ = (await x.d.mappentypen.typenFuer(x.A)).find((t) => t.id === x.rechnung.id)!;
    await x.d.mappentypen.aendereTyp(x.rechnung.id, { ...typ, autoZuordnen: true });
    const k = x.d.erkennung.klassifizierung;
    const echt = k.klassifiziere.bind(k);
    k.klassifiziere = async (e, z) => {
      const r = await echt(e, z);
      return r.vorschlag ? { ...r, vorschlag: { ...r.vorschlag, sicherheit: 0.9 } } : r;
    };
    await x.d.erkennung.vorberechnung.rechne(x.post.id);
    assert.equal((await x.d.mappen.holeMappe(x.post.id)).mappe.werte.stand, 'Neu', 'bleibt beim Vorschlag');
    assert.equal((await x.d.dokumente.holeDokument(x.dok.id)).mappeId, x.post.id);
    const rechnungen = await x.d.kern.repo.listeMappen(x.rechnung.id);
    assert.equal(rechnungen.length, 1, 'keine Mappe angelegt (Transaktion zurückgerollt)');
    const liste = await x.d.nachsehen.liste({ ich: { id: x.lena.id, rolle: 'admin' }, z: x.A });
    assert.deepEqual(
      liste.filter((y) => y.mappe !== x.post.id),
      [],
    );
  });

  it('„Alles erledigen“: gibt es die Rechnung schon (gleiche Nummer), legt Ablago keine zweite an', async () => {
    const x = await aufbau();
    await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'RE-2026-0815' } }, x.lena.id);
    const typ = (await x.d.mappentypen.typenFuer(x.A)).find((t) => t.id === x.rechnung.id)!;
    await x.d.mappentypen.aendereTyp(x.rechnung.id, { ...typ, autoZuordnen: true });
    await x.d.kern.einstellungen!.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', hoechstens: {}, herkunft: 'neu' });
    const k = x.d.erkennung.klassifizierung;
    const echt = k.klassifiziere.bind(k);
    k.klassifiziere = async (e, z) => {
      const r = await echt(e, z);
      return r.vorschlag ? { ...r, vorschlag: { ...r.vorschlag, sicherheit: 0.9 } } : r;
    };
    await x.d.erkennung.vorberechnung.rechne(x.post.id);
    assert.equal((await x.d.mappen.holeMappe(x.post.id)).mappe.werte.stand, 'Neu');
  });
});

describe('KI-Dienst nur bei unsicheren Briefen (#1933)', () => {
  /**
   * Wie mit einem KI-Dienst als Standard: „Wohin gehört das?“ und „Aus Dokument ausfüllen“ würden ihn fragen. Gemessen
   * wird, wie die Vorberechnung die Erkennung aufruft; die Sicherheit des besten Typs gibt der Test vor.
   */
  async function mitKi(sicherheit: number, wann?: 'immer') {
    const x = await aufbau();
    if (wann) await x.d.erkennung.setzeStandard({ kiWann: wann });
    const k = x.d.erkennung.klassifizierung;
    const echt = k.klassifiziere.bind(k);
    const klassAufrufe: Array<{ ohneNetz: boolean }> = [];
    k.kiKlassifiziert = async () => true;
    k.klassifiziere = async (e, z, o) => {
      klassAufrufe.push({ ohneNetz: !!o?.ohneNetz });
      const r = await echt(e, z, o);
      // Ein zweiter möglicher Typ (Vertrag), damit sich „nur der beste Typ“ prüfen lässt.
      const vertrag = (await x.d.kern.repo.listeTypen()).find((t) => t.name === 'Vertrag')!;
      const typen = [
        ...r.typen.map((t, i) => (i === 0 ? { ...t, sicherheit } : t)),
        ...(r.typen.some((t) => t.typId === vertrag.id) ? [] : [{ typId: vertrag.id, name: 'Vertrag', sicherheit: 0.1, belege: [] }]),
      ];
      return {
        ...r,
        typen,
        vorschlag: typen[0] ?? null,
        wege: [...r.wege, { weg: 'ki', stand: o?.ohneNetz ? 'aus' : 'ok', paket: { id: 'ki_assistent', name: 'KI-Assistent' } }],
      };
    };
    const felderAufrufe: Array<{ typ: string; ohneNetz: boolean }> = [];
    const fuerTyp = x.d.erkennung.fuerTyp.bind(x.d.erkennung);
    x.d.erkennung.kiFuerTyp = async () => 'KI-Assistent';
    x.d.erkennung.fuerTyp = async (typId, e, z, o) => {
      felderAufrufe.push({ typ: typId, ohneNetz: !!o?.ohneNetz });
      return fuerTyp(typId, e, z, o);
    };
    assert.equal(await x.d.erkennung.vorberechnung.rechne(x.post.id), true);
    return { ...x, klassAufrufe, felderAufrufe, v: (await x.vorberechnet())! };
  }

  it('sicherer Brief: kein Aufruf des KI-Diensts, mit Hinweis warum', async () => {
    const x = await mitKi(0.9);
    assert.deepEqual(x.klassAufrufe, [{ ohneNetz: true }]);
    assert.ok(x.felderAufrufe.length >= 1);
    assert.ok(
      x.felderAufrufe.every((f) => f.ohneNetz),
      'auch „Aus Dokument ausfüllen“ ohne KI',
    );
    assert.equal(x.v.ki, 'gespart');
    assert.match(x.v.klass.wege.find((w) => w.weg === 'ki')?.hinweis ?? '', /nicht gefragt.*90 %.*75 %/);
    assert.match(x.v.je[x.rechnung.id]?.vorschlaege?.hinweis ?? '', /KI-Assistent nicht gefragt/);
    // Der beste Typ wird gelesen, wie er vorberechnet ist – auch beim Öffnen kein Aufruf.
    assert.ok(await x.d.erkennung.vorberechnung.felder(x.rechnung.id, { dokumente: [x.dok.id] }, x.A));
    const stand = await x.d.erkennung.vorberechnung.stand(x.post.id);
    assert.equal(stand.stand, 'fertig');
    assert.equal(stand.ki, 'gespart');
  });

  it('unsicherer Brief: zweite Stufe mit KI, ausgefüllt per KI nur der beste Typ', async () => {
    const x = await mitKi(0.4);
    assert.deepEqual(x.klassAufrufe, [{ ohneNetz: true }, { ohneNetz: false }]);
    assert.equal(x.v.ki, 'gefragt');
    const [erster, ...rest] = x.felderAufrufe;
    assert.ok(rest.length >= 1, JSON.stringify(x.felderAufrufe));
    assert.equal(erster.ohneNetz, false, 'bester Typ mit KI');
    assert.ok(
      rest.every((f) => f.ohneNetz),
      'die übrigen ohne',
    );
    for (const f of rest) {
      assert.equal(x.v.je[f.typ]?.live, true, 'beim Öffnen live rechnen');
      assert.equal(await x.d.erkennung.vorberechnung.felder(f.typ, { dokumente: [x.dok.id] }, x.A), null);
    }
  });

  it('„bei jedem Brief“: gleich mit KI, wie bisher', async () => {
    const x = await mitKi(0.9, 'immer');
    assert.deepEqual(x.klassAufrufe, [{ ohneNetz: false }]);
    assert.equal(x.v.ki, 'gefragt');
    assert.equal(x.felderAufrufe[0]?.ohneNetz, false);
  });

  it('Werkbank: KI fragen und KI-Schwelle einstellen, Unsinn abgelehnt', async () => {
    const x = await aufbau();
    let s = await x.d.erkennung.engineStand();
    assert.equal(s.kiWann, 'unsicher');
    assert.equal(s.kiSchwelle, 0.75);
    s = await x.d.erkennung.setzeStandard({ kiWann: 'immer', kiSchwelle: 0.5 });
    assert.equal(s.kiWann, 'immer');
    assert.equal(s.kiSchwelle, 0.5);
    assert.equal(s.standard.paket, null, 'die Wahl der Erkennung bleibt');
    await assert.rejects(x.d.erkennung.setzeStandard({ kiWann: 'manchmal' }), /KI fragen/);
    await assert.rejects(x.d.erkennung.setzeStandard({ kiSchwelle: 2 }), /zwischen 5 und 95 Prozent/);
    s = await x.d.erkennung.setzeStandard({ kiWann: 'unsicher', kiSchwelle: null });
    assert.equal(s.kiWann, 'unsicher');
    assert.equal(s.kiSchwelle, 0.75);
  });
});
