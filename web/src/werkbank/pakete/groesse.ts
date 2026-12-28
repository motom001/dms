import { gebietsschema } from '../../../../shared/src/sprache';

/** Größe eines Downloads in Worten: „740 KB“, „3,4 MB“. */
export const groesseText = (b: number) =>
  b >= 1048576
    ? `${(b / 1048576).toLocaleString(gebietsschema(), { maximumFractionDigits: 1 })} MB`
    : `${Math.max(1, Math.round(b / 1024))} KB`;
