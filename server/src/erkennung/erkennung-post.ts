/** Erkennung (#1278 aus erkennung.ts): Vorschläge beim Zuordnen von Post (#336) und ihr gespeichertes Ergebnis. */
import { ErkennungAbgleich, fremderKopf } from './erkennung-abgleich';
import { type PostErkennung, ausstellerAus, MAX_ABSENDER, type Zielvorschlag, MAX_ZIELE, log } from './erkennung-hilfen';
import {
  angabenOhneBeiblaetter,
  findeMappen,
  eigenerAussteller,
  istAbsenderTyp,
  istBriefabsenderTyp,
  eindeutigerTreffer,
  type Treffer,
  type Briefabsender,
  gemerkterAbsender,
  beurteileBriefkopf,
  nachBriefkopf,
} from '../../../shared/src/erkennung';
import { t } from '../sprache/sprache';
import { DEMODATEN_LOESUNGEN } from '../../../shared/src/demodaten-release';
import { briefartAus, fruehereZiele } from './klassifizierung-wege';
import { WERBUNG_AB, werbungImText } from '../../../shared/src/klassifizierung';
import { werbungAusPaketen } from '../../../shared/src/regionspaket';

/** So viele Jahre vor der Ankunft der Post ist ein gespeichertes Datum auffällig (#2338) – wie bei Daten im Text (#2186). */
const AUFFAELLIG_JAHRE = 10;
const datumWeitZurueck = (datum: string | undefined, ankunft: string) =>
  !!datum && Number(ankunft.slice(0, 4)) - Number(datum.slice(0, 4)) >= AUFFAELLIG_JAHRE;

export abstract class ErkennungPost extends ErkennungAbgleich {
  /** Der beste Treffer als Absender für das Gedächtnis (#2013); sicher nur der einzige mit starkem Merkmal. */
  private briefabsender(alle: Treffer[]): Briefabsender | null {
    // Widerspricht der Briefkopf dem besten Treffer (#2472), merkt sich Ablago keinen Absender.
    if (alle[0]?.widerspruch) return null;
    const treffer = alle.filter((x) => !x.widerspruch);
    const best = eindeutigerTreffer(treffer) ?? treffer[0];
    return best ? { mappeId: best.mappeId, sicher: eindeutigerTreffer(treffer)?.mappeId === best.mappeId } : null;
  }

  /** Mappentyp, nach dem der Text aussieht (#2013) – ein Fehler hier kostet nur die Unterscheidung. */
  private async briefart(text: string): Promise<string | null> {
    if (!text.trim()) return null;
    const [ziele, gruppen] = await Promise.all([
      this.d.mappentypen.ausPostZiele(),
      this.d.suche.gleichbedeutendeWoerter().catch(() => [] as string[][]),
    ]);
    return briefartAus(text, ziele, gruppen);
  }

  /** Erkennung einer Post rechnen und speichern. */
  async fuerPost(postId: string): Promise<PostErkennung | null> {
    const repo = this.repo();
    const post = await repo.holeMappe(postId);
    if (!post) return null;
    const start = Date.now();
    const { text, dokumente } = await this.postText(post);
    // Eigene Organisation (#995) und Haushalt (#1043): nie Absender, auch nicht über „gefunden“ (auch wenn sie im
    // Anschriftfeld stehen). Stehen sie in der Absenderzeile, ist die Post wohl ausgehend – nur als Hinweis.
    const eigen = await this.eigeneLage();
    // Geburtstage angelegter Personen sind nie das Datum des Schreibens (#1890).
    // Beiblätter (#2188): Datum, Betrag und Nummern nicht aus AGB, Erläuterungen & Co. – nur, wenn der Rest nichts hat.
    const angaben = angabenOhneBeiblaetter(text, { keineDaten: eigen.geburtstage });
    const { typen, mappen } = await this.vergleich();
    const typVon = new Map(typen.map((t) => [t.id, t]));
    const treffer = findeMappen(text, typen, mappen).filter((x) => !eigen.ids.has(x.mappeId));
    const aus = eigenerAussteller(ausstellerAus(angaben), eigen.angaben);
    // Briefkopf (#2472): Teilen sich Firmen eines Konzerns IBAN und USt-Id, sagt er, von wem der Brief ist.
    const kopf = beurteileBriefkopf(aus ? null : fremderKopf(angaben.briefkopf, eigen), treffer, typen, mappen);
    const vonArt = (art: typeof istAbsenderTyp) => treffer.filter((x) => art(typVon.get(x.typId)!));
    const absender = nachBriefkopf(vonArt(istAbsenderTyp), kopf).slice(0, MAX_ABSENDER);
    const unstrittig = absender.filter((x) => !x.widerspruch);
    // Von wem der Brief ist (#2013): nie das eigene Konto, dessen IBAN auf der Rechnung mit Lastschrift steht.
    const briefabsender = this.briefabsender(nachBriefkopf(vonArt(istBriefabsenderTyp), kopf));
    const eindeutig = eindeutigerTreffer(unstrittig);
    const haupt = eindeutig ?? (unstrittig[0]?.stark ? unstrittig[0] : null);

    // Ziele: direkte Treffer (z. B. Vertrag über die Vertragsnummer), Mappen, die auf den Absender verweisen,
    // frühere Post dieses Absenders und der Absender selbst.
    const ziele = new Map<string, Zielvorschlag>();
    const dazu = (mappeId: string, typId: string, punkte: number, grund: string, direkt = false) => {
      if (mappeId === post.id) return;
      const z = ziele.get(mappeId) ?? { mappeId, typId, punkte: 0, gruende: [] };
      z.punkte += punkte;
      if (direkt) z.direkt = true;
      if (!z.gruende.includes(grund)) z.gruende.push(grund);
      ziele.set(mappeId, z);
    };
    for (const x of treffer)
      if (!istAbsenderTyp(typVon.get(x.typId)!)) dazu(x.mappeId, x.typId, x.punkte + 1, `gefunden: ${x.gruende.join(', ')}`, true);
    const alleTypen = new Map((await repo.listeTypen()).map((t) => [t.id, t]));
    if (haupt) {
      for (const r of (await repo.rueckverweise(haupt.mappeId)).slice(0, 200)) {
        const qt = alleTypen.get(r.quelleTypId);
        if (!qt || qt.system || istAbsenderTyp(qt)) continue;
        dazu(
          r.quelleId,
          r.quelleTypId,
          2,
          t('meldungen.erkennung.verweist-ueber-auf-den', { wert: qt.felder.find((f) => f.key === r.feldKey)?.label ?? r.feldKey }),
        );
      }
    }
    const fruehererAbsender = briefabsender?.mappeId ?? haupt?.mappeId;
    if (fruehererAbsender) {
      // Auch Post, die beim Übernehmen aufgelöst wurde (#2013).
      const zaehler = new Map<string, number>();
      for (const f of await fruehereZiele(repo, fruehererAbsender, 50, [post.id]))
        for (const z of f.ziele) zaehler.set(z, (zaehler.get(z) ?? 0) + 1);
      const ziel = await repo.holeMappen([...zaehler.keys()]);
      for (const m of ziel) {
        const n = zaehler.get(m.id)!;
        if (alleTypen.get(m.typId)?.system) continue;
        dazu(
          m.id,
          m.typId,
          2 + Math.min(n, 5),
          t('meldungen.erkennung.fruehere-post-dieses-absenders', { wert: n > 1 ? ` (${n}-mal)` : '' }),
        );
      }
    }
    if (haupt) {
      const at = alleTypen.get(haupt.typId);
      if (at?.register.some((r) => r.art === 'dokumente'))
        dazu(haupt.mappeId, haupt.typId, 1, t('meldungen.erkennung.der-absender-selbst'));
    }
    // Demo-Daten (#1918): Die Lösung aus dem Demo-Satz steht obenan – Lena übt das Zuordnen und bestätigt nur.
    const demo = ((await this.einst()?.lies(DEMODATEN_LOESUNGEN)) as Record<string, string> | null)?.[post.id];
    const demoZiel = demo ? (await repo.holeMappen([demo]))[0] : undefined;
    if (demoZiel) dazu(demoZiel.id, demoZiel.typId, 100, t('meldungen.erkennung.demodaten'), true);
    // Hinweise auf Werbung (#1694): dann nie automatisch zuordnen (sichereZuordnung).
    const werbung = werbungImText(werbungAusPaketen(await repo.listePakete()), text);
    const vorher = await repo.erkennungLies(post.id);
    const auto = (vorher?.ergebnis as PostErkennung | undefined)?.auto;
    const ergebnis: PostErkennung = {
      ...(auto ? { auto } : {}),
      zeit: new Date().toISOString(),
      dokumente,
      absender,
      eindeutig: eindeutig?.mappeId ?? null,
      briefabsender,
      briefart: await this.briefart(text),
      angaben: {
        datum: angaben.datum,
        betrag: angaben.betrag,
        nummern: angaben.nummern.filter((n) => !n.vomAbsender).slice(0, 10),
        ...(angaben.gutschrift ? { gutschrift: angaben.gutschrift } : {}),
      },
      // Eigene Post: kein „neuen Absender anlegen“ mit den eigenen Angaben.
      // Auch, wenn der Briefkopf dem besten Treffer widerspricht (#2472).
      briefkopf: (absender.length && !absender[0].widerspruch) || aus ? null : angaben.briefkopf,
      ziele: [...ziele.values()].sort((a, b) => b.punkte - a.punkte).slice(0, MAX_ZIELE),
      ...(aus ? { ausgehend: { mappeId: aus.mappeId, fundstelle: angaben.briefkopf?.fundstelle ?? '' } } : {}),
      ...(werbung >= WERBUNG_AB ? { werbung } : {}),
    };
    await repo.erkennungSchreibe(post.id, ergebnis, gemerkterAbsender(ergebnis));
    log.info('Erkennung für Post', {
      post: post.id,
      dokumente,
      absender: absender.length,
      eindeutig: !!eindeutig,
      ziele: ergebnis.ziele.length,
      ausgehend: !!aus,
      ms: Date.now() - start,
    });
    return ergebnis;
  }

  /**
   * Gespeichertes Ergebnis; fehlt es (ältere Post, E-Mail ohne Anhang), wird es jetzt einmal gerechnet. Liegt das Datum
   * weit vor der Ankunft der Post, liest Ablago es noch einmal aus dem Text (#2338): Das gespeicherte kann ein Geburtstag
   * sein, der erst später in einer Mappe stand.
   */
  async ergebnis(postId: string): Promise<PostErkennung | null> {
    const da = (await this.repo().erkennungLies(postId))?.ergebnis as PostErkennung | undefined;
    if (!da) return this.fuerPost(postId);
    const post = datumWeitZurueck(da.angaben?.datum?.wert, new Date().toISOString()) ? await this.repo().holeMappe(postId) : undefined;
    if (!post || !datumWeitZurueck(da.angaben.datum?.wert, post.erstellt)) return da;
    const { text } = await this.postText(post);
    const { datum } = angabenOhneBeiblaetter(text, { keineDaten: (await this.eigeneLage()).geburtstage });
    return { ...da, angaben: { ...da.angaben, datum } };
  }
}
