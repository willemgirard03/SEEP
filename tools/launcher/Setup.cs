// SeepSetup.exe: installs the Seep launcher for this user, without administrator rights, by double-click.
// It ends a launcher already running (an update), unpacks the files it carries (Seep.exe, node.exe and
// the repository's runner, each gzipped by build.mjs) into %LOCALAPPDATA%\Programs\Seep, registers the
// seep:// link and an entry in Settings > Apps, adds a Start menu shortcut, and opens the launcher.

using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Seep launcher setup")]

static class Setup
{
    const string Prefix = "payload:";

    [STAThread]
    static int Main()
    {
        string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Seep");
        string exe = Path.Combine(dir, "Seep.exe");
        try
        {
            EndRunning();
            // an earlier version's files go (runs stay), so that none is left over
            if (Directory.Exists(dir))
            {
                foreach (string d in Directory.GetDirectories(dir)) if (Path.GetFileName(d) != "runs") Directory.Delete(d, true);
                foreach (string f in Directory.GetFiles(dir)) File.Delete(f);
            }
            long bytes = 0;
            var asm = Assembly.GetExecutingAssembly();
            foreach (string name in asm.GetManifestResourceNames())
            {
                if (!name.StartsWith(Prefix)) continue;
                string rel = name.Substring(Prefix.Length).Replace('/', Path.DirectorySeparatorChar);
                string path = Path.Combine(dir, rel);
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                using (var gz = new GZipStream(asm.GetManifestResourceStream(name), CompressionMode.Decompress))
                using (var f = File.Create(path)) { gz.CopyTo(f); bytes += f.Length; }
            }
            Directory.CreateDirectory(Path.Combine(dir, "runs", "live"));
            Register(dir, exe, bytes);
            Shortcut(exe);
            Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = dir });
            return 0;
        }
        catch (Exception e)
        {
            MessageBox.Show("The Seep launcher was not installed: " + e.Message, "Seep launcher", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }

    // A launcher already open is asked to quit, so that its files can be replaced.
    static void EndRunning()
    {
        try { using (var e = EventWaitHandle.OpenExisting("Local\\SeepLauncherQuit")) e.Set(); }
        catch (WaitHandleCannotBeOpenedException) { return; }
        using (var m = new Mutex(false, "Local\\SeepLauncher"))
        {
            try { if (m.WaitOne(8000)) m.ReleaseMutex(); } catch (AbandonedMutexException) { }
        }
        Thread.Sleep(300); // (its runner ending with it)
    }

    static void Register(string dir, string exe, long bytes)
    {
        using (var k = Registry.CurrentUser.CreateSubKey("Software\\Classes\\seep"))
        {
            k.SetValue("", "URL:Seep launcher");
            k.SetValue("URL Protocol", "");
            using (var i = k.CreateSubKey("DefaultIcon")) i.SetValue("", "\"" + exe + "\",0");
            using (var c = k.CreateSubKey("shell\\open\\command")) c.SetValue("", "\"" + exe + "\" \"%1\"");
        }
        using (var k = Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Seep"))
        {
            k.SetValue("DisplayName", "Seep launcher");
            k.SetValue("DisplayVersion", Build.Version);
            k.SetValue("Publisher", "Seep");
            k.SetValue("DisplayIcon", "\"" + exe + "\",0");
            k.SetValue("InstallLocation", dir);
            k.SetValue("UninstallString", "\"" + exe + "\" --uninstall");
            k.SetValue("NoModify", 1, RegistryValueKind.DWord);
            k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            k.SetValue("EstimatedSize", (int)(bytes / 1024), RegistryValueKind.DWord);
        }
    }

    // Start menu > Seep launcher, through Windows' own shortcut object
    static void Shortcut(string exe)
    {
        try
        {
            string lnk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Seep launcher.lnk");
            Type t = Type.GetTypeFromProgID("WScript.Shell");
            object shell = Activator.CreateInstance(t);
            object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
            Type st = sc.GetType();
            st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { exe });
            st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { Path.GetDirectoryName(exe) });
            st.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { "Links the Seep page to EnergyPlus on this computer" });
            st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
        }
        catch { } // (the launcher works without it: the page opens it)
    }
}
