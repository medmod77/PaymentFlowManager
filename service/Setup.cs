using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Principal;
using System.ServiceProcess;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("PaymentFlowManager Setup")]
[assembly: AssemblyProduct("PaymentFlowManager")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace PaymentFlowManager.Setup
{
    /// <summary>
    /// Self-contained installer for the factory payment-priority application.
    ///
    /// Everything the target machine needs ships inside this executable: the Node.js
    /// runtime, the application server, the web client and the Windows service host.
    /// The only precondition is .NET Framework 4.x, which every supported Windows
    /// version already has.
    /// </summary>
    internal static class Program
    {
        private const string ServiceName = "PaymentFlowManager";
        private const string PayloadResource = "pfm-payload.zip";
        private const int DefaultPort = 3000;

        internal static readonly string InstallDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            "PaymentFlowManager");

        internal static readonly string DataDir = Path.Combine(InstallDir, "data");

        [STAThread]
        private static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (args.Length > 0)
            {
                switch (args[0].ToLowerInvariant())
                {
                    case "/silent":
                    case "/quiet":
                        RunSilent();
                        return;
                    case "/uninstall":
                    case "/remove":
                        RunUninstall(args);
                        return;
                }
            }

            Application.Run(new InstallerForm());
        }

        private static void RunUninstall(string[] args)
        {
            bool keepData = false;
            foreach (string arg in args)
                if (arg.Equals("/keepdata", StringComparison.OrdinalIgnoreCase)) keepData = true;

            try
            {
                Uninstall(keepData);
                Console.WriteLine("Uninstalled.");
            }
            catch (Exception ex)
            {
                WriteLog("uninstall failed: " + ex);
                Console.WriteLine("Uninstall failed: " + ex.Message);
                Environment.Exit(1);
            }
        }

        private static void RunSilent()
        {
            try
            {
                Install(null);
                WriteLog("silent install finished; sign in as " + InitialAdminUsername);
                Console.WriteLine("Administrator username: " + InitialAdminUsername);
                Console.WriteLine("Administrator password: "
                    + (InitialAdminPassword ?? "unchanged; see data\\initial-admin-password.txt"));
            }
            catch (Exception ex)
            {
                WriteLog("silent install failed: " + ex);
                Environment.Exit(1);
            }
        }

        /* ---------------------------- main installer --------------------------- */

        internal static void Install(IProgress<string> progress)
        {
            Report(progress, "بررسی دسترسی مدیر سیستم...");
            RequireAdministrator();

            Report(progress, "بستن نسخه قبلی در حال اجرا...");
            StopRunningInstance();

            Report(progress, "ایجاد پوشه نصب...");
            Directory.CreateDirectory(InstallDir);
            Directory.CreateDirectory(DataDir);

            Report(progress, "استخراج فایل‌های برنامه...");
            ExtractPayload(progress);

            Report(progress, "ساخت رمز مدیر سیستم...");
            PrepareAdminCredentials();

            Report(progress, "نصب سرویس ویندوز...");
            RegisterService();

            Report(progress, "باز کردن پورت " + DefaultPort + " در فایروال...");
            ConfigureFirewall();

            Report(progress, "راه‌اندازی سرویس...");
            StartService();

            Report(progress, "انتظار برای بالا آمدن سرویس...");
            bool up = WaitForPort(DefaultPort, TimeSpan.FromSeconds(60));

            Report(progress, "ایجاد میانبرهای منوی استارت...");
            CreateShortcuts();

            Report(progress, "ثبت در فهرست «افزودن یا حذف برنامه‌ها»...");
            RegisterInAddRemovePrograms();

            WriteLog("install finished; server reachable=" + up);

            if (!up)
            {
                throw new InvalidOperationException(
                    "سرویس نصب شد اما در زمان مقرر به پورت " + DefaultPort + " پاسخ نداد. "
                    + "لاگ سرویس را در " + Path.Combine(InstallDir, "logs", "service.log") + " بررسی کنید.");
            }
        }

        /// <summary>
        /// Removes the service, firewall rule, shortcuts and installed files.
        /// With <paramref name="keepData"/> the database directory is preserved so the
        /// factory's records survive a reinstall or a move to another machine.
        /// </summary>
        internal static void Uninstall(bool keepData)
        {
            RequireAdministrator();
            StopRunningInstance();
            RunSc("stop " + ServiceName);
            Thread.Sleep(2000);
            RunSc("delete " + ServiceName);
            RunNetsh("advfirewall firewall delete rule name=\"PaymentFlowManager\"");
            RemoveShortcuts();
            RemoveFromAddRemovePrograms();

            string preservedData = null;
            if (keepData && Directory.Exists(DataDir))
            {
                preservedData = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
                    "PaymentFlowManager",
                    "data-backup-" + DateTime.Now.ToString("yyyyMMdd-HHmmss"));
                try
                {
                    Directory.CreateDirectory(preservedData);
                    foreach (string file in Directory.GetFiles(DataDir))
                        File.Copy(file, Path.Combine(preservedData, Path.GetFileName(file)), true);
                    WriteLog("data preserved at " + preservedData);
                }
                catch (Exception ex)
                {
                    WriteLog("could not preserve data: " + ex.Message);
                }
            }

            try
            {
                if (Directory.Exists(InstallDir))
                    Directory.Delete(InstallDir, true);
            }
            catch (Exception ex)
            {
                WriteLog("could not fully remove install directory: " + ex.Message);
                // The uninstaller cannot delete its own exe while it is running. Hand the
                // leftover directory to a detached command that waits for our exit.
                ScheduleDirectoryCleanup(InstallDir);
            }

            WriteLog("uninstall finished" + (preservedData != null ? "; data kept at " + preservedData : ""));
        }

        /// <summary>
        /// Spawns a hidden shell that waits a moment, then removes whatever the current
        /// process could not delete (typically the running uninstaller itself).
        /// </summary>
        private static void ScheduleDirectoryCleanup(string directory)
        {
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "cmd.exe",
                    Arguments = "/c timeout /t 3 /nobreak > nul & rmdir /s /q \"" + directory + "\"",
                    UseShellExecute = false,
                    CreateNoWindow = true,
                };
                Process.Start(psi);
            }
            catch (Exception ex)
            {
                WriteLog("could not schedule cleanup: " + ex.Message);
            }
        }

        /* ------------------------------- steps -------------------------------- */

        private static void RequireAdministrator()
        {
            var identity = WindowsIdentity.GetCurrent();
            var principal = new WindowsPrincipal(identity);
            if (!principal.IsInRole(WindowsBuiltInRole.Administrator))
                throw new UnauthorizedAccessException("این برنامه باید با دسترسی مدیر سیستم اجرا شود.");
        }

        private static void StopRunningInstance()
        {
            try
            {
                var svc = new ServiceController(ServiceName);
                if (svc.Status != ServiceControllerStatus.Stopped)
                {
                    svc.Stop();
                    svc.WaitForStatus(ServiceControllerStatus.Stopped, TimeSpan.FromSeconds(20));
                }
            }
            catch (InvalidOperationException)
            {
                // service not installed yet
            }
            catch (Exception ex)
            {
                WriteLog("stop existing service: " + ex.Message);
            }

            // A leftover node.exe from a previous run of *this* application would hold the
            // port. Unrelated Node processes must be left alone, so match on the command line.
            foreach (var proc in Process.GetProcessesByName("node"))
            {
                try
                {
                    string commandLine = GetCommandLine(proc.Id);
                    if (commandLine == null ||
                        commandLine.IndexOf("server.cjs", StringComparison.OrdinalIgnoreCase) < 0)
                        continue;

                    proc.Kill();
                    proc.WaitForExit(5000);
                }
                catch
                {
                    // ignore: not ours or already gone
                }
            }
        }

        /// <summary>Reads a process command line through WMI; returns null when unavailable.</summary>
        private static string GetCommandLine(int pid)
        {
            try
            {
                using (var searcher = new System.Management.ManagementObjectSearcher(
                    "SELECT CommandLine FROM Win32_Process WHERE ProcessId = " + pid))
                {
                    foreach (System.Management.ManagementObject obj in searcher.Get())
                    {
                        object value = obj["CommandLine"];
                        if (value != null) return value.ToString();
                    }
                }
            }
            catch
            {
                // WMI unavailable: fall back to no match rather than killing blindly
            }
            return null;
        }

        private static void ExtractPayload(IProgress<string> progress)
        {
            var assembly = Assembly.GetExecutingAssembly();
            using (Stream stream = assembly.GetManifestResourceStream(PayloadResource))
            {
                if (stream == null)
                    throw new InvalidOperationException("بسته نصب معیوب است: محتوای نصب یافت نشد.");

                string tempZip = Path.Combine(Path.GetTempPath(),
                    "pfm-payload-" + Guid.NewGuid().ToString("N") + ".zip");
                using (var file = File.Create(tempZip))
                    stream.CopyTo(file);

                try
                {
                    ExtractZipInto(tempZip, InstallDir, progress);
                }
                finally
                {
                    TryDelete(tempZip);
                }
            }
        }

        /// <summary>
        /// The first-run administrator credentials. The finance/administrative manager signs
        /// in with these and changes the password from Settings › Users afterwards.
        /// The password is generated on install, written to data/initial-admin-password.txt
        /// and handed to the service, which seeds the account with it.
        /// </summary>
        internal const string InitialAdminUsername = "admin";

        private static string _initialAdminPassword;

        /// <summary>Null when an existing database was found and the password stayed as it was.</summary>
        internal static string InitialAdminPassword
        {
            get { return _initialAdminPassword; }
        }

        private static void PrepareAdminCredentials()
        {
            string dbFile = Path.Combine(DataDir, "paymentflow.db");
            if (File.Exists(dbFile))
            {
                _initialAdminPassword = null;
                WriteLog("existing database found; administrator password left unchanged");
                return;
            }

            Directory.CreateDirectory(DataDir);
            _initialAdminPassword = CreateAdminPassword();
            File.WriteAllText(
                Path.Combine(DataDir, "initial-admin-password.txt"),
                _initialAdminPassword,
                new UTF8Encoding(false));
            WriteLog("generated first-run administrator password");
        }

        /// <summary>Random password without look-alike characters, so it can be read aloud.</summary>
        private static string CreateAdminPassword()
        {
            const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
            var bytes = new byte[12];
            using (var rng = System.Security.Cryptography.RandomNumberGenerator.Create())
                rng.GetBytes(bytes);

            var sb = new StringBuilder(bytes.Length);
            foreach (byte value in bytes)
                sb.Append(alphabet[value % alphabet.Length]);
            return sb.ToString();
        }

        private static void ExtractZipInto(string zipPath, string target, IProgress<string> progress)
        {
            using (var archive = ZipFile.OpenRead(zipPath))
            {
                int total = archive.Entries.Count;
                int done = 0;

                foreach (var entry in archive.Entries)
                {
                    done++;
                    if (progress != null && done % 25 == 0)
                        Report(progress, "استخراج فایل‌ها... (" + done + " از " + total + ")");

                    string relative = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                    string destination = Path.GetFullPath(Path.Combine(target, relative));

                    // Guard against a crafted archive escaping the install directory.
                    string rootWithSep = Path.GetFullPath(target)
                        .TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
                    if (!destination.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
                        continue;

                    if (string.IsNullOrEmpty(entry.Name))
                    {
                        Directory.CreateDirectory(destination);
                        continue;
                    }

                    Directory.CreateDirectory(Path.GetDirectoryName(destination));
                    entry.ExtractToFile(destination, true);
                }
            }
        }

        private static void RegisterService()
        {
            string exe = Path.Combine(InstallDir, "PfmService.exe");
            if (!File.Exists(exe))
                throw new FileNotFoundException("فایل اجرایی سرویس یافت نشد.", exe);

            // Remove any previous registration so the binPath is always current.
            RunSc("stop " + ServiceName);
            Thread.Sleep(1500);
            RunSc("delete " + ServiceName);
            Thread.Sleep(1000);

            RunSc("create " + ServiceName
                  + " binPath= \"" + exe + "\""
                  + " start= auto"
                  + " DisplayName= \"PaymentFlowManager - سامانه اولویت پرداخت\"");
            RunSc("description " + ServiceName + " \"PaymentFlowManager local network application server\"");
            RunSc("failure " + ServiceName + " reset= 86400 actions= restart/5000/restart/5000/restart/5000");
        }

        private static void ConfigureFirewall()
        {
            RunNetsh("advfirewall firewall delete rule name=\"PaymentFlowManager\"");
            RunNetsh(
                "advfirewall firewall add rule name=\"PaymentFlowManager\" " +
                "dir=in action=allow protocol=TCP localport=" + DefaultPort);
        }

        private static void StartService()
        {
            RunSc("start " + ServiceName);
        }

        private static void CreateShortcuts()
        {
            try
            {
                string launcher = Path.Combine(InstallDir, "PfmLauncher.exe");
                string programData = Environment.GetFolderPath(Environment.SpecialFolder.CommonStartMenu);
                string startMenu = Path.Combine(programData, "Programs", "PaymentFlowManager");
                Directory.CreateDirectory(startMenu);

                CreateShortcut(
                    Path.Combine(startMenu, "سامانه اولویت پرداخت.lnk"),
                    launcher,
                    "",
                    InstallDir);

                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
                CreateShortcut(
                    Path.Combine(desktop, "سامانه اولویت پرداخت.lnk"),
                    launcher,
                    "",
                    InstallDir);
            }
            catch (Exception ex)
            {
                WriteLog("shortcut creation failed: " + ex.Message);
            }
        }

        private static void RemoveShortcuts()
        {
            try
            {
                string startMenu = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.CommonStartMenu),
                    "Programs", "PaymentFlowManager");
                if (Directory.Exists(startMenu)) Directory.Delete(startMenu, true);

                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
                TryDelete(Path.Combine(desktop, "سامانه اولویت پرداخت.lnk"));
            }
            catch (Exception ex)
            {
                WriteLog("shortcut removal failed: " + ex.Message);
            }
        }

        /// <summary>Lists the product in Settings › Apps so it can be removed normally.</summary>
        private static void RegisterInAddRemovePrograms()
        {
            try
            {
                const string keyPath =
                    @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PaymentFlowManager";

                using (var key = Microsoft.Win32.Registry.LocalMachine.CreateSubKey(keyPath))
                {
                    if (key == null) return;

                    // A copy of this installer is kept in the install directory so the
                    // uninstall entry keeps working even if the original download is gone.
                    string uninstaller = Path.Combine(InstallDir, "Uninstall.exe");
                    string self = Assembly.GetExecutingAssembly().Location;
                    try
                    {
                        File.Copy(self, uninstaller, true);
                    }
                    catch (Exception ex)
                    {
                        WriteLog("could not stage uninstaller: " + ex.Message);
                        uninstaller = self;
                    }

                    key.SetValue("DisplayName", "سامانه اولویت پرداخت و تدارکات کارخانه");
                    key.SetValue("DisplayVersion", "1.0.0");
                    key.SetValue("Publisher", "PaymentFlowManager");
                    key.SetValue("InstallLocation", InstallDir);
                    key.SetValue("DisplayIcon", Path.Combine(InstallDir, "PfmLauncher.exe"));
                    key.SetValue("UninstallString", "\"" + uninstaller + "\" /uninstall");
                    key.SetValue("QuietUninstallString", "\"" + uninstaller + "\" /uninstall /keepdata");
                    key.SetValue("NoModify", 1, Microsoft.Win32.RegistryValueKind.DWord);
                    key.SetValue("NoRepair", 1, Microsoft.Win32.RegistryValueKind.DWord);
                    key.SetValue("EstimatedSize", 95000, Microsoft.Win32.RegistryValueKind.DWord);
                }
            }
            catch (Exception ex)
            {
                WriteLog("could not register in Add/Remove Programs: " + ex.Message);
            }
        }

        private static void RemoveFromAddRemovePrograms()
        {
            try
            {
                Microsoft.Win32.Registry.LocalMachine.DeleteSubKeyTree(
                    @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PaymentFlowManager",
                    false);
            }
            catch (Exception ex)
            {
                WriteLog("could not remove Add/Remove Programs entry: " + ex.Message);
            }
        }

        private static void CreateShortcut(string linkPath, string target, string arguments, string workingDir)
        {
            // Late-bound WScript.Shell keeps this installer free of COM interop assemblies.
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember(
                "CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { linkPath });
            Type shortcutType = shortcut.GetType();
            shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { target });
            shortcutType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { arguments });
            shortcutType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workingDir });
            shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }

        /* ------------------------------- helpers ------------------------------ */

        private static bool WaitForPort(int port, TimeSpan timeout)
        {
            var deadline = DateTime.UtcNow + timeout;
            while (DateTime.UtcNow < deadline)
            {
                try
                {
                    using (var client = new TcpClient())
                    {
                        var task = client.ConnectAsync(IPAddress.Loopback, port);
                        if (task.Wait(1500) && client.Connected) return true;
                    }
                }
                catch
                {
                    // keep waiting
                }
                Thread.Sleep(800);
            }
            return false;
        }

        private static void RunSc(string arguments)
        {
            var result = RunProcess("sc.exe", arguments);
            WriteLog("sc " + arguments + " -> " + result.ExitCode + " " + result.StdOut.Trim());
        }

        private static void RunNetsh(string arguments)
        {
            var result = RunProcess("netsh.exe", arguments);
            WriteLog("netsh " + arguments + " -> " + result.ExitCode + " " + result.StdOut.Trim());
        }

        private struct ProcessResult
        {
            public int ExitCode;
            public string StdOut;
        }

        private static ProcessResult RunProcess(string fileName, string arguments)
        {
            var psi = new ProcessStartInfo(fileName, arguments)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            var proc = Process.Start(psi);
            string output = proc.StandardOutput.ReadToEnd() + proc.StandardError.ReadToEnd();
            proc.WaitForExit(60000);
            return new ProcessResult { ExitCode = proc.HasExited ? proc.ExitCode : -1, StdOut = output };
        }

        private static void TryDelete(string path)
        {
            try
            {
                if (File.Exists(path)) File.Delete(path);
            }
            catch
            {
                // best effort
            }
        }

        private static void Report(IProgress<string> progress, string message)
        {
            if (progress != null) progress.Report(message);
            WriteLog(message);
        }

        private static void WriteLog(string message)
        {
            try
            {
                string dir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
                    "PaymentFlowManager");
                Directory.CreateDirectory(dir);
                File.AppendAllText(
                    Path.Combine(dir, "setup.log"),
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + message + Environment.NewLine,
                    Encoding.UTF8);
            }
            catch
            {
                // logging must never break the install
            }
        }
    }

    /* ------------------------------ installer UI ------------------------------ */

    internal class InstallerForm : Form
    {
        private readonly Label _heading;
        private readonly Label _status;
        private readonly ProgressBar _bar;
        private readonly Button _action;
        private readonly TextBox _details;

        public InstallerForm()
        {
            Text = "نصب سامانه اولویت پرداخت و صورت‌جلسات خرید کارخانه";
            ClientSize = new Size(620, 420);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            RightToLeft = RightToLeft.Yes;
            RightToLeftLayout = true;
            Font = new Font("Segoe UI", 9.5f);
            BackColor = Color.FromArgb(248, 250, 252);

            _heading = new Label
            {
                Text = "نصب نرم‌افزار مدیریت پرداخت و تدارکات کارخانه",
                Font = new Font("Segoe UI", 13f, FontStyle.Bold),
                ForeColor = Color.FromArgb(30, 41, 59),
                Location = new Point(20, 18),
                Size = new Size(580, 34),
                TextAlign = ContentAlignment.MiddleRight,
            };

            var intro = new Label
            {
                Text = "این نصب‌کننده سرویس ویندوز را نصب و راه‌اندازی می‌کند و آن را روی فایروال\r\n"
                     + "برای دسترسی سایر سیستم‌های شبکه باز می‌کند. پس از نصب، نرم‌افزار با\r\n"
                     + "هر بار روشن شدن سیستم به‌صورت خودکار اجرا خواهد شد.",
                ForeColor = Color.FromArgb(71, 85, 105),
                Location = new Point(20, 56),
                Size = new Size(580, 58),
                TextAlign = ContentAlignment.TopRight,
            };

            _status = new Label
            {
                Text = "برای شروع نصب، روی دکمه زیر کلیک کنید.",
                ForeColor = Color.FromArgb(51, 65, 85),
                Location = new Point(20, 122),
                Size = new Size(580, 24),
                TextAlign = ContentAlignment.MiddleRight,
            };

            _bar = new ProgressBar
            {
                Location = new Point(20, 150),
                Size = new Size(580, 20),
                Style = ProgressBarStyle.Marquee,
                MarqueeAnimationSpeed = 0,
            };

            _details = new TextBox
            {
                Location = new Point(20, 182),
                Size = new Size(580, 150),
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BackColor = Color.White,
                Font = new Font("Consolas", 8.5f),
            };

            _action = new Button
            {
                Text = "شروع نصب",
                Location = new Point(20, 346),
                Size = new Size(580, 40),
                BackColor = Color.FromArgb(79, 70, 229),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 10.5f, FontStyle.Bold),
            };
            _action.FlatAppearance.BorderSize = 0;
            _action.Click += OnActionClicked;

            Controls.AddRange(new Control[] { _heading, intro, _status, _bar, _details, _action });
        }

        private void OnActionClicked(object sender, EventArgs e)
        {
            _action.Enabled = false;
            _action.Text = "لطفاً صبر کنید...";
            _bar.MarqueeAnimationSpeed = 30;

            var progress = new Progress<string>(message =>
            {
                _status.Text = message;
                _details.AppendText(message + Environment.NewLine);
            });

            var worker = new Thread(() =>
            {
                try
                {
                    Program.Install(progress);
                    BeginInvoke(new Action(() => Finish(true, null)));
                }
                catch (Exception ex)
                {
                    BeginInvoke(new Action(() => Finish(false, ex)));
                }
            });
            worker.IsBackground = true;
            worker.Start();
        }

        private void Finish(bool success, Exception error)
        {
            _bar.MarqueeAnimationSpeed = 0;
            _bar.Style = ProgressBarStyle.Continuous;
            _bar.Value = 100;

            if (success)
            {
                string localIp = LocalAddress();
                _status.Text = "نصب با موفقیت انجام شد.";

                _details.AppendText(Environment.NewLine);
                _details.AppendText("--- اطلاعات دسترسی ---" + Environment.NewLine);
                _details.AppendText("آدرس از سایر سیستم‌های شبکه:  http://" + localIp + ":3000" + Environment.NewLine);
                _details.AppendText("آدرس روی همین سیستم:          http://localhost:3000" + Environment.NewLine);
                _details.AppendText("نام کاربری مدیر:              " + Program.InitialAdminUsername + Environment.NewLine);
                _details.AppendText("رمز عبور مدیر:                " + (Program.InitialAdminPassword ?? "بدون تغییر (دیتابیس قبلی)") + Environment.NewLine);
                if (Program.InitialAdminPassword != null)
                    _details.AppendText("این رمز در فایل data\\initial-admin-password.txt هم ذخیره شد." + Environment.NewLine);
                _details.AppendText("برای تغییر رمز، پس از ورود به بخش «تنظیمات و کاربران» مراجعه کنید." + Environment.NewLine);
                _details.SelectionStart = _details.TextLength;
                _details.ScrollToCaret();

                MessageBox.Show(
                    "نرم‌افزار با موفقیت نصب شد.\r\n"
                    + "سرویس به‌صورت خودکار با هر بار روشن شدن سیستم اجرا می‌شود.\r\n\r\n"
                    + "دسترسی از سایر سیستم‌ها:\r\nhttp://" + localIp + ":3000\r\n\r\n"
                    + "نام کاربری: " + Program.InitialAdminUsername
                    + "\r\nرمز عبور: " + (Program.InitialAdminPassword ?? "بدون تغییر (دیتابیس قبلی)") + "\r\n\r\n"
                    + "پس از اولین ورود، رمز عبور را از بخش تنظیمات تغییر دهید.",
                    "نصب کامل شد",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information);
            }
            else
            {
                _status.Text = "نصب ناموفق بود.";
                _details.AppendText(Environment.NewLine + "خطا: " + (error != null ? error.Message : "نامشخص") + Environment.NewLine);
                MessageBox.Show(
                    "نصب کامل نشد.\r\n\r\n" + (error != null ? error.Message : ""),
                    "خطای نصب",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            }

            _action.Enabled = true;
            _action.Text = "بستن";
            _action.Click -= OnActionClicked;
            _action.Click += (s, e) => Close();
        }

        private static string LocalAddress()
        {
            try
            {
                foreach (IPAddress address in Dns.GetHostAddresses(Dns.GetHostName()))
                {
                    if (address.AddressFamily == AddressFamily.InterNetwork
                        && !IPAddress.IsLoopback(address))
                        return address.ToString();
                }
            }
            catch
            {
                // fall through to a sensible default
            }
            return "localhost";
        }
    }
}
