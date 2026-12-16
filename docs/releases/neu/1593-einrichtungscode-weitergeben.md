art: minor

## Neu

- **Einrichtungscode weitergeben** (#1593): Wer Ablago für jemand anderen aufsetzt, der von unterwegs einrichtet, kann einen Link schicken: Das Protokoll nennt `<Adresse von Ablago>/#einrichtungscode=…`, und wer den Link öffnet, überspringt den Schritt Einrichtungscode. Der Code steht hinter dem `#` und kommt so in kein Server- oder Proxy-Protokoll; Ablago nimmt ihn gleich aus der Adresszeile. Alternativ gilt mit `ABLAGO_EINRICHTUNGSCODE_WERT` ein eigener Code (mindestens 12 Buchstaben und Ziffern, 6 verschiedene) statt des zufälligen; Ablago schreibt ihn nicht ins Protokoll.
