/** Erkennung (#1278 aus erkennung.ts): Verweise und Absender vorschlagen, Abgleich der Dokumente. */
import { ErkennungPositionen } from './erkennung-positionen';
import { type Feld, type Mappe, type Mappentyp, zieleVon, type MappenBezug } from '../../../shared/src/model';
import {
  type Angaben,
  type EigeneAngaben,
  merkmalsfelder,
  findeMappen,
  eindeutigerTreffer,
  istAbsenderTyp,
  eigenerAussteller,
  vorschlaegeAus,
  type Abgleich,
  type TypFund,
  typAusText,
  type Briefkopf,
  AUSWAHL_EINTRAEGE_MAX,
  findeWort,
  istAuswahlliste,
  woerterVon,
  artVon,
  anschriftPasst,
  empfaengerAus,
  EIGENES_KONTO,
  personenFelder,
  standardPersonen,
  standardWahl,
} from '../../../shared/src/erkennung';
import type { Zugriff } from '../kern';
import { type EigeneLage, type TypVorschlaege, TEXT_MAX, type ErkennungAntwort, MAX_EIGENE } from './erkennung-hilfen';
import { t } from '../sprache/sprache';
import { Fachfehler } from '../grundlagen/fehler';
import { ohneErkennung } from '../../../shared/src/anlagen';
import { istXmlDatei } from './erechnung';
import { erechnungText } from '../../../shared/src/erechnung';

export abstract class ErkennungAbgleich extends ErkennungPositionen {
  /**
   * IBANs, die schon zu einer Mappe gehören (#1892) – außer zu Mappen des Typs `zielTyp` und zu eigenen Mappen
   * (Organisation, Haushalt): etwa die IBAN einer Organisation, über die der Aussteller erkannt wurde. Mit Systemrechten,
   * liefert nur IBANs zum Vergleich.
   */
  protected async fremdeIbans(zielTyp: string, eigen: EigeneLage): Promise<Set<string>> {
    const erg = new Set<string>();
    for (const typ of await this.repo().listeTypen()) {
      if (typ.system || typ.id === zielTyp) continue;
      const felder = typ.felder.filter((f) => (f.typ === 'text' || f.typ === 'langtext') && artVon(f) === 'iban');
      if (!felder.length) continue;
      const mappen = (await this.repo().listeMappen(typ.id, MAX_EIGENE)).filter((m) => !eigen.ids.has(m.id));
      for (const w of mappen.flatMap((m) => felder.flatMap((f) => [m.werte[f.key]].flat())))
        if (typeof w === 'string' && w.trim()) erg.add(w.replace(/\s/g, '').toUpperCase());
    }
    return erg;
  }

  /**
   * Verweisfeld auf eine Auswahlliste (#1689): der Eintrag, dessen Name oder Erkennungswort als ganzes Wort im Text steht –
   * nur lesbare Einträge, Sicherheit mittel. Passen zwei verschiedene Einträge, bleibt das Feld leer. Nie „neu anlegen“:
   * Was in einer Auswahlliste steht, legt der Administrator an, nicht ein Briefkopf.
   */
  private async auswahlFuer(
    ziele: Mappentyp[],
    text: string,
    z: Zugriff | undefined,
  ): Promise<{ mappe: Mappe; sicherheit: 'mittel'; fundstelle: string } | null> {
    const treffer: Array<{ mappe: Mappe; wort: string }> = [];
    for (const ziel of ziele) {
      const alle = await this.repo().listeMappen(ziel.id, AUSWAHL_EINTRAEGE_MAX);
      const lesbar = await this.d.rechtepruefung.lesbare(
        z,
        alle.map((m) => m.id),
      );
      for (const m of alle.filter((x) => lesbar.has(x.id))) {
        const wort = findeWort(text, woerterVon(ziel, m));
        if (wort) treffer.push({ mappe: m, wort });
      }
    }
    if (treffer.length !== 1) return null;
    return { mappe: treffer[0].mappe, sicherheit: 'mittel', fundstelle: `gefunden: ${treffer[0].wort}` };
  }

  /**
   * Standard (#1903, `erkennung.standard` an Verweisfeldern, etwa Konto an der Rechnung): Für Felder ohne Vorschlag, ohne
   * Wert und ohne Treffer im Abgleich die Mappe des Zieltyps mit gesetztem Ja/Nein-Feld – die des Empfängers (Person des
   * Haushalts im Anschriftfeld), sonst die des Haushalts (`standardWahl`). Nur lesbare Mappen, Sicherheit niedrig, `wenn`
   * muss passen.
   */
  protected async standardVorschlaege(typ: Mappentyp, v: StandardZiel, ctx: StandardLage): Promise<void> {
    let empfaenger: string | null | undefined;
    const offen = typ.felder.filter((x) => standardOffen(x, v, ctx));
    if (!offen.length) return;
    const typen = new Map((await this.repo().listeTypen()).map((x) => [x.id, x]));
    for (const f of offen) {
      const st = f.erkennung!.standard!;
      const ziel = typen.get(zieleVon(f)[0]);
      const sf = ziel?.felder.find((x) => x.key === st.feld && x.typ === 'janein');
      if (!ziel || !sf || (ctx.z && !ctx.z.typen.has(ziel.id))) continue;
      const alle = (await this.repo().listeMappen(ziel.id)).filter((m) => m.werte[st.feld] === true);
      const lesbar = await this.d.rechtepruefung.lesbare(
        ctx.z,
        alle.map((m) => m.id),
      );
      empfaenger ??= empfaengerAus(
        ctx.text,
        ctx.eigen.angaben.filter((e) => ctx.eigen.ids.has(e.mappeId)),
        ctx.a.briefkopf?.zeile ? ctx.a.briefkopf.fundstelle : undefined,
      );
      const felder = personenFelder(ziel, (id) => typen.get(id));
      const kandidaten = alle.filter((m) => lesbar.has(m.id)).map((mappe) => ({ mappe, personen: standardPersonen(mappe, felder) }));
      const w = standardWahl(kandidaten, empfaenger);
      if (!w) continue;
      const wahl = w.wahl;
      const person = w.person ? ctx.eigen.angaben.find((e) => e.mappeId === empfaenger)?.namen[0] : undefined;
      v.vorschlaege[f.key] = {
        wert: f.mehrfach ? [wahl.mappe.id] : wahl.mappe.id,
        sicherheit: 'niedrig',
        fundstelle: person
          ? t('meldungen.erkennung.standard-person', { feld: sf.label, person })
          : t('meldungen.erkennung.standard', { feld: sf.label }),
      };
      v.bezuege[wahl.mappe.id] = { titel: wahl.mappe.titel ?? '', typId: wahl.mappe.typId };
    }
  }

  /**
   * Absender über die Anschrift im Briefkopf (#1897): Mappen der Zieltypen mit derselben Anschrift oder Niederlassungen
   * (Mappen eines Typs, der auf einen Zieltyp verweist und eine Anschrift hat) mit ihr – dann deren Organisation. Nur bei
   * genau einem Ergebnis; nur lesbare Mappen.
   */
  private async anschriftFuer(
    ziele: Mappentyp[],
    mappen: Mappe[],
    b: Briefkopf,
    z: Zugriff | undefined,
  ): Promise<{ mappe: Mappe; niederlassung?: Mappe } | null> {
    if (!b.plz || !b.strasse) return null;
    const typVon = new Map(ziele.map((x) => [x.id, x]));
    const erg = new Map<string, { mappe: Mappe; niederlassung?: Mappe }>();
    for (const m of mappen) if (anschriftPasst(b, typVon.get(m.typId)!, m.werte)) erg.set(m.id, { mappe: m });
    const zielIds = new Set(ziele.map((x) => x.id));
    for (const typ of await this.repo().listeTypen()) {
      if (typ.system || zielIds.has(typ.id) || !typ.felder.some((f) => artVon(f) === 'plz')) continue;
      const verweis = typ.felder.find((f) => f.typ === 'referenz' && zieleVon(f).some((id) => zielIds.has(id)));
      if (!verweis) continue;
      const passend = (await this.repo().listeMappen(typ.id)).filter((m) => anschriftPasst(b, typ, m.werte)).slice(0, 5);
      const lesbar = await this.d.rechtepruefung.lesbare(
        z,
        passend.map((m) => m.id),
      );
      for (const n of passend.filter((m) => lesbar.has(m.id))) {
        const orgId = [n.werte[verweis.key]].flat().find((x) => typeof x === 'string');
        const org = mappen.find((m) => m.id === orgId);
        if (org && !erg.has(org.id)) erg.set(org.id, { mappe: org, niederlassung: n });
      }
    }
    return erg.size === 1 ? [...erg.values()][0] : null;
  }

  /**
   * Verweisfeld: Mappe eines Zieltyps, die im Text steht (markierte Felder, sonst der Titel); sonst „neu anlegen“ – das
   * nur bei genau einem Zieltyp (#1036: bei mehreren stünde nicht fest, welcher gemeint ist).
   *
   * „von“ und „an“ (#1043, Kennungen nach den Paket-Regeln): Eigene Organisationen und Personen des Haushalts sind nie
   * „von“. Steht eine von ihnen als Aussteller drin (`aussteller`), ist der Beleg wohl ausgehend: „von“ schlägt sie vor –
   * mit niedriger Sicherheit und Hinweis, nie still (Ergänzung Sicherheit) – und „an“ die Gegenseite.
   */
  protected async verweisFuer(
    f: Feld,
    text: string,
    a: Angaben,
    z: Zugriff | undefined,
    ctx: { eigen: EigeneLage; aussteller: EigeneAngaben | null },
  ): Promise<{
    mappe?: Mappe;
    sicherheit: 'hoch' | 'mittel' | 'niedrig';
    fundstelle: string;
    hinweis?: string;
    neu?: TypVorschlaege['neu'][string];
  } | null> {
    const ziele: Mappentyp[] = [];
    for (const id of zieleVon(f)) {
      const x = await this.repo().holeTyp(id);
      if (x && (!z || z.typen.has(x.id))) ziele.push(x);
    }
    if (!ziele.length) return null;
    // Auswahlliste (#1689, z. B. Vertragsart): Eintrag über Name oder Erkennungswort, nie „neu anlegen“.
    if (ziele.every(istAuswahlliste)) return this.auswahlFuer(ziele, text, z);
    const von = f.key === 'von';
    const an = f.key === 'an';
    const aus = ctx.aussteller;
    // „an“ eines eingehenden Belegs bleibt leer („leer heißt wir“) – sonst stünde hier der Absender.
    if (an && !aus) return null;
    if (von && aus) {
      // Ausgehend: die eigene Mappe – wenn das Feld auf ihren Typ zeigen darf und die Person sie lesen darf.
      const m =
        ziele.some((x) => x.id === aus.typId) && (await this.d.rechtepruefung.lesbare(z, [aus.mappeId])).has(aus.mappeId)
          ? await this.repo().holeMappe(aus.mappeId)
          : null;
      return m
        ? {
            mappe: m,
            sicherheit: 'niedrig',
            fundstelle: t('meldungen.erkennung.aussteller-eigen', { titel: m.titel ?? '' }),
            hinweis: t('meldungen.erkennung.ausgehend-hinweis'),
          }
        : null;
    }
    const vergleiche: Array<Pick<Mappentyp, 'id' | 'felder'>> = [];
    const mappen: Mappe[] = [];
    for (const ziel of ziele) {
      const alle = await this.repo().listeMappen(ziel.id);
      const lesbar = await this.d.rechtepruefung.lesbare(
        z,
        alle.map((m) => m.id),
      );
      // „von“ bzw. „an“ eines ausgehenden Belegs: nie eine eigene Mappe.
      mappen.push(...alle.filter((m) => lesbar.has(m.id) && !((von || (an && aus)) && ctx.eigen.ids.has(m.id))));
      // Ohne Felder zum Wiederfinden (#938) zählt der Titel als Name.
      vergleiche.push(
        merkmalsfelder(ziel).length > 0
          ? ziel
          : {
              id: ziel.id,
              felder: [
                {
                  key: '_titel',
                  label: t('meldungen.erkennung.name'),
                  typ: 'text' as const,
                  erkennung: { art: 'name' as const },
                  wiederfinden: true,
                },
              ],
            },
      );
    }
    const markiertIn = new Set(ziele.filter((x) => merkmalsfelder(x).length > 0).map((x) => x.id));
    // Gekürzte IBAN (#1731, „DE12 #### … ##34 56“): zählt, wenn genau eine Mappe passt – dann mit Sicherheit mittel.
    const treffer = findeMappen(
      text,
      vergleiche,
      mappen.map((m) => ({ id: m.id, typId: m.typId, werte: markiertIn.has(m.typId) ? m.werte : { _titel: m.titel ?? '' } })),
      { teilweise: true },
    );
    const best = eindeutigerTreffer(treffer) ?? (treffer.length === 1 ? treffer[0] : null);
    // Absender über die Anschrift (#1897): entscheidet, wenn sonst nichts sicher ist – auch über eine Niederlassung.
    const adr = von && a.briefkopf && !best?.stark ? await this.anschriftFuer(ziele, mappen, a.briefkopf, z) : null;
    if (adr)
      return {
        mappe: adr.mappe,
        sicherheit: a.briefkopf?.zeile || best?.mappeId === adr.mappe.id ? 'hoch' : 'mittel',
        fundstelle: adr.niederlassung
          ? t('meldungen.erkennung.anschrift-niederlassung', { fundstelle: a.briefkopf!.fundstelle, titel: adr.niederlassung.titel ?? '' })
          : t('meldungen.erkennung.anschrift-absender', { fundstelle: a.briefkopf!.fundstelle }),
      };
    if (best)
      return {
        mappe: mappen.find((m) => m.id === best.mappeId),
        sicherheit: best.stark ? 'hoch' : 'mittel',
        fundstelle: `gefunden: ${best.gruende.join(', ')}`,
        ...(an ? { hinweis: t('meldungen.erkennung.ausgehend-an') } : {}),
      };
    if (ziele.length !== 1 || an) return null;
    const [ziel] = ziele;
    const markiert = markiertIn.has(ziel.id);
    if (!istAbsenderTyp(ziel) && markiert) return null;
    const firma = a.briefkopf?.name ?? a.person?.organisation;
    if (!firma) return null;
    // Der Briefkopf ist der eigene (ausgehend): nicht als neue Organisation vorschlagen.
    if (von && eigenerAussteller({ name: firma, fundstelle: '' }, ctx.eigen.angaben)) return null;
    if (
      z &&
      !(
        await this.d.rechtepruefung.rechteAn(
          z,
          { id: '', typId: ziel.id, werte: {}, titel: '', erstellt: '', geaendert: '' } as Mappe,
          true,
        )
      ).C
    )
      return null;
    const werte = Object.fromEntries(
      Object.entries(
        vorschlaegeAus(
          ziel,
          text,
          {
            ...a,
            person: null,
            briefkopf: { ...(a.briefkopf ?? { fundstelle: a.person?.fundstelle ?? '' }), name: firma },
          },
          { kennungen: false },
        ),
      )
        .filter(([k, v]) => typeof v.wert === 'string' && ziel.felder.some((x) => x.key === k && x.typ !== 'referenz'))
        .map(([k, v]) => [k, v.wert as string]),
    );
    if (!(await this.ibanUndKonto(ziel, werte, a, ctx.eigen))) return null;
    if (!Object.keys(werte).length) {
      const n = ziel.felder.find((x) => x.typ === 'text');
      if (n) werte[n.key] = firma;
    }
    return {
      sicherheit: 'mittel',
      fundstelle: a.briefkopf?.fundstelle ?? a.person?.fundstelle ?? '',
      neu: { typId: ziel.id, werte, fundstelle: a.briefkopf?.fundstelle ?? a.person?.fundstelle ?? firma },
    };
  }

  /**
   * IBAN (#1892): Eine IBAN gehört entweder dem Leser („von Ihrem Konto“, „Ihre IBAN“) oder der Gegenseite – fast immer
   * dem Aussteller („auf unser Konto“). Ein neues Konto (IBAN, aber kein Name) nur mit einer IBAN des Lesers, die noch zu
   * keiner anderen Mappe gehört; eine neue Organisation oder Person nie mit der IBAN des Lesers. Nimmt aus `werte`, was
   * nicht passt; false: nichts vorschlagen.
   *
   * Ein Konto ist nur, was eine IBAN oder Kontonummer hat (#2364): Das Datum des Briefs sagt nichts darüber, wann es
   * eröffnet wurde, und der Absender ist nicht sein Name.
   */
  private async ibanUndKonto(ziel: Mappentyp, werte: Record<string, string>, a: Angaben, eigen: EigeneLage): Promise<boolean> {
    const ibanFelder = ziel.felder.filter((x) => artVon(x) === 'iban');
    if (!ibanFelder.length) return true;
    const konto = !ziel.felder.some((x) => ['name', 'vorname', 'nachname'].includes(artVon(x) ?? ''));
    const gefunden = ibanFelder.filter((x) => x.key in werte);
    const fremd = konto && gefunden.length ? await this.fremdeIbans(ziel.id, eigen) : new Set<string>();
    const norm = (x: string) => x.replace(/\s/g, '').toUpperCase();
    for (const x of gefunden) {
      const iban = norm(werte[x.key]);
      const fund = a.ibans.find((y) => norm(y.wert) === iban);
      const desLesers = !!fund && EIGENES_KONTO.test(fund.fundstelle);
      if (konto ? !desLesers || fremd.has(iban) : desLesers) delete werte[x.key];
    }
    if (!konto) return !gefunden.length || Object.keys(werte).length > 0;
    for (const x of ziel.felder) if (x.typ === 'datum') delete werte[x.key];
    const kennungen = new Set([...ibanFelder, ...merkmalsfelder(ziel).map((x) => x.feld)].map((x) => x.key));
    return Object.keys(werte).some((k) => kennungen.has(k));
  }

  /**
   * „Dokument übernehmen“ (#934): Abgleich für Dokumente (höchstens 10, Lesen nötig) – Belege, Vorschläge für die
   * Verweisfelder von `typ` und die Warnung vor Doppelten (siehe `abgleich`). Ohne `typ` dazu `typ`: der Mappentyp für
   * „Wohin gehört das?“, dessen Name im Text steht – nur aus `ausPostZiele` (Haken und Recht zum Anlegen). Dokumente
   * ohne Volltext stehen in `ohneText`; das ist kein Fehler, die Seite zeigt dann eben keine Belege.
   */
  async abgleichDokumente(
    eingabe: unknown,
    z?: Zugriff,
  ): Promise<Abgleich & { bezuege: Record<string, MappenBezug>; ohneText: string[]; typ?: TypFund | null }> {
    const e = (eingabe ?? {}) as { dokumente?: unknown; typ?: unknown };
    const ids = [...new Set((Array.isArray(e.dokumente) ? e.dokumente : []).filter((x): x is string => typeof x === 'string'))].slice(
      0,
      10,
    );
    const typ = typeof e.typ === 'string' && e.typ ? e.typ : undefined;
    const teile: string[] = [];
    const ohneText: string[] = [];
    for (const id of ids) {
      const d = await this.repo().holeDokument(id);
      if (!d) throw new Fachfehler(404, t('meldungen.erkennung.dieses-dokument-gibt-es'));
      await this.d.rechtepruefung.pruefeRecht(z, d.mappeId, 'R');
      // Anlagen (#998) und Original-E-Mail (#999): Abgleich nur mit Hauptdokumenten.
      if (ohneErkennung(d)) continue;
      const text = await this.repo().volltext(id);
      // E-Rechnung als XML (#1043): ohne Volltext zählt ihr lesbarer Auszug.
      const er =
        !text?.trim() && istXmlDatei(d.name, d.mime)
          ? await this.erechnungAus(() => this.d.kern.liesGanz(d.sha256), d.name, d.mime, d.groesse)
          : null;
      if (text?.trim()) teile.push(text);
      else if (er) teile.push(erechnungText(er));
      else ohneText.push(id);
    }
    const text = teile.join('\n\n').slice(0, TEXT_MAX);
    const erg = await this.abgleich(text, typ, z);
    if (typ) return { ...erg, ohneText };
    return { ...erg, ohneText, typ: text.trim() ? typAusText(text, await this.d.mappentypen.ausPostZiele(z)) : null };
  }

  /** Anlagen (#998) und Original-E-Mail (#999) weglassen: Erkennung, Fundstellen und KI arbeiten nur mit Hauptdokumenten. */
  protected async ohneAnlagen(ids: string[]): Promise<string[]> {
    const erg: string[] = [];
    for (const id of ids) {
      const d = await this.repo().holeDokument(id);
      if (d && !ohneErkennung(d)) erg.push(id);
    }
    return erg;
  }

  /** „Neue Organisation anlegen“: der erste Absender-Typ mit Namensfeld, den der Benutzer sieht und anlegen darf. */
  protected async neuerAbsender(b: Briefkopf, z?: Zugriff): Promise<ErkennungAntwort['neuerAbsender']> {
    if (!b.name) return null;
    const typen = (await this.repo().listeTypen()).filter((t) => istAbsenderTyp(t) && (!z || z.typen.has(t.id)));
    // Organisation vor Person: kein Vorname/Nachname; ein Typ mit Kennung „…organisation“ zuerst.
    const kandidaten = typen
      .filter((t) => !t.felder.some((f) => /vorname|nachname/.test(f.key)))
      .sort((a, c) => Number(/organisation/.test(c.schluessel ?? '')) - Number(/organisation/.test(a.schluessel ?? '')));
    for (const t of kandidaten) {
      if (
        z &&
        !(
          await this.d.rechtepruefung.rechteAn(z, { id: '', typId: t.id, werte: {}, titel: '', erstellt: '', geaendert: '' } as Mappe, true)
        ).C
      )
        continue;
      const leer = {
        emails: [],
        internet: [],
        ibans: [],
        ustids: [],
        telefon: [],
        mobil: [],
        fax: [],
        datum: null,
        betrag: null,
        nummern: [],
        person: null,
        briefkopf: b,
      };
      const werte = Object.fromEntries(
        Object.entries(vorschlaegeAus(t, '', leer))
          .filter(([, v]) => typeof v.wert === 'string')
          .map(([k, v]) => [k, v.wert as string]),
      );
      if (Object.keys(werte).length) return { typId: t.id, werte, fundstelle: b.fundstelle };
    }
    return null;
  }
}

/** Vorschläge und Bezüge, in die der Standard (#1903) kommt. */
interface StandardZiel {
  vorschlaege: Record<string, { wert: unknown; sicherheit: 'hoch' | 'mittel' | 'niedrig'; fundstelle: string }>;
  bezuege: Record<string, MappenBezug>;
}
/** Was der Standard (#1903) über die Lage wissen muss. */
interface StandardLage {
  text: string;
  a: Angaben;
  eigen: EigeneLage;
  abgleich: Abgleich | null;
  erlaubt: (f: Feld) => boolean;
  mappe?: Mappe;
  z?: Zugriff;
}

const leerWert = (x: unknown) => x == null || x === '' || (Array.isArray(x) && !x.length);

/** Feld mit `standard`, das noch nichts hat (kein Vorschlag, kein Wert, kein Abgleich) und dessen `wenn` passt. */
function standardOffen(f: Feld, v: StandardZiel, ctx: StandardLage): boolean {
  const st = f.typ === 'referenz' && zieleVon(f).length === 1 ? f.erkennung?.standard : undefined;
  if (!st || v.vorschlaege[f.key] || !leerWert(ctx.mappe?.werte[f.key])) return false;
  if (ctx.abgleich?.verweise[f.key]?.length || !ctx.erlaubt(f)) return false;
  return !st.wenn || (v.vorschlaege[st.wenn.feld]?.wert ?? ctx.mappe?.werte[st.wenn.feld]) === st.wenn.wert;
}
