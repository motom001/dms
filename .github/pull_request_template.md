<!-- Was ändert sich, welches Issue schließt es? GitHub schließt das Issue nur mit den englischen Wörtern (Closes, Fixes, Resolves); damit setzt es auch den Status des Issues (In progress, In review). Erst als Entwurf öffnen. -->

Closes #

- [ ] Benutzer- und Administratorhandbuch angepasst (sofern sichtbar)
- [ ] Release-Notiz `docs/releases/neu/<branch>.md` mit `art:` angelegt (rein interne Änderungen: `art: keine`); die Versionsnummer vergibt das Release
- [ ] Neue Funktion: Tipp in `shared/entdecken/tipps.yaml` mit `issue:` und `ab_version: naechste`, sonst `tipp: keiner – <Grund>` in der Release-Notiz
- [ ] Prüfung nötig: Sicherheit / Qualität / keine (wie das Label `prüfen: …` am Issue)
- [ ] Neue oder geänderte sichtbare Funktion: Video in `docs/handbuch/videos/` ergänzt oder angepasst (`videos.json`, `filme.mjs`)
- [ ] README geprüft: stimmen „Was es kann – in Kürze“ und der Schnellstart noch?

## Neue Abhängigkeiten

<!-- Neue Laufzeit-Abhängigkeit (npm `dependencies`, `apk add` im Dockerfile)? Dann je Abhängigkeit die Fragen beantworten (siehe CONTRIBUTING.md), sonst „keine“ stehen lassen. -->

keine

<!--
- Name:
- Wozu:
- Warum nicht mit Node.js-Bordmitteln oder vorhandenen Abhängigkeiten:
- Lizenz (verträglich mit Apache-2.0?):
- Pflegezustand (letzte Version, Zahl der Betreuer):
- Eigene Abhängigkeiten:
-->
