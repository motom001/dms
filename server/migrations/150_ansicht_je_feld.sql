-- Dynamische Ansicht (#2652): Kennung des Felds, nach dem die Ansicht je Wert einen Eintrag zeigt. NULL = eine Ansicht wie bisher.
ALTER TABLE sichten ADD COLUMN je_feld text;
