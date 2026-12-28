-- Neue Mappe aus einer Ansicht (#2651): Feld → Wert, mit dem eine dort angelegte Mappe beginnt. NULL = nur, was sich aus
-- den Bedingungen ergibt.
ALTER TABLE sichten ADD COLUMN vorbelegung jsonb;
