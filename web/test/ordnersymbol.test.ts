/** Datei für das Ordnersymbol unter Windows (#2582): nur das Laufwerk, nur mit sicherem Servernamen, zurücknehmbar. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { laufwerkServer, ordnersymbolDatei } from '../src/profil/ordnersymbol';

const ZONEN = 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings\\ZoneMap\\Domains';

describe('Ordnersymbol unter Windows (#2582)', () => {
  it('trägt nur das Laufwerk als vertrauenswürdig ein (Schema file, Zone 2)', () => {
    assert.equal(
      ordnersymbolDatei('https://ablago.example.org/webdav/'),
      `Windows Registry Editor Version 5.00\r\n\r\n[${ZONEN}\\ablago.example.org@SSL]\r\n"file"=dword:00000002\r\n`,
    );
  });
  it('nimmt genau diesen Eintrag zurück', () => {
    assert.equal(
      ordnersymbolDatei('https://ablago.example.org:8443/webdav/', true),
      `Windows Registry Editor Version 5.00\r\n\r\n[-${ZONEN}\\ablago.example.org@SSL@8443]\r\n`,
    );
  });
  it('Umlaute im Namen kommen in der Schreibweise des Netzes', () => {
    assert.equal(laufwerkServer('https://müller.example/webdav/'), 'xn--mller-kva.example@SSL');
  });
  it('ohne https, mit IP-Adresse oder fremden Zeichen gibt es keine Datei', () => {
    for (const a of [
      'http://ablago.example.org/webdav/',
      'https://192.0.2.7/webdav/',
      'https://[2001:db8::1]/webdav/',
      'https://a]b/',
      'https://a"b.example/',
      '',
    ])
      assert.equal(ordnersymbolDatei(a), null, a);
  });
});
