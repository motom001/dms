art: minor

## Geändert

- **Mitgelieferte Automatisierungen laufen als ihr Paket** (#1247): Automatisierungen, die ein Paket mitbringt, laufen jetzt unter dem Dienstkonto dieses Pakets statt unter dem Systemkonto „Automatisierung“, mit genau den Rechten, die du dem Paket gegeben hast. Ein Paket ohne Code liest dabei die ganze Ablage (Sperren am Mappentyp gelten weiter) und ändert nur seine eigenen Mappentypen. Das gilt nach dem Update auch für bereits installierte Pakete. Fehlt dem Paket ein Recht, bricht die Automatisierung mit einem Grund ab, der das Paket nennt; ein Recht kommt dadurch nie stillschweigend dazu. Jeder Lauf steht auch im Verlauf des Pakets. Im Editor steht „Läuft als: …“, die Liste gruppiert auf Wunsch danach. Kopien bleiben deine eigenen und laufen weiter als „Automatisierung“.
