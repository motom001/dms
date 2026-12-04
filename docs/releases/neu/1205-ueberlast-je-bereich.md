art: minor

## Neu

- **Überlastschutz je IP-Bereich** (#1205): Anfragen ohne Anmeldung belegen je IP-Bereich höchstens 10 % der gleichzeitigen Plätze, ein Viertel bleibt immer für angemeldete Personen frei. Eine einzelne fremde Adresse kann deine Familie so nicht mehr aus Ablago aussperren. Hinter einem Reverse-Proxy braucht es dafür `TRUST_PROXY` wie bei der Anmeldesperre.
