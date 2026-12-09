// The Seep launcher (Seep.exe): links the Seep page to EnergyPlus on this computer. Opening it starts
// the repository's runner (tools/serve.mjs, on the node.exe installed beside it) on 127.0.0.1:8000;
// its window and tray icon only say whether the link is live. Quit ends the link.
//
//   Seep.exe               start, or show the window of the one already running
//   Seep.exe seep://start  the same, from the page's Run button (the seep:// link Setup registers)
//   Seep.exe --quit        end the one running
//   Seep.exe --uninstall   end it and remove it (Settings > Apps)
//
// C# 5 for .NET Framework 4.x, which every Windows 10 and 11 has: built by tools/launcher/build.mjs
// with Windows' own csc.exe. See PLAN.md, The launcher.

using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Seep launcher")]
[assembly: AssemblyDescription("Seep launcher")]

static class Launcher
{
    public const int Port = 8000;
    public const string Want = "23.1";
    public const string WebTool = "https://willemgirard03.github.io/natural-ventilation-visualizer/";
    public const string EnergyPlusPage = "https://github.com/NREL/EnergyPlus/releases/tag/v23.1.0";
    public const string MutexName = "Local\\SeepLauncher";
    public const string ShowEvent = "Local\\SeepLauncherShow";
    public const string QuitEvent = "Local\\SeepLauncherQuit";
    public static readonly string Dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);

    [STAThread]
    static int Main(string[] args)
    {
        string arg = args.Length > 0 ? args[0].ToLowerInvariant() : "";
        if (arg == "--quit") { Signal(QuitEvent); return 0; }
        if (arg == "--uninstall") return Uninstall();

        bool first;
        using (var mutex = new Mutex(true, MutexName, out first))
        {
            if (!first) { Signal(ShowEvent); return 0; } // already open: show its window
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var app = new StatusForm()) Application.Run(app);
            mutex.ReleaseMutex();
        }
        return 0;
    }

    static void Signal(string name)
    {
        try { using (var e = EventWaitHandle.OpenExisting(name)) e.Set(); } catch (WaitHandleCannotBeOpenedException) { }
    }

    // Removes what Setup made: the seep:// link, the Apps entry, the Start menu shortcut and this folder.
    static int Uninstall()
    {
        Signal(QuitEvent);
        using (var m = new Mutex(false, MutexName))
        {
            try { if (m.WaitOne(5000)) m.ReleaseMutex(); } catch (AbandonedMutexException) { }
        }
        try { Registry.CurrentUser.DeleteSubKeyTree("Software\\Classes\\seep", false); } catch { }
        try { Registry.CurrentUser.DeleteSubKeyTree("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Seep", false); } catch { }
        try { File.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Seep launcher.lnk")); } catch { }
        // This program cannot delete itself while it runs: a command prompt does, once it has ended.
        var p = new ProcessStartInfo("cmd.exe", "/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q \"" + Dir + "\"");
        p.CreateNoWindow = true; p.UseShellExecute = false; p.WorkingDirectory = Path.GetTempPath();
        Process.Start(p);
        return 0;
    }
}

// The runner: node.exe running tools/serve.mjs, in a job object, so that it ends with the launcher
// even when the launcher is ended from Task Manager.
sealed class Runner : IDisposable
{
    Process proc;
    IntPtr job = IntPtr.Zero;
    public bool Exited { get { return proc != null && proc.HasExited; } }

    public string Start()
    {
        string node = Path.Combine(Launcher.Dir, "runtime", "node.exe");
        string serve = Path.Combine(Launcher.Dir, "tools", "serve.mjs");
        if (!File.Exists(node) || !File.Exists(serve)) return "Files missing: install again";
        var si = new ProcessStartInfo(node, "\"" + serve + "\" " + Launcher.Port);
        si.WorkingDirectory = Launcher.Dir;
        si.UseShellExecute = false;
        si.CreateNoWindow = true;
        si.RedirectStandardOutput = true;
        si.RedirectStandardError = true;
        si.EnvironmentVariables["SEEP_LAUNCHER"] = Build.Version; // (reported in /status)
        proc = new Process();
        proc.StartInfo = si;
        var log = Path.Combine(Launcher.Dir, "runner.log");
        try { File.WriteAllText(log, DateTime.Now.ToString("s") + " starting\r\n"); } catch { }
        DataReceivedEventHandler write = (s, e) => { if (e.Data != null) try { File.AppendAllText(log, e.Data + "\r\n"); } catch { } };
        proc.OutputDataReceived += write;
        proc.ErrorDataReceived += write;
        try { proc.Start(); } catch (Exception e) { return "Could not start: " + e.Message; }
        proc.BeginOutputReadLine();
        proc.BeginErrorReadLine();
        job = Job.KillOnClose(proc);
        return null;
    }

    public void Dispose()
    {
        try { if (proc != null && !proc.HasExited) proc.Kill(); } catch { }
        if (job != IntPtr.Zero) { Job.CloseHandle(job); job = IntPtr.Zero; }
    }
}

static class Job
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a, string name);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int infoClass, ref Extended info, int size);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);

    [StructLayout(LayoutKind.Sequential)]
    struct Basic { public long a, b; public uint LimitFlags; public UIntPtr c, d; public uint e; public UIntPtr f; public uint g, h; }
    [StructLayout(LayoutKind.Sequential)]
    struct Io { public ulong a, b, c, d, e, f; }
    [StructLayout(LayoutKind.Sequential)]
    struct Extended { public Basic Basic; public Io Io; public UIntPtr p, q, r, s; }

    public static IntPtr KillOnClose(Process p)
    {
        IntPtr job = CreateJobObject(IntPtr.Zero, null);
        if (job == IntPtr.Zero) return job;
        var info = new Extended();
        info.Basic.LimitFlags = 0x2000; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        SetInformationJobObject(job, 9, ref info, Marshal.SizeOf(typeof(Extended))); // JobObjectExtendedLimitInformation
        AssignProcessToJobObject(job, p.Handle);
        return job;
    }
}

// What /status on the port says: a Seep runner or not, and its EnergyPlus version.
sealed class Status
{
    public bool Answered, Seep, Converts;
    public string EnergyPlus;

    public static Status Ask()
    {
        var s = new Status();
        try
        {
            var req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + Launcher.Port + "/status");
            req.Timeout = 1500; req.ReadWriteTimeout = 1500; req.Proxy = null;
            using (var res = (HttpWebResponse)req.GetResponse())
            using (var r = new StreamReader(res.GetResponseStream()))
            {
                string body = r.ReadToEnd();
                s.Answered = true;
                s.Seep = Regex.IsMatch(body, "\"runner\"\\s*:\\s*\\d");
                var m = Regex.Match(body, "\"energyplus\"\\s*:\\s*\"([^\"]*)\"");
                s.EnergyPlus = m.Success ? m.Groups[1].Value : null;
                s.Converts = Regex.IsMatch(body, "\"converts\"\\s*:\\s*true");
            }
        }
        catch (WebException e) { s.Answered = e.Response != null; } // an answer, but not a runner's
        catch { }
        return s;
    }
}

// The window: one line of status, and the same as a tray icon. Closing the window keeps the link
// (the tray icon stays); Quit, on the right-click menu of either, ends it.
sealed class StatusForm : Form
{
    enum State { Starting, Live, Other, NoEnergyPlus, Taken, Failed }

    readonly Label dot = new Label(), text = new Label(), note = new Label();
    readonly LinkLabel link = new LinkLabel();
    readonly NotifyIcon tray = new NotifyIcon();
    readonly ToolTip tip = new ToolTip();
    readonly Runner runner = new Runner();
    readonly EventWaitHandle showEvent, quitEvent;
    readonly System.Threading.Timer poll;
    readonly Icon[] icons = new Icon[3];
    State state = State.Starting;
    string version; // the EnergyPlus version that runs, when the models are converted for it
    bool own, quitting;
    int checking;
    string failure;

    static readonly Color Green = Color.FromArgb(46, 160, 67), Amber = Color.FromArgb(200, 130, 30), Grey = Color.FromArgb(150, 150, 150);

    public StatusForm()
    {
        Text = "Seep";
        FormBorderStyle = FormBorderStyle.FixedToolWindow;
        MaximizeBox = MinimizeBox = false;
        ShowInTaskbar = true;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.White;
        Font = new Font("Segoe UI", 10f);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(260, 44);
        var area = Screen.PrimaryScreen.WorkingArea;
        Location = new Point(area.Right - Width - 16, area.Bottom - Height - 16);
        try { Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location); } catch { }

        text.AutoSize = true; text.Location = new Point(14, 11);
        dot.AutoSize = true; dot.Text = "●"; dot.Font = new Font("Segoe UI", 11f);
        link.AutoSize = true; link.Visible = false; link.Text = "Download";
        link.LinkClicked += (s, e) => Open(Launcher.EnergyPlusPage);
        note.AutoSize = true; note.ForeColor = Color.DimGray;
        Controls.Add(text); Controls.Add(dot); Controls.Add(link); Controls.Add(note);

        var menu = new ContextMenuStrip();
        menu.Items.Add("Open Seep", null, (s, e) => Open(Launcher.WebTool));
        menu.Items.Add("Quit", null, (s, e) => Quit());
        ContextMenuStrip = menu;
        text.ContextMenuStrip = dot.ContextMenuStrip = note.ContextMenuStrip = menu;
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += (s, e) => ShowStatus(true);
        icons[0] = DotIcon(Green); icons[1] = DotIcon(Amber); icons[2] = DotIcon(Grey);

        showEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Launcher.ShowEvent);
        quitEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Launcher.QuitEvent);
        new Thread(() => { while (showEvent.WaitOne()) BeginInvoke((Action)(() => ShowStatus(true))); }) { IsBackground = true }.Start();
        new Thread(() => { quitEvent.WaitOne(); BeginInvoke((Action)Quit); }) { IsBackground = true }.Start();

        Render();
        tray.Visible = true;
        poll = new System.Threading.Timer(_ => Check(), null, 0, 2000);
    }

    // shown without taking the focus from the browser that opened it
    protected override bool ShowWithoutActivation { get { return true; } }

    void ShowStatus(bool activate)
    {
        Show();
        WindowState = FormWindowState.Normal;
        if (activate) Activate();
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!quitting && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); return; }
        base.OnFormClosing(e);
    }

    void Quit()
    {
        quitting = true;
        poll.Dispose();
        runner.Dispose();
        tray.Visible = false;
        tray.Dispose();
        Close();
    }

    // Every 2 s: who answers on the port. A Seep runner already there (the developer's npm run serve)
    // is used as it is; when nothing answers, this launcher's own runner is started.
    void Check()
    {
        if (Interlocked.Exchange(ref checking, 1) == 1) return;
        try
        {
            var s = Status.Ask();
            State next;
            if (s.Answered && s.Seep) next = s.EnergyPlus == null ? State.NoEnergyPlus : own ? State.Live : State.Other;
            else if (s.Answered) next = State.Taken;
            else if (own && !runner.Exited) next = State.Starting;
            else if (own) { next = State.Failed; failure = "The runner stopped (runner.log)"; }
            else
            {
                failure = runner.Start();
                own = failure == null;
                next = own ? State.Starting : State.Failed;
            }
            string v = s.Converts ? s.EnergyPlus : null;
            if ((next != state || v != version) && !quitting) { state = next; version = v; try { BeginInvoke((Action)Render); } catch { } }
        }
        finally { Interlocked.Exchange(ref checking, 0); }
    }

    void Render()
    {
        string line, tipText, note2 = "";
        Color c;
        link.Visible = false;
        switch (state)
        {
            case State.Live:
                line = "Live"; c = Green;
                tipText = "The Seep page can run EnergyPlus " + Launcher.Want + " on this computer. Close this window to keep the link; Quit (right-click) ends it.";
                if (version != null)
                {
                    note2 = "(EnergyPlus " + version + ")";
                    tipText = "The Seep page can run EnergyPlus " + version + " on this computer: each model, written for " + Launcher.Want + ", is converted for it first with EnergyPlus's own transition programs. Close this window to keep the link; Quit (right-click) ends it.";
                }
                break;
            case State.Other:
                line = "Live"; note2 = "(another runner)"; c = Green;
                tipText = "A Seep runner already on port " + Launcher.Port + " (npm run serve) links the page to EnergyPlus; this launcher starts its own when that one ends.";
                break;
            case State.NoEnergyPlus:
                line = "EnergyPlus " + Launcher.Want + " not found:"; c = Amber; link.Visible = true;
                tipText = "Install EnergyPlus " + Launcher.Want + " where its installer suggests (beside any other version); it is found without restarting.";
                break;
            case State.Taken:
                line = "Port " + Launcher.Port + " in use"; c = Amber;
                tipText = "Another program answers on port " + Launcher.Port + ", which the Seep page calls: end it, and the link starts here.";
                break;
            case State.Failed:
                line = failure ?? "Not started"; c = Amber;
                tipText = "The link to EnergyPlus is not live. Quit and open the launcher again, or install it again.";
                break;
            default:
                line = "Starting"; c = Grey;
                tipText = "Starting the link to EnergyPlus on this computer.";
                break;
        }
        // "Live", its dot, and what follows it
        text.Text = line;
        dot.ForeColor = c;
        int x = text.Right + 2;
        if (link.Visible) { link.Location = new Point(x, text.Top); x = link.Right + 2; }
        dot.Location = new Point(x, text.Top - 1);
        note.Text = note2;
        note.Location = new Point(dot.Right + 2, text.Top);
        note.Visible = note2 != "";
        ClientSize = new Size(Math.Max(200, (note.Visible ? note.Right : dot.Right) + 16), ClientSize.Height);
        foreach (Control ctl in new Control[] { text, dot, note, this }) tip.SetToolTip(ctl, tipText);
        tray.Icon = icons[c == Green ? 0 : c == Amber ? 1 : 2];
        string trayText = "Seep: " + line + (c == Green ? " • " : " ") + note2;
        tray.Text = trayText.Length > 63 ? trayText.Substring(0, 63) : trayText.Trim();
    }

    static void Open(string url) { try { Process.Start(url); } catch { } }

    static Icon DotIcon(Color c)
    {
        using (var b = new Bitmap(32, 32))
        {
            using (var g = Graphics.FromImage(b))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                using (var br = new SolidBrush(c)) g.FillEllipse(br, 5, 5, 22, 22);
            }
            return Icon.FromHandle(b.GetHicon());
        }
    }
}
