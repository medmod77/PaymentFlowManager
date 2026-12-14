using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("PaymentFlowManager")]
[assembly: AssemblyProduct("PaymentFlowManager")]

namespace PaymentFlowManager
{
    /// <summary>
    /// Desktop window for the workstation running the server.
    /// Opens the application in Chromium app mode (no address bar) and waits for the
    /// server to answer before showing it, so the window never lands on an error page.
    /// </summary>
    internal static class Launcher
    {
        [STAThread]
        private static void Main(string[] args)
        {
            int port = 3000;
            string fromEnv = Environment.GetEnvironmentVariable("PFM_PORT");
            int parsed;
            if (!string.IsNullOrEmpty(fromEnv) && int.TryParse(fromEnv, out parsed)) port = parsed;

            string url = "http://localhost:" + port + "/";

            if (!WaitForServer(port, TimeSpan.FromSeconds(60)))
            {
                MessageBox.Show(
                    "سرور سامانه پاسخ نداد.\n\n"
                    + "سرویس PaymentFlowManager را بررسی کنید و سپس دوباره تلاش کنید.\n"
                    + "(کنترل پنل > ابزارهای مدیریتی > خدمات > PaymentFlowManager)",
                    "سامانه اولویت پرداخت",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning);
                return;
            }

            string browser = FindChromium();
            if (browser == null)
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                return;
            }

            var psi = new ProcessStartInfo
            {
                FileName = browser,
                Arguments = "--app=" + url
                            + " --window-size=1400,900 --app-window-size=1400,900"
                            + " --user-data-dir=\"" + ProfileDir() + "\"",
                UseShellExecute = false,
            };
            Process.Start(psi);
        }

        private static bool WaitForServer(int port, TimeSpan timeout)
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
                    // not up yet
                }
                System.Threading.Thread.Sleep(700);
            }
            return false;
        }

        private static string FindChromium()
        {
            string[] candidates =
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
                    @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                    "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    @"Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                    @"Google\\Chrome\Application\chrome.exe"),
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            };
            foreach (string candidate in candidates)
                if (File.Exists(candidate)) return candidate;
            return null;
        }

        private static string ProfileDir()
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "PaymentFlowManager",
                "window");
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            return dir;
        }
    }
}
