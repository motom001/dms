art: patch

## Behoben

- **Systemzustand lädt sofort** (#2178): Bei einer großen Ablage auf einer langsamen Festplatte zeigte Werkbank → Systemzustand oft eine halbe Minute nur „Lade …“, weil bei jedem Aufruf alle Vorschaubilder nachgezählt wurden. Jetzt steht die Seite gleich; nur der Abschnitt „Ordner“ wartet kurz auf die Messung, und die Zahl der Vorschaubilder wird einige Minuten gemerkt.
