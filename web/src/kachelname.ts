/**
 * Name auf der Kachel bei „Wer bist du?“ (#2199): umgebrochen wird nur zwischen Wörtern. Ein Wort über 16 Zeichen und
 * ein Name über 30 Zeichen werden mit „…“ gekürzt; den vollen Namen zeigt dann der Tooltip.
 */
export function kachelName(name: string, wortMax = 16, gesamtMax = 30): string {
  const woerter = name.trim().split(/\s+/u);
  let aus = '';
  for (const w of woerter) {
    const wort = [...w].length > wortMax ? `${[...w].slice(0, wortMax - 1).join('')}…` : w;
    const weiter = aus ? `${aus} ${wort}` : wort;
    if ([...weiter].length > gesamtMax)
      return aus ? (aus.endsWith('…') ? aus : `${aus} …`) : `${[...wort].slice(0, gesamtMax - 1).join('')}…`;
    aus = weiter;
  }
  return aus;
}
