-- Land an der Mappe (#2641): Kennung nach ISO 3166-1, wenn die Mappe zu einem anderen Land gehört als die Ablage, etwa das
-- in Österreich zugelassene Motorrad. NULL = Land der Ablage, wie bisher.
ALTER TABLE mappen ADD COLUMN land text;
