import { useEffect, useState } from 'react';
import { adresseImNetz, nurAufDiesemRechner } from '../../../shared/src/geraete';
import { anfrage } from '../api/anfrage';

/**
 * Adresse, unter der ein iPhone dieses Ablago erreicht (#2488). Läuft Ablago als Programm auf dem PC, steht im Browser
 * `127.0.0.1`: Das gilt nur dort. Ist es „Offen im Netzwerk“, kommt der Name des PCs an diese Stelle, sonst ist
 * `gesperrt` wahr. Bis das feststeht, `null`.
 */
export function useNetzadresse(): { adresse: string; gesperrt: boolean } | null {
  const hier = location.origin;
  const [lage, setLage] = useState(nurAufDiesemRechner(hier) ? null : { adresse: hier, gesperrt: false });
  const offen = lage === null;
  useEffect(() => {
    if (!offen) return;
    let aktiv = true;
    void anfrage<{ stufe: number | null; name?: string }>('GET', '/api/pc')
      .catch(() => ({ stufe: null, name: undefined }))
      .then(({ stufe, name }) => {
        if (aktiv) setLage({ adresse: name ? adresseImNetz(hier, name) : hier, gesperrt: stufe === 1 || stufe === 2 });
      });
    return () => {
      aktiv = false;
    };
  }, [offen, hier]);
  return lage;
}
