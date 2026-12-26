using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using CatCursor.Services;
using Microsoft.Web.WebView2.Core;
using Forms = System.Windows.Forms;

namespace CatCursor;

public partial class MainWindow : Window
{
    private const int HOTKEY_ID = 9001;
    private const uint MOD_ALT = 0x0001;
    private const uint MOD_CONTROL = 0x0002;
    private const uint VK_C = 0x43;
    private const int WM_HOTKEY = 0x0312;

    [DllImport("user32.dll")]
    private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll")]
    private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("winmm.dll")]
    private static extern uint timeBeginPeriod(uint uPeriod);

    [DllImport("winmm.dll")]
    private static extern uint timeEndPeriod(uint uPeriod);

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

    private readonly string _webRoot;
    private readonly string _assetsRoot;
    private readonly GlobalInputHook _inputHook = new();
    private readonly SystemVolumeService _volumeService = new();
    private readonly System.Diagnostics.Stopwatch _frameClock = System.Diagnostics.Stopwatch.StartNew();
    private double _lastFrameSec;
    private double _lastMotionPostSec;
    private bool _followActive;
    private readonly DispatcherTimer _pollTimer;

    private DesktopOverlayForm? _overlay;
    private Forms.NotifyIcon? _trayIcon;
    private Forms.ToolStripMenuItem? _liveMenuItem;
    private Forms.ToolStripMenuItem? _skinMenuItem;
    private Forms.ToolStripMenuItem? _muteMenuItem;

    private bool _liveCursorEnabled;
    private string _skin = "black";
    private bool _muted;
    private double _lastVolume = 0.74;
    private double _ignoreVolPollUntil;

    private int _prevMouseX;
    private int _prevMouseY;
    private DateTime _prevMouseTime = DateTime.UtcNow;
    private double _shakeEnergy;
    private DateTime _shakeCooldown = DateTime.MinValue;
    private bool _lastBusy;
    private bool _studioReady;
    private bool _reallyClosing;

    private bool _pollBusy;
    private double _lastSpeedSent;
    private double _lastDirSent;

    public MainWindow()
    {
        InitializeComponent();
        timeBeginPeriod(1); // 1ms Windows scheduler resolution for crisp 60/120/144Hz pacing!

        (_webRoot, _assetsRoot) = EnsureRuntimeAssets();

        _lastVolume = _volumeService.GetVolume() ?? 0.74;

        _pollTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(350) };
        _pollTimer.Tick += OnPollTick;

        _inputHook.MouseClicked += OnGlobalMouseClicked;
        _inputHook.MouseWheel += OnGlobalMouseWheel;

        Loaded += OnLoaded;
        Closing += OnClosing;
        Closed += OnClosed;

        SetupTrayIcon();
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        var helper = new WindowInteropHelper(this);
        RegisterHotKey(helper.Handle, HOTKEY_ID, MOD_CONTROL | MOD_ALT, VK_C);
        HwndSource.FromHwnd(helper.Handle)?.AddHook(WndProc);

        string userData = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "MrCatCursor",
            "StudioWebView2");
        Directory.CreateDirectory(userData);

        var opts = new CoreWebView2EnvironmentOptions("--enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist --force-high-performance-gpu");
        var env = await CoreWebView2Environment.CreateAsync(null, userData, opts);
        await StudioWebView.EnsureCoreWebView2Async(env);

        StudioWebView.CoreWebView2.Settings.AreDevToolsEnabled = false;
        StudioWebView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
        StudioWebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
            "catcursor.local",
            _webRoot,
            CoreWebView2HostResourceAccessKind.Allow);

        StudioWebView.CoreWebView2.WebMessageReceived += OnStudioMessage;
        StudioWebView.CoreWebView2.SourceChanged += (_, _) => { };
        StudioWebView.Source = new Uri("https://catcursor.local/index.html");

        _pollTimer.Start();
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == WM_HOTKEY && wParam.ToInt32() == HOTKEY_ID)
        {
            SetLiveCursor(!_liveCursorEnabled);
            handled = true;
        }
        return IntPtr.Zero;
    }

    private void OnStudioMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            string type = root.GetProperty("type").GetString() ?? "";

            switch (type)
            {
                case "ready":
                    _studioReady = true;
                    SyncStudioState();
                    break;
                case "setLiveCursor":
                    SetLiveCursor(root.GetProperty("enabled").GetBoolean());
                    break;
                case "setSkin":
                    SetSkin(root.GetProperty("skin").GetString() ?? "black");
                    break;
                case "setVolume":
                    double v = root.GetProperty("volume").GetDouble();
                    _lastVolume = v;
                    _ignoreVolPollUntil = Environment.TickCount64 + 450;
                    _volumeService.SetVolume(v);
                    _overlay?.SendMessage(new { type = "volume", volume = v, showHud = false });
                    break;
            }
        }
        catch { }
    }

    private void SyncStudioState()
    {
        if (!_studioReady || StudioWebView.CoreWebView2 == null) return;
        StudioWebView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new
        {
            type = "stateSync",
            liveCursor = _liveCursorEnabled,
            skin = _skin,
            volume = _lastVolume,
            muted = _muted,
        }));
    }

    private async void SetLiveCursor(bool enabled)
    {
        if (_liveCursorEnabled == enabled) return;
        _liveCursorEnabled = enabled;
        if (_liveMenuItem != null) _liveMenuItem.Checked = enabled;

        if (enabled)
        {
            GetCursorPos(out var pt);
            _prevMouseX = pt.X;
            _prevMouseY = pt.Y;
            _prevMouseTime = DateTime.UtcNow;

            if (_overlay == null)
            {
                _overlay = new DesktopOverlayForm(_webRoot, pt.X, pt.Y);
                _overlay.Show();
                await _overlay.InitializeAsync(_skin, _muted, _lastVolume);
            }
            else
            {
                _overlay.Show();
                _overlay.SendMessage(new { type = "skin", skin = _skin });
                _overlay.SendMessage(new { type = "muted", muted = _muted });
            }

            _inputHook.Start();
            if (!_followActive)
            {
                _followActive = true;
                _lastFrameSec = _frameClock.Elapsed.TotalSeconds;
                System.Windows.Media.CompositionTarget.Rendering += OnRenderTick;
            }
        }
        else
        {
            _inputHook.Stop();
            if (_followActive)
            {
                _followActive = false;
                System.Windows.Media.CompositionTarget.Rendering -= OnRenderTick;
            }
            _overlay?.Hide();
        }

        SyncStudioState();
    }

    private void SetSkin(string skin)
    {
        _skin = skin == "orange" ? "orange" : "black";
        if (_skinMenuItem != null)
            _skinMenuItem.Text = _skin == "orange" ? "Switch to Black cat" : "Switch to Orange cat";
        _overlay?.SendMessage(new { type = "skin", skin = _skin });
        SyncStudioState();
    }

    private void OnRenderTick(object? sender, EventArgs e)
    {
        if (!_liveCursorEnabled || _overlay == null) return;
        double now = _frameClock.Elapsed.TotalSeconds;
        double dt = Math.Clamp(now - _lastFrameSec, 0.001, 0.05);
        _lastFrameSec = now;

        GetCursorPos(out var pt);
        // Lock-free shake detection right here (zero WH_MOUSE_LL move hook overhead!)
        double mdx = pt.X - _prevMouseX;
        double mdy = pt.Y - _prevMouseY;
        if (mdx != 0 || mdy != 0)
        {
            double dtMs = Math.Max(1.0, (DateTime.UtcNow - _prevMouseTime).TotalMilliseconds);
            double mSpeed = Math.Sqrt(mdx * mdx + mdy * mdy) / dtMs;
            _prevMouseX = pt.X;
            _prevMouseY = pt.Y;
            _prevMouseTime = DateTime.UtcNow;

            _shakeEnergy = Math.Max(0, _shakeEnergy - dtMs * 0.0018);
            if (mSpeed > 1.8)
            {
                _shakeEnergy = Math.Min(2.4, _shakeEnergy + mSpeed * 0.07);
                if (DateTime.UtcNow > _shakeCooldown)
                {
                    if (_shakeEnergy > 1.75)
                    {
                        _shakeCooldown = DateTime.UtcNow.AddSeconds(1.8);
                        _shakeEnergy = 0;
                        _overlay.SendMessage(new { type = "shakeHard" });
                    }
                    else if (_shakeEnergy > 0.95)
                    {
                        _shakeCooldown = DateTime.UtcNow.AddSeconds(1.2);
                        _overlay.SendMessage(new { type = "shakeGentle" });
                    }
                }
            }
        }
        else
        {
            _shakeEnergy = Math.Max(0, _shakeEnergy - dt * 1.8);
        }

        _overlay.SetTarget(pt.X, pt.Y);
        var (dx, dy, speed) = _overlay.StepFollow(dt, now);
        // Throttle motion IPC cleanly (~30-45 Hz only when direction or speed changed meaningfully)
        double dir = Math.Atan2(dx, dy);
        if (speed > 10 && now - _lastMotionPostSec >= 0.022 && (Math.Abs(speed - _lastSpeedSent) > 12 || Math.Abs(dir - _lastDirSent) > 0.06))
        {
            _lastMotionPostSec = now;
            _lastSpeedSent = speed;
            _lastDirSent = dir;
            _overlay.SendMessage(new { type = "motion", dx, dy, speed });
        }
    }

    private void OnPollTick(object? sender, EventArgs e)
    {
        if (_liveCursorEnabled && _overlay != null)
        {
            bool busy = CursorStateMonitor.IsBusyCursor();
            if (busy != _lastBusy)
            {
                _lastBusy = busy;
                _overlay.SendMessage(new { type = "loading", active = busy });
            }
        }

        // Non-blocking background audio volume poll so Core Audio COM never stalls the UI thread
        if (!_pollBusy && Environment.TickCount64 > _ignoreVolPollUntil)
        {
            _pollBusy = true;
            Task.Run(() =>
            {
                try
                {
                    double? curVol = _volumeService.GetVolume();
                    if (curVol.HasValue && Math.Abs(curVol.Value - _lastVolume) > 0.015)
                    {
                        _lastVolume = curVol.Value;
                        Dispatcher.BeginInvoke(() =>
                        {
                            _overlay?.SendMessage(new { type = "volume", volume = _lastVolume, showHud = true });
                            SyncStudioState();
                        });
                    }
                }
                finally
                {
                    _pollBusy = false;
                }
            });
        }
    }

    private void OnGlobalMouseClicked(string button)
    {
        Dispatcher.BeginInvoke(() => _overlay?.SendMessage(new { type = "click", button }));
    }

    private void OnGlobalMouseWheel(int delta)
    {
        Dispatcher.BeginInvoke(() => _overlay?.SendMessage(new { type = "wheel", delta }));
    }

    private static (string webRoot, string assetsRoot) EnsureRuntimeAssets()
    {
        string localWeb = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        string localAssets = Path.Combine(AppContext.BaseDirectory, "Assets");
        if (Directory.Exists(localWeb) && File.Exists(Path.Combine(localWeb, "index.html")) && Directory.Exists(localAssets))
        {
            return (localWeb, localAssets);
        }

        // Single-file standalone mode: extract embedded wwwroot & Assets once to %LocalAppData%\CatCursor\bundle\<version>
        var asm = typeof(MainWindow).Assembly;
        string ver = asm.GetName().Version?.ToString() ?? "1.0.0";
        string bundleDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "MrCatCursor",
            "bundle",
            ver);
        string webOut = Path.Combine(bundleDir, "wwwroot");
        string assetsOut = Path.Combine(bundleDir, "Assets");

        const string prefix = "embedded/";
        foreach (string resName in asm.GetManifestResourceNames())
        {
            if (!resName.StartsWith(prefix, StringComparison.Ordinal)) continue;
            string relPath = resName.Substring(prefix.Length).Replace('\\', Path.DirectorySeparatorChar).Replace('/', Path.DirectorySeparatorChar);
            string destPath = Path.Combine(bundleDir, relPath);
            string? dir = Path.GetDirectoryName(destPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            if (!File.Exists(destPath))
            {
                using var stream = asm.GetManifestResourceStream(resName);
                if (stream == null) continue;
                using var fs = File.Create(destPath);
                stream.CopyTo(fs);
            }
        }
        return (webOut, assetsOut);
    }

    private void SetupTrayIcon()
    {
        string icoPath = Path.Combine(_assetsRoot, "catcursor.ico");
        System.Drawing.Icon icon = File.Exists(icoPath)
            ? new System.Drawing.Icon(icoPath, 64, 64)
            : CreateCatTrayIcon();

        string pngPath = Path.Combine(_assetsRoot, "logo.png");
        if (File.Exists(pngPath))
        {
            this.Icon = System.Windows.Media.Imaging.BitmapFrame.Create(new Uri(pngPath, UriKind.Absolute));
        }

        var menu = new Forms.ContextMenuStrip();
        var showItem = new Forms.ToolStripMenuItem("Show Mr Cat Cursor", null, (_, _) =>
        {
            Show();
            WindowState = WindowState.Normal;
            Activate();
        });
        _liveMenuItem = new Forms.ToolStripMenuItem("Live desktop cursor (Ctrl+Alt+C)", null, (_, _) =>
        {
            Dispatcher.BeginInvoke(() => SetLiveCursor(!_liveCursorEnabled));
        });
        _skinMenuItem = new Forms.ToolStripMenuItem("Switch to Orange cat", null, (_, _) =>
        {
            Dispatcher.BeginInvoke(() => SetSkin(_skin == "orange" ? "black" : "orange"));
        });
        _muteMenuItem = new Forms.ToolStripMenuItem("Mute sounds", null, (_, _) =>
        {
            _muted = !_muted;
            _muteMenuItem!.Checked = _muted;
            _overlay?.SendMessage(new { type = "muted", muted = _muted });
            SyncStudioState();
        });
        var quitItem = new Forms.ToolStripMenuItem("Quit", null, (_, _) =>
        {
            _reallyClosing = true;
            Close();
        });

        menu.Items.Add(showItem);
        menu.Items.Add(_liveMenuItem);
        menu.Items.Add(_skinMenuItem);
        menu.Items.Add(_muteMenuItem);
        menu.Items.Add(new Forms.ToolStripSeparator());
        menu.Items.Add(quitItem);

        _trayIcon = new Forms.NotifyIcon
        {
            Text = "Mr Cat Cursor",
            Icon = icon,
            ContextMenuStrip = menu,
            Visible = true,
        };
        _trayIcon.DoubleClick += (_, _) =>
        {
            Show();
            WindowState = WindowState.Normal;
            Activate();
        };
    }

    private static Icon CreateCatTrayIcon()
    {
        using var bmp = new Bitmap(32, 32);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);

            // White die-cut sticker shape
            using var white = new SolidBrush(Color.White);
            g.FillEllipse(white, 2, 7, 28, 22);
            g.FillPolygon(white, new[] { new PointF(4, 15), new PointF(7, 2), new PointF(15, 11) });
            g.FillPolygon(white, new[] { new PointF(28, 15), new PointF(25, 2), new PointF(17, 11) });

            // Ink black head silhouette
            using var black = new SolidBrush(Color.FromArgb(14, 14, 16));
            g.FillEllipse(black, 5, 10, 22, 17);
            g.FillPolygon(black, new[] { new PointF(6, 16), new PointF(8, 5), new PointF(15, 13) });
            g.FillPolygon(black, new[] { new PointF(26, 16), new PointF(24, 5), new PointF(17, 13) });

            // Signature golden ring eyes
            using var goldPen = new Pen(Color.FromArgb(240, 190, 60), 2.2f);
            g.DrawEllipse(goldPen, 9.5f, 15f, 5.2f, 5.6f);
            g.DrawEllipse(goldPen, 17.5f, 15f, 5.2f, 5.6f);
        }
        return System.Drawing.Icon.FromHandle(bmp.GetHicon());
    }

    private void OnClosing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        if (!_reallyClosing && _liveCursorEnabled)
        {
            // Keep living quietly in the system tray when Live Desktop Cursor is active!
            e.Cancel = true;
            Hide();
        }
    }

    private void OnClosed(object? sender, EventArgs e)
    {
        timeEndPeriod(1);
        _inputHook.Dispose();
        if (_followActive)
        {
            _followActive = false;
            System.Windows.Media.CompositionTarget.Rendering -= OnRenderTick;
        }
        _pollTimer.Stop();
        _volumeService.Dispose();
        _overlay?.Close();
        _overlay?.Dispose();
        if (_trayIcon != null)
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
        }
        try
        {
            var helper = new WindowInteropHelper(this);
            UnregisterHotKey(helper.Handle, HOTKEY_ID);
        }
        catch { }
    }
}
