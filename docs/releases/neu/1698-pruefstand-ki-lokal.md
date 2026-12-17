art: keine

## Für Entwickler

- **Prüfstand mit Ollama oder Claude auf dem eigenen Rechner** (#1698): `nas/start.sh` misst mit einem Befehl einen Lauf ohne und einen Lauf „ki-assistent“ mit KI-Assistent – Claude (Schlüssel nur beim Aufruf) oder Ollama im eigenen Container (`OLLAMA_MODELL=…`) bzw. im Heimnetz, wahlweise in einer bestimmten Version (`ABLAGO_VERSION`) und mit dem Demo-Satz aus einem lokalen Klon (`SATZ`). Mit KI nimmt der Prüfstand nur den Demo-Satz. Der Bericht zeigt dazu Zeit je Dokument (Mittel und 90 %), Aufrufe je Dokument, verworfene Antworten und den Vergleich mit dem Lauf ohne KI; den Dienst nur als Hostname.
