art: patch

## Behoben

- **Linux-Paket mit Node.js 26.15.1**: Zu v0.355.0 fehlte das Linux-Paket, weil die Probe des Pakets die Vorversion mit dem neuen Rauchtest einrichtete. Jetzt richtet sie die Vorversion mit deren eigenem Rauchtest ein; das Paket kommt wieder ans Release und ins Paketlager, mit der Korrektur in `JSON.parse()` (CVE-2026-143945).
