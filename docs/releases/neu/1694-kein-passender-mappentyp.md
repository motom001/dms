art: minor

## Neu

- **Kein passender Mappentyp** (#1694): Bei Werbung, Newslettern oder Kundenzeitschriften wählt „Wohin gehört das?“ keinen Mappentyp mehr vor, sondern sagt, warum: „Kein Mappentyp passt sicher genug“ oder „Das sieht nach Werbung aus“. Die Post bleibt in *Neue Post*, bis du entscheidest; solche Post legt Ablago auch bei „Alles erledigen, ich prüfe danach“ nie von sich aus ab. Hinweise auf Werbung (etwa „Newsletter abbestellen“, „Gutscheincode“) bringt ein Regionspaket mit (neue Angabe `werbung` in `inhalt/region.yaml`); ab zwei verschiedenen Hinweisen spricht das gegen jeden Mappentyp. Der Prüfstand zählt neu „ohne passenden Typ: richtig nichts vorgeschlagen“.
