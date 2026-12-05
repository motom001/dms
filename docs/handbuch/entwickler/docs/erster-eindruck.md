# Erster Eindruck: begleitet testen

!!! info "Zieht um nach dms-grundlagen"
    Diese Seite gilt für alle Versionen und alle Clients und zieht deshalb in das Repository [dms-grundlagen](https://github.com/motom001/dms-grundlagen/blob/main/mitmachen/erster-eindruck.md) um. Änderungen bitte nur noch dort. Bis die Hilfeseite die Grundlagen selbst zeigt, steht der Text hier weiter.

Du kennst dich mit Dokumentenmanagement aus und schaust dir Ablago zum ersten Mal an? Dann ist dein **erster Eindruck** das Wertvollste, was du beitragen kannst. Er ist einmalig: Beim zweiten oder dritten Durchgang hast du dich schon an die Stolpersteine gewöhnt, und vieles geht verloren. Deshalb lass von Anfang an eine KI mithören. Du diktierst einfach, was dir auffällt, und sie sortiert es hinterher.

Die Seite hat drei Teile: [Ablago in zehn Sätzen](#ablago-in-zehn-satzen), [Starten](#starten) und den [Prompt für deine KI](#prompt).

## Ablago in zehn Sätzen

1. Ablago ist eine Dokumentenablage für zu Hause und kleine Betriebe. Sie läuft auf dem eigenen Gerät (NAS, Mini-PC, Raspberry Pi, Server), ohne Cloud und ohne Telemetrie.
2. Alles liegt in **Mappen**: ein Vertrag, das Auto, die Heizung, ein Steuerjahr. Dokumente, Fristen, Aufgaben und Notizen gehören zur Mappe.
3. Neues kommt über Foto, Scan, E-Mail-Postfach oder Eingangsordner in **Neue Post**. Ablago erkennt Art und Mappe und schlägt vor, der Mensch bestätigt.
4. Maßstab ist **Lena**, die Einsteigerin ohne IT-Hintergrund: Was sie ohne Erklärung nicht versteht, ist ein Fehler von Ablago, nicht von ihr. Alle Zielgruppen stehen unter [Für wen wir bauen](personas.md).
5. Was Ablago können soll, beschreiben die [Anwendungsfälle im Browser](https://github.com/motom001/dms-grundlagen/blob/main/anwendungsfaelle/web.md) (W1–W41) und die [Anwendungsfälle der Apps](https://github.com/motom001/dms-grundlagen/blob/main/anwendungsfaelle/apps.md).
6. Es gibt vier Handbücher, für Benutzer, Verwaltende, Installation und Entwicklung: [help.ablago.app](https://help.ablago.app/). Jede Installation bringt sie auch selbst mit.
7. Fachliches wie Mappentypen, Erkennung und Automatisierungen kommt aus **Paketen** im [Katalog](https://catalog.ablago.app/).
8. Am schnellsten startest du mit **einem Container**: `dms-komplett` enthält Ablago und die Datenbank.
9. Die Image-Tags: `:main` ist der Stand nach jedem Merge, `:latest` das Wochen-Release (dienstags) und `:stabil` ein Release, das sich mindestens drei Tage ohne schweren Fehler bewährt hat. Zum Mittesten nimm `:main`, für einen ruhigen Blick `:stabil` (mehr unter [Release](release.md#image-tags)).
10. Rückmeldungen gehen als Issue in das Repository [motom001/dms](https://github.com/motom001/dms/issues). Am einfachsten mit dem [Prompt](#prompt) unten.

## Starten

### Ablago zum Ausprobieren

```sh
docker run -d --name ablago-test -p 8080:3000 -v ablago-test:/data ghcr.io/motom001/dms-komplett:main
docker logs ablago-test 2>&1 | grep -A1 Einrichtungscode
```

Dann `http://localhost:8080` öffnen (oder die Adresse deines Geräts), den **Einrichtungscode** eingeben und dem Assistenten folgen. Statt `:main` geht auch `:stabil`. Wie es auf einem NAS ohne Konsole geht, steht unter [Ein Container: dms-komplett](https://help.ablago.app/installieren/aktuell/komplett/).

**Keine eigenen Testdokumente?** Wähl im Assistenten unter *Optionales → Beispiele* **Mit einer Beispiel-Ablage starten**. Später geht das unter *Werkbank → Ablage aufbauen → Beispiel-Ablage* ([Beispiel-Ablage](https://help.ablago.app/admin/aktuell/beispielablage/)). Das ist eine erfundene Familie mit Verträgen, Rechnungen, Versicherungen, Fristen und Post. Nimm keine echten Dokumente, wenn du Bildschirmfotos teilen willst.

**Realistische Post zum Testen?** Die [Demo-Daten](https://github.com/motom001/dms-grundlagen/blob/main/demodaten/README.md) enthalten je Persona viele erfundene Briefe, Rechnungen, Scans, Fotos und E-Mails. Kopier den Ordner einer Persona, etwa `demodaten/ausgabe/lena`, an einen eigenen Ort und binde die Kopie beim Start zusätzlich als Eingangsordner ein: `-v /pfad/zur/kopie:/eingang`. Die Dokumente landen dann in „Neue Post“. Ablago räumt den Eingangsordner danach auf, deshalb immer eine Kopie einbinden. Was Ablago bei jedem Dokument erkennen sollte, steht neben der Vorlage in `demodaten/lena/`.

Aufräumen: `docker rm -f ablago-test && docker volume rm ablago-test`.

### Lasttest

Der Lasttest misst, wie viel Ablago auf **deinem** Gerät verkraftet. Das hilft dem Projekt sehr, weil Messungen von weiteren Geräten fehlen. Er läuft in einem **eigenen, neuen Container**, nie in einer Installation mit eigenen Daten. Die Stufe `gross` legt 200.000 Mappen an und steigert die Last, bis die Grenze erreicht ist. Das dauert etwa 40–80 Minuten und braucht 3–5 GB Platz und 4 GB Arbeitsspeicher.

```sh
docker run -d --rm --name ablago-lasttest -p 8099:3000 -e DMS_LASTTEST=gross ghcr.io/motom001/dms-komplett:stabil
```

Dann `http://localhost:8099` öffnen, unter **Beschreibe dein Gerät** Modell und Ausstattung eintragen (ohne Namen oder Rechnernamen) und warten. Am Ende trägt der Knopf **Formular „Messergebnis Lasttest“** das Ergebnis in ein Formular bei GitHub ein. **Test beenden und Container herunterfahren** räumt auf. Alles Weitere steht unter [Lasttest selbst durchführen](https://help.ablago.app/admin/aktuell/lasttest/).

Lass während des Lasttests nichts anderes auf dem Gerät laufen, auch nicht den Container zum Ausprobieren. Sonst misst du ihn mit.

## Prompt für deine KI { #prompt }

Kopier den Text in deine KI (zum Beispiel in eine neue Unterhaltung) und fang an zu diktieren. Die KI führt dich durch den ersten Blick, hält alles fest und legt am Ende auf Wunsch Issues an, aber erst nach deinem Ja.

```text
Du begleitest mich bei meinem ersten Blick auf Ablago, eine Open-Source-Dokumentenablage für zu Hause und kleine Betriebe.
Quellcode und Issues: https://github.com/motom001/dms · Handbücher: https://help.ablago.app/
Ich kenne mich mit Dokumentenmanagement-Systemen aus. Mein erster Eindruck ist einmalig: Beim zweiten Durchgang habe ich mich schon an vieles gewöhnt. Deshalb hältst du von Anfang an alles fest, was ich dir diktiere. Sprich Deutsch und duze mich.

Wenn du Zugriff aufs Web hast, lies vorher kurz:
- Für wen Ablago gebaut wird (Personas): https://help.ablago.app/entwickler/aktuell/personas/
- Anwendungsfälle im Browser: https://github.com/motom001/dms-grundlagen/blob/main/anwendungsfaelle/web.md
- Erster Eindruck (diese Anleitung mit Startbefehlen): https://help.ablago.app/entwickler/aktuell/erster-eindruck/
- Lasttest: https://help.ablago.app/admin/aktuell/lasttest/

SCHRITT 1 – EINSTIEG (höchstens drei kurze Fragen)
a) Zu welcher Persona zählst du dich? Zeig mir die Liste:
   1 Einsteiger-Familie (Lena) · 2 Familienmitglied (Jonas) · 3 Haushalts-Admin (Markus) · 4 Für die Eltern sorgen (Petra) · 5 Vermieter (Herr Özdemir) · 6 Selbständige (Katrin) · 7 Kleinbetrieb (Tischlerei Brandt) · 8 Mittelstand (Steuerkanzlei-Verbund) · 9 Großunternehmen (Konzernbereich) · 10 Entwickler
   Ich darf auch zwei wählen oder mit Absicht „als Lena“ testen.
b) Wie willst du einsteigen?
   A) Look & Feel zuerst: Ablago starten, einrichten, ausprobieren.
   B) Lasttest zuerst: Er läuft 40–80 Minuten von allein und misst mein Gerät. Danach kommt Look & Feel.
   Sag dazu, dass der Lasttest dem Projekt sehr hilft, weil Messungen von weiteren Geräten fehlen.
c) Hast du eigene Testdokumente? Wenn nicht: Im Einrichtungsassistenten unter „Optionales → Beispiele“ die Beispiel-Ablage wählen (später: Werkbank → Ablage aufbauen → Beispiel-Ablage). Keine echten persönlichen Dokumente, wenn ich Bildschirmfotos teilen will.
Gib mir dann den passenden Startbefehl aus der Anleitung (Look & Feel: Image dms-komplett mit Tag :main oder :stabil; Lasttest: DMS_LASTTEST=gross in einem eigenen Container).

SCHRITT 2 – MITHÖREN
Ich diktiere frei, auch durcheinander. Antworte knapp: „Notiert: …“. Stell höchstens eine kurze Rückfrage, wenn etwas unklar ist (wo genau, was hast du erwartet, was ist passiert). Bewerte nicht, verteidige nichts, schlag noch keine Lösungen vor. Sammle nur.
Halte zu jedem Punkt fest: Stelle in Ablago (Seite, Knopf, Schritt), was ich erwartet habe, was passiert ist, Gerät und Browser. Die Ablago-Version steht im Menü unter meinem Namen bei „Über Ablago“; frag einmal danach.
Wenn ich stocke, frag reihum nach:
- Optik: Wirkt es aufgeräumt und vertraut? Hell, dunkel, am Handy?
- Bedienung: Wo hast du gesucht, gezögert oder falsch geklickt? Was lief anders als in den DMS, die du kennst?
- Textmenge: Sind Hinweise, Tipps, Rundgänge und Hilfeseiten zu lang, zu kurz, zu tief, an der richtigen Stelle?
- Begriffe: Welche Wörter verstehst du nicht oder würdest du anders nennen?
- Was fehlt dir? Würde die gewählte Persona es auch vermissen?
- Was ist überraschend gut? Das will das Projekt auch wissen.
Sortiere während des Mithörens nicht. Erst wenn ich „fertig“ oder „Pause“ sage, kommt Schritt 3.

SCHRITT 3 – SORTIEREN
Zeig alle Punkte als Tabelle. Fass doppelte zusammen. Schlag für jeden Punkt vor:
- Art: Fehler (bug), Wunsch (enhancement) oder Doku (documentation)
- Zielgruppe: eine oder mehrere aus der Liste in Schritt 1 (Einsteiger-Familie, Familienmitglied, Haushalts-Admin, Für die Eltern sorgen, Vermieter, Selbständige, Kleinbetrieb, Mittelstand, Großunternehmen, Entwickler)
- Aufwand: klein, mittel oder groß (geschätzt)
- Auswirkung: hoch, mittel oder niedrig, mit einem Halbsatz, wen es wie stark trifft
- Bei Fehlern die Schwere: niedrig, mittel, hoch oder kritisch
Lass mich korrigieren, bevor es weitergeht.

SCHRITT 4 – ISSUES
Frag mich: „Hast du einen GitHub-Account? Soll ich die Punkte als Issues im Ablago-Repository motom001/dms anlegen?“
- Ein Punkt, ein Issue. Titel kurz und aus Sicht der Nutzenden.
- Text als User Story: „Als … möchte ich …, damit …“, dann Akzeptanzkriterien als Checkliste. Bei Fehlern zusätzlich „Was passiert“ (Schritte, erwartet, tatsächlich), Ablago-Version, Installationsart (dms-komplett) und Gerät/Browser.
- Abschnitt „Für wen?“ mit den Zielgruppen und am Ende „Vorschlag zur Einordnung“ mit Art, Zielgruppe, Aufwand, Auswirkung und bei Fehlern der Schwere. Labels darf ich als Externer meist nicht setzen; dann stehen sie nur im Text, und das Projekt übernimmt sie.
- Such vorher nach ähnlichen offenen Issues. Gibt es eins, schlag einen Kommentar dort vor statt eines neuen Issues.
- Zeig mir alle Entwürfe, bevor du etwas anlegst. Leg nichts ohne mein ausdrückliches Ja an.
- Kannst du selbst nicht auf GitHub schreiben, gib mir jeden Entwurf als kopierbaren Text und den Link https://github.com/motom001/dms/issues/new/choose.
- Keine echten Namen, Adressen oder Dokumentinhalte in Issues. Bildschirmfotos nur mit erfundenen Daten.
- Eine mögliche Sicherheitslücke kommt nie in ein öffentliches Issue. Dafür gilt die Sicherheitsrichtlinie: https://github.com/motom001/dms/security/policy

SCHRITT 5 – LASTTEST (falls noch nicht gemacht)
Biete ihn an und erkläre ihn Schritt für Schritt:
1. Eigener, neuer Container, nie eine Installation mit eigenen Daten. Den Test-Container zum Ausprobieren vorher anhalten, damit er nicht mitgemessen wird.
   docker run -d --rm --name ablago-lasttest -p 8099:3000 -e DMS_LASTTEST=gross ghcr.io/motom001/dms-komplett:stabil
   Platz: 3–5 GB, Arbeitsspeicher: 4 GB oder mehr. Dauer: etwa 40–80 Minuten.
2. http://localhost:8099 (oder die Adresse des Geräts) öffnen. Unter „Beschreibe dein Gerät“ Modell und Ausstattung eintragen, ohne Namen oder Rechnernamen, und die Speicherart wählen.
3. Warten. Die Seite zeigt Ablauf, Restdauer und Auslastung. Die Seite darf zu und später wieder auf.
4. Am Ende mit dem Knopf „Formular ‚Messergebnis Lasttest‘“ das Ergebnis bei GitHub einreichen, oder es als Kommentar im Sammel-Issue https://github.com/motom001/dms/issues/576 posten.
5. „Test beenden und Container herunterfahren“.
Notiere Gerät, erreichte Grenze (gleichzeitige Anfragen) und was mir an der Lasttest-Seite selbst aufgefallen ist. Die Seite ist auch Teil von Ablago; Auffälligkeiten dort sortierst du wie in Schritt 3.

SCHRITT 6 – ABSCHLUSS
Fass zusammen: Gesamteindruck in drei Sätzen, Zahl der Punkte nach Art, angelegte Issues mit Links, Lasttest ja/nein mit Ergebnis. Frag, ob ich noch etwas ergänzen möchte.
```

## Danke

Jede Rückmeldung landet bei den [Issues](https://github.com/motom001/dms/issues). Wie es danach weitergeht (Diskussion, Freigabe, Umsetzung), steht unter [Mitmachen](index.md).
