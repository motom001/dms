# Videos zu den Funktionen

Kurze Videos (eine halbe Minute bis ein paar Minuten) zu den Funktionen von Ablago, unter
[cdn.ablago.app](https://cdn.ablago.app) mit einer Übersicht auf Deutsch und Englisch (#2028). Sie liegen auf eigenem
Webspace in Deutschland: kein YouTube, keine Cookies, keine Statistik.

## Wie sie entstehen

Wie die Handbücher hängen sie an der Release-Kette: Nach jedem Release (dienstags) nimmt der Workflow
[Videos](../../../.github/workflows/videos.yml) alle Videos auf einem frischen Ablago mit erfundenen Daten neu auf,
kürzt Wartezeiten heraus, baut die Übersicht und lädt alles per FTPS hoch. Im Git liegen nur Skripte und Texte, keine
Videodateien.

| Datei | Inhalt |
|---|---|
| `videos.json` | Je Video: Titel, kurzer und langer Text, Bereich, Stichwörter, Schritte, seit welcher Version es die Funktion gibt, Link ins Handbuch – Deutsch und Englisch |
| `filme.mjs` | Was im Browser passiert, je Video eine Funktion |
| `kennenlernen.mjs` | Die beiden Videos zum Kennenlernen, je in einem eigenen, frischen Ablago |
| `hilfe.mjs` | Browser mit Aufnahme (1920 × 1080), Mauszeiger, Schrittbalken, langsames Scrollen |
| `aufnehmen.mjs` | Nimmt alle Videos nacheinander auf; jedes baut auf dem vorigen auf |
| `nachbearbeiten.py` | Kürzt Wartezeiten, macht MP4, Vorschaubild und eine bewegte GIF-Vorschau (für die README des Repos), rechnet die Zeiten der Schritte um, schneidet die Loops für die Startseite |
| `seite/` | Übersichtsseite: `bau.py` baut sie aus `videos.json` und den Zeiten |
| `seite/rahmen/` | Gemeinsamer Kopf und Fuß aller Ablago-Seiten, geschrieben von motom001/dms-website (`werkzeuge/rahmen.py --bereich videos`); bitte nur dort ändern |

## Familie Muster

Die Videos spielen bei der erfundenen Familie Muster: Lena richtet Ablago ein und ist angemeldet, wenn ein Video
beginnt. „Personen einladen“ legt Tom und Jonas an (alle mit demselben Passwort, nur für die Aufnahme). Ab dann
wechselt ein Video die Person mit `wechsle(h, 'Tom')`: Abmelden, Kachel wählen, Passwort – so, wie es jemand am
gemeinsamen Rechner tut. Nach dem Video meldet `aufnehmen.mjs` Lena wieder an.

## Kennenlernen

„Kennenlernen zu Hause“ und „Kennenlernen im Betrieb“ (#2530) spielen nicht im Ablago der Familie Muster, denn das
Gespräch beginnt beim ersten Besuch. In `videos.json` steht dafür `ablage`; `aufnehmen.mjs` richtet das Ablago hinter
`ABLAGO_URL_ZUHAUSE` bzw. `ABLAGO_URL_BETRIEB` davor ohne Aufnahme ein. Was Lena Becker und Sabine Brandt erzählen, steht so
in ihren Lebensläufen in [dms-grundlagen](https://github.com/motom001/dms-grundlagen) (`lena-l10-fahrrad`,
`brandt-t3-formatkreissaege`); am Ende kommt eine Rechnung von dort herein, und Ablago erkennt die Mappe aus dem Gespräch.
Ohne die beiden Adressen entfallen diese Videos.

## Ein neues Video

1. In `videos.json` einen Eintrag mit neuer `id` anlegen. `seit` ist die Version, mit der die Funktion kommt (die
   nächste, wenn sie gerade entsteht). Die Schritte sind kurze Sätze, die oben im Balken stehen.
2. In `filme.mjs` eine Funktion mit derselben id, die nacheinander `h.schritt(1)`, `h.schritt(2)` … aufruft.
3. Braucht das Video Vorarbeit, die man nicht sehen muss (eine Aufgabe von Tom, ein angenommenes Passwort), steht sie in
   `vorher[id]` bzw. `nachher[id]` in `filme.mjs`. Sie läuft über die API mit `w.api(name, methode, pfad, daten)`.
4. Im Pull Request (bereit zur Prüfung) nimmt der Workflow die Videos auf und legt sie als Artefakt „videos“ ab.
   Hochgeladen wird erst mit dem nächsten Release.

Das Auto in den Videos (Rechnungen, Versicherung, HU-Berichte und das Schreiben in „Neue Post“) kommt aus den
Demo-Daten: Satz `markus-m3-auto` aus [dms-grundlagen](https://github.com/motom001/dms-grundlagen/releases/latest). Er
wird nach „Ein Paket installieren“ geladen, denn Pakete bringen keine Beispiel-Mappen mit. Die Titel der Mappen stehen
oben in `filme.mjs`.

Lokal: Ablago mit leerer, angebundener Datenbank starten (`ABLAGO_DATABASE_URL`, `ABLAGO_EINGANG`), dann

```sh
curl -fsSLO https://github.com/motom001/dms-grundlagen/releases/latest/download/markus-m3-auto.zip
unzip -q markus-m3-auto.zip -d /tmp/demodaten
ABLAGO_URL=http://localhost:3000 ABLAGO_EINGANG=… ABLAGO_DEMODATEN=/tmp/demodaten node aufnehmen.mjs /tmp/videos
python3 nachbearbeiten.py /tmp/videos && python3 seite/bau.py /tmp/videos
```

Ein einzelnes Video lässt sich nach einem ersten Lauf noch einmal aufnehmen: `ABLAGO_AB=<id>` beginnt dort,
`ABLAGO_BIS=<id>` hört danach auf. Dafür muss Ablago im Stand vor diesem Video sein (z. B. Datenbank und Datenordner
vorher sichern und zurückspielen).

Die Adresse eines Videos steht fest, bevor es aufgenommen ist: `https://cdn.ablago.app/#<id>` (englisch `/en/#<id>`).
So kann das Handbuch oder eine Release-Notiz gleich darauf verweisen. Die bewegte Vorschau liegt unter
`https://cdn.ablago.app/videos/<id>.gif`; die README des Repos zeigt die von `neue-post-ablegen`.

## Loops für die Startseite

[ablago.app](https://ablago.app) zeigt neben den Bildschirmfotos kurze, stumme Loops (#1914). Sie werden nicht eigens
aufgenommen, sondern aus den fertigen Videos geschnitten: Steht bei einem Video in `videos.json` ein `loop`, etwa
`"loop": [3, 5]`, werden diese Schritte zu einem Ausschnitt ohne Schrittbalken, höchstens 8 Sekunden lang (längere
laufen schneller) und höchstens 1 MB groß. Er liegt unter `https://cdn.ablago.app/loops/<id>.webm`, das Standbild
daneben als `<id>.jpg`, englisch unter `/en/loops/`. Englische Loops gibt es nur für Videos, die auch auf Englisch
aufgenommen werden (`ENGLISCH` in `aufnehmen.mjs`). Wer die Schritte eines solchen Videos ändert, prüft auch `loop`.

## Lizenz

Die Videos stehen unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de): Jede und jeder darf sie teilen und bearbeiten, auch kommerziell, mit Namensnennung „Ablago-Projekt“. Die Skripte hier stehen wie der übrige Code unter Apache-2.0.
