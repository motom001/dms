/**
 * Schritte beim Anlegen bzw. Ergänzen eines Pakets (#1278, Schritt 6a; vorher Teil von `legeIntern`): neue Typen,
 * Update vorhandener Typen, Ansichten, Vorgaben und Umbau. Die Reihenfolge bestimmt `legeIntern` in `anlegen.ts`.
 */
import { trefferlistenVon, type Feld, type Mappentyp, type Register } from '../../../../shared/src/model';
import { type Anzeigeregel } from '../../../../shared/src/anzeige';
import { typKennung } from '../../../../shared/src/kennungen';
import { kinderVon, type Sicht } from '../../../../shared/src/sichten';
import { Fachfehler } from '../../grundlagen/fehler';
import { protokoll } from '../../protokoll/protokoll';
import { t } from '../../sprache/sprache';
import { KB, VORLAGE_MAX } from '../../grundlagen/grenzen';
import { legeVorgaben, passwortFelder } from '../index';
import { fuehreUmbauAus, uebernahmeDaten } from '../index';
import { fremderTyp, type PaketSicht, type PaketTyp } from './format';
import { fremdeElternId, meldungen, nachEltern, sichtAusPaket } from './hilfen';
import { log } from './optionen';
import { type SichtPlan, type TypPlan } from './plan';
import {
  abschnitteNeu,
  berechnetAenderung,
  beschriftungenNeu,
  erkennungNeu,
  formatNeu,
  neueFelderAuf,
  sortierungNeu,
  typAngabenNeu,
  abweichungenNeu,
  gegenseiteNeu,
  vorbelegenNeu,
  wiederfindenNeu,
} from './update-neu';
import { anzeige, type AnlegeLauf, typEingabe, vorgabeId, ziel, zieltypenIn } from './anlegen-lauf';
import {
  entferntRegister,
  fuegeRegisterEin,
  genutzteOptionen,
  ohneFremdeFelder,
  optionenSchreiben,
  schreibt,
  wendeTypUpdateAn,
} from './typ-update';
import { PaketErgaenzen } from './ergaenzen';

/**
 * Der vorhandene Typ (Update) und der Paket-Typ ohne fremde Felder – Konfliktprüfung (#1760): Felder, die einem anderen
 * Paket gehören oder selbst angelegt sind, fasst das Update nicht an.
 */
function vorhandenOhneFremde(l: AnlegeLauf, roh: PaketTyp, p: TypPlan): { vorab: Mappentyp | undefined; paketTyp: PaketTyp } {
  const vorab = p.vorhanden ? l.vorher.get(l.ids.get(roh.schluessel)!) : undefined;
  return { vorab, paketTyp: vorab ? ohneFremdeFelder(roh, vorab, l.a.alt?.typStand?.[vorab.id]).paketTyp : roh };
}

/** Schreibt das Update etwas an Vorhandenem (#1658, Folge #1719: Teile ersetzen, Felder bzw. Register entfernen)? */
const aendertVorhandenes = (p: TypPlan, wahl: AnlegeLauf['typWahl']) =>
  !!p.aenderungen?.some((a) => schreibt(a, wahl.ersetzen)) ||
  !!p.entfaellt?.some((e) => wahl.behalten.has(e.teil) || schreibt(e, wahl.ersetzen)) ||
  !!p.registerEntfaellt?.some((r) => wahl.behalten.has(r.teil) || entferntRegister(r, wahl));

/** Bringt das Update für einen vorhandenen Typ nichts mit (keine neuen Felder, Register, Angaben …)? */
const nichtsNeu = (p: TypPlan, berechnetNeu: Map<string, string | null>, wahl: AnlegeLauf['typWahl']) =>
  !aendertVorhandenes(p, wahl) &&
  [p.neueFelder, p.neueRegister, p.erkennung, p.wiederfinden, p.vorbelegen, p.gegenseite, p.abweichungen, p.formate, p.abschnitte].every(
    (liste) => !liste?.length,
  ) &&
  !p.typAngaben &&
  !p.beschriftungen &&
  !p.sortierung &&
  !berechnetNeu.size;

/** Ersetzt das Update eine vorhandene Ansicht (#1125): aktualisiert, oder geändert bzw. unbekannt und so gewünscht. */
const ersetzt = (sp: SichtPlan, gewuenscht: Set<string>, schluessel: string) =>
  sp.zustand === 'aktualisiert' || ((sp.zustand === 'geaendert' || sp.zustand === 'unbekannt') && gewuenscht.has(schluessel));

/** Schritte beim Anlegen bzw. ergänzen. */
/**
 * Ort einer neuen Ansicht: am Ende ihrer Ebene (mit `oben` danach an den Anfang, `stelleNachOben`). Eine vorhandene
 * behält Eltern und Position – ein Update verschiebt nichts (#1518, Thomas 20.11.2026), auch wenn das Paket sie jetzt
 * woanders haben möchte. Elternsicht aus einem anderen Paket (#1517): fehlt sie hier (gelöscht), kommt die Ansicht nach
 * oben – mit Hinweis in der Vorschau, ohne Abbruch.
 */
function ortNeuerSicht(l: AnlegeLauf, s: PaketSicht, alle: Sicht[]): { elternId: string | null; position: number } {
  const fremd = fremdeElternId(s.eltern, l.installierte, alle);
  const elternId = fremd !== undefined ? fremd : s.eltern ? (l.sichtMap[s.eltern] ?? null) : null;
  if (s.eltern && fremd === undefined && !elternId)
    throw new Fachfehler(422, t('meldungen.pakete.ansicht-elternsicht-fehlt', { name: s.name, eltern: s.eltern }));
  return { elternId, position: Math.max(0, ...kinderVon(alle, elternId).map((x) => x.position)) + 10 };
}

export abstract class PaketAnlegenSchritte extends PaketErgaenzen {
  /**
   * Umbau (#1041): Alles läuft in einer Transaktion (legeMitUmbau). Was andere Verbindungen lesen (Läufer, Sprachen,
   * Arbeit im Hintergrund), erst nach dem Speichern anstoßen – sonst sähen sie den alten Stand.
   */
  protected spaeter(f: () => Promise<unknown>): Promise<unknown> {
    return this.d.kern.inEigenerTransaktion()
      ? (this.d.kern.danach(() => {
          void f();
        }),
        Promise.resolve())
      : f();
  }

  /** Stand der Typen beim Anlegen (#1122) auffrischen. */
  private async auffrischen(l: AnlegeLauf) {
    for (const x of await this.d.mappentypen.listeTypen()) l.stand.set(x.id, x);
  }

  /** 1. Neue Typen: Ziele zuerst; Verweise auf noch fehlende Typen dieses Pakets im zweiten Durchgang. */
  protected async legeNeueTypen(l: AnlegeLauf) {
    const { m, ids, angelegt, typMap, vorher, geaendert, kennungZurueck, lage } = l;
    const uebernimmt = (s: string) => lage.schritte.find((g) => g.plan.art === 'uebernehmen' && g.eigenerZiel === s);
    const rest = [...l.neueTypen];
    const nachtragen: PaketTyp[] = [];
    while (rest.length) {
      const i = rest.findIndex((t) => !typEingabe(l, t, true).unvollstaendig);
      const paketTyp = rest.splice(i < 0 ? 0 : i, 1)[0];
      const x = typEingabe(l, paketTyp, true);
      // Umbau (#1041): Den übernommenen Typ gibt es schon – er wird mit seiner Id zum Typ des Pakets.
      const ueber = uebernimmt(paketTyp.schluessel);
      try {
        if (ueber)
          await this.uebernimmTyp(ueber.alt.id, typKennung(m.id, paketTyp.schluessel), uebernahmeDaten(ueber, x.daten), m.id, {
            vorher,
            geaendert,
            kennungZurueck,
          });
        else await this.d.mappentypen.legeTypAn(x.daten, m.id);
      } catch (f) {
        throw new Fachfehler(
          (f as Fachfehler).status ?? 422,
          t('meldungen.pakete.mappentyp', { name: x.daten.name, meldungen: meldungen(f) }),
        );
      }
      if (!ueber) angelegt.add(paketTyp.schluessel);
      typMap[paketTyp.schluessel] = ids.get(paketTyp.schluessel)!;
      await this.auffrischen(l);
      // Archivmodus aus dem Paket (#1051): im Protokoll wie beim Einschalten in der Werkbank.
      if (x.daten.archiv)
        protokoll.modul('werkbank').info('Archivmodus eingeschaltet', {
          typ: x.daten.name,
          paket: m.id,
          vorher: { an: false },
          nachher: {
            an: true,
            jahre: x.daten.archiv.jahre,
            stichtag: x.daten.archiv.stichtag ?? 'Anlagedatum',
            ...(x.daten.archiv.leererStichtag ? { leererStichtag: 'läuft noch nicht ab' } : {}),
          },
        });
      if (x.unvollstaendig) nachtragen.push(paketTyp);
    }
    // Optionale Ziele (#1036) vor dem zweiten Durchgang (#1122): Verweisfelder anderer Pakete zeigen jetzt auch auf die
    // neuen Typen – erst dann gehen Quellen über diese Felder (Fahrzeug ← Rechnung „Betrifft“).
    await this.ergaenzeOptionaleZiele(l.a.paket, typMap, geaendert);
    await this.auffrischen(l);
    // Tabellen (#1030) zuletzt: Ihre Quelle braucht das Verweisfeld des anderen Typs, das vielleicht erst hier dazukommt.
    nachtragen.sort((a, b) => Number(a.felder.some((f) => f.typ === 'tabelle')) - Number(b.felder.some((f) => f.typ === 'tabelle')));
    for (const paketTyp of nachtragen) {
      const ueber = uebernimmt(paketTyp.schluessel);
      try {
        await this.d.mappentypen.aendereTyp(
          ids.get(paketTyp.schluessel)!,
          ueber ? uebernahmeDaten(ueber, typEingabe(l, paketTyp, false).daten) : typEingabe(l, paketTyp, false).daten,
          m.id,
        );
      } catch (f) {
        throw new Fachfehler(422, t('meldungen.pakete.mappentyp', { name: paketTyp.name, meldungen: meldungen(f) }));
      }
    }
  }

  /** 2. Update: vorhandene Typen um neue Felder und Register ergänzen – sonst nichts ändern. */
  protected async ergaenzeTypen(l: AnlegeLauf) {
    for (const paketTyp of l.a.paket.typen) await this.ergaenzeTyp(l, paketTyp);
  }

  private async ergaenzeTyp(l: AnlegeLauf, roh: PaketTyp) {
    const { m, ids, vorher, geaendert, abschnittRegister } = l;
    const p = l.a.plan.typen.find((x) => x.schluessel === roh.schluessel)!;
    const { vorab, paketTyp } = vorhandenOhneFremde(l, roh, p);
    // Berechnete Felder (#1034): Das Update gilt auch für vorhandene Felder – neu berechnet oder nicht mehr.
    const berechnetNeu = vorab ? berechnetAenderung(paketTyp, vorab, m.id) : new Map<string, string | null>();
    if (!p.vorhanden || nichtsNeu(p, berechnetNeu, l.typWahl)) return;
    const aktuell = vorher.get(ids.get(paketTyp.schluessel)!)!;
    const neu = typEingabe(l, paketTyp, false).daten;
    // Erkennung (#336): Markierung des Pakets an vorhandene Felder, an denen der Administrator nichts eingestellt hat.
    const markiert = new Map(erkennungNeu(paketTyp, aktuell).map((f) => [f.key, f.erkennung]));
    // Zum Wiederfinden (#938) und die Angaben am Typ (#937) genauso: nur, wo noch nichts eingestellt ist.
    const wiederfinden = new Set(wiederfindenNeu(paketTyp, aktuell).map((f) => f.key));
    // Beim Auswählen übernehmen (#1037) genauso: nur an Verweisfeldern ohne eigene Paare.
    const vorbelegen = new Map(vorbelegenNeu(paketTyp, aktuell).map((f) => [f.key, f.vorbelegen] as const));
    // Gegenseite (#2654) genauso: nur, solange kein Feld eine nennt.
    const gegenseite = new Map(gegenseiteNeu(paketTyp, aktuell).map((f) => [f.key, f.gegenseite] as const));
    // Abweichungen (#2655) genauso; Typen und Vorgaben in ihren Bedingungen hat `neu` schon als Ids.
    const abweichungen = new Map(
      abweichungenNeu(paketTyp, aktuell).map((f) => [f.key, neu.felder.find((x) => x.key === f.key)?.abweichungen] as const),
    );
    // Formate und Datumsgrenzen (#535) genauso: nur an Feldern ohne eigene Einstellung.
    const vorgaben = new Map(formatNeu(paketTyp, aktuell).map((f) => [f.key, f.vorgaben]));
    // Beschriftungen (#728) genauso: ergänzt, was der Administrator noch nicht beschriftet hat.
    const besch = beschriftungenNeu(paketTyp, aktuell);
    // Ausblenden (#655): Was der Administrator ausgeblendet hat, bleibt so; was das Update neu bringt, ist sichtbar.
    const felder = [
      ...besch.typ.felder.map((f) => ({
        ...f,
        ...(markiert.has(f.key) ? { erkennung: markiert.get(f.key) } : {}),
        ...(wiederfinden.has(f.key) ? { wiederfinden: true } : {}),
        ...(vorbelegen.has(f.key) ? { vorbelegen: vorbelegen.get(f.key) } : {}),
        ...(gegenseite.has(f.key) ? { gegenseite: gegenseite.get(f.key) } : {}),
        ...(abweichungen.has(f.key) ? { abweichungen: abweichungen.get(f.key) } : {}),
        ...vorgaben.get(f.key),
        ...(berechnetNeu.has(f.key) ? { berechnetVon: berechnetNeu.get(f.key) } : {}),
      })),
      ...neu.felder.filter((f) => !aktuell.felder.some((g) => g.key === f.key)).map(({ ausgeblendet: _a, ...f }) => f),
    ];
    // Abschnitte (#890) nur an Feldregistern, die noch keine haben.
    const abschnitte = new Map(
      abschnitteNeu(paketTyp, aktuell, (r) => [...(r.felder ?? []), ...neueFelderAuf(paketTyp, aktuell, r)]).map(
        (r) => [r.key, r.abschnitte] as const,
      ),
    );
    if (abschnitte.size) abschnittRegister.set(aktuell.id, new Set(abschnitte.keys()));
    let register = besch.typ.register.map((r) => {
      const dazu = neueFelderAuf(paketTyp, aktuell, r);
      const mit = dazu.length ? { ...r, felder: [...(r.felder ?? []), ...dazu] } : r;
      return abschnitte.has(r.key)
        ? {
            ...mit,
            abschnitte: abschnitte
              .get(r.key)!
              .map((a) => (a.anzeigen ? { ...a, anzeigen: anzeige(l, a.anzeigen, paketTyp.felder) as Anzeigeregel } : a)),
          }
        : mit;
    });
    // Neue Register an ihrer Stelle (#1719), nicht mehr ans Ende.
    const dazu = neu.register
      .filter((r) => !register.some((g) => g.key === r.key))
      .map(({ ausgeblendet: _a, ...ohne }) => ohne as Register);
    register = fuegeRegisterEin(register as Register[], neu.register, dazu) as typeof register;
    // #1658: Änderungen an Vorhandenem je Teil (Prüfwert gegen den Paketstand) und entfallende Felder.
    const upd = wendeTypUpdateAn({
      plan: p,
      wahl: l.typWahl,
      neu,
      felder: felder as Array<Record<string, unknown> & { key: string }>,
      register: register as unknown as Parameters<typeof wendeTypUpdateAn>[0]['register'],
      genutzt: await genutzteOptionen(paketTyp, aktuell, () => this.d.mappen.listeMappen(aktuell.id), optionenSchreiben(p, l.typWahl)),
    });
    // Sortierung der Trefferliste (#2649): nur, solange die Verwaltung sie nicht geändert hat.
    const sortierung = sortierungNeu(paketTyp, aktuell, l.a.alt?.typStand?.[aktuell.id]);
    if (sortierung) upd.g.sortierung = true;
    geaendert.push(aktuell);
    // Rückweg (#1006): Die Fassung vor dem Update ist festgehalten – „Wiederherstellen“ holt ein entferntes Feld zurück.
    if (upd.g.entfernt.size) await this.d.fassungen.halte('typ', aktuell.id);
    try {
      await this.d.mappentypen.aendereTyp(
        aktuell.id,
        {
          ...aktuell,
          ...typAngabenNeu(paketTyp, { ...aktuell, felder: upd.felder as unknown as Feld[] }),
          felder: upd.felder,
          register: upd.register,
          beschriftungen: besch.typ.beschriftungen ?? null,
          ...(besch.typ.mehrzahl ? { mehrzahl: besch.typ.mehrzahl } : {}),
          ...(sortierung ? { trefferlisten: trefferlistenVon(aktuell).map((x) => (x.standard ? { ...x, sortierung } : x)) } : {}),
          ...upd.typ,
        },
        m.id,
      );
    } catch (f) {
      throw new Fachfehler(422, t('meldungen.pakete.mappentyp', { name: aktuell.name, meldungen: meldungen(f) }));
    }
    l.teileGeschrieben.set(aktuell.id, upd.g);
    // Werte entfernter Felder: nach dem Speichern im Hintergrund in die Notiz bzw. ins neue Feld (update-werte.ts).
    const mitWert = (p.entfaellt ?? []).filter((e) => upd.g.entfernt.has(e.key) && e.anzahl > 0);
    if (mitWert.length)
      l.werteAuftraege.push({
        paket: { id: m.id, name: m.name, version: m.version },
        typId: aktuell.id,
        typName: aktuell.name,
        felder: mitWert.map((e) => ({ ...aktuell.felder.find((f) => f.key === e.key)!, ...(e.nach ? { nach: e.nach.key } : {}) })),
        von: l.a.von.id,
      });
  }

  /** Übernahme (#883): Der frühere Ablageort gehört jetzt dem Paket und heißt wie dessen Typ (#1084: basis:ablageort). */
  protected async uebergibAblageort(l: AnlegeLauf) {
    const { m, ueb, vorher, kennungZurueck } = l;
    for (const [s, id] of Object.entries(ueb?.typen ?? {})) {
      const vorKennung = vorher.get(id)?.schluessel;
      if (vorKennung === typKennung(m.id, s)) continue;
      await this.d.kern.repo.setzeTypKennung(id, typKennung(m.id, s));
      if (vorKennung) kennungZurueck.set(id, vorKennung);
    }
  }

  /**
   * 3. Neue Sichten, Elternsichten zuerst, am Ende ihrer Ebene. Vorhandene (#1125): unverändert (Prüfwert) bzw. auf
   * Wunsch → durch die neue Fassung ersetzt; was der Administrator geändert hat, bleibt sonst.
   */
  protected async legeSichten(l: AnlegeLauf) {
    const { m, ersetzteSichten } = l;
    for (const s of nachEltern(l.a.paket.sichten)) await this.legeSicht(l, s);
    if (ersetzteSichten.length)
      log.info('Paket: Ansichten durch die neue Fassung ersetzt', {
        paket: m.id,
        version: m.version,
        ansichten: ersetzteSichten.map((x) => x.name),
      });
  }

  private async legeSicht(l: AnlegeLauf, s: PaketSicht) {
    const { sichtMap, ersetzenGewuenscht, installierte } = l;
    const sp = l.a.plan.sichten.find((x) => x.schluessel === s.schluessel)!;
    if (sp.ausgelassen) return;
    const ersetzen = ersetzt(sp, ersetzenGewuenscht, s.schluessel);
    if (sp.vorhanden && !ersetzen) return;
    const alle = await this.d.sichtenVerwaltung.listeSichten();
    const vorhanden = sp.vorhanden ? alle.find((x) => x.id === sichtMap[s.schluessel]) : undefined;
    if (sp.vorhanden && !vorhanden) return;
    const { elternId, position } = vorhanden
      ? { elternId: vorhanden.elternId ?? null, position: vorhanden.position }
      : ortNeuerSicht(l, s, alle);
    // „*“ (#725): Ansicht über alle Mappentypen – bleibt, wie es ist.
    const jetzt = await this.d.mappentypen.listeTypen();
    const daten = sichtAusPaket(s, {
      typId: (vw) => ziel(l, vw, false),
      fremd: (s.fremdeTypen ?? []).map((f) => fremderTyp(f.kennung, jetzt, installierte)?.id).filter((x): x is string => !!x),
      zieltypenIn: (b) => zieltypenIn(l, b),
      vorgabeId: (vw) => vorgabeId(l, vw),
      alleTypen: jetzt,
    });
    if (!daten.typen.length && (s.fremdeTypen ?? []).length) return;
    try {
      await this.schreibeSicht(l, s, sp, { alle, vorhanden, elternId, position, daten });
      if (!vorhanden && s.oben) await this.stelleNachOben(sichtMap[s.schluessel], elternId);
    } catch (f) {
      throw new Fachfehler(422, t('meldungen.pakete.ansicht', { name: sp.name, meldungen: meldungen(f) }));
    }
  }

  /**
   * `oben` (#1518): neue Ansicht an den Anfang ihrer Ebene, nach den festen Einträgen von Ablago („Neue Post“,
   * „Favoriten“). Die übrigen behalten ihre Reihenfolge untereinander.
   */
  private async stelleNachOben(id: string, elternId: string | null) {
    const fest = new Set([await this.d.systemsichten.neuePostSicht(), await this.d.systemsichten.favoritenSicht()]);
    const ebene = kinderVon(await this.d.sichtenVerwaltung.listeSichten(), elternId).filter((x) => x.id !== id);
    await this.d.sichtenVerwaltung.ordneSichten(elternId, [
      ...ebene.filter((x) => fest.has(x.id)).map((x) => x.id),
      id,
      ...ebene.filter((x) => !fest.has(x.id)).map((x) => x.id),
    ]);
  }

  /** Ansicht ersetzen bzw. neu anlegen; merkt sich, was zum Zurückrollen und für den Stand nötig ist. */
  private async schreibeSicht(
    l: AnlegeLauf,
    s: PaketSicht,
    sp: SichtPlan,
    x: { alle: Sicht[]; vorhanden: Sicht | undefined; elternId: string | null; position: number; daten: ReturnType<typeof sichtAusPaket> },
  ) {
    const { sichtMap, ersetzteSichten, neueSichten, sichtGeschrieben } = l;
    const { alle, vorhanden, elternId, position, daten } = x;
    if (vorhanden) {
      // Name des Pakets, außer er gibt es unter derselben Elternsicht schon; Rechte an der Ansicht (#148) bleiben.
      const name = kinderVon(alle, elternId).some(
        (y) => y.id !== vorhanden.id && y.name.trim().toLowerCase() === s.name.trim().toLowerCase(),
      )
        ? vorhanden.name
        : s.name;
      await this.d.sichtenVerwaltung.aendereSicht(vorhanden.id, {
        ...vorhanden,
        ...daten,
        name,
        elternId,
        position,
        beschriftungen: { ...vorhanden.beschriftungen, ...s.beschriftungen },
      });
      ersetzteSichten.push(vorhanden);
    } else {
      const neu = await this.d.sichtenVerwaltung.legeSichtAn({
        name: sp.name,
        ...daten,
        ...(s.beschriftungen ? { beschriftungen: s.beschriftungen } : {}),
        elternId,
        position,
      });
      neueSichten.push(neu.id);
      sichtMap[s.schluessel] = neu.id;
    }
    sichtGeschrieben.add(s.schluessel);
  }

  /**
   * 3b. Vorgaben (#1038): immer (keine Wahl wie bei Beispielen), ohne Ereignisse; Ersteller ist das Dienstkonto des
   * Pakets. Updates ergänzen; was der Administrator geändert oder gelöscht hat, bleibt so.
   */
  protected async legeVorgabenAn(l: AnlegeLauf) {
    const { m, a, vorgabenJetzt, vorgabenErg } = l;
    const { paket, alt, von } = a;
    if (paket.vorgaben?.length || paket.ergaenzungen?.length) {
      await legeVorgaben(
        this.d,
        {
          paketId: m.id,
          teil: {
            vorgaben: paket.vorgaben ?? [],
            ergaenzungen: paket.ergaenzungen ?? [],
            vorlagenDateien: paket.vorlagenDateien ?? new Map(),
          },
          lage: vorgabenJetzt,
          alt,
          sprache: await this.sprache(),
          von: await this.ersteller(m, !!paket.code, von),
          typId: (vw) => ziel(l, vw, false),
          vorgabeId: async (vw) => vorgabeId(l, vw) ?? (await this.vorgabeMappe(vw, m.id))?.id ?? null,
          geheim: passwortFelder([...(await this.d.mappentypen.listeTypen()), ...paket.typen]),
          maxText: `${VORLAGE_MAX / KB} KB`,
        },
        vorgabenErg,
      );
      if (vorgabenErg.ausgelassen.length)
        log.info('Paket: Vorlagen für Vorgaben, die es nicht gibt, ausgelassen', { paket: m.id, ziele: vorgabenErg.ausgelassen });
    }
  }

  /**
   * 3c. Umbau (#1041): Werte umziehen, Typen zusammenlegen, Rechte mitnehmen, Verweise umleiten – nach Typen und
   * Vorgaben (die `setzen` nennen kann). Frühere eigene Typen, die dabei aufgehen, fallen aus dem Eintrag.
   */
  protected async bauUm(l: AnlegeLauf) {
    const { m, lage, typMap, ids, a } = l;
    const { paket, von } = a;
    if (lage.schritte.length) {
      l.umbauErg = await fuehreUmbauAus(this.d, {
        lage,
        paket: { id: m.id, name: m.name, version: m.version },
        von,
        typId: (s) => typMap[s] ?? ids.get(s),
        vorgabeId: async (vw) => vorgabeId(l, vw) ?? (await this.vorgabeMappe(vw, m.id))?.id ?? null,
        paketRegister: (s) => paket.typen.find((x) => x.schluessel === s)?.register.map((r) => r.key),
      });
      const umbauErg = l.umbauErg;
      for (const s of umbauErg.eigeneWeg) if (!paket.typen.some((x) => x.schluessel === s)) delete typMap[s];
      // Automatisierungen liegen in einem eigenen Speicher: erst nach dem Speichern auf den Zieltyp umleiten.
      for (const u of umbauErg.umgeleitet)
        void this.spaeter(() =>
          Promise.resolve(this.d.typUmgebaut?.(u.alt, u.neu, u.felder)).catch((e: Error) =>
            log.error('Umbau: Automatisierungen nicht umgeleitet', { paket: m.id, typ: u.alt, fehler: e.message }),
          ),
        );
    }
  }
}
