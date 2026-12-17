/**
 * Abgleich „steht im Dokument“ beim Ausfüllen aus dem Dokument (#1717, shared/src/dokumentabgleich.ts): Für jedes
 * Auswahlfeld mit `abgleich` holt Ablago die verknüpfte Mappe – vorgeschlagen oder schon gesetzt – mit den Rechten der
 * Person und sucht die Werte ihrer Felder im Text. Erst nach einer Erkennung per Paket, damit die Werte nie an ein
 * KI-Paket gehen (#796). Nur „gefunden“ ist sicher; „nicht gefunden“ und „nicht geprüft“ schlägt Ablago unsicher vor.
 */
import type { Feld, Mappe, Mappentyp, Wert } from '../../../shared/src/model';
import type { Vorschlaege } from '../../../shared/src/erkennung';
import { abgleichVerweis, abgleichWerte, gleicheMitDokumentAb } from '../../../shared/src/dokumentabgleich';
import { ersteId } from '../../../shared/src/folgtaus';
import { istLeer } from '../../../shared/src/model';
import type { Zugriff } from '../kern';
import { t } from '../sprache/sprache';

type Quelle = (f: Feld, id: string, z?: Zugriff) => Promise<{ mappe: Mappe; typ: Mappentyp } | null>;

export async function dokumentabgleichVorschlaege(
  typ: Mappentyp,
  vorschlaege: Vorschlaege,
  ctx: { text: string; erlaubt: (f: Feld) => boolean; mappe?: Mappe; quelle: Quelle; z?: Zugriff },
): Promise<void> {
  for (const f of typ.felder) {
    const v = f.typ === 'auswahl' && f.abgleich && !vorschlaege[f.key] && ctx.erlaubt(f) ? abgleichVerweis(typ.felder, f) : undefined;
    const w = v ? abgleichWerte(f) : null;
    if (!v || !w || !ctx.text.trim()) continue;
    const id = ersteId(vorschlaege[v.key]?.wert ?? (ctx.mappe?.werte[v.key] as Wert | undefined));
    const q = id ? await ctx.quelle(v, id, ctx.z) : null;
    const werte = q
      ? f.abgleich!.felder.filter((k) => q.typ.felder.some((x) => x.key === k && x.typ !== 'passwort')).map((k) => q.mappe.werte[k])
      : [];
    const r = gleicheMitDokumentAb(ctx.text, werte.filter((x) => !istLeer(x)) as Wert[]);
    const titel = q?.mappe.titel || t('meldungen.dienst.ohne-titel');
    vorschlaege[f.key] =
      r.ergebnis === 'gefunden'
        ? { wert: w.gefunden, sicherheit: 'hoch', fundstelle: t('meldungen.erkennung.abgleich-gefunden', { wert: r.wert!, titel }) }
        : r.ergebnis === 'nichtGefunden'
          ? { wert: w.nichtGefunden, sicherheit: 'niedrig', fundstelle: t('meldungen.erkennung.abgleich-nicht-gefunden', { titel }) }
          : { wert: w.nichtGeprueft, sicherheit: 'niedrig', fundstelle: t('meldungen.erkennung.abgleich-nicht-geprueft') };
  }
}
