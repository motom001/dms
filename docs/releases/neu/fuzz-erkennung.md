art: patch

## Behoben

- **Erkennung bei sehr langen Texten** (#1839): Ablago findet Angaben auch in sehr langen Texten und sehr langen Zeilen schnell; vorher konnte die Erkennung bei solchen Dokumenten spürbar dauern.

## Für Entwickler

- **Fuzz-Tests der Dokument-Erkennung** (#1839): Zufällig veränderte Texte, E-Rechnungen und Antworten von Paketen gehen in die Erkennung, kurz in jeder CI und lang montags vor dem Release (Workflow *Fuzz-Tests*, vorher *Tests mit kaputten PDFs*).
