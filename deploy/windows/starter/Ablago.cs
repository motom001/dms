// Ablago.exe (#1960): das Taskleisten-Programm von Ablago unter Windows.
//
// Startet unsichtbar den Starter (node\node.exe server\dist\starter.js) und spricht mit ihm über Standardein- und -ausgabe
// (server/src/pc/kanal.ts): JSON je Zeile vom Starter, Befehle als Wörter zurück. Zeigt ein Symbol im Infobereich der
// Taskleiste mit „Öffnen“, „Sicherung jetzt“ und „Beenden“, öffnet den Browser mit dem Einmal-Link und zeigt Meldungen
// als Windows-Benachrichtigung.
//
// - Nur einmal je Windows-Benutzer: Ein zweiter Start (Startmenü, Desktop) bittet den laufenden, Ablago zu öffnen.
// - `--hintergrund` (Autostart bei der Anmeldung): starten, ohne den Browser zu öffnen.
// - Abmelden oder Herunterfahren beendet Ablago geordnet.
// - Ist die Festplatte mit den Daten nicht mit BitLocker verschlüsselt, weist es einmal darauf hin.
// - `--beenden` (Installer, Deinstallation): ein laufendes Ablago geordnet beenden und warten, bis es fertig ist.
// - Installiert (#1961) liegt dieselbe Ablago.exe zweimal da: im Installationsordner als Startprogramm, das über
//   fassungen.ini die Fassung wählt (eine neu installierte erst, wenn Ablago nicht läuft), und in jeder Fassung als
//   Taskleisten-Programm. Wird eine neue Fassung nicht bereit, geht es auf die vorige zurück.
//
// Gebaut mit dem C#-Compiler von .NET Framework 4.8, der zu Windows gehört (deploy/windows/bauen.ps1) –
// keine weitere Laufzeit nötig.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: System.Reflection.AssemblyTitle("Ablago")]
[assembly: System.Reflection.AssemblyProduct("Ablago")]
[assembly: System.Reflection.AssemblyDescription("Ablago – persönliches Dokumentenmanagement")]

namespace Ablago
{
    internal static class Programm
    {
        internal const string MutexName = @"Local\Ablago-Starter";
        internal const string BeendenName = @"Local\Ablago-Beenden";

        /// <summary>Nach dem Ende zu starten (Rückfall auf die vorige Fassung, Neustart für ein Update), erst ohne Mutex.</summary>
        internal static ProcessStartInfo Danach;

        [STAThread]
        private static int Main(string[] args)
        {
            var ich = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            if (Array.IndexOf(args, "--beenden") >= 0) return Beende();
            // Startprogramm der Installation (#1961): wählt die Fassung und startet deren Ablago.exe.
            if (File.Exists(Path.Combine(ich, Fassungen.Datei))) return Fassungen.Starte(ich, args);

            int code;
            bool erster;
            using (var mutex = new Mutex(true, MutexName, out erster))
            {
                var oeffnen = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Ablago-Oeffnen");
                if (!erster)
                {
                    // Schon gestartet: den laufenden bitten, Ablago zu öffnen.
                    oeffnen.Set();
                    return 0;
                }
                var beenden = new EventWaitHandle(false, EventResetMode.AutoReset, BeendenName);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                var hintergrund = Array.IndexOf(args, "--hintergrund") >= 0;
                using (var t = new Taskleiste(hintergrund, oeffnen, beenden, ich))
                {
                    Application.Run();
                    code = t.Code;
                }
                mutex.ReleaseMutex();
            }
            if (Danach != null)
            {
                try { Process.Start(Danach); }
                catch { }
            }
            return code;
        }

        /// <summary>`--beenden` (Installer, Deinstallation): das laufende Ablago geordnet beenden und warten, bis es fertig ist.</summary>
        private static int Beende()
        {
            EventWaitHandle e;
            if (!EventWaitHandle.TryOpenExisting(BeendenName, out e)) return 0;
            e.Set();
            using (var m = new Mutex(false, MutexName))
            {
                try
                {
                    if (!m.WaitOne(120000)) return 1;
                    m.ReleaseMutex();
                }
                catch (AbandonedMutexException) { }
            }
            return 0;
        }
    }

    /// <summary>
    /// Fassungen der Installation (#1961): <Installation>\fassungen\<Version>\, ausgewählt über fassungen.ini (aktuell, vorige,
    /// naechste, geprueft, fehlgeschlagen). Der Installer trägt eine neue Fassung als „naechste“ ein; umgeschaltet wird beim
    /// nächsten Start, solange Ablago nicht läuft.
    /// </summary>
    internal sealed class Fassungen
    {
        internal const string Datei = "fassungen.ini";
        private static readonly string[] Schluessel = { "aktuell", "vorige", "naechste", "geprueft", "fehlgeschlagen" };
        private readonly string installation;
        private readonly System.Collections.Generic.Dictionary<string, string> werte = new System.Collections.Generic.Dictionary<string, string>();

        private Fassungen(string installation)
        {
            this.installation = installation;
            try
            {
                foreach (var zeile in File.ReadAllLines(Path.Combine(installation, Datei)))
                {
                    var i = zeile.IndexOf('=');
                    if (i > 0 && !zeile.TrimStart().StartsWith(";")) werte[zeile.Substring(0, i).Trim().ToLowerInvariant()] = zeile.Substring(i + 1).Trim();
                }
            }
            catch { }
        }

        internal static Fassungen Lies(string installation) { return new Fassungen(installation); }

        internal string this[string name]
        {
            get { string v; return werte.TryGetValue(name, out v) ? v : ""; }
            set { werte[name] = value ?? ""; }
        }

        internal string Ordner(string fassung) { return Path.Combine(installation, "fassungen", fassung); }

        internal bool Da(string fassung) { return fassung != "" && File.Exists(Path.Combine(Ordner(fassung), "Ablago.exe")); }

        internal void Schreibe()
        {
            var sb = new StringBuilder("[Ablago]\r\n");
            foreach (var k in Schluessel) sb.Append(k).Append('=').Append(this[k]).Append("\r\n");
            var datei = Path.Combine(installation, Datei);
            File.WriteAllText(datei + ".neu", sb.ToString(), Encoding.ASCII);
            File.Copy(datei + ".neu", datei, true);
            File.Delete(datei + ".neu");
        }

        /// <summary>Fassung der Installation starten; vorher auf eine neu installierte umschalten, wenn Ablago nicht läuft.</summary>
        internal static int Starte(string installation, string[] args)
        {
            var f = Lies(installation);
            Mutex laufend;
            var laeuft = Mutex.TryOpenExisting(Programm.MutexName, out laufend);
            if (laufend != null) laufend.Dispose();
            if (!laeuft && f.Da(f["naechste"]) && f["naechste"] != f["aktuell"])
            {
                f["vorige"] = f.Da(f["aktuell"]) ? f["aktuell"] : "";
                f["aktuell"] = f["naechste"];
                f["naechste"] = "";
                f["geprueft"] = "0";
                f.Schreibe();
            }
            else if (f["naechste"] == f["aktuell"] && f["naechste"] != "")
            {
                f["naechste"] = "";
                f.Schreibe();
            }
            if (!f.Da(f["aktuell"]))
            {
                MessageBox.Show("Ablago ist nicht vollständig installiert. Bitte installiere es neu.", "Ablago", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
            return f.StarteFassung(f["aktuell"], args, null) ? 0 : 1;
        }

        internal bool StarteFassung(string fassung, string[] args, string rueckfallVon)
        {
            var p = StartInfo(fassung, args, rueckfallVon);
            try { Process.Start(p); return true; }
            catch { return false; }
        }

        internal ProcessStartInfo StartInfo(string fassung, string[] args, string rueckfallVon)
        {
            var argumente = new StringBuilder();
            foreach (var a in args) argumente.Append(argumente.Length > 0 ? " " : "").Append('"').Append(a.Replace("\"", "")).Append('"');
            var p = new ProcessStartInfo(Path.Combine(Ordner(fassung), "Ablago.exe"), argumente.ToString())
            {
                UseShellExecute = false,
                WorkingDirectory = Ordner(fassung),
            };
            p.EnvironmentVariables["ABLAGO_PC_INSTALLATION"] = installation;
            if (rueckfallVon != null) p.EnvironmentVariables["ABLAGO_PC_RUECKFALL"] = rueckfallVon;
            return p;
        }

        /// <summary>Fassungen, die weder aktuell noch vorige noch nächste sind, löschen (frühere Updates).</summary>
        internal void RaeumeAuf()
        {
            try
            {
                foreach (var d in Directory.GetDirectories(Path.Combine(installation, "fassungen")))
                {
                    var n = Path.GetFileName(d);
                    if (n == this["aktuell"] || n == this["vorige"] || n == this["naechste"]) continue;
                    try { Directory.Delete(d, true); }
                    catch { }
                }
            }
            catch { }
        }
    }

    internal sealed class Taskleiste : IDisposable
    {
        private readonly NotifyIcon symbol;
        private readonly ToolStripMenuItem eintragOeffnen;
        private readonly ToolStripMenuItem eintragSichern;
        private readonly Process starter;
        private readonly SynchronizationContext ui;
        private readonly JavaScriptSerializer json = new JavaScriptSerializer();
        private readonly string ordner = AppDomain.CurrentDomain.BaseDirectory;
        // Installiert (#1961): <Installation>\fassungen\<fassung>\Ablago.exe; sonst (Entwicklung, CI) null.
        private readonly string installation;
        private readonly string fassung;
        private readonly bool hintergrund;
        private ToolStripMenuItem eintragUpdate;
        private bool beendet;
        private bool gewollt;
        private bool bereit;
        private string datenOrdner;
        public int Code { get; private set; }

        public Taskleiste(bool hintergrund, EventWaitHandle oeffnen, EventWaitHandle beenden, string ich)
        {
            this.hintergrund = hintergrund;
            var eltern = Directory.GetParent(ich);
            if (eltern != null && eltern.Name == "fassungen" && eltern.Parent != null)
            {
                installation = Environment.GetEnvironmentVariable("ABLAGO_PC_INSTALLATION") ?? eltern.Parent.FullName;
                fassung = Path.GetFileName(ich);
            }
            ui = new WindowsFormsSynchronizationContext();
            SynchronizationContext.SetSynchronizationContext(ui);

            eintragOeffnen = new ToolStripMenuItem("Ablago öffnen", null, (s, e) => Befehl("oeffnen")) { Font = new Font(SystemFonts.MenuFont, FontStyle.Bold), Enabled = false };
            eintragSichern = new ToolStripMenuItem("Sicherung jetzt", null, (s, e) => Befehl("sichern")) { Enabled = false };
            var menue = new ContextMenuStrip();
            menue.Items.Add(eintragOeffnen);
            menue.Items.Add(eintragSichern);
            menue.Items.Add(new ToolStripSeparator());
            menue.Items.Add(new ToolStripMenuItem("Beenden", null, (s, e) => Beenden()));

            symbol = new NotifyIcon
            {
                Icon = LadeSymbol(),
                Text = "Ablago – startet …",
                ContextMenuStrip = menue,
                Visible = true,
            };
            symbol.DoubleClick += (s, e) => Befehl("oeffnen");
            symbol.BalloonTipClicked += (s, e) => Befehl("oeffnen");

            SystemEvents.SessionEnding += (s, e) => Beenden();

            starter = new Process
            {
                StartInfo = new ProcessStartInfo
                {
                    FileName = Path.Combine(ordner, "node", "node.exe"),
                    Arguments = "\"" + Path.Combine(ordner, "server", "dist", "starter.js") + "\"",
                    WorkingDirectory = ordner,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardInput = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    StandardOutputEncoding = Encoding.UTF8,
                    StandardErrorEncoding = Encoding.UTF8,
                },
                EnableRaisingEvents = true,
            };
            if (hintergrund) starter.StartInfo.EnvironmentVariables["ABLAGO_PC_NICHT_OEFFNEN"] = "1";
            if (installation != null) starter.StartInfo.EnvironmentVariables["ABLAGO_PC_INSTALLATION"] = installation;
            starter.OutputDataReceived += (s, e) => { if (e.Data != null) ui.Post(_ => Nachricht(e.Data), null); };
            starter.ErrorDataReceived += (s, e) => { if (e.Data != null) Protokoll(e.Data); };
            starter.Exited += (s, e) => ui.Post(_ => StarterEnde(), null);
            try
            {
                starter.Start();
                starter.StandardInput.AutoFlush = true;
                starter.BeginOutputReadLine();
                starter.BeginErrorReadLine();
            }
            catch (Exception x)
            {
                Fehler("Ablago ließ sich nicht starten: " + x.Message);
            }

            // Zweiter Start: Ablago öffnen. „Ablago.exe --beenden“ (Installer, Deinstallation): geordnet beenden.
            new Thread(() =>
            {
                var warte = new WaitHandle[] { oeffnen, beenden };
                while (!beendet)
                {
                    var w = WaitHandle.WaitAny(warte, 1000);
                    if (beendet) break;
                    if (w == 0) ui.Post(_ => Befehl("oeffnen"), null);
                    else if (w == 1) ui.Post(_ => Beenden(), null);
                }
            }) { IsBackground = true }.Start();
        }

        private Icon LadeSymbol()
        {
            var datei = Path.Combine(ordner, "ablago.ico");
            try { return File.Exists(datei) ? new Icon(datei, SystemInformation.SmallIconSize) : Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
            catch { return SystemIcons.Application; }
        }

        private void Nachricht(string zeile)
        {
            System.Collections.Generic.Dictionary<string, object> n;
            try { n = json.Deserialize<System.Collections.Generic.Dictionary<string, object>>(zeile); }
            catch { Protokoll(zeile); return; }
            object art;
            if (!n.TryGetValue("art", out art)) return;
            switch (art as string)
            {
                case "schritt":
                    var schritt = Wert(n, "schritt");
                    symbol.Text = schritt == "beenden" ? "Ablago – wird beendet …" : "Ablago – startet …";
                    break;
                case "bereit":
                    bereit = true;
                    eintragOeffnen.Enabled = true;
                    eintragSichern.Enabled = true;
                    symbol.Text = "Ablago";
                    datenOrdner = Wert(n, "daten");
                    FassungBewaehrt();
                    BitLockerHinweis();
                    break;
                case "update-bereit":
                    UpdateBereit(Wert(n, "version"));
                    break;
                case "protokoll":
                    Protokoll(Wert(n, "text"));
                    break;
                case "oeffnen":
                    try { Process.Start(new ProcessStartInfo(Wert(n, "adresse")) { UseShellExecute = true }); }
                    catch (Exception x) { Fehler("Der Browser ließ sich nicht öffnen: " + x.Message); }
                    break;
                case "meldung":
                    symbol.ShowBalloonTip(10000, Wert(n, "titel"), Wert(n, "text"), ToolTipIcon.Info);
                    break;
                case "fehler":
                    Fehler(Wert(n, "text"));
                    break;
                case "beendet":
                    beendet = true;
                    // Endet der Starter vor „bereit“, ohne dass jemand beenden wollte: Rückfall auf die vorige Fassung.
                    if (!bereit && !gewollt) Rueckfall();
                    Schliessen(0);
                    break;
            }
        }

        private static string Wert(System.Collections.Generic.Dictionary<string, object> n, string name)
        {
            object v;
            return n.TryGetValue(name, out v) && v != null ? Convert.ToString(v) : "";
        }

        private void Befehl(string b)
        {
            if (b == "oeffnen" && !bereit)
            {
                symbol.ShowBalloonTip(5000, "Ablago startet noch", "Einen Moment – Ablago öffnet sich, sobald es bereit ist.", ToolTipIcon.Info);
                return;
            }
            try { if (!starter.HasExited) starter.StandardInput.WriteLine(b); }
            catch (Exception x) { Protokoll("Befehl " + b + ": " + x.Message); }
        }

        private void Beenden()
        {
            if (beendet) return;
            gewollt = true;
            symbol.Text = "Ablago – wird beendet …";
            Befehl("beenden");
            // Spätestens nach 30 Sekunden: Der Starter beendet Ablago und PostgreSQL selbst schneller.
            var uhr = new System.Windows.Forms.Timer { Interval = 30000 };
            uhr.Tick += (s, e) => { uhr.Stop(); Schliessen(1); };
            uhr.Start();
        }

        private void StarterEnde()
        {
            if (beendet) return;
            beendet = true;
            var code = starter.ExitCode;
            if (!bereit && !gewollt && Rueckfall()) { Schliessen(0); return; }
            if (code != 0) Fehler("Ablago wurde beendet (Code " + code + ").");
            Schliessen(code);
        }

        // Updates (#1961) -------------------------------------------------------------------------------------------

        /// <summary>Die Fassung wurde bereit: als bewährt eintragen, Hinweis nach einem Rückfall, ältere Fassungen löschen.</summary>
        private void FassungBewaehrt()
        {
            if (installation == null) return;
            try
            {
                var f = Fassungen.Lies(installation);
                if (f["aktuell"] == fassung && f["geprueft"] != "1")
                {
                    f["geprueft"] = "1";
                    f.Schreibe();
                }
                f.RaeumeAuf();
                var von = Environment.GetEnvironmentVariable("ABLAGO_PC_RUECKFALL");
                if (!string.IsNullOrEmpty(von))
                    symbol.ShowBalloonTip(20000, "Update nicht gestartet",
                        "Ablago " + von + " ließ sich nicht starten. Ablago läuft weiter mit Version " + fassung + ", deine Daten sind auf dem Stand vor dem Update.",
                        ToolTipIcon.Warning);
                if (f.Da(f["naechste"]) && f["naechste"] != fassung) UpdateBereit(f["naechste"]);
            }
            catch (Exception x) { Protokoll("Fassungen: " + x.Message); }
        }

        /// <summary>
        /// Die neue Fassung wurde nicht bereit: zurück auf die vorige (die Datenbank stellt deren Starter wieder her) und sie
        /// gleich starten. Gilt nur für eine Fassung, die noch nie bereit war.
        /// </summary>
        private bool Rueckfall()
        {
            if (installation == null) return false;
            try
            {
                var f = Fassungen.Lies(installation);
                if (f["aktuell"] != fassung || f["geprueft"] == "1" || !f.Da(f["vorige"])) return false;
                var vorige = f["vorige"];
                Protokoll("Fassung " + fassung + " wurde nicht bereit – zurück auf " + vorige);
                f["fehlgeschlagen"] = fassung;
                f["aktuell"] = vorige;
                f["vorige"] = "";
                f["geprueft"] = "1";
                f.Schreibe();
                Programm.Danach = f.StartInfo(vorige, hintergrund ? new[] { "--hintergrund" } : new string[0], fassung);
                return true;
            }
            catch (Exception x)
            {
                Protokoll("Rückfall: " + x.Message);
                return false;
            }
        }

        private void UpdateBereit(string version)
        {
            if (installation == null || string.IsNullOrEmpty(version) || eintragUpdate != null) return;
            eintragUpdate = new ToolStripMenuItem("Neu starten mit Version " + version, null, (s, e) => NeuStarten());
            symbol.ContextMenuStrip.Items.Insert(2, eintragUpdate);
            symbol.ShowBalloonTip(15000, "Update bereit",
                "Ablago " + version + " ist installiert und gilt ab dem nächsten Start. Zum Umschalten jetzt: Rechtsklick auf das Symbol › „Neu starten“.",
                ToolTipIcon.Info);
        }

        private void NeuStarten()
        {
            Programm.Danach = new ProcessStartInfo(Path.Combine(installation, "Ablago.exe")) { UseShellExecute = false, WorkingDirectory = installation };
            Beenden();
        }

        private void Schliessen(int code)
        {
            Code = code;
            symbol.Visible = false;
            Application.ExitThread();
        }

        private void Fehler(string text)
        {
            Protokoll("Fehler: " + text);
            symbol.Text = "Ablago – Fehler";
            symbol.ShowBalloonTip(15000, "Ablago", text, ToolTipIcon.Error);
        }

        private void Protokoll(string zeile)
        {
            try
            {
                var d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Ablago", "protokolle");
                Directory.CreateDirectory(d);
                File.AppendAllText(Path.Combine(d, "starter.log"), DateTime.Now.ToString("s") + " " + zeile + Environment.NewLine, Encoding.UTF8);
            }
            catch { }
        }

        // BitLocker (#1960): Die Eigenschaft der Shell geht ohne Administratorrechte (1 an, 2 aus, 0 oder leer: gibt es nicht).
        private void BitLockerHinweis()
        {
            try
            {
                var basis = string.IsNullOrEmpty(datenOrdner)
                    ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Ablago")
                    : datenOrdner;
                var merker = Path.Combine(basis, "bitlocker-hinweis");
                if (File.Exists(merker)) return;
                var laufwerk = Path.GetPathRoot(basis);
                var shell = Type.GetTypeFromProgID("Shell.Application");
                if (shell == null) return;
                dynamic s = Activator.CreateInstance(shell);
                dynamic ort = s.NameSpace(laufwerk);
                if (ort == null) return;
                object wert = ort.Self.ExtendedProperty("System.Volume.BitLockerProtection");
                if (wert == null || Convert.ToInt32(wert) != 2) return;
                File.WriteAllText(merker, DateTime.Now.ToString("s"));
                symbol.ShowBalloonTip(20000, "Tipp: Festplatte verschlüsseln",
                    "Laufwerk " + laufwerk + " ist nicht mit BitLocker verschlüsselt. Geht der PC verloren, ließen sich die Dokumente lesen. In den Windows-Einstellungen unter „Datenschutz und Sicherheit“ lässt es sich einschalten.",
                    ToolTipIcon.Info);
            }
            catch (Exception x) { Protokoll("BitLocker: " + x.Message); }
        }

        public void Dispose()
        {
            symbol.Dispose();
        }
    }
}
