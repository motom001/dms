# Beispiel: Zusatzdienst „E-Rechnung“ neben Ablago

Damit **prüft** Ablago E-Rechnungen (XRechnung, ZUGFeRD/Factur-X) mit den amtlichen Werkzeugen der KoSIT und **zeigt sie lesbar an** – an der Post und am Dokument. Ohne den Dienst bleibt alles wie bisher: Ablago erkennt E-Rechnungen und belegt die Felder vor, die Datei selbst ist dann nur als XML zu sehen. Die ganze Anleitung steht im Administratorhandbuch unter **[E-Rechnung prüfen und anzeigen](https://help.ablago.app/admin/aktuell/e-rechnung/)**.

| Datei | wofür |
| --- | --- |
| [`docker-compose.yml`](docker-compose.yml) | der Dienst – baut sich beim ersten Start selbst, kein Port nach außen, kein Internet, Speichergrenze 1 GB |
| [`Dockerfile`](Dockerfile) | lädt Validator, Prüfregeln und Visualisierung der KoSIT in festen Versionen (mit Prüfsummen) und übersetzt den Dienst |
| [`ERechnungDienst.java`](ERechnungDienst.java) | der kleine Dienst um die Werkzeuge: `GET /status`, `POST /pruefen`, `POST /anzeigen` |
| [`dms-anbinden.yml`](dms-anbinden.yml) | Ergänzung für das Compose-Projekt von Ablago: hängt es ins gemeinsame Netz `dms-erechnung` |
| [`probe.sh`](probe.sh) | Probe der CI: baut, startet und fragt den Dienst aus dem Netz `dms-erechnung` |

Die Werkzeuge der KoSIT ([Validator](https://github.com/itplr-kosit/validator), [Prüfregeln XRechnung](https://github.com/itplr-kosit/validator-configuration-xrechnung), [Visualisierung](https://github.com/itplr-kosit/xrechnung-visualization)) stehen unter der Apache-2.0-Lizenz. Das Projekt veröffentlicht **kein eigenes Image**; es baut auf deinem Gerät aus dem offiziellen Java-Image (Eclipse Temurin).

## Kurz: so geht's

1. Diesen Ordner auf das Gerät kopieren, z. B. nach `/volume1/docker/dms-erechnung/` (alle Dateien außer `probe.sh` und `README.md` werden gebraucht).
2. Starten: `docker compose up -d --build` (oder in der Oberfläche des NAS als Projekt). Der erste Start lädt die Werkzeuge (rund 40 MB) und dauert ein paar Minuten.
3. Ablago ins Netz `dms-erechnung` hängen: [`dms-anbinden.yml`](dms-anbinden.yml) – mit `-f` dazunehmen oder die paar Zeilen in die Compose-Datei von Ablago übernehmen – und Ablago neu starten.
4. In Ablago: *Werkbank → E-Rechnung*, Adresse `http://e-rechnung:8080` eintragen, **Verbindung testen**, speichern.

## Was geprüft wird

- **XRechnung** (UBL und CII, auch Extension und CVD) nach den Regeln der KoSIT.
- **EN 16931** ohne XRechnung-Regeln, z. B. ZUGFeRD/Factur-X im Profil EN 16931 (COMFORT).
- Andere Profile (ZUGFeRD BASIC, EXTENDED, MINIMUM) prüft das Werkzeug nicht; Ablago zeigt dann „nicht geprüft“. Die lesbare Ansicht gibt es trotzdem.

## Warum kein Port nach außen?

Der Dienst hat keine Anmeldung. Deshalb hat das Beispiel **kein `ports:`**: Ablago erreicht ihn über das gemeinsame Docker-Netz `dms-erechnung`, und das Netz ist `internal` – der Dienst kommt nicht ins Internet und speichert nichts. Er läuft als `nobody`, ohne Rechte und mit schreibgeschütztem Dateisystem.

## Aktualisieren

Versionen und Prüfsummen stehen oben im [`Dockerfile`](Dockerfile). Für neue Prüfregeln (die KoSIT bringt sie meist zweimal im Jahr) Tag, Dateiname und Prüfsumme ändern, dann `docker compose up -d --build`. Die Probe der CI nennt die richtige Prüfsumme, wenn sie nicht passt; sie läuft außerdem jeden Monat, damit ein neues Java-Image auffällt.
