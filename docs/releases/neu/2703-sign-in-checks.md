art: patch
tipp: keiner – nichts zu bedienen

## Behoben

- **Ausnahmen beim Anmeldeschutz für IPv6** (#2703): „Nie sperren“ wirkt jetzt auch für IPv6-Adressen und -Netze. Bisher galten dort nur IPv4-Einträge. Unvollständige Netze wie `192.0.2.7/` nimmt das Feld nicht mehr an.

## Intern

- **Prüfungen bei der Anmeldung aus der gemeinsamen Basis** (#2703): Passwort, zweiter Faktor, Passkeys, Anmeldung über einen Anbieter und Anmeldeschutz prüft Ablago mit `@basis-app/server`. Passwörter, Code-Apps, Passkeys, Sitzungen und laufende Sperren gelten weiter; niemand muss sich neu anmelden.
