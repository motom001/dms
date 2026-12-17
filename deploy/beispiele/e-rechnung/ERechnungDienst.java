/*
 * Zusatzdienst „E-Rechnung“ für Ablago (#2140) – Beispiel aus https://github.com/motom001/dms (deploy/beispiele/e-rechnung)
 *
 * Ein kleiner HTTP-Dienst um die amtlichen Werkzeuge der KoSIT (beide Apache-2.0):
 *   - itplr-kosit/validator mit validator-configuration-xrechnung: prüft XRechnung und EN 16931 (UBL, CII)
 *   - itplr-kosit/xrechnung-visualization: macht aus UBL oder CII eine lesbare HTML-Ansicht
 *
 *   GET  /status              Versionen der Werkzeuge (JSON) – für „Verbindung testen“ und den Healthcheck
 *   POST /pruefen             Rumpf: das XML der E-Rechnung → Prüfergebnis als JSON
 *   POST /anzeigen?sprache=de Rumpf: das XML der E-Rechnung → lesbare Ansicht als HTML (de oder en)
 *
 * Keine Anmeldung: Der Dienst ist nur im internen Docker-Netz erreichbar (siehe docker-compose.yml). Er speichert nichts,
 * lädt nichts nach und braucht kein Internet. Eingaben gelten als nicht vertrauenswürdig: höchstens GROESSE_MAX Bytes,
 * kein DOCTYPE, keine externen Entitäten, Stylesheets dürfen nur Dateien lesen (die eigenen).
 *
 * Gebaut wird er im Dockerfile gegen das Standalone-JAR des Validators (enthält Saxon HE); Abhängigkeiten gibt es keine
 * weiteren.
 */
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import de.kosit.validationtool.api.Configuration;
import de.kosit.validationtool.api.InputFactory;
import de.kosit.validationtool.api.Result;
import de.kosit.validationtool.impl.DefaultCheck;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.StringWriter;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import javax.xml.parsers.SAXParserFactory;
import javax.xml.transform.sax.SAXSource;
import javax.xml.transform.stream.StreamSource;
import net.sf.saxon.lib.Feature;
import net.sf.saxon.s9api.Processor;
import net.sf.saxon.s9api.QName;
import net.sf.saxon.s9api.Serializer;
import net.sf.saxon.s9api.XPathCompiler;
import net.sf.saxon.s9api.XdmAtomicValue;
import net.sf.saxon.s9api.XdmItem;
import net.sf.saxon.s9api.XdmNode;
import net.sf.saxon.s9api.XdmValue;
import net.sf.saxon.s9api.Xslt30Transformer;
import net.sf.saxon.s9api.XsltExecutable;
import org.xml.sax.InputSource;
import org.xml.sax.XMLReader;

public final class ERechnungDienst {
  /** Größte E-Rechnung in Bytes (Ablago schickt höchstens 4 MB). */
  static final int GROESSE_MAX = 8 * 1024 * 1024;
  /** Höchstens so viele Meldungen im Ergebnis. */
  static final int MELDUNGEN_MAX = 200;
  /** Höchstens so viele Arbeiten gleichzeitig; weitere warten bis WARTEN_S und bekommen dann 503. */
  static final int GLEICHZEITIG = 2;
  static final int WARTEN_S = 30;

  static final String UBL_INVOICE = "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";
  static final String UBL_CREDITNOTE = "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2";
  static final String CII = "urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100";
  static final String VARL = "http://www.xoev.de/de/validator/varl/1";

  final Processor saxon;
  final DefaultCheck pruefung;
  final Configuration konfiguration;
  final XsltExecutable ciiXr, ublInvoiceXr, ublCreditNoteXr, xrHtml;
  final Semaphore plaetze = new Semaphore(GLEICHZEITIG, true);
  final String status;

  ERechnungDienst(File konfigurationsOrdner, File visualisierungsOrdner) throws Exception {
    saxon = new Processor(false);
    // Stylesheets lesen nur Dateien (ihre eigenen CSS- und JS-Dateien), nie das Netz.
    saxon.setConfigurationProperty(Feature.ALLOWED_PROTOCOLS, "file");
    File szenarien = new File(konfigurationsOrdner, "scenarios.xml");
    konfiguration = Configuration.load(szenarien.toURI(), konfigurationsOrdner.toURI()).build(saxon);
    pruefung = new DefaultCheck(saxon, konfiguration);
    var c = saxon.newXsltCompiler();
    ciiXr = c.compile(new StreamSource(new File(visualisierungsOrdner, "cii-xr.xsl")));
    ublInvoiceXr = c.compile(new StreamSource(new File(visualisierungsOrdner, "ubl-invoice-xr.xsl")));
    ublCreditNoteXr = c.compile(new StreamSource(new File(visualisierungsOrdner, "ubl-creditnote-xr.xsl")));
    xrHtml = c.compile(new StreamSource(new File(visualisierungsOrdner, "xrechnung-html.xsl")));
    status = new Json()
        .feld("dienst", "ablago-e-rechnung")
        .feld("validator", System.getenv().getOrDefault("VALIDATOR_VERSION", ""))
        .feld("konfiguration", konfiguration.getName())
        .feld("konfigurationStand", konfiguration.getDate())
        .feld("visualisierung", System.getenv().getOrDefault("VISUALISIERUNG_VERSION", ""))
        .fertig();
  }

  /* ---------- Prüfen ---------- */

  String pruefe(byte[] xml) throws Exception {
    // Ohne DOCTYPE: Entitäten gibt es in E-Rechnungen nicht; so bleibt auch der Validator davor geschützt.
    sicherGelesen(xml);
    Result r = pruefung.checkInput(InputFactory.read(xml, "e-rechnung.xml"));
    XPathCompiler xp = saxon.newXPathCompiler();
    xp.declareNamespace("rep", VARL);
    XdmNode bericht = r.getReport();
    boolean ohneSzenario = bericht != null && xp.evaluate("exists(/rep:report/rep:noScenarioMatched)", bericht).itemAt(0).getStringValue().equals("true");
    String szenario = bericht == null ? "" : xp.evaluate("string((/rep:report/rep:scenarioMatched/*:scenario/*:name)[1])", bericht).itemAt(0).getStringValue().trim();
    var meldungen = new ArrayList<String>();
    int anzahl = 0;
    if (bericht != null) {
      XdmValue liste = xp.evaluate("//rep:message", bericht);
      anzahl = liste.size();
      for (int i = 0; i < Math.min(anzahl, MELDUNGEN_MAX); i++) {
        XdmNode m = (XdmNode) liste.itemAt(i);
        String zeile = m.getAttributeValue(new QName("lineNumber"));
        Json j = new Json()
            .feld("stufe", stufe(m.getAttributeValue(new QName("level"))))
            .feld("code", kurz(m.getAttributeValue(new QName("code")), 100))
            .feld("text", kurz(m.getStringValue(), 2000));
        if (zeile != null && zeile.matches("\\d{1,9}")) j.zahl("zeile", Long.parseLong(zeile));
        meldungen.add(j.fertig());
      }
    }
    for (String f : r.getProcessingErrors() == null ? List.<String>of() : r.getProcessingErrors())
      if (meldungen.size() < MELDUNGEN_MAX) meldungen.add(new Json().feld("stufe", "fehler").feld("code", "verarbeitung").feld("text", kurz(f, 2000)).fertig());
    String ergebnis = !r.isWellformed() ? "fehler" : ohneSzenario ? "ohne-regeln" : r.isAcceptable() ? "gueltig" : "fehler";
    return new Json()
        .feld("ergebnis", ergebnis)
        .feld("regelwerk", kurz(szenario, 200))
        .feld("konfiguration", konfiguration.getName())
        .roh("meldungen", "[" + String.join(",", meldungen) + "]")
        .zahl("weitereMeldungen", Math.max(0, anzahl - MELDUNGEN_MAX))
        .fertig();
  }

  static String stufe(String level) {
    return switch (level == null ? "" : level) {
      case "error" -> "fehler";
      case "warning" -> "warnung";
      default -> "hinweis";
    };
  }

  /* ---------- Anzeigen ---------- */

  String zeige(byte[] xml, String sprache) throws Exception {
    XdmNode eingabe = sicherGelesen(xml);
    XdmNode wurzel = null;
    for (XdmNode k : eingabe.children()) if (k.getNodeKind() == net.sf.saxon.s9api.XdmNodeKind.ELEMENT) wurzel = k;
    if (wurzel == null) throw new Fehler(422, "kein XML-Element");
    String ns = wurzel.getNodeName().getNamespace(), name = wurzel.getNodeName().getLocalName();
    XsltExecutable zuXr =
        CII.equals(ns) && "CrossIndustryInvoice".equals(name) ? ciiXr
        : UBL_INVOICE.equals(ns) && "Invoice".equals(name) ? ublInvoiceXr
        : UBL_CREDITNOTE.equals(ns) && "CreditNote".equals(name) ? ublCreditNoteXr
        : null;
    if (zuXr == null) throw new Fehler(422, "keine E-Rechnung (UBL Invoice, UBL CreditNote oder CII erwartet)");
    // 1. UBL/CII → Zwischenformat der KoSIT (xr:invoice), 2. → HTML.
    var zwischen = new net.sf.saxon.s9api.XdmDestination();
    zuXr.load30().transform(eingabe.asSource(), zwischen);
    Xslt30Transformer html = xrHtml.load30();
    html.setStylesheetParameters(Map.of(new QName("lang"), new XdmAtomicValue("en".equals(sprache) ? "en" : "de")));
    StringWriter aus = new StringWriter();
    Serializer s = saxon.newSerializer(aus);
    html.transform(zwischen.getXdmNode().asSource(), s);
    return "<!DOCTYPE html>\n" + aus;
  }

  /** XML ohne DOCTYPE und externe Entitäten lesen; sonst 422. */
  XdmNode sicherGelesen(byte[] xml) throws Exception {
    SAXParserFactory f = SAXParserFactory.newInstance();
    f.setNamespaceAware(true);
    f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
    f.setFeature("http://xml.org/sax/features/external-general-entities", false);
    f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
    f.setXIncludeAware(false);
    XMLReader leser = f.newSAXParser().getXMLReader();
    try {
      return saxon.newDocumentBuilder().build(new SAXSource(leser, new InputSource(new java.io.ByteArrayInputStream(xml))));
    } catch (net.sf.saxon.s9api.SaxonApiException e) {
      throw new Fehler(422, "XML nicht lesbar: " + kurz(e.getMessage(), 300));
    }
  }

  /* ---------- HTTP ---------- */

  void bediene(HttpExchange x) throws IOException {
    try (x) {
      String pfad = x.getRequestURI().getPath();
      String methode = x.getRequestMethod();
      try {
        if ("GET".equals(methode) && "/status".equals(pfad)) {
          antworte(x, 200, "application/json", status);
          return;
        }
        if (!"POST".equals(methode) || !("/pruefen".equals(pfad) || "/anzeigen".equals(pfad))) {
          antworte(x, 404, "application/json", new Json().feld("fehler", "unbekannt").fertig());
          return;
        }
        byte[] xml = lies(x.getRequestBody());
        if (xml.length == 0) throw new Fehler(400, "leer");
        if (!plaetze.tryAcquire(WARTEN_S, TimeUnit.SECONDS)) throw new Fehler(503, "ausgelastet");
        try {
          if ("/pruefen".equals(pfad)) antworte(x, 200, "application/json", pruefe(xml));
          else antworte(x, 200, "text/html; charset=utf-8", zeige(xml, sprache(x.getRequestURI().getRawQuery())));
        } finally {
          plaetze.release();
        }
      } catch (Fehler e) {
        antworte(x, e.code, "application/json", new Json().feld("fehler", e.getMessage()).fertig());
      } catch (Exception | StackOverflowError e) {
        System.err.println("[e-rechnung] " + pfad + ": " + e);
        antworte(x, 500, "application/json", new Json().feld("fehler", "intern").fertig());
      }
    }
  }

  static String sprache(String query) {
    if (query != null) for (String teil : query.split("&")) if (teil.equals("sprache=en")) return "en";
    return "de";
  }

  static byte[] lies(InputStream ein) throws IOException {
    ByteArrayOutputStream aus = new ByteArrayOutputStream();
    byte[] puffer = new byte[64 * 1024];
    for (int n; (n = ein.read(puffer)) > 0; ) {
      if (aus.size() + n > GROESSE_MAX) throw new Fehler(413, "zu groß");
      aus.write(puffer, 0, n);
    }
    return aus.toByteArray();
  }

  static void antworte(HttpExchange x, int code, String art, String text) throws IOException {
    byte[] b = text.getBytes(StandardCharsets.UTF_8);
    x.getResponseHeaders().set("Content-Type", art);
    x.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
    x.getResponseHeaders().set("Cache-Control", "no-store");
    x.sendResponseHeaders(code, b.length);
    try (OutputStream o = x.getResponseBody()) {
      o.write(b);
    }
  }

  static String kurz(String s, int max) {
    if (s == null) return "";
    String t = s.replaceAll("\\s+", " ").trim();
    return t.length() > max ? t.substring(0, max) : t;
  }

  static final class Fehler extends IOException {
    final int code;

    Fehler(int code, String text) {
      super(text);
      this.code = code;
    }
  }

  /** Kleiner JSON-Schreiber für flache Objekte – keine Abhängigkeit. */
  static final class Json {
    final StringBuilder b = new StringBuilder("{");

    Json feld(String k, String v) {
      return roh(k, zeichenkette(v));
    }

    Json zahl(String k, long v) {
      return roh(k, Long.toString(v));
    }

    Json roh(String k, String v) {
      if (b.length() > 1) b.append(',');
      b.append(zeichenkette(k)).append(':').append(v);
      return this;
    }

    String fertig() {
      return b.append('}').toString();
    }

    static String zeichenkette(String s) {
      StringBuilder o = new StringBuilder("\"");
      for (char c : (s == null ? "" : s).toCharArray()) {
        switch (c) {
          case '"' -> o.append("\\\"");
          case '\\' -> o.append("\\\\");
          case '\n' -> o.append("\\n");
          case '\r' -> o.append("\\r");
          case '\t' -> o.append("\\t");
          default -> {
            if (c < 0x20 || c == 0x2028 || c == 0x2029) o.append(String.format("\\u%04x", (int) c));
            else o.append(c);
          }
        }
      }
      return o.append('"').toString();
    }
  }

  public static void main(String[] args) throws Exception {
    String wurzel = System.getenv().getOrDefault("KOSIT_ORDNER", "/opt/kosit");
    int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
    var dienst = new ERechnungDienst(new File(wurzel, "konfiguration"), new File(wurzel, "visualisierung"));
    HttpServer server = HttpServer.create(new InetSocketAddress(port), 16);
    server.createContext("/", dienst::bediene);
    server.setExecutor(Executors.newFixedThreadPool(4));
    server.start();
    System.out.println("[e-rechnung] bereit auf Port " + port + ": " + dienst.status);
  }
}

/** Healthcheck des Containers: fragt /status ab; 0 = bereit. Eigene Klasse, damit sie ohne den Validator startet. */
final class Gesund {
  public static void main(String[] args) {
    try {
      var port = System.getenv().getOrDefault("PORT", "8080");
      var c = (java.net.HttpURLConnection) java.net.URI.create("http://127.0.0.1:" + port + "/status").toURL().openConnection();
      c.setConnectTimeout(3000);
      c.setReadTimeout(5000);
      System.exit(c.getResponseCode() == 200 ? 0 : 1);
    } catch (Exception e) {
      System.exit(1);
    }
  }
}
