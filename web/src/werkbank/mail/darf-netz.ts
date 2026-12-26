import { useEffect, useState } from 'react';
import { betriebApi } from '../../api/betrieb';

/** „Auch im Netz“ (#1562) gilt auch für Ablago selbst; bis die Antwort da ist, fragt Ablago lieber. */
export function useDarfNetz(): boolean {
  const [darfNetz, setDarfNetz] = useState(false);
  useEffect(() => {
    betriebApi.darf().then(
      (d) => setDarfNetz(d.pakete === 'netz'),
      () => {},
    );
  }, []);
  return darfNetz;
}
