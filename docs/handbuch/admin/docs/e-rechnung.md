# E-Rechnung prüfen und anzeigen

E-Rechnungen (XRechnung, ZUGFeRD/Factur-X) **erkennt** Ablago von sich aus und übernimmt daraus Rechnungsnummer, Datum, Fälligkeit, Beträge und den Rechnungssteller beim Zuordnen ([Aus Dokument ausfüllen](https://help.ablago.app/benutzer/aktuell/mappen/)). **Prüfen** und **lesbar anzeigen** kann Ablago sie mit einem **Zusatzdienst**: einem kleinen Container neben Ablago mit den amtlichen Werkzeugen der KoSIT (Koordinierungsstelle für IT-Standards) – dem Validator mit den Prüfregeln für XRechnung und der Visualisierung.

Danach steht an jeder E-Rechnung, ob sie gültig ist („Gültige E-Rechnung“, „E-Rechnung mit 2 Fehlern“), und **Lesbar anzeigen** öffnet sie als übersichtliche Seite. Eine XRechnung als `.xml` zeigt Ablago gleich lesbar statt „lässt sich nicht anzeigen“. Das Original bleibt das archivierte Dokument.

Ohne den Dienst bleibt alles wie bisher. Java kommt nicht ins Image von Ablago.

## Was du brauchst

- Docker mit Compose auf dem Gerät, auf dem Ablago läuft.
- Beim **ersten Start** Internet: Der Dienst baut sich auf deinem Gerät und lädt die Werkzeuge (rund 40 MB) in festen Versionen, jede mit Prüfsumme. Danach braucht er **kein Internet** mehr.
- Rund **500 MB Arbeitsspeicher** (das Beispiel begrenzt den Container auf 1 GB).

## Einrichtung Schritt für Schritt { #einrichtung }

### 1. Zusatzdienst starten

1. Lege einen Ordner an, z. B. `/volume1/docker/dms-erechnung/`, und lege die Dateien aus dem Beispiel [`deploy/beispiele/e-rechnung/`](https://github.com/motom001/dms/tree/main/deploy/beispiele/e-rechnung) hinein: `docker-compose.yml`, `Dockerfile`, `ERechnungDienst.java` (und `dms-anbinden.yml` für Schritt 2).
2. Starte das Projekt – auf der Kommandozeile im Ordner mit `docker compose up -d --build`, in der Oberfläche des NAS als neues Projekt (Name z. B. `dms-erechnung`). Der erste Start dauert ein paar Minuten.
3. Bereit ist der Dienst, wenn Docker ihn als **healthy** zeigt (`docker compose ps`).

Das Projekt legt das Docker-Netz **`dms-erechnung`** an. Es ist `internal`: Der Dienst kommt nicht ins Internet und hat **keinen Port nach außen**. Er hat keine Anmeldung – deshalb erreicht ihn nur, wer im selben Netz hängt.

### 2. Ablago ins Netz `dms-erechnung` hängen

Ergänze in der Compose-Datei **von Ablago** beim Dienst `app` (bei `dms-komplett` heißt er `dms`) die Netze und am Ende den Block `networks:` – oder nimm [`dms-anbinden.yml`](https://github.com/motom001/dms/blob/main/deploy/beispiele/e-rechnung/dms-anbinden.yml) mit `-f` dazu:

```yaml
services:
  app:
    networks:
      - default
      - dms-erechnung

networks:
  dms-erechnung:
    external: true
```

Starte Ablago danach neu. Den Zusatzdienst zuerst starten: Er legt das Netz an.

### 3. In Ablago eintragen

*Werkbank → Pakete → Von Ablago mitgeliefert → E-Rechnung lesen*, Abschnitt **Prüfen und lesbar anzeigen (Zusatzdienst)**: Adresse `http://e-rechnung:8080` eintragen, **Verbindung testen** (zeigt die Version der Prüfregeln), **Speichern**. Ein leeres Feld schaltet den Dienst wieder ab.

## Was geprüft wird { #was-geprueft-wird }

- **XRechnung** in UBL und CII (auch Extension und CVD) nach den Regeln der KoSIT.
- **EN 16931** ohne XRechnung-Regeln, z. B. ZUGFeRD/Factur-X im Profil EN 16931 (COMFORT) oder UBL nach EN 16931.
- Für andere Profile (ZUGFeRD BASIC, EXTENDED, MINIMUM) gibt es in den Werkzeugen keine Regeln. Ablago schreibt dann „für dieses Format gibt es keine Prüfregeln“; die lesbare Ansicht gibt es trotzdem.

Das Ergebnis merkt sich Ablago einen Tag lang je Datei; es geht nicht in die Datenbank und nicht in die Sicherung.

## Was an den Dienst geht

Nur das XML der E-Rechnung – aus einer `.xml`-Datei oder aus dem PDF ausgepackt –, wenn jemand die E-Rechnung öffnet, der sie lesen darf. Der Dienst speichert nichts. Die lesbare Ansicht ist HTML der KoSIT; Ablago nimmt die Skripte heraus und zeigt sie in einer Sandbox, die nichts nachlädt und nichts ausführt.

## Aktualisieren

Neue Prüfregeln bringt die KoSIT meist zweimal im Jahr. Versionen und Prüfsummen stehen oben im `Dockerfile` des Beispiels; mit einem neuen Stand des Beispiels baust du neu: `docker compose up -d --build`. Das Ablago-Projekt prüft das Beispiel jeden Monat in seiner CI.

## Wenn es nicht geht { #fehlersuche }

- **„Der Zusatzdienst E-Rechnung ist nicht erreichbar“:** Läuft der Container (`docker compose ps`)? Hängt Ablago im Netz `dms-erechnung` (Schritt 2) und wurde danach neu gestartet?
- **„Unter dieser Adresse antwortet kein Zusatzdienst E-Rechnung“:** Die Adresse zeigt auf einen anderen Dienst. Richtig ist `http://e-rechnung:8080`.
- **Bau bricht ab mit „Prüfsumme falsch“:** Eine heruntergeladene Datei passt nicht zur festen Version. Nimm den aktuellen Stand des Beispiels.
