art: patch

## Verbessert

- **Name ohne Komma am Ende** (#2472): Endet der Name einer Organisation auf ein Satzzeichen, etwa „Beispiel Versicherung AG,“, bietet Ablago beim nächsten Brief dieser Firma die Korrektur an.

## Behoben

- **Falscher Anbieter bei Firmen eines Konzerns** (#2472): Nutzen mehrere Firmen dieselbe IBAN oder Umsatzsteuer-Id, galt die gefundene als sicher, auch wenn im Briefkopf eine andere stand. Jetzt geht die Organisation mit dem Namen aus dem Briefkopf vor. Gibt es sie noch nicht, bietet Ablago an, sie anzulegen, und stellt die gefundene mit einem Hinweis nur noch zur Wahl, statt sie einzutragen. Das gilt beim Ausfüllen und in Neue Post.
- **Absenderzeile mit Komma** (#2472): Ablago erkennt den Absender auch in Zeilen wie „Beispiel Versicherung AG, Postanschrift: 12345 Musterstadt“.
