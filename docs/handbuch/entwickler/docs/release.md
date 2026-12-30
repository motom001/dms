# Release

Ein Release entsteht, sobald auf `main` eine Versionsnummer steht, für die es noch kein Tag gibt. Die Nummer vergibt seit #952 nicht der Pull Request, sondern der Workflow *Version vergeben* – seit 01.12.2026 einmal pro Woche.

**Takt in drei Stufen** (Entscheidung Thomas 01.12.2026):

| Stufe | Wann | Für wen |
|---|---|---|
| Image `:main` | bei jedem Merge auf `main` | zum Testen, nicht für den Alltag |
| Wochen-Release, Image `:latest` | dienstags 03:00 Uhr Berlin (`cron: '0 2 * * 2'` in version.yml), aus allem, was seit dem letzten Release auf `main` liegt; nur wenn ein Schnipsel mit `art: patch`/`minor` dazugekommen ist | wer das Neueste will |
| `:stabil` | wenn das Release sich 7 Tage bewährt hat und der Maintainer es freigibt, ohne Antwort nach weiteren 7 Tagen ([Freigabe](#freigabe-stabil), #2569) | Standard in allen Vorlagen |

Sofort, ohne auf Dienstag zu warten: **Notfall-Knopf** Actions → *Version vergeben* → *Run workflow* (bündelt alles, was gerade auf `main` liegt), oder automatisch beim Merge eines Pull Requests mit dem Label `sofort-stabil` (Release gleich danach, `:stabil` wandert mit). Den Takt ändert allein der cron-Eintrag in `version.yml`; täglich wäre `'0 2 * * *'`.

Den Stand von `main` testen: `docker pull ghcr.io/motom001/dms:main` (bzw. `dms-komplett:main`), in der eigenen Compose-Datei `image: ghcr.io/motom001/dms:main`. Die Version im Systemzustand lautet dann `<letzte Nummer>+<Kurz-Hash>`. Zurück geht es nur auf dieselbe oder eine neuere Version (Migrationen), also auf das nächste Release oder `:latest`, nicht auf ein älteres `:stabil`.

1. **Pull Request** mit einem **Notizschnipsel** `docs/releases/neu/<name>.md` statt einer Versionsnummer (Aufbau unten, [Versionsnummer beim Merge](#versionsnummer-beim-merge)). Die CI prüft im Job `rauchtests` (Teil von `pruefen`): Wer das Programm ändert (`server/`, `web/`, `shared/` ohne Tests, `Dockerfile`, `docker/`), bringt genau einen Schnipsel mit.
2. Dienstags früh (bzw. per Notfall-Knopf oder `sofort-stabil`) vergibt **version.yml** (*Version vergeben*) die nächste Nummer: höchste `art` der gesammelten Schnipsel, drei `package.json` und `package-lock.json` (#1272), Schnipsel zusammengefasst nach `docs/releases/v<version>.md`, Schnipsel gelöscht. Das steht als eigener Commit „Version X.Y.Z“ auf `main`, mit `Pull-Request: #…` im Text.
3. Auf diesen Commit hin baut **image.yml** (*Prüfen und Image bauen*) **zwei Images** nativ für amd64 und arm64 und pusht sie: `ghcr.io/motom001/dms:<version>` und `ghcr.io/motom001/dms-komplett:<version>`.
4. Danach ruft image.yml **release.yml** auf. Der Workflow legt das Tag `v<version>` (mit dem Token der App *Ablago Version*, siehe Schreibrecht) und das GitHub-Release an. Den Text übernimmt er aus `docs/releases/v<version>.md`; fehlt die Datei, nimmt er die Commit-Überschriften seit dem vorigen Tag. Erst danach setzt der Job `latest` in image.yml das Image-Tag **`:latest`** von `dms` und `dms-komplett` auf die neue Version (#1398, siehe [Image-Tags](#image-tags)).
5. **handbuch.yml** baut alle vier Handbücher und veröffentlicht sie über GitHub Actions (`actions/upload-pages-artifact`, `actions/deploy-pages`) unter `https://help.ablago.app/<handbuch>/aktuell/`. Ältere Fassungen gibt es online nicht mehr: Jede Installation bringt ihr Handbuch unter `/hilfe/` mit, und aus jedem Tag lässt es sich neu bauen. Die 404-Seite (`docs/handbuch/start/404.html`, #841) leitet alte Adressen (`v0.xx/…`, `entwicklung/…`) auf dieselbe Seite unter `aktuell` um; sonst zeigt sie im Ablago-Stil eine Suche über alle Handbücher (`start/suche.mjs`, dieselbe wie auf der Startseite, ohne fremde Bibliothek; der Test `shared/test/handbuchstart.test.ts` hält sie gleich mit der Suche im Assistenten) und den Knopf *Kaputten Link melden* (Vorlage `.github/ISSUE_TEMPLATE/kaputter-link.yml`, Feld-Ids nie umbenennen). Die Herkunft (`herkunft_genau`) füllt sie nur vor, wenn der Link von `help.ablago.app`, `ablago.app` oder `catalog.ablago.app` kam (#1306) – die Liste `HERKUENFTE` steht an einer Stelle in der Seite, verglichen wird der genaue Rechnername über https; jede andere Herkunft, auch die eigene Installation, bleibt draußen. Die Auswahl *Wo hast du den Link gefunden?* belegt GitHub über die Adresse nicht vor, sie bleibt leer. `offline.py` legt sie angepasst unter `/hilfe/404.html` ab, Ablago liefert sie für unbekannte Hilfe-Adressen aus. Im Browser prüft sie `docs/handbuch/screenshots/start-pruefen.mjs`. Die englische Fassung jedes Handbuchs (#730) liegt unter `…/<handbuch>/aktuell/en/`; die kurze Adresse `/emergency` führt auf die englische Notfallseite. Die Seite *Neu in dieser Version* entsteht aus den Release-Notizen. Die eigene Adresse steht in den Pages-Einstellungen (Quelle „GitHub Actions“); einen Zweig `gh-pages` gibt es nicht mehr.
6. `:stabil` wandert **nicht** mit jedem Release (#907). Das Release entsteht mit `--latest=false`; täglich (04:23 UTC, auch von Hand unter Actions; bis 01.12.2026 nur dienstags) wählt **stabil.yml** (*:stabil befördern*) das neueste Release, das mindestens 7 Tage alt ist (#2569), gegen das kein Issue mit `bug` und `schwere: hoch` oder `schwere: kritisch` spricht (Ablago-Version im Issue gleich oder älter; ohne Version gilt die neueste Version, die beim Melden schon veröffentlicht war), über dem bisherigen „Latest“ liegt und alle Regeln erfüllt (#714): Nummer X.Y.Z (keine Vorabversion), Release-Notizen vorhanden, kein Label `nicht-stabil` am Pull Request (sonst das nächstältere; nie zurück; zeigt `:stabil` schon darauf, passiert nichts). Dieses Release schlägt der Lauf dem Maintainer vor ([Freigabe von :stabil](#freigabe-stabil)). Ist es freigegeben, werden geprüft: beide Images für amd64 und arm64 mit Herkunftsnachweis (`gh attestation verify`) und der Update-Test vom bisherigen `:stabil` grün (`.github/werkzeuge/update-test.sh`: alter Stand einrichten, Dokument ablegen, sichern → neuer Stand mit denselben Ordnern → Daten da, Probe-Wiederherstellung gelingt). Dann zeigen `dms:stabil` und `dms-komplett:stabil` auf die neue Version, das Release wird „Latest“ (danach richtet sich der Hinweis „neue Version“ in Ablago) und bekommt den Abschnitt *Seit der letzten stabilen Version* mit Links auf alle Versionen seit dem bisherigen `:stabil`. Weil sich das Schild „Latest“ nicht umbenennen lässt, heißt das Release „Ablago vX.Y.Z (stabil)“ und beginnt mit dem Satz „Stabile Version – empfohlen für den Alltag. …“; die zuvor stabile Version verliert beides wieder (`.github/werkzeuge/stabil-titel.sh`, #1656). Pre-releases gibt es bewusst nicht. Mit dem Label `sofort-stabil` am Pull Request ruft image.yml denselben Workflow gleich nach dem Release für genau diese Version auf (ohne Wartezeit und ohne Blick auf offene Fehler). Die Regeln stehen in `.github/werkzeuge/stabil-pruefen.sh`, `stabil-auswahl.sh` und `stabil-freigabe.mjs` und werden in jedem Pull Request getestet; den Update-Test vom letzten stabilen Stand auf den Stand des Pull Requests macht `image-probe` ebenfalls.
7. **[motom001/dms-appstore](https://github.com/motom001/dms-appstore)** übernimmt die neue Version am nächsten Morgen, mit Images per Digest, für Umbrel, ZimaOS und CasaOS. Von Hand geht es sofort über den Workflow *Store aktualisieren*.

## Versionsnummer beim Merge

Seit #952 kollidieren Pull Requests nicht mehr an der Versionsnummer: Jeder bringt nur einen Schnipsel mit. Die Schnipsel sammeln sich auf `main`, die Nummer entsteht im Wochenlauf.

```markdown
art: minor

## Neu

- **Mappen zusammenführen** (#123): …

## Behoben

- **Suche** (#124): …
```

- **Erste Zeile** `art: minor` (neue Funktion), `art: patch` (Korrektur) oder `art: keine` (kein Release, etwa reine Tests oder CI). Darunter die Release-Notizen, gegliedert nach Abschnitten in dieser Reihenfolge: `## Sicherheit`, `## Beim Update beachten`, `## Neu`, `## Geändert`, `## Verbessert`, `## Behoben`, `## Entfernt`, `## Handbuch`, `## Für Administratoren`, `## Für Entwickler`, `## Intern`. Unter der Überschrift ist jede Änderung ein eigener Listenpunkt `- **Kurzer Titel** (#123): …`; Fortsetzungen und Codeblöcke sind eingerückt. Die CI prüft das (`gliederungPruefen` in `.github/werkzeuge/version.mjs`): Fließtext ohne Überschrift oder ohne Listenpunkt lief sonst unter „Geändert“ ineinander (v0.354.0).
- **In Ablago zu sehen** (#2384): Image, Windows-Programm und Linux-Paket bringen `docs/releases/v*.md` unter `server/releases` mit. **Systemzustand → Was ist neu** zeigt daraus alles seit der vorigen Version, ohne `## Für Entwickler` und `## Intern`. Schreib die übrigen Abschnitte deshalb für Menschen, die Ablago verwalten.
- <span id="tipp-zu-neuem"></span>**Tipp zu Neuem (#2398):** Zu jedem Punkt unter `## Neu` gehört ein [Tipp](entdecken.md#entdecken) in `shared/entdecken/tipps.yaml` mit derselben Issue-Nummer (`issue: 123`) und `ab_version: naechste`; das Release setzt die Nummer ein. Passt keiner, steht unter `art:` die Zeile `tipp: keiner – <Grund>`, zum Beispiel für reine Schnittstellen.
- **Name:** der Branch, klein (`fs-890.md`). Je Pull Request genau ein Schnipsel.
- **Alle Merges der Woche:** Die höchste `art` gewinnt, die Notizen stehen gebündelt unter einer Version, nach Abschnitten sortiert; der Versions-Commit nennt alle Pull Requests. Schnipsel mit `art: keine` verschwinden mit dem nächsten Release.
- **Ohne Schnipsel:** Pull Requests nur an Handbuch, CI oder Tests und Dependabot. Sie kommen mit dem nächsten Release mit.
- **Im Übergang** geht noch die alte Art (Nummer und `docs/releases/v<version>.md` im Pull Request) – mit Warnung. Beides zusammen lehnt die CI ab.
- **Labels** `sofort-stabil`/`nicht-stabil` bleiben am Pull Request: Der Versions-Commit nennt ihn mit `Pull-Request: #…`, `.github/werkzeuge/pr-labels.sh` liest die Labels von dort. Weil ein Release jetzt mehrere Pull Requests bündelt, gilt ein Label für das ganze Release: `nicht-stabil` an einem hält die ganze Woche zurück, `sofort-stabil` an einem bringt alles mit, was gerade auf `main` gesammelt ist – ohne Wartezeit bis in jede Standard-Installation. Vorher deshalb die gesammelten Schnipsel unter `docs/releases/neu/` ansehen. Das Label wirkt nur, wenn es **vor** dem Merge am Pull Request steht; nachträglich hilft nur der Notfall-Knopf und danach *:stabil befördern* von Hand. `nicht-stabil` hält nur dieses eine Release zurück: Das Release der Folgewoche nennt den Pull Request nicht mehr und kann mit demselben Code stabil werden – bis dahin also Korrektur oder Revert mergen.
- **Schreibrecht:** Nur der Job in `version.yml` schreibt ohne Pull Request auf `main` – mit dem Token der GitHub-App *Ablago Version* („Contents“ und „Workflows: lesen und schreiben“, installiert in diesem Repository und im Paketlager `dms-apt`). Dieselbe App legt im Release den Tag `v…` an (Job `tag` in `release.yml`): Mit dem Token des Laufs verlangt GitHub dafür das Recht „workflows“, sobald während des Releases ein Pull Request einen Workflow geändert hat – das bekommt nur die App. Den zweiten Lauf, den dieser Tag-Push startet, lassen `image.yml` und `release.yml` leer. Ihr Schlüssel liegt als `VERSION_APP_SCHLUESSEL` in der Umgebung `versionieren`, die nur von `main` aus nutzbar ist; die App-Id als Variable `VERSION_APP_ID`. Im Ruleset von `main` darf allein diese App vorbei. Das Werkzeug selbst (`.github/werkzeuge/version.mjs`, Tests in `version.test.mjs`) läuft ohne das Token.
- **Migrationen** bekommen die nächste freie Nummer in `server/migrations/`. Haben zwei offene Pull Requests dieselbe Nummer gewählt, nimmt der später gemergte beim Rebase die nächste freie. Versionen reserviert niemand.

## Image-Tags

| Tag | Zeigt auf | Wer setzt es | Für wen |
|---|---|---|---|
| `:latest` | die zuletzt veröffentlichte Version, also das Wochen-Release | Job `latest` in image.yml, nach jedem Release (#1398) | wer immer das Neueste will |
| `:stabil` | die geprüfte Version | stabil.yml nach [Freigabe](#freigabe-stabil) (#2569) bzw. mit `sofort-stabil` (#714, #907); zurück mit *:stabil zurücksetzen* | Standard in allen Vorlagen |
| `:<Version>` | genau diese Version | Job `image-zusammen`, beim Release | wer selbst entscheidet, wann aktualisiert wird |
| `:main` | jeder Stand auf `main` | Job `image-zusammen`, bei jedem Push auf `main` und beim wöchentlichen Neubau | nur zum Testen |

Dazu kommt bei jedem Bau der Kurz-Hash des Commits (`:sha-…`).

- **Image nur mit stabilen Versionen** (#1480): `ghcr.io/motom001/ablago:<Version>` trägt nur Versionen, die zu `:stabil` befördert wurden. Den Tag legt *:stabil befördern* (stabil.yml) mit `docker buildx imagetools create` an – ohne neuen Bau, mit demselben Digest wie `dms:<Version>`, also beide Architekturen und derselbe Herkunftsnachweis (`gh attestation verify oci://ghcr.io/motom001/ablago:<Version> -R motom001/dms`). Ein Handstart von *:stabil befördern* ohne neue Version legt den Tag der jetzigen stabilen Version an (so entsteht der erste Tag sofort). Mit dem Feld `nur_ablago` trägt der Handstart eine einzelne Version nur dort ein und lässt `:stabil`, wo es ist: einmalig für einen Katalog, der schon weiter ist als `:stabil` und ohne Rückschritt umsteigen soll. Es gibt dort kein `:latest` und kein `:stabil`. *:stabil zurücksetzen* legt dort nichts an; ein schon veröffentlichter Tag bleibt. Gedacht für App-Kataloge mit eigener Aktualisierung (Renovate im TrueNAS-Katalog), die sonst jedes Release nähmen. Nur `dms`, kein `dms-komplett`.
- **Version im Image** (#1447): Der Bau setzt `ABLAGO_VERSION` auf die Version aus `package.json` (Build-Argument in image.yml, in der Probe und beim Bau auf `main`). Protokoll, Werkbank und Lasttest lasen sie schon vorher aus `package.json`. Neu ist der **Abgleich der Fassungen beim Start** (`FassungenDienst.abgleich`): Er läuft einmal je Version (Merker `fassungen_abgleich`). Was Migrationen und Umzüge geändert haben, bekommt dann die Fassung „Update auf Ablago <Version>“, Einträge ohne Fassung ihre erste, verschwundene einen Löschvermerk. Ohne `ABLAGO_VERSION` hieß die Version immer „Entwicklung“: Der Abgleich lief nur beim allerersten Start, danach nie wieder, und die Fassungen hießen „Update auf Ablago Entwicklung“. Mit der echten Version holt der erste Start nach dem Update alles in einer Fassung je geändertem Eintrag nach. Weil nur Abweichendes eine Fassung bekommt, entstehen keine doppelten Fassungen und keine doppelten oder verlorenen Typen. Lokal (`npm run dev`, Tests) bleibt es bei „Entwicklung“, ebenso bei einem eigenen `docker build` ohne `--build-arg ABLAGO_VERSION=…`. Der Update-Test prüft dieselben Mappentypen vor und nach dem Update und höchstens eine Update-Fassung je Typ, auch nach einem weiteren Neustart.
- **Commit in der Version von `:main`** (#1613): Ein Bau auf `main` ohne neue Versionsnummer (Merge, wöchentlicher Neubau) setzt `ABLAGO_VERSION` auf `<Version>+<kurzer Commit>`, z. B. `0.309.0+a1b2c3d` – derselbe Kurz-Hash wie im Tag `:sha-…`. So lässt sich eine Fehlermeldung zwischen zwei Releases genau einem Stand zuordnen. Ein Release (neue Version im selben Lauf oder ein Tag `v*`) und damit `:latest` und `:stabil` tragen die reine Nummer; ebenso die Probe im Pull Request. Systemzustand, Fehlervorlage, Protokoll und Notfallblatt zeigen den vollen Wert (`eigeneVersion()`). Der Abgleich der Fassungen nimmt nur die Nummer davor (`releaseVersion()`), läuft also weiter einmal je Release und nicht je Commit. Versionsvergleiche (Pakete, Updates, Sicherungen) lesen die Nummer vor dem `+`.

- **`:latest`** wandert nur bei einer neuen Version, also im selben Lauf wie die Versionsnummer, und erst, wenn das Release angelegt ist. Der wöchentliche Neubau und Pushes ohne neue Nummer setzen nur `:main`. Der Job hängt das fertige Manifest beider Architekturen mit `docker buildx imagetools create` um und prüft danach, dass `:latest` und `:<Version>` denselben Digest haben. Gibt es schon ein höheres Release (zwei Merges kurz hintereinander), bleibt `:latest`, wo es ist. `docker/metadata-action` setzt `:latest` nicht mehr von selbst (`flavor: latest=false`), auch nicht bei einem von Hand gepushten Tag.
- **Zwei verschiedene „Latest“:** Die Markierung „Latest“ bei den GitHub-Releases trägt die **stabile** Version (`:stabil`), danach richtet sich der Hinweis „neue Version“ in Ablago. Das Image-Tag `:latest` ist die **neueste** Version. Vom Dienstags-Release bis zur Beförderung zeigen beide auf verschiedene Versionen.
- Prüfen: `docker buildx imagetools inspect ghcr.io/motom001/dms:latest` (und `dms-komplett:latest`) nennt amd64 und arm64; der Digest ist derselbe wie bei `:<Version>` des neuesten Releases.

## Versionsnummern

- **Neben-Version** (`0.40.0`) für neue Funktionen.
- **Patch** (`0.39.1`) für Korrekturen.
- Jedes Release ersetzt das Handbuch online unter `aktuell`.
- Ohne neue Nummer: nur das Image `main` ändert sich, Handbuch online, `:latest` und `:stabil` nicht.
- **Zurückhalten:** Label `nicht-stabil` am Pull Request – Release und Image mit Nummer entstehen, der nächste Lauf nimmt die nächstältere Version.
- **Sofort stabil:** Label `sofort-stabil` am Pull Request (vor dem Merge) – für dringende Fehlerbehebungen, etwa Sicherheit. `nicht-stabil` gewinnt, wenn beide gesetzt sind.
- **Schwere Fehler und Stocken (#1401):** Der tägliche Lauf schreibt in die Zusammenfassung, warum er eine Version überspringt (zu jung, `nicht-stabil`, schwerer Fehler, schon entschieden). Damit Fehler zählen, gehört die Ablago-Version ins Issue (Vorlage *Fehler melden*) und das Label `schwere: hoch` oder `schwere: kritisch` daran. Ist der Fehler behoben, zählt er nur noch für Versionen, die vor der Behebung erschienen sind; das gilt auch, wenn das Issue nur noch auf die Abnahme des Erstellers wartet (Label `abnahme: …`, #2367; dann zählt der Tag der Meldung). Als „not planned“ oder „duplicate“ geschlossene Issues zählen nicht. Rückt `:stabil` nicht vor, obwohl der älteste Kandidat schon 21 Tage alt und kein Vorschlag offen ist, öffnet der Lauf das Issue „:stabil rückt nicht vor“ (oder ergänzt es, im Zeitplan nur dienstags); sobald `:stabil` wieder vorrückt, schließt er es.
- **Zurückrollen:** Actions → *:stabil zurücksetzen* → Version eingeben (nur veröffentlichte Releases, nur mit Schreibrecht am Repository). Geht in beide Richtungen und setzt das Release auf „Latest“, „(stabil)“ im Titel wandert mit. Nach dem Zurückrollen `nicht-stabil` an den Pull Request der fehlerhaften Version setzen, sonst nimmt der nächste Lauf sie wieder.

### Freigabe von :stabil { #freigabe-stabil }

Über `:stabil` entscheidet der Maintainer (#2569). Der tägliche Lauf von *:stabil befördern* legt dafür das Issue „:stabil: Ablago X.Y.Z freigeben?“ an und weist es ihm zu. Darin steht, was seit der letzten stabilen Version dazugekommen ist und warum frühere Vorschläge abgelehnt wurden.

| Antwort im Issue | Was geschieht |
|---|---|
| **1** (allein in der ersten Zeile) | `:stabil` wandert gleich, nach den Prüfungen von oben. |
| **2** und ein Grund, dahinter, darunter oder im nächsten Kommentar | Die Version wird nie `:stabil`. Der nächste Lauf schlägt die nächste passende vor. Fehlt der Grund, fragt der Workflow einmal nach und wartet. |
| etwas anderes | Die Frist hält an, bis eine 1 oder 2 kommt. |
| nichts | Nach 7 Tagen wandert `:stabil` von selbst. |

- Es zählen nur Kommentare des Eigentümers des Repositorys.
- Kommt ein schwerer Fehler dazu, geht nichts mehr von selbst; eine ausdrückliche 1 gilt trotzdem. Gibt es eine neuere Version ohne diesen Fehler, zieht der Lauf den Vorschlag zurück und schlägt die neuere vor. Sonst ist immer nur ein Vorschlag offen, auch wenn inzwischen ein neueres Release alt genug ist.
- Ein geschlossener Vorschlag heißt: entschieden. Wer es sich anders überlegt, öffnet das Issue wieder und antwortet mit 1.
- Eine Ablehnung gilt nur für diese eine Version. Steckt der Grund auch in der nächsten, etwa ein großer Umbau, lehnst du sie ebenfalls ab; der alte Grund steht im neuen Vorschlag.
- Das Label `sofort-stabil` und *:stabil zurücksetzen* brauchen keine Freigabe.
- Bis 0.357.0 galt: 72 Stunden ohne schweren Fehler, dann ohne Nachfrage.

**Sofort vorziehen** (#2574), etwa wegen einer Sicherheitslücke:

1. Steckt die Korrektur noch nicht in einem Release, zuerst Actions → *Version vergeben* → *Run workflow*.
2. Actions → *:stabil befördern* → *Run workflow*, im Feld die Version eintragen oder `neueste`. Leer bleibt es der normale Lauf.
3. Es entsteht das Issue „:stabil: Ablago X.Y.Z vorziehen?“. Darin steht, wie alt die Version ist und welche schweren Fehler dagegen sprechen.
4. **1** und der Grund: `:stabil` wandert gleich, nach denselben Prüfungen wie sonst. Fehlt der Grund, fragt der Workflow einmal nach. **2**: Die Version bleibt im normalen Ablauf und ist nicht abgelehnt. Ohne Antwort zieht nichts vor.

Das Issue ist öffentlich. Zu einer Sicherheitslücke gehört nur hinein, was schon bekannt sein darf.

### Workflows von Hand starten

- *Prüfen und Image bauen* (`image.yml`) und *Scorecard* lassen sich unter **Actions** von Hand starten. Ein Handstart von image.yml baut und veröffentlicht die Images, legt aber kein Release an – das passiert nur nach einem Push auf `main` mit neuer Nummer.
- *Version vergeben* (`version.yml`) ist der **Notfall-Knopf**: vergibt sofort eine Nummer für alles, was auf `main` gesammelt ist; daraus entstehen Images, Release und `:latest` wie dienstags. Ohne Schnipsel mit `patch`/`minor` passiert nichts.
- *Handbuch* (`handbuch.yml`) baut von Hand auf `main` und veröffentlicht neu unter `aktuell` – etwa nach einer Störung. Die Version gibt nur an, welche Release-Notizen *Neu in dieser Version* zeigt.
- *Web-Scanner* (`web-scanner.yml`) prüft von Hand ein veröffentlichtes `dms-komplett`, vorgegeben ist `:main` (siehe [Web-Scanner](#web-scanner)).
- *Release* (`release.yml`) startet außerdem bei einem von Hand gepushten Tag `v*` (legt das Release an) und bei einem von Hand veröffentlichten Release (setzt nur den Text).
- **Release aus einem Tag von Hand ergänzen:** Ein von Hand gepushter Tag bekommt Images und Release-Text. Bestandteile und Lizenzen, Handbücher, die Hilfe mit Bildern, Linux-Pakete und Windows-Installer entstehen sonst nur bei einer neuen Version auf `main`. Starte dafür *Release ergänzen* (`release-ergaenzen.yml`) unter Actions auf `main`, sobald die Images fertig sind, und gib das Release an, z. B. `v0.357.1`. *Linux-Paket* und *Windows-Installer* lassen sich mit `tag` auch einzeln starten. Mach das, bevor die Version `:stabil` wird. Leg außerdem `docs/releases/v<version>.md` auf `main` an: *:stabil befördern* liest sie von dort.

## Qualitätskontrolle: weiche Zeitangaben

Ankündigungen wie „im Moment“, „folgt“, „kommt später“ oder „noch nicht“ bleiben gern stehen, wenn die Funktion längst gebaut ist. Bei jeder Qualitätskontrolle (z. B. 0.75) gehört deshalb diese Liste dazu:

```sh
python3 docs/handbuch/werkzeuge/zeitangaben.py
```

Das Skript durchsucht Handbücher, Glossar, Vorlagen, README und die Texte der Oberfläche (`web/src`, `shared/src/hilfe.ts`; Kommentare zählen nicht) und gibt je Fund Datei, Zeile, Wort und Satz aus. Der Handbuch-Workflow schreibt dieselbe Liste in die Zusammenfassung des Laufs; er bricht dabei nie ab.

So liest du sie: Stimmt der Satz noch? Wenn nicht, korrigieren. Ist er gewollt (z. B. „noch nicht bezahlt“ oder eine echte Planung), markiere ihn in derselben Zeile oder der Zeile davor mit `<!-- zeitangabe: geprüft 0.75 -->` (in YAML `# zeitangabe: …`, in TypeScript `// zeitangabe: …`). Markierte Stellen stehen gesondert unter „Geprüft“ mit der Version, damit sie bei der nächsten Runde wieder auffallen.

## Abhängigkeiten und Sicherheitsupdates

- **Dependabot** (`.github/dependabot.yml`) schlägt jeden Montag Updates vor: kleine Updates (minor, patch) gesammelt in einem PR, Hauptversionen einzeln, dazu GitHub Actions, die Basis-Images und die Ollama-Version im Beispiel `deploy/beispiele/ki-ollama/` (nur `docker-compose.yml`; `amd.yml` und `intel-grafik.yml` im selben PR von Hand nachziehen – die Probe im Workflow *KI-Beispiel* schlägt sonst mit dem passenden `sed`-Befehl fehl). Sicherheitsupdates kommen sofort. Die CI prüft jeden dieser PRs wie jeden anderen; Hauptversionen bitte mit Blick in das Änderungsprotokoll der Bibliothek.
    - **Ausnahmen** (`ignore` in `dependabot.yml`), die bewusst von Hand kommen: neue Hauptversionen von `node` (Basis-Image, nur LTS-Reihen), `@types/node` und `@typescript/native` (TypeScript 7), gar keine für `typescript` (TypeScript 6 für dependency-cruiser, #1843); bei `esbuild` (noch 0.x) auch neue Nebenversionen.
- **`npm audit`** läuft in der CI über alles, was im Image landet (`--omit=dev`). Ab Stufe „hoch“ schlägt die Prüfung fehl. Ist eine Meldung für Ablago nachweislich ohne Wirkung, wird das im PR begründet.
- **`package-lock.json`** hält die genauen Versionen fest; CI und Image installieren mit `npm ci`. Wer eine `package.json` ändert, erzeugt die Lockfile gleich mit: `npm install` (oder `npm install --package-lock-only --ignore-scripts`) mit der npm-Version, die zu Node.js 26 gehört (npm 11). Ältere npm-Versionen schreiben eine etwas andere Datei. Passt die Lockfile nicht zur `package.json`, schlägt `npm ci` in der CI fehl. Danach pflegt Dependabot sie. Der frühere Workflow *Lockfile erzeugen* ist seit #1755 entfallen.
- **Node-Version an zwei Stellen** (#1272): `engines` in `package.json` (alle Workflows lesen sie mit `node-version-file`) und das Basis-Image einmal im `Dockerfile` (Stufe `node-basis`, auf der Bau und Laufzeit aufbauen). Ein Wechsel der Hauptversion ändert beide.
- **Sicherheitskorrektur = Patch-Release** mit dem Hinweis „Sicherheitsupdate – bitte aktualisieren“ in den Release-Notes. Meldungen von außen laufen vertraulich, siehe [`SECURITY.md`](https://github.com/motom001/dms/blob/main/SECURITY.md).

### Wechsel der Node-Hauptversion { #node-wechsel }

Ablago läuft seit Version 0.306 auf **Node.js 26** (#1473; vorher 24). Node 24 ist seit 20.10.2026 in der Wartungsphase und bekommt Sicherheitsupdates bis **30.04.2028**; **Node 26** ist seit Oktober 2026 aktives LTS. Ab 2027 erscheint nur noch eine Node-Version im Jahr. Der Wechsel war früh und ohne Zeitdruck geplant und kam schließlich schon in KW48 2026, nach einem Probeumstieg (#1456) und der Korrektur ungelesener Datei-Ströme (#1461). Der ursprüngliche Plan ([#1473](https://github.com/motom001/dms/issues/1473), Folgeschritt aus dem Risikosteckbrief [#1413](https://github.com/motom001/dms/issues/1413)):

| Wann | Was |
| --- | --- |
| Januar 2027 | Branch mit Node 26 anlegen, Prüfliste unten abarbeiten, auffällige Pakete notieren |
| Februar 2027 | Umstellung mergen, Release mit Hinweis für Betreiber |
| **spätestens 31.03.2027** | Node 26 in allen Images und Workflows |
| bis 30.04.2028 | Node 24 nur noch als Rückfall für ein älteres Image; danach keine Sicherheitsupdates mehr |
| **24.11.2026** | umgesetzt: Basis-Image `node:26-alpine`, `engines` 26.x, `@types/node` 26, alle Workflows (über `node-version-file`) |

**Prüfliste für den Wechsel** (gilt sinngemäß für jeden Wechsel der Hauptversion):

1. **Version an beiden Stellen** (#1272): `engines` in `package.json` und das Basis-Image `node:26-alpine` in der Stufe `node-basis` des `Dockerfile`. Dazu `@types/node` auf die neue Hauptversion (kommt bewusst nicht über Dependabot).
2. **Basis-Image:** Es steht mit festem Prüfwert (Digest) im `Dockerfile`, z. B. `node:26-alpine@sha256:…`; beim Wechsel kommt der Digest der neuen Hauptversion dazu. Neue Stände der Reihe bringt Dependabot als PR (Abschnitt [OpenSSF Scorecard](#openssf-scorecard-und-regeln-fur-workflows)).
3. **CI:** alle Workflows grün – Tests (alle drei Teile), Rauchtests mit einem und zwei Prozessen, `image-probe` für beide Architekturen, Bilder des Handbuchs.
4. **Läufer und Werkzeugdienst:** WebAssembly-Pakete (WASI), Worker und das Berechtigungsmodell von Node (`--permission`) gegen den Läufer testen – Änderungen am Berechtigungsmodell zwischen den Hauptversionen gezielt im Änderungsprotokoll von Node nachlesen. Ebenso den Werkzeugdienst (`ABLAGO_WERKZEUG_DIENST`) und die Pakete mit Code ([Pakete mit Code](pakete-code.md)).
5. **Pakete mit Bezug zur Laufzeit** gegen Node 26 prüfen, mindestens `@simplewebauthn/server` (Passkeys, Rauchtest „Passkey“), `postgres` (Datenbank, Server-Tests mit PostgreSQL), die Mail-Pakete (`nodemailer`, `imapflow`, `mailparser`) und alles mit nativen Teilen oder `node:`-Modulen, die sich geändert haben.
6. **Sicherheitsabgleich:** Der Abgleich bei NVD liest die Node-Version aus dem Image (`binaer: node` in `.github/werkzeuge/upstream-programme.json`) – einzutragen ist nichts; nach dem ersten Lauf prüfen, dass er Node 26 meldet.
7. **Release-Notiz** mit „Beim Update beachten“, wenn sich für Betreiber etwas ändert (z. B. eigene Images, die auf `node:24` aufbauen, oder eine neue Mindestversion für Entwickler). Sonst `art: minor` mit einem Satz unter „Geändert“.
8. **Entwicklerhandbuch:** „Loslegen“ (Node-Version für Entwickler) und diese Seite nachziehen.

### Images prüfen, Herkunftsnachweis und Stückliste

- **Trivy** prüft beide Images auf bekannte Lücken in den Systempaketen (Alpine, poppler, PostgreSQL in `dms-komplett`) und in den Node-Bibliotheken im Image.
    - **Im Pull Request** (Job `image-probe`, amd64): Lücken der Stufe *kritisch*, für die es eine Korrektur gibt, lassen die Prüfung fehlschlagen; *hoch* mit Korrektur erscheint als Warnung. Funde ohne Korrektur blockieren nicht.
    - **Auf `main`, bei Tags und beim wöchentlichen Neubau** (Job `image-zusammen`): Das fertige Image wird geprüft und die Funde landen unter **Security → Code scanning** (Kategorie `image-dms` bzw. `image-dms-komplett`). Hier wird nur gemeldet, das Image ist ja schon veröffentlicht.
    - Bewusst hingenommene Funde stehen mit Begründung und Prüfdatum in `.trivyignore`.
- **Sicherheitsabgleich der ausgelieferten Images** (#1417, Workflow `sicherheitsabgleich.yml`, mittwochs): prüft `:stabil` und `:latest` beider Varianten, auch zwischen zwei Bauten.
    - **Zweite Datenbank:** Syft erstellt die Stückliste (amd64), Grype prüft sie. Die Bibliotheken der Oberfläche und die fest in andere Pakete eingebauten (Art *npm (eingebaut)*, etwa in `mailparser`) kommen aus `ablago-bestandteile.cdx.json` am Release, soweit vorhanden. Kategorien `grype/<tag>-<variante>/` und `grype/<tag>-oberflaeche/`.
    - **Direkt bei NVD** (`.github/werkzeuge/upstream-abgleich.mjs`, Liste in `upstream-programme.json`): für poppler, qpdf, Node.js und PostgreSQL alle Meldungen, deren CPE-Angaben die ausgelieferte Version betreffen, und Meldungen der letzten 120 Tage, die NVD noch nicht eingeordnet hat (Suchwort und Muster in der Beschreibung). Für diese liest der Abgleich den CVE-Eintrag bei cve.org: Nennt die meldende Stelle unter `product` und `packageName` nur andere Produkte (etwa ein npm-Paket „für Node.js“) oder die ausgelieferte Version eindeutig als nicht betroffen, fällt die Meldung weg (Feld `produkt` in `upstream-programme.json`); im Zweifel (Freitext, Platzhalter, fehlende oder unlesbare Angaben) bleibt sie zur Prüfung von Hand stehen. Was die Alpine-secdb für das Paket schon als behoben führt, fällt weg. Kategorie `upstream-abgleich/`. Ein weiteres Programm: Eintrag in `upstream-programme.json`, Test daneben.
    - **Nicht öffentlich:** Funde gehen nur unter *Security → Code scanning*. Das Protokoll nennt keine Funde, es gibt keine Artefakte. Im Pull Request laufen nur Test, Bau und Probe.
    - **Probe:** Bekannte Lücken in festen Versionen (Node.js 18.0.0 bei NVD, lodash 4.17.15 bei Grype) müssen anschlagen, sonst ist der Lauf rot. Rot heißt also „Abgleich ging nicht“, nie „es gibt einen Fund“.
    - Syft und Grype werden mit fester Version aus dem Quelltext gebaut (`.github/werkzeuge/anchore-installieren.sh`, `go install` mit Prüfung gegen sum.golang.org). Bei einem Update von Grype die Syft-Version aus dessen `go.mod` übernehmen.
    - Ohne Schlüssel erlaubt NVD 5 Abfragen je 30 Sekunden, das Werkzeug wartet entsprechend. Mit einem Secret `NVD_API_KEY` (kostenlos bei NVD, unter *Settings → Secrets and variables → Actions*) geht es schneller; nötig ist das nicht.
    - Durchsicht und Zielzeiten: `SECURITY.md`, Abschnitt *Zuständigkeit und Reaktionszeiten*.
- **Gleiche Alpine-Pakete in beiden Varianten** (#1397): Die Stufe `laufzeit` im `Dockerfile` endet mit einem `apk upgrade --no-cache`, das nie aus dem Cache kommt; `komplett` baut darauf auf und hebt nichts mehr eigens. `image-probe` vergleicht je Architektur `/lib/apk/db/installed` von `dms` und `dms-komplett` (`.github/werkzeuge/apk-versionen-vergleichen.sh`, Test daneben) und scheitert, wenn ein gemeinsames Paket in verschiedenen Versionen vorliegt. Die Probe baut mit derselben Tageskennung `APK_TAG` wie `main`, damit die Paketschicht wie dort aus dem Cache kommt.
    - Trivy kommt als Binärdatei mit fester Version und fester Prüfsumme (`.github/werkzeuge/trivy-installieren.sh`), nicht über die trivy-action: Deren Tags wurden 2026 kompromittiert (CVE-2026-33634). Eine neue Version trägt man dort von Hand ein, mit beiden Prüfsummen aus der `checksums.txt` des Releases.
- **Herkunftsnachweis und Stückliste (SBOM):** Jedes veröffentlichte Image bekommt einen signierten Nachweis, aus welchem Commit und welchem Workflow es stammt, und eine Stückliste im SPDX-Format. Beides liegt neben dem Image in der Registry. Prüfen lässt sich das mit:

    ```sh
    gh attestation verify oci://ghcr.io/motom001/dms:stabil -R motom001/dms
    gh attestation verify oci://ghcr.io/motom001/dms:stabil -R motom001/dms --predicate-type https://spdx.dev/Document/v2.3
    ```

- **Bestandteile und Lizenzen im Release-Text** (#1393): Bei einer neuen Version erzeugt `image-zusammen` je Variante und Architektur eine Stückliste mit Trivy und hält Digests und Node-Version fest (Artefakte `bestandteile-dms`, `bestandteile-dms-komplett`). `release.yml` macht daraus mit `.github/werkzeuge/bestandteile.mjs` den Abschnitt *Bestandteile und Lizenzen* im Release-Text und hängt die vollständige Liste als CSV, SPDX und CycloneDX an; verglichen wird mit der CSV am vorigen Release. Was Trivy nicht sieht (Bibliotheken der Oberfläche, Schriften, Handbuch, Node.js), ergänzt das Werkzeug. Holt das `Dockerfile` ein neues Paket mit `apk add` oder kommt eine npm-Abhängigkeit dazu (auch `devDependencies`), braucht sie einen Zweck in `.github/werkzeuge/bestandteile-wozu.json`, und die Seite [Aufbau aus Bestandteilen](bestandteile-aufbau.md) wird mit `node .github/werkzeuge/bestandteile.mjs --handbuch` neu erzeugt (sonst schlägt der Job `stil` fehl, #1412). Jeder Bestandteil trägt Ebene, Herkunft und Einsatz; Werkzeuge für Entwicklung und Test stehen nur in den Anhängen. Fehlen die Daten, erscheint das Release trotzdem, mit Hinweis. Für Betreiber: [Bestandteile und Lizenzen](https://help.ablago.app/admin/aktuell/bestandteile/).

### Web-Scanner vor jedem Release (dynamische Analyse) { #web-scanner }

Vor jedem Release prüft **OWASP ZAP** das eben gebaute Image im laufenden Betrieb (#1841, Workflow `web-scanner.yml`, aus `image.yml` als Job `web-scanner` zwischen `image-zusammen` und `release`).

- **Was er tut:** ZAP im *Baseline*-Modus über das Automation Framework (`.github/web-scanner/plan.yaml`). Er ruft auf und bewertet die Antworten (passiver Scan): Sicherheits-Kopfzeilen, Cookies, Fehlerseiten, Inhalte. Er greift nicht an. Quellen sind die OpenAPI-Beschreibung von `/api/v1`, ein klassischer Spider und ein Browser-Spider für die Oberfläche.
- **Wogegen:** ein Wegwerf-Container aus `dms-komplett` mit der neuen Versionsnummer, nur auf dem Rechner des Laufs erreichbar. `.github/web-scanner/vorbereiten.mjs` richtet ihn wie nach dem Assistenten ein (Haushalt, Administratorin mit Zufallspasswort, Schlüssel, Notfallblatt, Beispiele) und schaltet den Verwaltungsmodus ein. Der Scanner bekommt diese Sitzung und sieht so auch alles hinter der Anmeldung, die Werkbank eingeschlossen. Abmelden ist ausgenommen.
- **Wann rot:** Bleibt ein Fund der Stufe *Mittel* oder *Hoch* übrig, ist der Lauf rot. Dann gibt es kein Release, kein `:latest` und kein `:stabil`. Die Images mit der Versionsnummer liegen schon in der Registry, aber nichts zeigt auf sie. Der nächste Lauf auf `main` holt das Release nach. Funde der Stufen *Niedrig* und *Info* stehen nur im Bericht.
- **Nicht öffentlich:** Funde stehen nur unter **Security → Code scanning** (Kategorie `web-scanner`), wie beim Sicherheitsabgleich. Am Lauf steht nur die Zahl je Stufe, einen Anhang mit dem Bericht gibt es nicht. Vor dem Hochladen fallen Anfrage (mit der Sitzung des Scanners) und Antwort je Fund aus dem SARIF weg; im Pull Request wird nichts hochgeladen. Rot wird der Lauf auch, wenn die Sitzung nach dem Scan nicht mehr gilt oder der Browser-Spider weniger als 500 Adressen fand: Dann lief er womöglich abgemeldet.
- **Fehlalarme:** im Job `alertFilter` des Plans, jeder mit Begründung (Regel-Id aus dem Bericht, eingeschränkt auf Adresse oder Parameter). Bewusst hingenommene Schwächen (etwa `style-src 'unsafe-inline'` und in der eingebauten Hilfe `script-src 'unsafe-inline'`) bekommen dort eine niedrigere Stufe statt *Fehlalarm*, damit sie im Bericht sichtbar bleiben.
- **Im Pull Request** läuft der Scanner nur, wenn sich der Scanner selbst ändert (`.github/web-scanner/`, `web-scanner.yml`), dann mit einem Image aus dem Stand des PR. Von Hand: **Actions → Web-Scanner → Run workflow**, etwa gegen `ghcr.io/motom001/dms-komplett:main`.
- **ZAP-Version:** fest in `.github/web-scanner/Dockerfile` (Tag und Prüfwert); Dependabot hebt sie wöchentlich per Pull Request, der Scanner läuft dann im PR mit der neuen Version.
- **Lokal nachstellen:** Ablago mit frischer Datenbank starten (direkt auf dem Rechner mit `ABLAGO_EINRICHTUNGSFENSTER=60`; im Container stattdessen den Code aus `/data/geheim/EINRICHTUNGSCODE` als Umgebungsvariable `ABLAGO_EINRICHTUNGSCODE` an `vorbereiten.mjs` geben), dann

    ```sh
    ABLAGO_URL=http://127.0.0.1:3000 node .github/web-scanner/vorbereiten.mjs /tmp/sitzung
    mkdir -p /tmp/zap/bericht && chmod -R a+rwX /tmp/zap
    sed "s|\${ABLAGO_COOKIE}|$(cat /tmp/sitzung)|" .github/web-scanner/plan.yaml > /tmp/zap/plan.yaml
    docker build -q -t web-scanner .github/web-scanner
    docker run --rm --network host -v /tmp/zap:/zap/wrk:rw -e ABLAGO_URL=http://127.0.0.1:3000 web-scanner zap.sh -cmd -autorun /zap/wrk/plan.yaml
    ```

    Der Bericht liegt dann in `/tmp/zap/bericht/web-scanner.html`. Die eingebaute Hilfe (`/hilfe`) gibt es nur im Image; direkt auf dem Rechner fehlt sie, bis sie mit `python3 docs/handbuch/werkzeuge/offline.py web/dist/hilfe` gebaut ist (Python-Pakete aus `docs/handbuch/requirements.txt`).
- **Dauer:** rund 15 Minuten (Browser-Spider höchstens 6, Bewerten höchstens 10).

### OpenSSF Scorecard und Regeln für Workflows

Der Workflow *Scorecard* bewertet wöchentlich und bei jedem Push auf `main`, wie das Projekt mit Sicherheit umgeht. Das Ergebnis ist öffentlich ([scorecard.dev](https://scorecard.dev/viewer/?uri=github.com/motom001/dms)) und steht als Abzeichen in der README; die einzelnen Hinweise stehen unter **Security → Code scanning**. Daraus folgen diese Regeln:

- **Actions mit fester Commit-Kennung**, die Version als Kommentar dahinter: `uses: actions/checkout@<40 Zeichen> # v7.0.1`. Dependabot aktualisiert beides.
- **Rechte:** Oben im Workflow nur `contents: read` (bzw. keine Rechte). Schreibrechte bekommt nur der Job, der sie braucht (`packages`, `contents`, `id-token`, `attestations`, `security-events`). Einzige Ausnahme ist der Workflow *Scorecard* mit `permissions: read-all` oben – das sind nur Leserechte; für die Veröffentlichung des Ergebnisses darf dieser Workflow oben keine Schreibrechte haben.
- **Keine Ausführung fremden Codes mit Rechten:** kein `pull_request_target` (GitHub sperrt es in öffentlichen Repositories seit 2.12.2026). Was am Pull Request schreiben muss, läuft per `workflow_run` nach dem rechtelosen Workflow *PR-Ereignis*, ohne Checkout und nur mit Daten aus der GitHub-API (wie *Issue-Status* und *CLA*).

**Basis-Images mit festem Prüfwert** (`node:26-alpine@sha256:…` und `python:3.15-alpine@sha256:…` im `Dockerfile`, seit 13.11.2026): Ein Bau nimmt genau das geprüfte Image; ein ausgetauschtes Tag bei Docker Hub kommt nicht unbemerkt hinein. Dependabot (`package-ecosystem: docker`) hält den Prüfwert aktuell und bringt neue Stände der Reihe jede Woche als PR; Sicherheitskorrekturen an Node kommen damit über diesen PR, nicht von selbst mit dem wöchentlichen Neubau. Hauptversionen von Node wechseln weiter gezielt (Dependabot ignoriert sie). Früher galt bewusst „ohne festen Prüfwert“ (#289).

Bewusst anders, als Scorecard es gern hätte:

- **Code-Review:** Mit einem Maintainer gibt es keine zweite Person, die jeden PR freigibt. Stattdessen müssen alle Prüfungen grün sein, und Änderungen laufen über PRs mit Issue.

### Bewertung des ersten Laufs

Erster Lauf am 31.10.2026: **6,1 von 10**. So gehen wir mit den einzelnen Prüfungen um:

| Prüfung | Wert | Umgang |
| --- | --- | --- |
| Dangerous-Workflow, Token-Permissions, Binary-Artifacts, Dependency-Update-Tool, Security-Policy, Packaging, License, CI-Tests | 10 | erfüllt, so halten |
| Vulnerabilities | 8 | Bekannte Lücken in Entwicklungswerkzeugen (nicht im Image – das prüfen `npm audit --omit=dev` und Trivy). Kommen mit den Updates aus #236 weg; Liste unter *Security → Dependabot*. |
| Pinned-Dependencies | 6 | Actions fest, `npm ci` ohne Ausweichen auf `npm install`. Seit #289 auch die Werkzeuge der Handbücher: mkdocs mit allen Abhängigkeiten über `docs/handbuch/requirements.txt` mit Hashes (Image und CI, Dependabot hält sie aktuell), Playwright mit fester Version und eigenem Lockfile in `web/rauchtest/` (`npm ci`, #1272). Bewusst offen: Basis-Images ohne Prüfwert (siehe oben), `FROM laufzeit` (interne Stufe, Fehlalarm) und die apt-Pakete der Runner. |
| SAST | 4 | CodeQL läuft seit Ende Oktober 2026 bei jedem PR. Der Wert zählt die letzten Commits und steigt von selbst. |
| Maintained | 0 | Das Repository ist jünger als 90 Tage; danach zählt die Aktivität und der Wert steigt von selbst. |
| Branch-Protection | 0 | Ruleset nach dem Vorschlag unten einschalten (Maintainer). |
| Code-Review | 0 | Mit einem Maintainer nicht erfüllbar, siehe oben. |
| CII-Best-Practices | 0 | Selbstauskunft auf [bestpractices.dev](https://www.bestpractices.dev/) ausfüllen (Maintainer, gut eine Stunde); danach Abzeichen in der README. |
| Contributors | 3 | Zählt Firmen und Organisationen der Mitwirkenden – kein Handlungsbedarf. |
| Fuzzing | 0 | Eigene Fuzz-Tests für PDFs und die Dokument-Erkennung laufen in jeder CI kurz und montags lang ([PDFs](pdf.md#pdf-fuzz), [Erkennung](pdf.md#erkennung-fuzz)). Scorecard erkennt den eigenen Mutator nicht. |
| Signed-Releases | ? | GitHub-Releases haben keine Dateien – die Images sind das Release und tragen Herkunftsnachweis und SBOM. |

### Vorschlag: Regel für den Branch `main`

Unter **Settings → Rules → Rulesets** ein Ruleset für den Standard-Branch anlegen (einschalten tut es der Maintainer):

- **Require a pull request before merging** (ohne Pflicht-Review, siehe oben),
- **Require status checks to pass:** `pruefen`, `image-probe (linux/amd64, ubuntu-24.04)`, `image-probe (linux/arm64, ubuntu-24.04-arm)`, `bauen` (Handbuch), `stil`, `Suche / Gate` (Geheimnisse und persönliche Daten),
- **Require code scanning results:** CodeQL, Schwelle wie in den Einstellungen („High or higher“),
- **Block force pushes** und **Restrict deletions**,
- **Bypass:** nur der Maintainer (Rolle *Repository admin*), damit Notfall-Korrekturen möglich bleiben.
