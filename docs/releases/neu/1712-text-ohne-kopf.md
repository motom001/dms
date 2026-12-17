art: minor

## Für Entwickler

- **Text ohne Kopf für Vektoren** (#1712): `GET /dokumente/{id}/volltext?fuer=vektor` liefert neben `text` auch `textOhneKopf` – den Text ohne Namen und Anschriftfeld des Haushalts und der eigenen Organisation, ohne Absenderzeile, Briefkopf und Fußzeile des Absenders. `dms:vektor` mit `art: "dokument"` bekommt ihn ebenso. Pakete mit Vektoren können ihn nehmen, damit Briefe über ihren Inhalt ähnlich sind statt über Absender und Anschrift; ältere Pakete merken nichts davon.

## Verbessert

- **Handbuch** (#1712): Administratorhandbuch, „Mehrere Pakete mit Vektoren“: Das zweite Paket heißt **KI lokal – Ähnlichkeit Stufe 2**.
