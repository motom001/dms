/**
 * Ergänzungen dort anbieten, wo sie fehlen (#2403): Der Abruf beim KBA am Fahrzeug, das Lesen von Codes beim Ausfüllen,
 * Bildformate und Office an Dokumenten ohne Vorschau oder Volltext. Verglichen wird mit dem zuletzt abgerufenen
 * offiziellen Katalog (`FehlendePakete.merkeKatalog`); eine Verbindung baut Ablago dafür nicht auf.
 *
 * Nichts angeboten wird über der Grenze aus „Welche Pakete darf Ablago nutzen?“, bei „Nichts von sich aus“, wenn der
 * Hinweis auf fehlende Pakete abgeschaltet ist, für entfernte Pakete und nach „Nicht mehr anbieten“ (für alle).
 * Bei „Alles erledigen“ holt Ablago sie selbst (`bedarfspakete.ts`); hier bleibt dann nur, was eine Person braucht.
 */
import { erlaubt, type PaketeGrenze } from '../../../../shared/src/darf';
import { kernTyp } from '../../../../shared/src/dateiumwandlung';
import {
  codeAusDarf,
  darfStufe,
  hatSchnittstelle,
  rechnerVon,
  type InstalliertesPaket,
  type KatalogHelfer,
  type PaketAngebot,
} from '../../../../shared/src/pakete';
import type { Einstellungen } from '../../einstellungen/einstellungen';
import { Fachfehler } from '../../grundlagen/fehler';
import { t } from '../../sprache/sprache';
import { darfStand, entferntePakete } from '../index';
import { log } from './optionen';

/** Einstellung: Pakete, die niemand mehr angeboten bekommt (Id und Name). */
const WEG_EINSTELLUNG = 'paketangebote_weg';

export interface AngeboteUmfeld {
  einstellungen(): Einstellungen | undefined;
  installiert(): Promise<InstalliertesPaket[]>;
  /** Ist der Hinweis auf fehlende Pakete an (nicht abgeschaltet, nicht „Nichts von sich aus“)? */
  an(): Promise<boolean>;
  /** Pakete, die laut gemerktem Katalog an einer Stelle helfen. */
  helfer(): Promise<KatalogHelfer[]>;
}

/** Liegt das Paket in der Grenze aus „Welche Pakete darf Ablago nutzen?“? Eingebaute Helfer immer. */
function passtInGrenze(h: KatalogHelfer, grenze: PaketeGrenze, installiert: InstalliertesPaket[]): boolean {
  const code = h.darf ? codeAusDarf(h.darf) : undefined;
  const stufe = darfStufe({ id: h.id, herausgeber: h.darf?.herausgeber, geprueft: true, code, mitCode: h.code }, installiert);
  return !stufe || erlaubt(grenze, stufe);
}

/** Dateitypen aus dem Katalog, um die sich noch kein installiertes Paket kümmert. */
function offeneTypen(typen: string[] | undefined, installiert: InstalliertesPaket[]): string[] {
  const versorgt = new Set(installiert.flatMap((p) => [...(p.laeufer?.volltext ?? []), ...(p.laeufer?.umwandeln ?? [])]));
  return (typen ?? []).filter((m) => !kernTyp(m) && !versorgt.has(m));
}

/** Mappentypen dieser Installation, an denen das Paket hilft. */
const eigeneTypen = (h: KatalogHelfer, installiert: InstalliertesPaket[]) =>
  (h.bedarf?.mappentypen ?? []).flatMap((b) => {
    const [paket, schluessel] = b.typ.split(':');
    const typId = installiert.find((p) => p.id === paket)?.typen[schluessel];
    return typId ? [{ typId, aktion: b.name, felder: b.felder }] : [];
  });

/** Wo das Paket hier hilft; leer, wenn nirgends (mehr). */
function stellen(h: KatalogHelfer, installiert: InstalliertesPaket[]): PaketAngebot[] {
  const typen = eigeneTypen(h, installiert);
  const volltext = offeneTypen(h.bedarf?.volltext, installiert);
  const umwandeln = offeneTypen(h.bedarf?.umwandeln, installiert);
  const codes = !!h.darf?.schnittstellen.includes('dms:codes') && !installiert.some((p) => hatSchnittstelle(p.laeufer, 'dms:codes'));
  const wo = {
    ...(typen.length ? { typen } : {}),
    ...(codes ? { codes: true as const } : {}),
    ...(volltext.length ? { volltext } : {}),
    ...(umwandeln.length ? { umwandeln } : {}),
  };
  if (!Object.keys(wo).length) return [];
  return [{ paket: h.id, name: h.name, netz: [...new Set((h.darf?.netz ?? []).map(rechnerVon))], ...wo }];
}

export class Paketangebote {
  constructor(private u: AngeboteUmfeld) {}

  async liste(): Promise<PaketAngebot[]> {
    if (!(await this.u.an())) return [];
    const [helfer, installiert, darf, entfernt, weg] = await Promise.all([
      this.u.helfer(),
      this.u.installiert(),
      darfStand(this.u.einstellungen()),
      entferntePakete(this.u.einstellungen()),
      this.nichtMehr(),
    ]);
    const ohne = new Set([...installiert.map((p) => p.id), ...entfernt, ...weg.map((x) => x.id)]);
    return helfer.filter((h) => !ohne.has(h.id) && passtInGrenze(h, darf.pakete, installiert)).flatMap((h) => stellen(h, installiert));
  }

  /** Pakete, die nicht mehr angeboten werden. */
  async nichtMehr(): Promise<Array<{ id: string; name: string }>> {
    const v = await this.u.einstellungen()?.lies(WEG_EINSTELLUNG);
    return Array.isArray(v) ? (v as Array<{ id: string; name: string }>) : [];
  }

  /** „Nicht mehr anbieten“ bzw. „Wieder anbieten“, für die ganze Installation. */
  async setzeNichtMehr(paket: unknown, weg: boolean, von: string): Promise<Array<{ id: string; name: string }>> {
    const h = (await this.u.helfer()).find((x) => x.id === paket);
    const bisher = await this.nichtMehr();
    if (weg && !h) throw new Fachfehler(422, t('meldungen.erkennung.paket-unbekannt'));
    const neu = [...bisher.filter((x) => x.id !== paket), ...(weg && h ? [{ id: h.id, name: h.name }] : [])];
    await this.u.einstellungen()?.schreibe(WEG_EINSTELLUNG, neu.length ? neu : null);
    log.info(weg ? 'Paket wird nicht mehr angeboten' : 'Paket wird wieder angeboten', { paket: String(paket).slice(0, 80), von });
    return neu;
  }
}
