art: minor

## Neu

- **Meine Geräte** (#1922): Mein Konto hat einen eigenen Bereich für die Programme und Geräte, die du mit Ablago verbindest. Je Gerät steht, wann es zuletzt benutzt wurde und ob es aus deinem Heimnetz oder von außen kam; **Trennen** wirkt sofort. Kommt ein Gerät aus dem Heimnetz plötzlich von außen, steht es oben mit „Warst du das?“, und nach 90 Tagen ohne Nutzung schlägt Ablago vor, es zu trennen. **Neues Gerät verbinden** fragt, was du verbinden möchtest: zuerst ein Mailprogramm oder „Etwas anderes / für Fachleute“ (die bisherigen API-Schlüssel).
- **Mail aus Thunderbird in Neue Post** (#1921): Ablago ist bereit für die Thunderbird-Erweiterung „An Ablago“. Thunderbird zeigt einen Code, du bestätigst ihn in Ablago, und Thunderbird bekommt einen Schlüssel der neuen Stufe **Post einliefern**: Er darf nur E-Mails in deine Neue Post legen und kann sonst nichts lesen. Für Fachleute: `POST /api/v1/post/maildatei`, `GET /api/v1/post/maildatei/{id}` und Koppeln per Code unter `/api/v1/geraete/koppeln`.
