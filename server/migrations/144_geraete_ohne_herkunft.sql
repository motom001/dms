-- Meine Geräte: Heimnetz oder von außen ist kein Zeichen von Vertrauen und wird nicht mehr gemerkt. Die Spalten bleiben leer
-- stehen, damit während eines Updates auch die vorige Version noch schreiben kann.
UPDATE api_schluessel SET herkunft_erst = NULL, herkunft_zuletzt = NULL
  WHERE herkunft_erst IS NOT NULL OR herkunft_zuletzt IS NOT NULL;
