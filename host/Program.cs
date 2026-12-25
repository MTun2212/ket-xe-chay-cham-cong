using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace KetXeChayChamCong
{
    internal static class NativeMethods
    {
        public const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;

        [DllImport("dwmapi.dll", PreserveSig = true)]
        public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        public static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);
    }

    public sealed class GameForm : Form
    {
        private const string PrivacyUrl = "https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html";
        private const string BuyMeACoffeeUrl = "https://ko-fi.com/manhtun";

        private readonly WebView2 _webView;
        private readonly string _webDir;
        private readonly string _dataRootDir;
        private readonly string _userDataDir;
        private readonly bool _debugMode;
        private bool _isFullscreen;
        private FormWindowState _prevWindowState = FormWindowState.Normal;
        private Rectangle _prevBounds;

        public GameForm(bool debugMode)
        {
            _debugMode = debugMode;

            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            _webDir = Path.Combine(exeDir, "web");
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            _dataRootDir = Path.Combine(localAppData, "KetXeChayChamCong");
            _userDataDir = Path.Combine(_dataRootDir, "WebView2Data");

            Text = "Kẹt Xe Chạy Chấm Công";
            BackColor = Color.FromArgb(14, 17, 29);
            MinimumSize = new Size(920, 600);
            ClientSize = new Size(1280, 760);
            StartPosition = FormStartPosition.CenterScreen;
            KeyPreview = true;

            string icoPath = Path.Combine(exeDir, "app.ico");
            if (File.Exists(icoPath))
            {
                try { Icon = new Icon(icoPath); } catch { }
            }

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(14, 17, 29)
            };
            Controls.Add(_webView);

            HandleCreated += (s, e) => ApplyDarkTitleBar();
            Load += async (s, e) => await InitializeWebViewAsync();
            KeyDown += OnFormKeyDown;
        }

        private void ApplyDarkTitleBar()
        {
            try
            {
                int useDark = 1;
                NativeMethods.DwmSetWindowAttribute(Handle, NativeMethods.DWMWA_USE_IMMERSIVE_DARK_MODE, ref useDark, sizeof(int));
            }
            catch { }
        }

        private void OnFormKeyDown(object sender, KeyEventArgs e)
        {
            if (e.KeyCode == Keys.F11 || (e.Alt && e.KeyCode == Keys.Enter))
            {
                e.Handled = true;
                ToggleFullscreen();
            }
        }

        private void ToggleFullscreen()
        {
            if (!_isFullscreen)
            {
                _prevWindowState = WindowState;
                _prevBounds = Bounds;
                FormBorderStyle = FormBorderStyle.None;
                WindowState = FormWindowState.Normal;
                Bounds = Screen.FromControl(this).Bounds;
                _isFullscreen = true;
            }
            else
            {
                FormBorderStyle = FormBorderStyle.Sizable;
                WindowState = _prevWindowState;
                if (_prevWindowState == FormWindowState.Normal)
                {
                    Bounds = _prevBounds;
                }
                _isFullscreen = false;
            }
        }

        private static void OpenExternalUrl(string url)
        {
            try
            {
                if (url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = url,
                        UseShellExecute = true
                    });
                }
            }
            catch { }
        }

        private async Task InitializeWebViewAsync()
        {
            try
            {
                if (!Directory.Exists(_webDir) || !File.Exists(Path.Combine(_webDir, "index.html")))
                {
                    MessageBox.Show(
                        "Không tìm thấy dữ liệu trò chơi (web\\index.html).\nGame assets not found.",
                        "Kẹt Xe Chạy Chấm Công",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    Close();
                    return;
                }

                Directory.CreateDirectory(_userDataDir);

                var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, _userDataDir, options);
                await _webView.EnsureCoreWebView2Async(env);

                var core = _webView.CoreWebView2;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = _debugMode;
                core.Settings.AreDevToolsEnabled = _debugMode;
                core.Settings.AreBrowserAcceleratorKeysEnabled = _debugMode;
                core.Settings.IsSwipeNavigationEnabled = false;
                core.Settings.IsPinchZoomEnabled = false;

                // Provide the real resolved local data path cleanly (no raw %LOCALAPPDATA% placeholder!)
                string escapedPath = _dataRootDir.Replace("\\", "\\\\").Replace("\"", "\\\"");
                await core.AddScriptToExecuteOnDocumentCreatedAsync(
                    "window.__LOCAL_DATA_PATH__ = \"" + escapedPath + "\";"
                );

                core.SetVirtualHostNameToFolderMapping(
                    "game.local",
                    _webDir,
                    CoreWebView2HostResourceAccessKind.Allow
                );

                core.NavigationStarting += (s, args) =>
                {
                    if (!args.Uri.StartsWith("https://game.local/", StringComparison.OrdinalIgnoreCase))
                    {
                        args.Cancel = true;
                    }
                };

                core.NewWindowRequested += (s, args) =>
                {
                    args.Handled = true;
                };

                core.WebMessageReceived += (s, args) =>
                {
                    string msg = args.TryGetWebMessageAsString();
                    if (string.IsNullOrEmpty(msg)) return;

                    if (msg == "toggleFullscreen")
                    {
                        ToggleFullscreen();
                    }
                    else if (msg == "quit")
                    {
                        Close();
                    }
                    else if (msg == "openPrivacyUrl")
                    {
                        OpenExternalUrl(PrivacyUrl);
                    }
                    else if (msg == "openCoffeeUrl")
                    {
                        OpenExternalUrl(BuyMeACoffeeUrl);
                    }
                    else if (msg.StartsWith("openExternal:", StringComparison.Ordinal))
                    {
                        string target = msg.Substring("openExternal:".Length);
                        if (target.StartsWith("https://ko-fi.com/", StringComparison.OrdinalIgnoreCase) ||
                            target.StartsWith("https://buymeacoffee.com/", StringComparison.OrdinalIgnoreCase) ||
                            target.StartsWith("https://mtun2212.github.io/", StringComparison.OrdinalIgnoreCase) ||
                            target.StartsWith("https://github.com/MTun2212/", StringComparison.OrdinalIgnoreCase))
                        {
                            OpenExternalUrl(target);
                        }
                    }
                    else if (msg == "openDataFolder")
                    {
                        try
                        {
                            if (Directory.Exists(_dataRootDir))
                            {
                                Process.Start(new ProcessStartInfo
                                {
                                    FileName = _dataRootDir,
                                    UseShellExecute = true
                                });
                            }
                        }
                        catch { }
                    }
                };

                core.Navigate("https://game.local/index.html");
                _webView.Focus();
            }
            catch (WebView2RuntimeNotFoundException)
            {
                MessageBox.Show(
                    "Trò chơi cần Microsoft Edge WebView2 Runtime (đã có sẵn trên Windows 10/11 bản cập nhật mới).\n" +
                    "This game requires Microsoft Edge WebView2 Runtime.",
                    "Kẹt Xe Chạy Chấm Công",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Không thể khởi chạy trò chơi: " + ex.Message,
                    "Kẹt Xe Chạy Chấm Công",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
        }
    }

    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            try
            {
                NativeMethods.SetProcessDpiAwarenessContext(NativeMethods.DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
            }
            catch { }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool debugMode = false;
            foreach (string a in args)
            {
                if (string.Equals(a, "--debug", StringComparison.OrdinalIgnoreCase))
                {
                    debugMode = true;
                }
            }

            Application.Run(new GameForm(debugMode));
        }
    }
}
