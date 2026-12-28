/**
 * Pakete nach dem Kennenlernen (#2656): was die Zusammenfassung über sie sagt, und „So einrichten“ im Hintergrund –
 * fehlende Pakete holen, danach die Mappen anlegen. Je Person merkt sich Ablago den Lauf und sein Ergebnis, bis sie es
 * gesehen hat; das Fenster darf dabei zugehen.
 */
import { randomUUID } from 'node:crypto';
import { darfStufe, codeAusDarf, rechnerVon, type InstalliertesPaket } from '../../../shared/src/pakete';
import { typName } from '../../../shared/src/beschriftung';
import { erlaubt, type PaketeGrenze } from '../../../shared/src/darf';
import {
  genannte,
  mitPaketen,
  paketeFuer,
  type KennenlernenLauf,
  type KennenlernenLaufErgebnis,
  type KennenlernenPakete,
  type PaketAuskunft,
} from '../../../shared/src/kennenlernen-pakete';
import type { Kennenlernen } from '../../../shared/src/kennenlernen';
import type { Folgen } from '../../../shared/src/kennenlernen-folgen';
import type { GemerktesPaket, KatalogTyp } from '../../../shared/src/postdiagnose';
import type { KennenlernenEingerichtet } from '../../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappentyp } from '../../../shared/src/model';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { liesFortschritt, machbar, starteLauf, type Fortschritt, type Handelnder, type Paketverwaltung } from '../pakete/verwaltung/index';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import type { Kurzzustand } from '../zwischenspeicher/kurzzustand';

const LAEUFE = 'kennenlernen_laeufe';

interface GemerkterLauf {
  lauf: string;
  paket: string;
  ergebnis?: KennenlernenLaufErgebnis;
  fehler?: string;
}

export interface KennenlernenPaketeOptionen {
  kennenlernen: {
    fragen(b: Benutzer, paket: string): Promise<Kennenlernen>;
    folgen(b: Benutzer, paket: string): Promise<{ folgen: Folgen; ohne: string[] }>;
    einrichten(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet>;
  };
  pakete: Pick<Paketverwaltung, 'ablaufPlan' | 'ablaufInstallieren' | 'mitSperre'>;
  installierte(): Promise<InstalliertesPaket[]>;
  typen(): Promise<Mappentyp[]>;
  /** Der zuletzt abgerufene offizielle Katalog, soweit gemerkt. */
  katalog: { katalogPakete(): Promise<{ pakete: GemerktesPaket[]; typen: KatalogTyp[] }> };
  grenze(): Promise<PaketeGrenze>;
  einstellungen(): Einstellungen;
  kurzzustand(): Kurzzustand;
}

export class KennenlernenPaketeDienst {
  constructor(private readonly o: KennenlernenPaketeOptionen) {}

  /** Alles über die Pakete, die in den Fragen vorkommen, aus dem gemerkten Katalog: Dafür geht nichts ins Internet. */
  async auskunft(b: Benutzer, paket: string): Promise<KennenlernenPakete> {
    const { pakete: ids, typen } = genannte(await this.o.kennenlernen.fragen(b, paket));
    const installiert = await this.o.installierte();
    const katalog = await this.o.katalog.katalogPakete();
    const grenze = await this.o.grenze();
    const pakete = new Map<string, PaketAuskunft>();
    const nimm = (id: string): void => {
      if (pakete.has(id)) return;
      const da = installiert.find((p) => p.id === id);
      const k = katalog.pakete.find((p) => p.id === id);
      if (!k) {
        pakete.set(id, { id, name: da?.name ?? id, netz: [], braucht: [], ...(da ? { da: true } : {}) });
        return;
      }
      const { darf, code, braucht = [], symbol, kuerzel, beschreibung, name } = k;
      const stufe = darfStufe(
        {
          id,
          herausgeber: darf?.herausgeber,
          geprueft: true,
          code: code && darf ? codeAusDarf(darf) : null,
          mitCode: !!code,
        },
        installiert,
      );
      pakete.set(id, {
        id,
        name,
        beschreibung,
        symbol,
        kuerzel,
        code,
        braucht,
        netz: darf ? [...darf.netz.map(rechnerVon), ...darf.adressen.map((a) => a.name)] : [],
        ...(da ? { da: true } : {}),
        ...(stufe && !erlaubt(grenze, stufe) ? { gesperrt: t(`werkbank.darf.grund.${stufe}`, { name }) } : {}),
      });
      braucht.forEach(nimm);
    };
    ids.forEach(nimm);
    const namen = new Map((await this.o.typen()).map((x) => [x.id, typName(x)]));
    const bekannt = typen.flatMap((typ) => {
      const [p, schluessel] = typ.split(':');
      const typId = installiert.find((x) => x.id === p)?.typen[schluessel];
      const name = namen.get(typId ?? '') ?? katalog.typen.find((x) => x.paket === p && x.schluessel === schluessel)?.name;
      return name ? [[typ, name] as const] : [];
    });
    return { darf: darfBereich(b, 'pakete'), grenze, pakete: [...pakete.values()], typen: Object.fromEntries(bekannt) };
  }

  /**
   * „So einrichten“: antwortet, sobald es läuft. `zugestimmt` nennt die Pakete, denen die Person den Weg ins Internet eigens
   * erlaubt hat; ohne das bleibt so ein Paket draußen.
   */
  async starte(b: Benutzer, von: Handelnder, paket: string, zugestimmt: readonly string[]): Promise<{ lauf: string }> {
    // Fehlt das Gespräch, soll es gar nicht erst anfangen.
    await this.o.kennenlernen.fragen(b, paket);
    const lauf = randomUUID();
    let gemerkt = () => {};
    const steht = new Promise<void>((r) => (gemerkt = r));
    const begonnen = await starteLauf(
      { kurz: this.o.kurzzustand(), mitSperre: this.o.pakete.mitSperre.bind(this.o.pakete), art: 'kennenlernen', lauf },
      async (fortschritt) => {
        await this.merke(b, { lauf, paket }).finally(gemerkt);
        try {
          const ergebnis = await this.richteEin(b, { von, paket, zugestimmt, fortschritt });
          await this.merke(b, { lauf, paket, ergebnis });
        } catch (f) {
          await this.merke(b, { lauf, paket, fehler: f instanceof Fachfehler ? f.message : t('pakete.lauf.abgebrochen') });
          throw f;
        }
        return null;
      },
    );
    await steht;
    return begonnen;
  }

  private async richteEin(
    b: Benutzer,
    o: { von: Handelnder; paket: string; zugestimmt: readonly string[]; fortschritt: Fortschritt },
  ): Promise<KennenlernenLaufErgebnis> {
    const { folgen, ohne } = await this.o.kennenlernen.folgen(b, o.paket);
    const da = new Set((await this.o.installierte()).map((p) => p.id));
    const plan = await machbar(this.o.pakete, {
      ids: paketeFuer(folgen, ohne),
      da,
      sperre: ({ id, vorschau }) => {
        if (vorschau.pruefung?.bestaetigen) return t('meldungen.entdecken.kennenlernen-ungeprueft');
        const ziele = vorschau.laeufer?.rechte.some((r) => r.ziele?.length);
        return ziele && !o.zugestimmt.includes(id) ? t('meldungen.entdecken.kennenlernen-internet') : undefined;
      },
    });
    const wissen = await this.o.katalog.katalogPakete();
    const nicht = plan.nicht.map((x) => ({ ...x, name: wissen.pakete.find((p) => p.id === x.id)?.name ?? x.id }));
    let installiert: KennenlernenLaufErgebnis['installiert'] = [];
    if (plan.pakete.length) {
      const ids = plan.pakete.map((p) => p.id);
      const e = await this.o.pakete.ablaufInstallieren(
        // Was ein Paket noch wissen will, fragt danach die Übersicht der Werkbank.
        { pakete: ids, rechteStand: plan.rechteStand ?? undefined, rechteMitGrenze: true, spaeter: ids, beispiele: [] },
        o.von,
        o.fortschritt,
      );
      ({ installiert } = e);
      nicht.push(...e.fehlgeschlagen.map(({ id, name, meldung }) => ({ id, name, grund: meldung })));
      nicht.push(...e.nichtInstalliert.map(({ id, name, grund }) => ({ id, name, grund })));
    }
    const eingerichtet = await this.o.kennenlernen.einrichten(b, o.paket);
    return { paket: o.paket, installiert, nicht, eingerichtet: mitGrund(mitPaketen(eingerichtet, wissen.pakete), nicht) };
  }

  /** Was gerade für die Person läuft oder fertig ist und auf sie wartet. */
  async lauf(b: Benutzer): Promise<KennenlernenLauf | null> {
    const x = (await this.laeufe())[b.id];
    if (!x) return null;
    const { paket, lauf, ergebnis, fehler } = x;
    if (ergebnis) return { paket, zustand: 'fertig', ergebnis };
    if (fehler) return { paket, zustand: 'abgebrochen', fehler };
    const fortschritt = await liesFortschritt(this.o.kurzzustand());
    if (fortschritt?.lauf === lauf) return { paket, zustand: 'laeuft', fortschritt };
    return { paket, zustand: 'abgebrochen', fehler: t('pakete.lauf.abgebrochen') };
  }

  async gesehen(b: Benutzer): Promise<void> {
    if ((await this.lauf(b))?.zustand !== 'laeuft') await this.merke(b, null);
  }

  private async laeufe(): Promise<Record<string, GemerkterLauf>> {
    return ((await this.o.einstellungen().lies(LAEUFE)) ?? {}) as Record<string, GemerkterLauf>;
  }

  private async merke(b: Benutzer, x: GemerkterLauf | null): Promise<void> {
    const { [b.id]: _alt, ...andere } = await this.laeufe();
    await this.o.einstellungen().schreibe(LAEUFE, x ? { ...andere, [b.id]: x } : andere);
  }
}

/** Warum eine Mappe fehlt: nicht „das Paket fehlt“, sondern weshalb es nicht kam. */
const mitGrund = (e: KennenlernenEingerichtet, nicht: KennenlernenLaufErgebnis['nicht']): KennenlernenEingerichtet => ({
  ...e,
  offen: e.offen.map((x) => ({ ...x, grund: nicht.find((n) => n.id === x.paket)?.grund ?? x.grund })),
});
