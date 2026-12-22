-- „Neu starten“ und „Neu erzeugen“ der Texterkennung (#2345): Der Wunsch, ein Dokument ausdrücklich neu zu erkennen, stand
-- nur im Speicher des Prozesses, der den Klick bekam. Die Warteschlange arbeitet aber der Leiter ab; er las dann wieder
-- nur die vorhandene Textebene.
--
-- ocr_neu: ausdrücklich neu erkennen, bis ein Ergebnis da ist. ADD COLUMN mit fester Vorgabe schreibt die Tabelle nicht um.
ALTER TABLE dokumente ADD COLUMN ocr_neu boolean NOT NULL DEFAULT false;
