// AblagoDienst.exe (#1962): Ablago als Windows-Dienst („Als Server im Netz“).
//
// Der Dienst läuft unter dem virtuellen Konto „NT SERVICE\Ablago“ (ohne Adminrechte, eingerichtet vom Server-Installer,
// deploy/windows/installer/ablago.iss mit /DServer) und startet unsichtbar den Starter derselben Fassung
// (node\node.exe server\dist\starter.js) mit ABLAGO_PC_BETRIEB=server: Datenbank mitgeliefert oder eigene
// (server.json im Datenordner), Ablago nur auf 127.0.0.1, davor HTTPS für das Netz.
//
// - Fassungen wie beim Taskleisten-Programm (Fassungen.cs): Beim Start schaltet der Dienst auf eine neu installierte
//   Fassung um; wird sie nicht bereit, geht er auf die vorige zurück und startet diese.
// - Stoppen schickt dem Starter „beenden“: Ablago und PostgreSQL enden geordnet.
// - Endet der Starter unerwartet, endet der Dienst mit Fehler; die Wiederherstellung des Dienstes (sc failure) startet
//   ihn nach einer Minute neu.
// - Ausgaben des Starters in <Daten>\protokolle\dienst.log.
//
// Gebaut mit dem C#-Compiler von .NET Framework 4.8 (deploy/windows/bauen.ps1) – keine weitere Laufzeit nötig.
using System;
using System.Diagnostics;
using System.IO;
using System.ServiceProcess;
using System.Text;

[assembly: System.Reflection.AssemblyTitle("Ablago-Dienst")]
[assembly: System.Reflection.AssemblyProduct("Ablago")]
[assembly: System.Reflection.AssemblyDescription("Ablago als Windows-Dienst")]

namespace Ablago
{
    internal static class DienstProgramm
    {
        private static void Main()
        {
            ServiceBase.Run(new Dienst());
        }
    }

    internal sealed class Dienst : ServiceBase
    {
        private readonly string installation = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        private readonly string daten = Environment.GetEnvironmentVariable("ABLAGO_PC_DATEN") ??
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "Ablago");
        private readonly object sperre = new object();
        private Process starter;
        private string fassung;
        private string rueckfallVon;
        private bool bereit;
        private bool stoppt;

        public Dienst()
        {
            ServiceName = "Ablago";
            CanStop = true;
            CanShutdown = true;
            AutoLog = true;
        }

        protected override void OnStart(string[] args)
        {
            var f = Fassungen.Lies(installation);
            f.SchalteUm();
            if (!f.Da(f["aktuell"])) throw new InvalidOperationException("Keine Fassung von Ablago installiert (" + installation + ")");
            StarteFassung(f["aktuell"]);
        }

        private void StarteFassung(string welche)
        {
            lock (sperre)
            {
                fassung = welche;
                bereit = false;
                var ordner = Path.Combine(installation, "fassungen", welche);
                var p = new ProcessStartInfo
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
                };
                p.EnvironmentVariables["ABLAGO_PC_BETRIEB"] = "server";
                p.EnvironmentVariables["ABLAGO_PC_DATEN"] = daten;
                p.EnvironmentVariables["ABLAGO_PC_INSTALLATION"] = installation;
                p.EnvironmentVariables["ABLAGO_PC_UPDATE"] = "aus";
                p.EnvironmentVariables["ABLAGO_PC_NICHT_OEFFNEN"] = "1";
                starter = new Process { StartInfo = p, EnableRaisingEvents = true };
                starter.OutputDataReceived += (s, e) => { if (e.Data != null) Zeile(e.Data); };
                starter.ErrorDataReceived += (s, e) => { if (e.Data != null) Protokoll(e.Data); };
                starter.Exited += (s, e) => StarterEnde();
                Protokoll("Starte Fassung " + welche);
                starter.Start();
                starter.StandardInput.AutoFlush = true;
                starter.BeginOutputReadLine();
                starter.BeginErrorReadLine();
            }
        }

        private void Zeile(string zeile)
        {
            Protokoll(zeile);
            if (zeile.Contains("\"art\":\"bereit\""))
            {
                bereit = true;
                try { Fassungen.Lies(installation).Bewaehrt(fassung); }
                catch (Exception x) { Protokoll("Fassungen: " + x.Message); }
                if (rueckfallVon != null)
                    EventLog.WriteEntry("Ablago " + rueckfallVon + " ließ sich nicht starten. Ablago läuft weiter mit Version " + fassung + ".", EventLogEntryType.Warning);
            }
        }

        private void StarterEnde()
        {
            int code;
            try { code = starter.ExitCode; }
            catch { code = -1; }
            Protokoll("Starter beendet (Code " + code + ")");
            if (stoppt) return;
            if (!bereit)
            {
                try
                {
                    var vorige = Fassungen.Lies(installation).Rueckfall(fassung);
                    if (vorige != null)
                    {
                        Protokoll("Fassung " + fassung + " wurde nicht bereit – zurück auf " + vorige);
                        rueckfallVon = fassung;
                        StarteFassung(vorige);
                        return;
                    }
                }
                catch (Exception x) { Protokoll("Rückfall: " + x.Message); }
            }
            // Unerwartet beendet: Dienst mit Fehler beenden, die Wiederherstellung startet ihn neu.
            ExitCode = code == 0 ? 1 : code;
            Stop();
        }

        protected override void OnStop()
        {
            Beende();
        }

        protected override void OnShutdown()
        {
            Beende();
        }

        private void Beende()
        {
            stoppt = true;
            Process p;
            lock (sperre) p = starter;
            if (p == null) return;
            try
            {
                if (p.HasExited) return;
                RequestAdditionalTime(90000);
                p.StandardInput.WriteLine("beenden");
                if (!p.WaitForExit(85000)) p.Kill();
            }
            catch (Exception x) { Protokoll("Beenden: " + x.Message); }
        }

        private void Protokoll(string zeile)
        {
            try
            {
                var d = Path.Combine(daten, "protokolle");
                Directory.CreateDirectory(d);
                File.AppendAllText(Path.Combine(d, "dienst.log"), DateTime.Now.ToString("s") + " " + zeile + Environment.NewLine, Encoding.UTF8);
            }
            catch { }
        }
    }
}
