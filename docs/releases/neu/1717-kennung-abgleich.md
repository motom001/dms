art: minor

## Neu

- **Erkennung nach amtlicher Feldkennung** (#1717): Pakete können an einem Feld die Kennung eines Formulars nennen (`erkennung: { kennung: K }`), etwa auf der Zulassungsbescheinigung oder dem CoC. Ablago nimmt dann beim Ausfüllen aus dem Dokument den Wert neben oder unter der Kennung, in ihrer Spalte – auch Teile zusammengesetzter Werte (`teil`, etwa kW aus „85/6000“). Gilt nur, wenn der Mappentyp feststeht. An den Fahrzeugscheinen aus dem Demo-Satz liest Ablago so jedes Feld richtig.
- **Abgleich „steht im Dokument“** (#1717): Ein Auswahlfeld kann zeigen, ob Werte der verknüpften Mappe im Dokument stehen – etwa „Passt zum Fahrzeug“ bei einer ABE, gesucht werden Typgenehmigung und HSN/TSN (`abgleich: { verweis, felder }`). Nur „gefunden“ ist sicher; „nicht gefunden“ heißt selbst prüfen.
