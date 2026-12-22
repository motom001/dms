art: patch

## Verbessert

- **Pakete belegen weniger Arbeitsspeicher** (#2332): Große Daten wie die Sprachen der Texterkennung lädt Ablago erst, wenn ein Paket sie braucht, und gibt den Speicher 2 Minuten nach der letzten Arbeit wieder frei. Ein Paket mit 120 MB Daten belegt in Ruhe rund 10 statt 260 MB. Das hilft vor allem auf kleinen Geräten wie einem Raspberry Pi.
