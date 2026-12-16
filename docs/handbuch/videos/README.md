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
| `hilfe.mjs` | Browser mit Aufnahme (1920 × 1080), Mauszeiger, Schrittbalken, langsames Scrollen |
| `aufnehmen.mjs` | Nimmt alle Videos nacheinander auf; jedes baut auf dem vorigen auf |
| `nachbearbeiten.py` | Kürzt Wartezeiten, macht MP4, Vorschaubild und eine bewegte GIF-Vorschau (für die README des Repos), rechnet die Zeiten der Schritte um |
| `seite/` | Übersichtsseite: `bau.py` baut sie aus `videos.json` und den Zeiten |

## Ein neues Video

1. In `videos.json` einen Eintrag mit neuer `id` anlegen. `seit` ist die Version, mit der die Funktion kommt (die
   nächste, wenn sie gerade entsteht). Die Schritte sind kurze Sätze, die oben im Balken stehen.
2. In `filme.mjs` eine Funktion mit derselben id, die nacheinander `h.schritt(1)`, `h.schritt(2)` … aufruft.
3. Im Pull Request (bereit zur Prüfung) nimmt der Workflow die Videos auf und legt sie als Artefakt „videos“ ab.
   Hochgeladen wird erst mit dem nächsten Release.

Lokal: Ablago mit leerer, angebundener Datenbank starten (`ABLAGO_DATABASE_URL`, `ABLAGO_EINGANG`), dann

```sh
ABLAGO_URL=http://localhost:3000 ABLAGO_EINGANG=… ABLAGO_POST=<Beispiel-PDF> node aufnehmen.mjs /tmp/videos
python3 nachbearbeiten.py /tmp/videos && python3 seite/bau.py /tmp/videos
```

Die Adresse eines Videos steht fest, bevor es aufgenommen ist: `https://cdn.ablago.app/#<id>` (englisch `/en/#<id>`).
So kann das Handbuch oder eine Release-Notiz gleich darauf verweisen. Die bewegte Vorschau liegt unter
`https://cdn.ablago.app/videos/<id>.gif`; die README des Repos zeigt die von `neue-post-ablegen`.

## Lizenz

Die Videos stehen unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de): Jede und jeder darf sie teilen und bearbeiten, auch kommerziell, mit Namensnennung „Ablago-Projekt“. Die Skripte hier stehen wie der übrige Code unter Apache-2.0.
