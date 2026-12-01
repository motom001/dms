art: minor

## Neu

- **Ordner „Fristen“ und Ansichten unter Ansichten anderer Pakete** (#1517): Eine Ansicht eines Pakets darf unter einer Ansicht eines Pakets stehen, von dem es abhängt (`eltern: "basis:fristen"`). Eine Ansicht ohne Mappentypen ist ein Ordner: Ein Klick zeigt die Liste aller Unteransichten zusammen und klappt den Ordner in der Seitenleiste auf; ohne Unteransichten erscheint er nicht. Gibt es den Ordner nicht mehr, kommt die Ansicht nach oben, mit Hinweis in der Vorschau. Pakete, die das nutzen, setzen `dms:` auf diese Version.
- **Paket-Ansicht ganz oben** (#1518): `oben: true` setzt eine neue Ansicht an den Anfang ihrer Ebene, nach „Neue Post“ und „Favoriten“.

## Geändert

- **Ein Update verschiebt keine Ansicht mehr** (#1518): Eine Ansicht, die es in der Ablage schon gibt, behält beim Paket-Update ihren Platz und ihre Eltern, auch wenn das Paket sie jetzt woanders haben möchte, und auch beim Ersetzen durch die neue Fassung.
