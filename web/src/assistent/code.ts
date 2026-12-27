import { setzeEinrichtungscode } from '../api/anfrage';
import { einrichtungApi } from '../api/einrichtung';

/** Einrichtungscode (#119) prüfen und ab dann mitschicken; ein falscher wird verworfen und wirft den Grund. */
export async function pruefeCode(code: string) {
  setzeEinrichtungscode(code);
  try {
    await einrichtungApi.einrichtungCode();
  } catch (e) {
    setzeEinrichtungscode(null);
    throw e;
  }
}
