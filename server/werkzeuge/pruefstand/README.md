# Prüfstand Erkennung (#1679)

Misst, wie gut Ablago Post einordnet und ausfüllt – gegen einen **Prüfsatz mit richtiger Antwort** je Dokument. Jede
Änderung an Erkennung, Paketen oder Modellen zeigt so, ob sie besser oder schlechter wird.

Das Werkzeug enthält **keine Dokumente**. Der Satz „Lebensläufe“ liegt öffentlich in
[motom001/dms-grundlagen](https://github.com/motom001/dms-grundlagen) unter `demodaten/`; dort lässt ein Workflow den Prüfstand
wöchentlich laufen und legt die Berichte ab. Die Tests hier nutzen einen winzigen, erfundenen Mini-Satz
(`server/test/pruefstand-hilfen.ts`).

## Ablauf eines Laufs

1. Eine **frische Ablago** einrichten (Konto, Mandant) oder sich anmelden, Verwaltungsmodus.
2. **Pakete** installieren: die Pakete der Mappentypen des Satzes, dazu Texterkennung und `--zusatz` (z. B.
   `ki_aehnlich`), aus dem Katalog oder mit `--pakete-dateien` als `.zip` aus einem Ordner.
3. **Grundmappen** anlegen: alle Mappen aus `lebenslauf.yaml`, die kein Dokument als `mappe` oder `weitere_mappen` nennt
   (Organisationen, Haus, Personen …). Verweise (`{ beispiel }`) und Vorgaben (`{ vorgabe }`) wie bei den
   Beispiel-Mappen der Pakete. Lehnt Ablago einen Wert ab, fällt das Feld weg; das steht unter „Hinweise beim Aufbau“.
4. Je Dokument **in der Reihenfolge des Datums**: als Neue Post hochladen, auf den Text warten, dann messen:
   - „Wohin gehört das?“ (`POST /api/klassifizieren`): Mappentyp auf Platz 1, unter den ersten drei, Vorschlag über der
     Schwelle, „sicher“ (ab 0,75) bei falschem Typ, je Weg (Kern, Abgleich, Ähnlichkeit, KI-Assistent);
   - Erkennung beim Zuordnen (`GET /api/mappen/:id/erkennung`): Absender auf Platz 1, Zielmappe auf Platz 1 und unter
     den ersten drei. Der Prüfstand wartet, bis Ablago im Hintergrund vorgerechnet hat, und liest dann – wie die
     Oberfläche im Alltag (#1933). Früher startete er die Erkennung neu und rechnete so alles, auch die Aufrufe eines
     KI-Diensts, doppelt;
   - „Aus Dokument ausfüllen“ (`POST /api/typen/:id/vorschlaege`): je erwartetem Feld richtig, falsch oder fehlt.
5. Danach entstehen die Mappen, die dieses Dokument zuerst nennt. Im **Lernlauf** (`--lernen`) ordnet das Werkzeug die
   Post außerdem der richtigen Mappe zu – wie ein Mensch, der den Vorschlag korrigiert, und wie „Übernehmen“ in der
   Oberfläche: Die Post wird dabei aufgelöst (#2013). Der Bericht stellt dann im Abschnitt „Lernen gegen Messen“ den
   Lernlauf dem Lauf ohne Lernen gegenüber, auch beim zweiten Brief eines bekannten Absenders.

Dokumente ohne passenden Typ (#1694: Werbung, Newsletter, Kundenzeitschrift – im Satz `erwartung.mappe: keine`) zählen
eigens: „ohne passenden Typ: richtig nichts vorgeschlagen“, wenn kein Typ über der Schwelle liegt; ein „sicherer“ Typ
zählt dort als „sicher, aber falsch“. Hinweise auf Werbung bringt das Paket *Region Deutschland* mit (`pakete` in
`pruefstand.yaml`).

Gezählt wird nur Messbares: Absender nur, wenn es eine Mappe für ihn gibt; Zielmappe nur, wenn die Mappe vor dem
Dokument schon da war; Mappentyp nur, wenn der Typ installiert ist.

### Szenario „Ungleichgewicht“ (#1672)

`--auffuellen <n>` füllt vor dem Lauf einen häufigen Typ auf (Vorgabe `finanzen:kontoauszug`, sonst
`--auffuell-typ` oder `ungleichgewicht.typ` in `pruefstand.yaml`): `n` Abwandlungen der Dokumente dieses Typs aus dem
Satz – andere Daten, Beträge, Nummern und Buchungszeilen, gleicher Absender – gleich in Mappen ihres Typs, wie in einer
gewachsenen Ablage; Mappen, auf die sie verweisen (etwa das Konto), entstehen dafür schon vorher. Gemessen werden danach die seltenen Stücke und die Dokumente anderer Typen. Der Bericht zeigt je
Stufe Platz 1, Top 3, wie oft der aufgefüllte Typ fälschlich vorn steht und wie oft „sicher“ bei falschem Typ.

## Aufruf

```sh
# Ein Lauf gegen eine laufende, frische Ablago; Ergebnis als JSON
node server/werkzeuge/pruefstand/pruefstand.mjs lauf --satz ../dms-grundlagen/demodaten --url http://localhost:3000 \
  --email pruefstand@example.org --passwort … --geheim /data/geheim --aus messen.json [--lernen] [--zusatz ki_aehnlich]
node server/werkzeuge/pruefstand/pruefstand.mjs lauf … --auffuellen 200 --aus ungleichgewicht-200.json

# Bericht aus mehreren Läufen, Vergleich mit dem letzten Bericht im Ordner
node server/werkzeuge/pruefstand/pruefstand.mjs bericht --ordner berichte messen.json lernen.json ungleichgewicht-200.json
```

Weitere Schalter: `--code` (Einrichtungscode, sonst `ABLAGO_EINRICHTUNGSCODE` oder `--geheim`/`EINRICHTUNGSCODE`),
`--quelle` (anderer Katalog), `--ohne-texterkennung`, `--hoechstens <n>` und `--nur <id,id>` (zum Ausprobieren),
`--text-sekunden` (Wartezeit auf den Text je Dokument, Vorgabe 180), `--name`, `--image` (steht im Bericht), `--ki`
(KI-Assistent aus `KI_*`, siehe unten).

Das Werkzeug braucht nur Node und das Paket `yaml` (wie der Server). Außerhalb des Repositorys: den Ordner kopieren und
`npm install yaml` daneben.

### Mit KI-Assistent (`--ki`)

`--ki` installiert den KI-Assistenten und richtet ihn aus Umgebungsvariablen ein, wie ein Administrator in der Werkbank:
„Was Ablago darf“ auf Dienste im Netz, Anbieter, Adresse (bestätigt), Modell, Schlüssel, Antwortlänge, Kontext,
Zeitgrenze, eigene Hinweise, „Wohin gehört das?“ und „Aus Dokument ausfüllen“ an oder aus, Standard für alle Mappentypen
mit bestätigtem Datenabfluss, Preise und hartes Budget unter „KI-Kosten“. Danach „Verbindung testen“ – ein falscher
Schlüssel fällt vor dem ersten Brief auf. Variablen: `KI_ANBIETER`, `KI_DIENST`, `KI_MODELL`, `KI_SCHLUESSEL` (sonst
`ANTHROPIC_API_KEY`), `KI_ANTWORTLAENGE`, `KI_KONTEXT`, `KI_ZEITGRENZE`, `KI_KLASSIFIZIEREN`, `KI_HINWEIS_WOHIN`,
`KI_AUSFUELLEN`, `KI_HINWEIS_AUSFUELLEN`, `KI_WANN`, `KI_BUDGET`, `KI_PREIS_EIN`, `KI_PREIS_AUS`, `KI_KOSTENLOS`,
`KI_DIENST_ZEIGEN` (Erklärung in `nas/ki.env.beispiel`). Mit `--ki` nimmt der Prüfstand nur den Demo-Satz – den Ordner
`demodaten` in einem Klon von `motom001/dms-grundlagen` – und lehnt jeden anderen ab, bevor Ablago etwas sieht (#1698). Ist das Budget erreicht, bricht der Lauf ab. Ohne Preis läuft ein Dienst nur mit `KI_KOSTENLOS=ja`. `--ki` gilt nur für eine
Ablago, die der Lauf selbst eingerichtet hat; gegen eine bestehende nur mit `--ki-bestehend`, denn der Lauf ändert dort
„Was Ablago darf“. Ergebnis und Bericht nennen Modell, Einstellungen,
Aufrufe (auch je Dokument), Token, geschätzte Kosten und die Antworten, die die Prüfung des Kerns verworfen hat – nie den
Schlüssel; den Dienst nur als Hostname (eine IP aus dem eigenen Netz als „eigenes Netz“). Liegt ein Lauf ohne KI
derselben Version im Bericht (`messen` zu `ki-assistent`, `lernen` zu `lernen-ki-assistent`), stellt der Abschnitt „Mit
und ohne KI-Assistent“ beide über dieselben Dokumente gegenüber. Für den eigenen Rechner oder ein NAS liegt in `nas/`
alles für Docker Compose – ein Befehl, mit Claude oder Ollama (Anleitung `nas/README.md`).

## Der Satz

Aufbau wie `FORMAT.md` des Satzes: `gemeinsam/organisationen.yaml`, `<persona>/<lebenslauf>/lebenslauf.yaml` und
`NN-<name>.md` (YAML-Kopf = richtige Antwort), die Dateien unter `ausgabe/<persona>/<lebenslauf>/`. Die Zahl der
Dokumente steht nirgends fest. Freiwillig `pruefstand.yaml` im Satz:

```yaml
paketAlias: { rechnungen: rechnung_bestellung }   # Paket umbenannt
typAlias: { "haushalt:ausweis": "aemter:ausweis" } # Typ umgezogen
pakete: [ki_aehnlich]                              # zusätzlich installieren
ungleichgewicht: { typ: finanzen:kontoauszug }
```

## Bericht

JSON (alles, auch je Dokument) und Markdown: Kennzahlen je Lauf mit Zeit je Dokument (Mittel und 90 %), nach Seltenheit, Form und Absender (erstes Dokument
oder bekannt), je Weg, „Bei Ungleichgewicht“, „Felder je Feldart“ (#1693: richtig, falsch, fehlt und „sicher“, aber
falsch je Erkennungsart wie datum, betrag, nummer) und „Hinweise beim Aufbau“. Der Bericht nennt Commit und Zahl der Dokumente
des Satzes. Verglichen wird mit dem letzten Bericht im Ordner, je Lauf nur über die Dokument-Ids, die beide haben;
schlechtere Zahlen (mehr als 0,5 Prozentpunkte) stehen als Hinweis da, im Workflow auch als Warnung.
