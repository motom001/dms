/**
 * Reguläre Ausdrücke aus fremder Hand (Prüfmuster an Feldern, Erkennungsart `code`, #1315, #1723): Ein Muster wie
 * `\d*\d*\d*\d*` rechnet bei 1000 Zeichen praktisch endlos, und Node kann einen regulären Ausdruck nicht abbrechen – der
 * ganze Prozess stünde. Die Prüfung der Muster (`shared/src/muster.ts`) fängt verschachtelte Wiederholungen ab, nicht
 * aber mehrere hintereinander.
 *
 * Darum weicht V8 nach zu viel Zurückgehen auf seine lineare Auswertung aus. Die kann alles außer Rückverweisen und
 * Lookarounds – genau die lehnt die Prüfung der Muster ab. Für Ausdrücke, die normal rechnen, ändert sich nichts.
 *
 * Muss vor allem anderen geladen werden (erste Zeile in `index.ts`), damit es für jeden Prozess gilt.
 */
import { setFlagsFromString } from 'node:v8';

setFlagsFromString('--enable-experimental-regexp-engine-on-excessive-backtracks');
