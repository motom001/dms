// Fassungen einer Installation von Ablago unter Windows (#1961), gemeinsam für das Taskleisten-Programm (Ablago.cs) und
// den Windows-Dienst (Dienst.cs, #1962).
using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace Ablago
{
    /// <summary>
    /// Fassungen der Installation (#1961): <Installation>\fassungen\<Version>\, ausgewählt über fassungen.ini (aktuell, vorige,
    /// naechste, geprueft, fehlgeschlagen). Der Installer trägt eine neue Fassung als „naechste“ ein; umgeschaltet wird beim
    /// nächsten Start, solange Ablago nicht läuft.
    /// </summary>
    internal sealed class Fassungen
    {
        internal const string Datei = "fassungen.ini";
        /// <summary>Hält das laufende Taskleisten-Programm (je Windows-Benutzer).</summary>
        internal const string MutexName = @"Local\Ablago-Starter";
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
            var laeuft = Mutex.TryOpenExisting(MutexName, out laufend);
            if (laufend != null) laufend.Dispose();
            if (!laeuft) f.SchalteUm();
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

        /// <summary>Auf eine neu installierte Fassung umschalten (nur, solange Ablago nicht läuft).</summary>
        internal void SchalteUm()
        {
            if (Da(this["naechste"]) && this["naechste"] != this["aktuell"])
            {
                this["vorige"] = Da(this["aktuell"]) ? this["aktuell"] : "";
                this["aktuell"] = this["naechste"];
                this["naechste"] = "";
                this["geprueft"] = "0";
                Schreibe();
            }
            else if (this["naechste"] != "" && (this["naechste"] == this["aktuell"] || !Da(this["naechste"])))
            {
                this["naechste"] = "";
                Schreibe();
            }
        }

        /// <summary>
        /// Rückfall: Wurde die laufende Fassung nie bereit und gibt es eine vorige, wird die vorige wieder aktuell und die
        /// laufende als fehlgeschlagen vermerkt. Liefert die vorige Fassung, sonst null.
        /// </summary>
        internal string Rueckfall(string fassung)
        {
            if (this["aktuell"] != fassung || this["geprueft"] == "1" || !Da(this["vorige"])) return null;
            var vorige = this["vorige"];
            this["fehlgeschlagen"] = fassung;
            this["aktuell"] = vorige;
            this["vorige"] = "";
            this["geprueft"] = "1";
            Schreibe();
            return vorige;
        }

        /// <summary>Die Fassung wurde bereit: als bewährt eintragen und ältere Fassungen löschen.</summary>
        internal void Bewaehrt(string fassung)
        {
            if (this["aktuell"] == fassung && this["geprueft"] != "1")
            {
                this["geprueft"] = "1";
                Schreibe();
            }
            RaeumeAuf();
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
}
