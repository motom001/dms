/**
 * Ausgangsmaterial für die Fuzz-Tests der Erkennung: erfundene Briefe, Mappentypen, vorhandene Mappen und E-Rechnungen
 * (XRechnung als CII und UBL) – dazu die Veränderungen, die daraus kaputte, seltsame oder bösartige Eingaben machen.
 * Alle Namen, Nummern und Adressen sind erfunden (Personas, example.org, Test-IBAN).
 */
import type { Feld } from '../../../shared/src/model';
import type { Zufall } from './zufall';

/* ---------- Mappentypen und Mappen ---------- */

type Typ = { id: string; name: string; beschriftungen?: Record<string, { name?: string }>; felder: Feld[] };

export const TYPEN: Typ[] = [
  {
    id: 'rechnung',
    name: 'Rechnung',
    beschriftungen: { en: { name: 'Invoice' } },
    felder: [
      {
        key: 'nummer',
        label: 'Rechnungsnummer',
        typ: 'text',
        wiederfinden: true,
        erkennung: { art: 'nummer', hinweis: 'Muster R-####-####' },
      },
      { key: 'datum', label: 'Rechnungsdatum', typ: 'datum', erkennung: {} },
      { key: 'betrag', label: 'Gesamtbetrag', typ: 'betrag', negativ: true, erkennung: {} },
      { key: 'iban', label: 'IBAN', typ: 'text', format: 'iban', wiederfinden: true, erkennung: {} },
      { key: 'faellig', label: 'Fällig am', typ: 'datum', erkennung: { woerter: { vor: ['zahlbar bis', 'fällig am'] } } },
      { key: 'steuersatz', label: 'Steuersatz', typ: 'prozent', erkennung: {} },
      { key: 'aussteller', label: 'Aussteller', typ: 'referenz', zielTypen: ['kontakt'], erkennung: { art: 'verweis' } },
      { key: 'vertrag', label: 'Vertrag', typ: 'referenz', zielTypen: ['vertrag'], erkennung: { art: 'verweis' } },
    ],
  },
  {
    id: 'vertrag',
    name: 'Vertrag',
    beschriftungen: { en: { name: 'Contract' } },
    felder: [
      { key: 'vertragsnummer', label: 'Vertragsnummer', typ: 'text', wiederfinden: true, erkennung: { art: 'nummer' } },
      { key: 'beginn', label: 'Beginn', typ: 'datum', erkennung: {} },
      { key: 'ende', label: 'Ende', typ: 'datum', erkennung: { endeVon: 'beginn' } },
      { key: 'kuendigungsfrist', label: 'Kündigungsfrist', typ: 'zeitraum', erkennung: {} },
      { key: 'beitrag', label: 'Monatlicher Beitrag', typ: 'betrag', erkennung: {} },
      {
        key: 'art',
        label: 'Vertragsart',
        typ: 'auswahl',
        optionen: ['strom', 'mobilfunk', 'versicherung'],
        erkennung: {
          art: 'auswahl',
          woerter: { jeOption: { strom: ['Strom', 'kWh'], mobilfunk: ['Tarif', 'SIM'], versicherung: ['Police'] } },
        },
      },
      { key: 'partner', label: 'Vertragspartner', typ: 'referenz', zielTypen: ['kontakt'], erkennung: { art: 'verweis' } },
    ],
  },
  {
    id: 'kontakt',
    name: 'Kontakt',
    felder: [
      { key: 'name', label: 'Name', typ: 'text', erkennung: { art: 'name' } },
      { key: 'email', label: 'E-Mail', typ: 'text', format: 'email', wiederfinden: true, erkennung: {} },
      { key: 'telefon', label: 'Telefon', typ: 'text', format: 'telefon', erkennung: {} },
      { key: 'internet', label: 'Internetseite', typ: 'text', format: 'internetseite', wiederfinden: true, erkennung: {} },
      { key: 'ustid', label: 'USt-IdNr.', typ: 'text', wiederfinden: true, erkennung: { art: 'ustid' } },
      { key: 'strasse', label: 'Straße', typ: 'text', erkennung: { art: 'strasse' } },
      { key: 'plz', label: 'PLZ', typ: 'text', format: 'plz', erkennung: {} },
      { key: 'ort', label: 'Ort', typ: 'text', erkennung: { art: 'ort' } },
      {
        key: 'kundennummer',
        label: 'Kundennummer',
        typ: 'text',
        wiederfinden: true,
        erkennung: { art: 'nummer', hinweis: 'Muster 100-####' },
      },
    ],
  },
  {
    id: 'hu',
    name: 'Hauptuntersuchung',
    felder: [
      { key: 'kennzeichen', label: 'Kennzeichen', typ: 'text', wiederfinden: true, erkennung: { art: 'nummer' } },
      { key: 'naechste', label: 'Nächste Hauptuntersuchung', typ: 'datum', genauigkeit: 'monat', erkennung: {} },
      { key: 'km', label: 'Kilometerstand', typ: 'zahl', erkennung: { woerter: { vor: ['km-Stand'] } } },
    ],
  },
];

export const MAPPEN = [
  {
    id: 'k1',
    typId: 'kontakt',
    werte: {
      name: 'Stadtwerke Musterstadt GmbH',
      email: 'service@stadtwerke.example.org',
      kundennummer: '100-4711',
      internet: 'stadtwerke.example.org',
    },
  },
  { id: 'k2', typId: 'kontakt', werte: { name: 'Beispielfunk AG', ustid: 'DE123456789', kundennummer: '7700-01' } },
  { id: 'v1', typId: 'vertrag', werte: { vertragsnummer: 'V-2025-0815', partner: 'k1', art: 'strom' } },
  { id: 'r1', typId: 'rechnung', werte: { nummer: 'R-2026-0042', iban: 'DE89370400440532013000', aussteller: 'k1', vertrag: 'v1' } },
  { id: 'h1', typId: 'hu', werte: { kennzeichen: 'MU-LM 123' } },
];

/* ---------- Briefe ---------- */

export const BRIEFE: string[] = [
  `Stadtwerke Musterstadt GmbH · Hauptstraße 1 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01234 Beispielort
                                          Musterstadt, 12.03.2026
Kundennummer: 100-4711
Rechnungs-Nr. R-2026-0042
Rechnung für Strom
Verbrauch 1.234 kWh vom 01.01.2026 bis 28.02.2026
Summe netto 70,76 €
MwSt 19 % 13,44 €
Gesamtbetrag 84,20 €
Zahlbar bis 20.03.2026. Der Betrag wird von Ihrem Konto DE89 3704 0044 0532 0130 00 abgebucht.
Tel. 0351 123456-0 · service@stadtwerke.example.org · www.stadtwerke.example.org
USt-IdNr. DE123456789`,
  `Beispielfunk AG, Postfach 10 20 30, 10115 Berlin
Herrn Markus Beispiel, Musterweg 2, 01069 Musterstadt

Ihr Mobilfunkvertrag V-2025-0815 – Vertragsbestätigung
Tarif: Beispiel Allnet M, SIM-Karte 8949 0000 0000 0000 001
Vertragsbeginn: 01.04.2025
Mindestlaufzeit 24 Monate, Vertragsende 31.03.2027
Kündigungsfrist: 3 Monate zum Ende der Laufzeit
Monatlicher Grundpreis 19,99 EUR (inkl. 19% USt.)
Fragen? kundenservice@beispielfunk.example.org / +49 (0)30 1234 5678 / Fax +49 30 1234 5679`,
  `GUTSCHRIFT Nr. G-2026-0007
Beispielversand GmbH, Am Markt 3, 04109 Leipzig
Erstattung für Ihre Rücksendung vom 03.11.2026
Betrag: -23,80 EUR wird Ihrem Konto gutgeschrieben.
USt-IdNr.: DE 987 654 321`,
  `BEISPIELPRÜF                       BEISPIELPRÜF
Beispielprüf GmbH · Prüfstraße 1 · 01067 Musterstadt
Lena Muster                                     Kennzeichen: MU-LM 123
Musterweg 2                                     km-Stand: 91.870
Hauptuntersuchung gemäß § 29 StVZO              Ergebnis: ohne festgestellte Mängel
Nächste Hauptuntersuchung: 05/2027
BEISPIELPRÜF                       BEISPIELPRÜF`,
  `Von: Anna Beispiel <anna@example.org>
An: Lena Muster <lena@example.org>
Betreff: Re: Nebenkostenabrechnung 2025

Hallo Lena,
anbei die Nebenkostenabrechnung für den Zeitraum 01.01.2025 – 31.12.2025. Nachzahlung 142,17 €,
fällig am 15.01.2026. Bei Fragen: https://example.org/nk?id=42&x=1
Viele Grüße
Anna`,
  `Invoice INV-2026-0099
Example Ltd, 1 Sample Road, London
Date: 2026-02-14   Due: 2026-03-14
Total: GBP 1,234.56  VAT 20%
IBAN GB82 WEST 1234 5698 7654 32`,
];

/** Bruchstücke, die die Erkennung besonders ansieht – eingestreut, wiederholt, verdoppelt. */
const STUECKE = [
  'Rechnung',
  'Rechnungsnummer:',
  'Rechnungs-Nr.',
  'Kundennummer',
  'Vertrag',
  'Hauptuntersuchung',
  'Nebenkostenabrechnung',
  'Gutschrift',
  'Muster',
  'vom 01.01.2026 bis 31.12.2026',
  '01.01.2026 – 31.12.2025',
  '31.02.2026',
  '00.00.0000',
  '1.1.26',
  '2026-13-45',
  '29.02.2100',
  '05/2027',
  '13/2026',
  '1.234.567,89 €',
  '-0,00 EUR',
  '€ 999999999999999999999,99',
  '1e308 EUR',
  '12,5 %',
  '%%%%',
  '3 Monate',
  '9999 Jahre',
  '0 Tage',
  'DE89 3704 0044 0532 0130 00',
  'DE00 0000 0000 0000 0000 00',
  'XX12',
  'DE123456789',
  'USt-IdNr.',
  'a@b',
  '@@@@',
  'x@example.org',
  'https://',
  'www.',
  'http://[::1]:99999/%zz',
  '+49 (0) 351 / 123-456',
  'Tel.',
  'Fax',
  'Mobil',
  'IBAN',
  'BIC',
  'Seite 1 von 2',
  'zahlbar bis',
  'km-Stand',
  'Kennzeichen:',
  'Postfach',
  'GmbH',
  '01067',
  'R-2026-0042',
  '100-4711',
  'Strom',
  'SIM',
  'Police',
];
/** Zeichen, an denen Textverarbeitung gern scheitert: Längenänderung beim Kleinschreiben, Surrogate, Steuerzeichen … */
const ZEICHEN = [
  ' ',
  '​',
  '‮',
  '﻿',
  '́',
  '\ud800',
  '\udc00',
  '😀',
  '\u0000',
  '\r',
  '\t',
  '\f',
  ' ',
  '\u0085',
  'İ',
  'ẞ',
  'ß',
  'ﬃ',
  'Ⅻ',
  '１２３',
  '٣٤٥',
  '‐',
  '–',
  '—',
  '„',
  '“',
  '\\',
  '$&',
  '(?:',
  '[',
  '*',
  '|',
];
/** Was viele Male hintereinander steht – so fällt ein regulärer Ausdruck mit Rückverfolgung auf. */
const WIEDERHOLT = [
  '1',
  '1.',
  '0,',
  '1 ',
  ' ',
  '\n',
  '-',
  '/',
  '.',
  'a',
  'Rechnung ',
  'vom ',
  '01.01.2026 ',
  'DE',
  'x@',
  'www.',
  '€',
  '%',
  ' ',
  'BEISPIELPRÜF ',
];

/** Höchstlänge wie beim Text, den die Erkennung bekommt (TEXT_MAX der Erkennung). */
export const TEXT_MAX = 200_000;

/** Eine zufällige Veränderung eines Texts. */
export function veraendereText(t: string, z: Zufall): string {
  const pos = z.n(t.length + 1);
  const rein = (s: string) => (t.slice(0, pos) + s + t.slice(pos)).slice(0, TEXT_MAX);
  switch (z.n(12)) {
    case 0:
      return rein(z.aus(STUECKE));
    case 1:
      return rein(Array.from({ length: 1 + z.n(5) }, () => z.aus(ZEICHEN)).join(''));
    case 2: {
      // Viele Male dasselbe – bis zur Höchstlänge.
      const s = z.aus(WIEDERHOLT);
      return rein(s.repeat(Math.min(Math.floor(TEXT_MAX / s.length), 50 + z.n(z.r() < 0.2 ? 60_000 : 2_000))));
    }
    case 3:
      return t.slice(0, pos) + t.slice(Math.min(t.length, pos + 1 + z.n(200))); // Bereich löschen
    case 4: {
      const l = 1 + z.n(400);
      return rein(t.slice(pos, pos + l)); // Bereich doppeln
    }
    case 5:
      return t.slice(0, pos); // abschneiden
    case 6: // Ziffern und Zahlen verfälschen
      return t.replace(/\d+/g, (m) =>
        z.r() < 0.2 ? String(z.aus([0, 9, 99999999999, Number(m) * 7, '0'.repeat(40), '9'.repeat(400)])) : m,
      );
    case 7: // Zeilen mischen
      return t
        .split('\n')
        .map((x) => ({ x, k: z.r() }))
        .sort((a, b) => a.k - b.k)
        .map((x) => x.x)
        .join('\n');
    case 8: // Groß und klein
      return z.r() < 0.5 ? t.toUpperCase() : t.toLowerCase();
    case 9: // Leerraum: alles auf eine Zeile oder Zeilenumbruch nach jedem Wort
      return z.r() < 0.5 ? t.replace(/\s+/g, ' ') : t.replace(/ /g, '\n');
    case 10: // zufällige Zeichen aus dem ganzen Unicode-Bereich (auch einzelne Surrogate)
      return rein(String.fromCharCode(...Array.from({ length: 1 + z.n(40) }, () => z.n(0x10000))));
    default: // Brief aus zwei Briefen
      return (t.slice(0, pos) + z.aus(BRIEFE).slice(z.n(200))).slice(0, TEXT_MAX);
  }
}

/* ---------- E-Rechnungen ---------- */

export const CII = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument><ram:ID>R-2026-0815</ram:ID><ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261105</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Wartung Heizung</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>100.00</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="H87">1</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:RateApplicablePercent>19</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>100.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>04011000-12345-34</ram:BuyerReference>
      <ram:SellerTradeParty><ram:Name>Heizung Beispiel GmbH</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>01067</ram:PostcodeCode><ram:LineOne>Hauptstraße 1</ram:LineOne><ram:CityName>Musterstadt</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:URIUniversalCommunication><ram:URIID schemeID="EM">info@heizung.example.org</ram:URIID></ram:URIUniversalCommunication>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration></ram:SellerTradeParty>
      <ram:BuyerTradeParty><ram:Name>Lena Muster</ram:Name></ram:BuyerTradeParty>
      <ram:ContractReferencedDocument><ram:IssuerAssignedID>V-2025-0815</ram:IssuerAssignedID></ram:ContractReferencedDocument>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax><ram:CalculatedAmount>19.00</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode><ram:BasisAmount>100.00</ram:BasisAmount><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>19</ram:RateApplicablePercent></ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms><ram:DueDateDateTime><udt:DateTimeString format="102">20261205</udt:DateTimeString></ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>100.00</ram:LineTotalAmount><ram:TaxBasisTotalAmount>100.00</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">19.00</ram:TaxTotalAmount><ram:GrandTotalAmount>119.00</ram:GrandTotalAmount><ram:DuePayableAmount>119.00</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

export const UBL = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>R-2026-0042</cbc:ID><cbc:IssueDate>2026-03-12</cbc:IssueDate><cbc:DueDate>2026-03-20</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>04011000-12345-34</cbc:BuyerReference>
  <cac:ContractDocumentReference><cbc:ID>V-2025-0815</cbc:ID></cac:ContractDocumentReference>
  <cac:AccountingSupplierParty><cac:Party><cbc:EndpointID schemeID="EM">service@stadtwerke.example.org</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Hauptstraße 1</cbc:StreetName><cbc:CityName>Musterstadt</cbc:CityName><cbc:PostalZone>01067</cbc:PostalZone><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>DE123456789</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Stadtwerke Musterstadt GmbH</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Lena Muster</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>DE89 3704 0044 0532 0130 00</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">13.44</cbc:TaxAmount>
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="EUR">70.76</cbc:TaxableAmount><cbc:TaxAmount currencyID="EUR">13.44</cbc:TaxAmount><cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
  <cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="EUR">70.76</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="EUR">70.76</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">84.20</cbc:TaxInclusiveAmount><cbc:PayableAmount currencyID="EUR">84.20</cbc:PayableAmount></cac:LegalMonetaryTotal>
  <cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="KWH">1234</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="EUR">70.76</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>Strom</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">0.0573</cbc:PriceAmount></cac:Price></cac:InvoiceLine>
</Invoice>`;

/** Bruchstücke der XML-Syntax und Werte, die der Leser und die E-Rechnung ablehnen oder sauber lesen müssen. */
const XML_STUECKE = [
  '<',
  '>',
  '</',
  '/>',
  '<!--',
  '-->',
  '<![CDATA[',
  ']]>',
  '<?',
  '?>',
  '<!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]>',
  '<!ENTITY a "aaaa">',
  '&x;',
  '&amp;',
  '&amp;amp;',
  '&#0;',
  '&#xD800;',
  '&#x110000;',
  '&#99999999999999999999;',
  '&#x41;',
  '&',
  ';',
  '"',
  "'",
  '=',
  ' a="1"',
  ' a="1" a="2"',
  ' __proto__="x"',
  ' constructor="y"',
  'xmlns:ram="urn:x"',
  'ram:',
  ':::',
  '<ram:ID>',
  '</ram:ID>',
  '<cbc:ID>',
  '</cbc:ID>',
  '<ram:TypeCode>381</ram:TypeCode>',
  '<cbc:InvoiceTypeCode>381</cbc:InvoiceTypeCode>',
  '<ram:RateApplicablePercent>-5</ram:RateApplicablePercent>',
  '<cbc:Percent>1e308</cbc:Percent>',
  '<udt:DateTimeString format="102">20260230</udt:DateTimeString>',
  '<cbc:IssueDate>9999-99-99</cbc:IssueDate>',
  '<ram:GrandTotalAmount>99999999999999999999.9999999999</ram:GrandTotalAmount>',
  '<ram:IBANID>DE00</ram:IBANID>',
  '<cbc:ID>\u0000\u0007\u001b</cbc:ID>',
  '﻿',
  '\ud800',
];

/** Eine zufällige Veränderung einer E-Rechnung (XML). */
export function veraendereXml(t: string, z: Zufall): string {
  const pos = z.n(t.length + 1);
  const rein = (s: string) => t.slice(0, pos) + s + t.slice(pos);
  switch (z.n(9)) {
    case 0:
      return rein(z.aus(XML_STUECKE));
    case 1: {
      // Ein Element doppeln (Positionen, Steuern, Parteien mehrfach)
      const m = [...t.matchAll(/<([\w:]+)[^>]*>[^<]*<\/\1>/g)];
      if (!m.length) return rein(z.aus(XML_STUECKE));
      const e = z.aus(m);
      return t.slice(0, e.index) + e[0].repeat(1 + z.n(z.r() < 0.1 ? 5_000 : 20)) + t.slice(e.index);
    }
    case 2: {
      // Tief verschachteln
      const n = 1 + z.n(z.r() < 0.2 ? 5_000 : 60);
      return rein(`${'<a>'.repeat(n)}x${'</a>'.repeat(z.r() < 0.5 ? n : z.n(n))}`);
    }
    case 3:
      return t.slice(0, pos) + t.slice(Math.min(t.length, pos + 1 + z.n(120))); // Bereich löschen
    case 4:
      return t.slice(0, pos); // abschneiden
    case 5: // Werte in Elementen verfälschen
      return t.replace(/>([^<]{1,80})</g, (m, w: string) =>
        z.r() < 0.15
          ? `>${z.aus(['', ' ', '-1', '0', 'NaN', '1e999', w.repeat(50), '&amp;', 'abc', '2026-02-30', '99999999', 'ÄÖÜ'])}<`
          : m,
      );
    case 6: {
      // ein Zeichen kippen
      const i = z.n(Math.max(1, t.length));
      return t.slice(0, i) + String.fromCharCode(z.n(0x10000)) + t.slice(i + 1);
    }
    case 7: // Namen der Elemente tauschen (CII ↔ UBL, falsche Wurzel)
      return t.replace(
        /(<\/?)([\w]+:)?(\w+)/,
        (_m, a: string, p: string | undefined) => `${a}${p ?? ''}${z.aus(['Invoice', 'CreditNote', 'CrossIndustryInvoice', 'html', 'x'])}`,
      );
    default: // Langer Text in einem Element
      return rein(z.aus(['A', ' ', '&amp;', '&#x41;', '<!---->', '<![CDATA[x]]>']).repeat(1 + z.n(z.r() < 0.2 ? 200_000 : 500)));
  }
}
