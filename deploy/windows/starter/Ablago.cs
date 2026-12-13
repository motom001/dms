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
//
// Gebaut mit dem C#-Compiler von .NET Framework 4.8, der zu Windows gehört (deploy/windows/starter/bauen.ps1) –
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
        [STAThread]
        private static int Main(string[] args)
        {
            bool erster;
            using (var mutex = new Mutex(true, @"Local\Ablago-Starter", out erster))
            {
                var oeffnen = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Ablago-Oeffnen");
                if (!erster)
                {
                    // Schon gestartet: den laufenden bitten, Ablago zu öffnen.
                    oeffnen.Set();
                    return 0;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                var hintergrund = Array.IndexOf(args, "--hintergrund") >= 0;
                using (var t = new Taskleiste(hintergrund, oeffnen))
                {
                    Application.Run();
                    return t.Code;
                }
            }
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
        private bool beendet;
        private bool bereit;
        private string datenOrdner;
        public int Code { get; private set; }

        public Taskleiste(bool hintergrund, EventWaitHandle oeffnen)
        {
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

            // Zweiter Start: Ablago öffnen.
            new Thread(() =>
            {
                while (!beendet)
                    if (oeffnen.WaitOne(1000) && !beendet) ui.Post(_ => Befehl("oeffnen"), null);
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
                    BitLockerHinweis();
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
            if (code != 0) Fehler("Ablago wurde beendet (Code " + code + ").");
            Schliessen(code);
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
