# Mitmachen

**Deutsch** · [English](CONTRIBUTING.en.md)

Danke für dein Interesse an Ablago! **Issues und Pull Requests sind auf Deutsch oder Englisch willkommen.** Wie Mitarbeit hier läuft, steht ausführlich im **[Entwicklerhandbuch](https://help.ablago.app/entwickler/aktuell/)**. Ablago besteht aus mehreren öffentlichen Repositories – welches wofür da ist und wo du anfängst, steht unter **[Unsere Repositories](https://help.ablago.app/entwickler/aktuell/repositories/)**. Das Wichtigste in Kürze:

1. **Erst ein Issue**, als User Story („Als … möchte ich …, damit …“) mit Akzeptanzkriterien. Das gilt für Wünsche wie für Fehler.
2. **Diskussion im Issue**, bis klar ist, was gebaut wird.
3. **Umgesetzt wird nur, was im Status *Backlog* oder weiter steht.** Neue Issues beginnen als *Draft*; wer im Repository mitarbeitet (Collaborator, etwa der Maintainer [@motom001](https://github.com/motom001)), schiebt sie nach *Backlog*, sobald klar ist, was gebaut wird. Das ist die Freigabe. Ein Pull Request zu einem Issue im *Draft* geht automatisch zurück in den Entwurf, bis das Issue geklärt ist (siehe unten).
4. **Pull Request** mit `Closes #…`, Tests, angepasstem Handbuch und – wenn er das Programm ändert – einem Notizschnipsel `docs/releases/neu/<branch>.md` (erste Zeile `art: patch`, `art: minor` oder `art: keine`, darunter die Release-Notizen). Neues bringt einen Tipp in `shared/entdecken/tipps.yaml` mit der Issue-Nummer mit, sonst steht im Schnipsel `tipp: keiner – <Grund>`. Die Versionsnummer entsteht erst beim Merge (Entwicklerhandbuch → Release). Gemergt wird nur vom Maintainer.

## Wo ein Issue steht

Jedes Issue trägt den **Status** von GitHub (Feld oben am Issue, #2113):

| Status | Bedeutung | Wer setzt ihn |
|---|---|---|
| Draft | Idee, braucht noch Klärung; jedes neue Issue beginnt hier | GitHub beim Anlegen, wer klärt |
| Backlog | geklärt und umsetzbar, noch niemand dran | Collaborators des Repositorys |
| Todo | jemand hat es übernommen und plant | wer es übernimmt |
| In progress | wird gebaut | wer den Entwurfs-PR mit `Closes #…` öffnet (GitHub macht es nicht immer selbst) |
| In review | fertig, wartet auf CI, Review oder die Abnahme durch den Ersteller | wer den PR auf „Ready for review“ stellt; bei der Abnahme der Workflow „Abnahme“ |
| Done / Not planned | erledigt oder verworfen | GitHub beim Merge / der Maintainer |

Deshalb wird jeder Pull Request **erst als Entwurf** geöffnet, mit `Closes #…` in der Beschreibung. Entwürfe bekommen nur die schnellen Prüfungen. Steht ein verknüpftes Issue noch auf *Draft*, stellt die Prüfung „Issue-Status“ den Pull Request zurück in den Entwurf und sagt warum; so laufen keine schweren Prüfungen für etwas, das noch nicht geklärt ist.

Ist ein Issue ausgearbeitet – es steht darin, was gebaut wird und woran man das Ergebnis erkennt –, schiebt es ein Collaborator selbst nach *Backlog*; eine eigene Freigabe je Issue braucht es nicht. In *Draft* bleibt, was noch eine Entscheidung des Maintainers braucht oder was er zurückgestellt hat. Issues und Vorschläge von außen sieht zuerst ein Collaborator durch.

Per API (für Werkzeuge und Agenten): `gh api -X PATCH repos/<owner>/<repo>/issues/<n> -f status="Todo"`. Möglich sind die Namen aus `gh api repos/<owner>/<repo>/planning-statuses` (Draft, Backlog, Todo, In progress, In review). Gelesen wird der Status mit `gh api repos/<owner>/<repo>/issues/<n> --jq .status`.

### Abnahme bei Meldungen von außen

Wer zum ersten Mal ein Issue anlegt, bekommt automatisch einen Dank mit dem weiteren Ablauf. Fehlen bei einem Fehler wichtige Angaben (Ablago-Version, Installationsart, womit Ablago benutzt wird), fragt die Antwort danach (Workflow „Begrüßung“, #2370). Danach antwortet ein Mensch. Die Sprache kommt aus dem Feld „Sprache · Language“ des Formulars, sonst aus dem Text, und steht als Label am Issue (`language: german`, `language: english`). Ist sie falsch, ändere das Label: Alle weiteren automatischen Texte richten sich danach.

Hat jemand von außen das Issue angelegt, ist es mit dem Merge **umgesetzt**, aber noch nicht **erledigt**. *Done* heißt: Das Problem ist beim Ersteller gelöst (#2367).

1. Der Pull Request trägt wie immer `Closes #…`. Nach dem Merge öffnet der Workflow „Abnahme“ das Issue wieder: Status *In review*, Label `abnahme: offen`.
2. Sobald die Version dort angekommen ist, wo der Ersteller sie bekommt (z. B. im TrueNAS-Katalog, nicht schon beim Release), setzt der Maintainer das Label `abnahme: angefragt`. Der Workflow fragt dann den Ersteller, ob das Problem gelöst ist, und nennt die erste Version, deren Release-Notiz das Issue nennt (#2372). Erst ab da läuft die Frist.
3. Der Ersteller antwortet mit einer Zahl: **1** gelöst, **2** gelöst und etwas Neues gefunden, **3** nicht gelöst oder Folgeprobleme. Bei 1 und 2 schließt der Workflow das Issue, bei 3 geht es zurück nach *Backlog*. Es zählt nur die Antwort des Erstellers. Schreibt er etwas anderes, bleibt das Issue offen und ein Collaborator entscheidet.
4. Ohne Antwort erinnert der Workflow nach **11 Tagen** und schließt das Issue nach **14 Tagen**. Meldet sich der Ersteller später, wird es wieder geöffnet.

## Neue Abhängigkeiten nur mit Begründung

Ablago kommt mit sehr wenig fremdem Code aus – das schützt vor Angriffen über die Lieferkette und hält Wartung und Image klein. Eine **neue Laufzeit-Abhängigkeit** (npm-Paket unter `dependencies` oder Alpine-Paket per `apk add` im `Dockerfile`) kommt deshalb nur mit Begründung im Pull Request:

- **Wozu** wird sie gebraucht?
- **Warum nicht** mit Node.js-Bordmitteln oder den schon vorhandenen Abhängigkeiten und Werkzeugen?
- **Lizenz** – verträglich mit Apache-2.0?
- **Pflegezustand** – letzte Version, Zahl der Betreuer?
- **Eigene Abhängigkeiten** – was kommt mit ihr ins Image?

Die Vorlage für Pull Requests fragt danach; die Prüfung „Abhängigkeiten“ weist im PR auf neue Abhängigkeiten hin. Die heutige Liste mit Zweck steht im [Entwicklerhandbuch](https://help.ablago.app/entwickler/aktuell/abhaengigkeiten/#abhaengigkeiten).

## Stil und Abhängigkeiten prüfen

Vor dem Pull Request prüft `npm run pruefen` in rund einer Minute die schnellen Regeln (Release-Schnipsel, Formatierung, Bestandslisten – dasselbe wie der erste Job der CI). `npm run format` formatiert den Code (Prettier), und es laufen `npm run lint` (OXLint mit Typinformation) und `npm run lint:abh` (dependency-cruiser) ohne Fehler durch. Was es beim Einführen schon gab, steht in `lint-bestand.json` bzw. `.dependency-cruiser-known-violations.json` und meldet sich nicht – neuer Code ist voll streng, und die Listen dürfen nicht wachsen: **umtragen ja, hinzufügen nein**. Ausnahmen im Code nur mit Begründung (`// eslint-disable-next-line regel -- Grund`). Einzelheiten im [Entwicklerhandbuch](https://help.ablago.app/entwickler/aktuell/stil/).

## Grafiken und Bilder je Sprache

Grafiken mit Text gibt es je Sprache: `name.svg` auf Deutsch, `name.en.svg` auf Englisch (z. B. `personas-skala.svg` und `personas-skala.en.svg`, erzeugt von `docs/handbuch/werkzeuge/personas_grafiken.py`). `README.md` bindet die deutschen ein, `README.en.md` nur die `.en`-Fassungen. Einzige Ausnahme sind Bildschirmfotos der Oberfläche: Solange es sie nur auf Deutsch gibt (#357), zeigt `README.en.md` das deutsche Bild mit dem Hinweis, dass die Oberfläche derzeit nur Deutsch kann. Ein Test (`server/test/readme-sprachen.test.ts`) prüft das.

Mit einem Beitrag stellst du ihn unter die [Apache-2.0](LICENSE). Beim **ersten Pull Request** stimmst du dazu einmalig dem [Contributor License Agreement (CLA)](https://github.com/motom001/dms-grundlagen/blob/main/mitmachen/cla.md) zu: Ein Bot fragt im Pull Request danach, du antwortest mit einem Satz. Das gilt dann für alle Ablago-Repositories. Bitte keine echten Dokumente oder persönlichen Daten committen.

## Erst als Entwurf

Pull Requests als Entwurf öffnen, solange noch gepusht wird, und als *bereit zur Prüfung* markieren, wenn sie fertig sind: Die langen Prüfungen (volle Rauchtests, Image-Probe, Handbuch) laufen erst dann, und die Runner teilen sich alle Repositories (Entwicklerhandbuch → Loslegen → „Entwurf zuerst“).

## main bleibt grün

Wird `main` nach einem Merge rot, legt ein Workflow ein Issue „main ist rot“ an. Wer den Fehler verursacht hat, behebt ihn sofort; geht das nicht rasch, wird der Pull Request zurückgenommen (Revert) und der Fix folgt als neuer Pull Request (Entwicklerhandbuch → Loslegen → „main ist rot“).

Für den Umgang miteinander gilt unser [Verhaltenskodex](CODE_OF_CONDUCT.md).
