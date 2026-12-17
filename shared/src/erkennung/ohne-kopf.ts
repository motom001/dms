/**
 * Text ohne Kopf (#1712): Der Volltext eines Briefs ohne das, was in jedem Brief steht – die eigene Anschrift (Namen der
 * Personen des Haushalts und der eigenen Organisation mit dem Anschriftfeld darunter), die Absenderzeile, Briefkopf und
 * Fußzeile des Absenders (Name mit Rechtsform, Anschrift, Telefon, E-Mail, Internet, Bankverbindung, Register,
 * Geschäftsführung). Für Pakete mit Vektoren: Ähnlich sollen Briefe über ihren Inhalt sein, nicht weil sie an dieselbe
 * Person gehen oder vom selben Absender kommen.
 *
 * Gesucht wird nur im Kopf und im Fuß jeder Seite (Seiten getrennt durch Seitenvorschub), der Inhalt dazwischen bleibt
 * unberührt. Bleibt fast nichts übrig, kommt der Text unverändert zurück. Reine Funktion, ohne Netz.
 */
import { wertMuster } from './abgleich';

/** So viele nicht leere Zeilen oben bzw. unten auf jeder Seite gelten als Kopf bzw. Fuß. */
export const KOPF_ZEILEN = 15;
export const FUSS_ZEILEN = 8;
/** Bleibt weniger als dieser Anteil der Zeichen übrig, zählt der ganze Text (lieber zu viel als nichts). */
const REST_MIN = 0.2;

/** Kontakt-, Bank- und Registerangaben – im Kopf oder Fuß Teil des Briefpapiers. */
const KONTAKT =
  /(?:^|[\s(])(?:Tel(?:efon)?\.?|Fon|Fax|Telefax|Mobil|E-?Mail|Internet|Web|IBAN|BIC|SWIFT|Bankverbindung|USt-?Id(?:Nr)?\.?|USt\.?-?IdNr\.?|Steuer-?Nr\.?|Steuernummer|Finanzamt|Amtsgericht|Registergericht|HRB|HRA|Handelsregister|Geschäftsführ(?:er|erin|ung)|Vorstand|Aufsichtsrat|Sitz(?:[ \t]+der[ \t]+Gesellschaft)?|Gläubiger-?ID|Hotline|Servicezeiten|Öffnungszeiten)\b|@|www\.|https?:\/\//iu;
/** Postleitzahl mit Ort. */
const PLZ_ORT = /(?:^|[\s,·|])(?:D-)?\d{5}[ \t]+\p{Lu}[\p{L}.-]*/u;
/** Straße mit Hausnummer, allein auf der Zeile. */
const STRASSE = /^[\p{L}][\p{L} .'-]{2,40}[ \t]+\d{1,4}[ \t]?[a-zA-Z]?(?:[ \t]*[-/][ \t]*\d{1,4}[a-zA-Z]?)?$/u;
/** Name mit Rechtsform, kurz – die Firmenzeile des Briefkopfs. */
const FIRMA =
  /\b(?:GmbH|mbH|AG|KG|KGaA|OHG|GbR|UG|SE|e\.[ \t]?V\.|e\.[ \t]?K\.|eG|Co\.|Ltd\.?|Inc\.?|S\.A\.|B\.V\.)(?:[ \t]*&[ \t]*Co\.?[ \t]*(?:KG|OHG)?)?\s*$/u;
/** Absenderzeile: mehrere Teile mit „·“, „|“ oder „–“ getrennt, darunter eine Postleitzahl. */
const ABSENDERZEILE = /^.{3,}(?:[ \t][·|•–][ \t].*){2,}$/u;

/** Eigene Mappen, deren Namen herausfallen (Personen des Haushalts, eigene Organisation). */
export interface EigeneNamen {
  namen: readonly string[];
}

function istBriefpapier(zeile: string): boolean {
  const z = zeile.trim();
  if (!z) return false;
  if (KONTAKT.test(z)) return true;
  if (ABSENDERZEILE.test(z) && PLZ_ORT.test(z)) return true;
  if (z.length <= 60 && FIRMA.test(z)) return true;
  // Anschrift des Absenders („Antennenweg 1, 56782 Feldhausen“), ohne Datum – „Feldhausen, 06.05.2025“ bleibt.
  return z.length <= 80 && PLZ_ORT.test(z) && !/\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}/.test(z);
}

/** Markiert Kopf und Fuß einer Seite: Briefpapier, eigene Namen mit dem Anschriftfeld darunter. */
function markiere(zeilen: string[], eigene: RegExp[], briefpapier: boolean): Set<number> {
  const voll = zeilen.map((z, i) => ({ z, i })).filter((x) => x.z.trim());
  const zone = new Set([...voll.slice(0, KOPF_ZEILEN), ...voll.slice(-FUSS_ZEILEN)].map((x) => x.i));
  const weg = new Set<number>();
  for (const i of zone) {
    const z = zeilen[i];
    if (eigene.some((r) => r.test(z))) {
      weg.add(i);
      // Das Anschriftfeld darunter: Straße, Postleitzahl und Ort (höchstens drei Zeilen).
      for (let j = i + 1, n = 0; j < zeilen.length && n < 3; j++) {
        const y = zeilen[j].trim();
        if (!y) continue;
        n++;
        if (!(STRASSE.test(y) || PLZ_ORT.test(y) || /^(?:Postfach|c\/o)\b/i.test(y))) break;
        weg.add(j);
        // Postleitzahl und Ort schließen das Anschriftfeld ab.
        if (PLZ_ORT.test(y)) break;
      }
    } else if (briefpapier && istBriefpapier(z)) weg.add(i);
  }
  // Straße direkt über einer herausgenommenen Postleitzahl gehört dazu.
  for (const i of [...weg]) {
    const vor = [...voll].reverse().find((x) => x.i < i);
    if (vor && zone.has(vor.i) && STRASSE.test(vor.z.trim()) && PLZ_ORT.test(zeilen[i])) weg.add(vor.i);
  }
  return weg;
}

/** Der Text ohne eigene Anschrift, Absenderzeile, Briefkopf und Fußzeile – siehe oben. */
export function textOhneKopf(text: string, eigen: readonly EigeneNamen[] = [], o: { briefpapier?: boolean } = {}): string {
  if (!text.trim()) return text;
  const eigene = eigen
    .flatMap((e) => e.namen)
    .filter((n) => n.trim().length >= 4)
    .map((n) => wertMuster(n, 'name'))
    .filter((r): r is RegExp => !!r);
  const seiten = text.split('\f').map((seite) => {
    const zeilen = seite.split(/\r?\n/);
    const weg = markiere(zeilen, eigene, o.briefpapier !== false);
    return zeilen
      .filter((_, i) => !weg.has(i))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  });
  const erg = seiten.join('\f').trim();
  return erg.replace(/\s/g, '').length >= REST_MIN * text.replace(/\s/g, '').length ? erg : text;
}
