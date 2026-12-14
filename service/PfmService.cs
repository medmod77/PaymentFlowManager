using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.ServiceProcess;
using System.Threading;

[assembly: AssemblyTitle("PaymentFlowManager Service Host")]
[assembly: AssemblyProduct("PaymentFlowManager")]

namespace PaymentFlowManager
{
    /// <summary>
    /// Windows service that supervises the Node application server.
    /// The service itself owns no business logic: it starts node.exe with server.cjs,
    /// keeps it alive, and stops it cleanly when the service stops.
    /// </summary>
    public class PfmService : ServiceBase
    {
        private Process _node;
        private Thread _supervisor;
        private volatile bool _stopping;

        private const string ServiceNameValue = "PaymentFlowManager";

        public PfmService()
        {
            ServiceName = ServiceNameValue;
            CanStop = true;
            CanShutdown = true;
            AutoLog = true;
        }

        protected override void OnStart(string[] args)
        {
            _stopping = false;
            _supervisor = new Thread(Supervise);
            _supervisor.IsBackground = true;
            _supervisor.Start();
        }

        protected override void OnStop()
        {
            _stopping = true;
            StopNode();
            if (_supervisor != null && !_supervisor.Join(8000))
                Log("supervisor thread did not exit in time");
        }

        protected override void OnShutdown()
        {
            OnStop();
            base.OnShutdown();
        }

        private void Supervise()
        {
            while (!_stopping)
            {
                try
                {
                    StartNode();
                    if (_node != null)
                    {
                        _node.WaitForExit();
                        if (!_stopping)
                            Log("node exited with code " + _node.ExitCode + "; restarting in 5s");
                    }
                }
                catch (Exception ex)
                {
                    Log("failed to start node: " + ex.Message);
                }

                if (_stopping) break;
                Thread.Sleep(5000);
            }
        }

        private void StartNode()
        {
            string root = Layout.Root;
            string nodeExe = Path.Combine(root, "runtime", "node.exe");
            string script = Path.Combine(root, "app", "server.cjs");
            string dataDir = Path.Combine(root, "data");

            if (!File.Exists(nodeExe)) throw new FileNotFoundException("node runtime missing", nodeExe);
            if (!File.Exists(script)) throw new FileNotFoundException("application script missing", script);
            if (!Directory.Exists(dataDir)) Directory.CreateDirectory(dataDir);

            var psi = new ProcessStartInfo
            {
                FileName = nodeExe,
                Arguments = "\"" + script + "\"",
                WorkingDirectory = Path.Combine(root, "app"),
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            psi.EnvironmentVariables["PFM_PORT"] = Layout.Port.ToString();
            psi.EnvironmentVariables["PFM_HOST"] = "0.0.0.0";
            psi.EnvironmentVariables["PFM_DATA_DIR"] = dataDir;
            psi.EnvironmentVariables["NODE_ENV"] = "production";

            // The installer leaves a generated password here for the seed step. The server
            // only uses it while the users table is still empty.
            string passwordFile = Path.Combine(dataDir, "initial-admin-password.txt");
            if (File.Exists(passwordFile))
            {
                try
                {
                    string password = File.ReadAllText(passwordFile).Trim();
                    if (password.Length > 0)
                        psi.EnvironmentVariables["PFM_ADMIN_PASSWORD"] = password;
                }
                catch (Exception ex)
                {
                    Log("could not read initial admin password: " + ex.Message);
                }
            }

            _node = new Process { StartInfo = psi, EnableRaisingEvents = true };
            _node.OutputDataReceived += (s, e) => { if (e.Data != null) Log("out: " + e.Data); };
            _node.ErrorDataReceived += (s, e) => { if (e.Data != null) Log("err: " + e.Data); };
            _node.Start();
            _node.BeginOutputReadLine();
            _node.BeginErrorReadLine();
            Log("node started (pid " + _node.Id + ") port " + Layout.Port);
        }

        private void StopNode()
        {
            try
            {
                if (_node != null && !_node.HasExited)
                {
                    Log("stopping node (pid " + _node.Id + ")");
                    _node.Kill();
                    _node.WaitForExit(8000);
                }
            }
            catch (Exception ex)
            {
                Log("error stopping node: " + ex.Message);
            }
            finally
            {
                _node = null;
            }
        }

        private static void Log(string message)
        {
            try
            {
                string dir = Path.Combine(Layout.Root, "logs");
                if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
                string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + message
                              + Environment.NewLine;
                File.AppendAllText(Path.Combine(dir, "service.log"), line);
            }
            catch
            {
                // logging must never take the service down
            }
        }

        public static void Main(string[] args)
        {
            if (args.Length > 0)
            {
                switch (args[0].ToLowerInvariant())
                {
                    case "/console":
                        RunConsole();
                        return;
                    case "/install":
                        ServiceInstaller.Install();
                        return;
                    case "/uninstall":
                        ServiceInstaller.Uninstall();
                        return;
                }
            }

            ServiceBase.Run(new PfmService());
        }

        private static void RunConsole()
        {
            var svc = new PfmService();
            Console.WriteLine("Running in console mode. Press Ctrl+C to stop.");
            svc.OnStart(new string[0]);
            var done = new ManualResetEvent(false);
            Console.CancelKeyPress += (s, e) => { e.Cancel = true; done.Set(); };
            done.WaitOne();
            svc.OnStop();
        }
    }

    /// <summary>Resolves the install layout regardless of the current directory.</summary>
    internal static class Layout
    {
        public static int Port
        {
            get
            {
                string fromEnv = Environment.GetEnvironmentVariable("PFM_PORT");
                int port;
                if (!string.IsNullOrEmpty(fromEnv) && int.TryParse(fromEnv, out port)) return port;
                return 3000;
            }
        }

        public static string Root
        {
            get { return Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location); }
        }
    }

    /// <summary>Thin wrapper over sc.exe for install/uninstall from the command line.</summary>
    internal static class ServiceInstaller
    {
        public static void Install()
        {
            string exe = Assembly.GetExecutingAssembly().Location;
            Run("create PaymentFlowManager binPath= \"" + exe + "\" start= auto DisplayName= \"PaymentFlowManager (سامانه اولویت پرداخت)\"");
            Run("description PaymentFlowManager \"PaymentFlowManager local network application server\"");
            Run("failure PaymentFlowManager reset= 86400 actions= restart/5000/restart/5000/restart/5000");
            Run("start PaymentFlowManager");
        }

        public static void Uninstall()
        {
            Run("stop PaymentFlowManager");
            Thread.Sleep(2000);
            Run("delete PaymentFlowManager");
        }

        private static void Run(string arguments)
        {
            var psi = new ProcessStartInfo("sc.exe", arguments)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            var p = Process.Start(psi);
            Console.WriteLine(p.StandardOutput.ReadToEnd());
            Console.WriteLine(p.StandardError.ReadToEnd());
            p.WaitForExit();
        }
    }
}
