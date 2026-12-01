art: patch

## Behoben

- **XRechnung als `.xml` ohne Volltext** (#1746): Eine hochgeladene E-Rechnung als XML bekommt jetzt ihren lesbaren Auszug als Volltext. Die Suche findet sie, und „Wohin gehört das?“ sowie die Erkennung beim Zuordnen haben Text. Ein XML, das keine E-Rechnung ist, bleibt wie bisher ohne Volltext. Bereits vorhandene XRechnungen bekommen ihn über Werkbank → Wartungsoperationen → „Volltext neu erzeugen → Für Dokumente ohne Text“.
- **Prüfstand Erkennung** (#1746): installiert für E-Mails im Prüfsatz das Paket „Office und E-Mail“ und misst „Aus Dokument ausfüllen“ bei XRechnungen auch ohne Volltext.
