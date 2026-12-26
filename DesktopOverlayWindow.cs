using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace CatCursor;

/// <summary>
/// Always-on-top, click-through transparent desktop companion window that follows the real Windows mouse cursor.
/// Uses Win32 DwmExtendFrameIntoClientArea + WebView2 transparent composition + WS_EX_TRANSPARENT.
/// </summary>
public sealed class DesktopOverlayForm : Form
{
    private const int WS_EX_LAYERED = 0x00080000;
    private const int WS_EX_TRANSPARENT = 0x00000020;
    private const int WS_EX_TOPMOST = 0x00000008;
    private const int WS_EX_TOOLWINDOW = 0x00000080;
    private const int WS_EX_NOACTIVATE = 0x08000000;
    private const int WM_NCHITTEST = 0x0084;
    private const int HTTRANSPARENT = -1;

    [StructLayout(LayoutKind.Sequential)]
    private struct MARGINS
    {
        public int cxLeftWidth;
        public int cxRightWidth;
        public int cyTopHeight;
        public int cyBottomHeight;
    }

    [DllImport("dwmapi.dll")]
    private static extern int DwmExtendFrameIntoClientArea(IntPtr hWnd, ref MARGINS pMarInset);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    private static readonly IntPtr HWND_TOPMOST = new(-1);
    private const uint SWP_NOACTIVATE = 0x0010;
    private const uint SWP_NOSIZE = 0x0001;
    private const uint SWP_NOZORDER = 0x0004;

    private readonly WebView2 _webView;
    private readonly string _webRoot;
    private bool _ready;
    private double _curX;
    private double _curY;
    private double _targetX;
    private double _targetY;
    private int _lastWinX = int.MinValue;
    private int _lastWinY = int.MinValue;
    private double _lastTopmostEnsure;

    public DesktopOverlayForm(string webRoot, double initialX, double initialY)
    {
        _webRoot = webRoot;
        _curX = _targetX = initialX;
        _curY = _targetY = initialY;

        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Width = 300;
        Height = 300;
        Left = (int)(initialX - 150);
        Top = (int)(initialY - 190);
        BackColor = Color.Black; // DWM alpha glass turns pure black to transparent with negative margins!

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.Transparent,
            Enabled = false, // Prevents mouse focus capture
        };
        Controls.Add(_webView);
    }

    protected override bool ShowWithoutActivation => true;

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            return cp;
        }
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WM_NCHITTEST)
        {
            m.Result = (IntPtr)HTTRANSPARENT;
            return;
        }
        base.WndProc(ref m);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        var margins = new MARGINS { cxLeftWidth = -1, cxRightWidth = -1, cyTopHeight = -1, cyBottomHeight = -1 };
        DwmExtendFrameIntoClientArea(Handle, ref margins);
    }

    public async Task InitializeAsync(string skin, bool muted, double volume)
    {
        string userData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MrCatCursor", "OverlayWebView2");
        Directory.CreateDirectory(userData);
        var opts = new CoreWebView2EnvironmentOptions("--enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist --force-high-performance-gpu");
        var env = await CoreWebView2Environment.CreateAsync(null, userData, opts);
        await _webView.EnsureCoreWebView2Async(env);

        _webView.DefaultBackgroundColor = Color.Transparent;
        _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
        _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
        _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
            "catcursor.local",
            _webRoot,
            CoreWebView2HostResourceAccessKind.Allow);

        _webView.NavigationCompleted += (_, _) =>
        {
            _ready = true;
            // Ensure WebView2 child window is also click-through
            MakeChildClickThrough(_webView.Handle);
            SendMessage(new { type = "skin", skin });
            SendMessage(new { type = "muted", muted });
            SendMessage(new { type = "volume", volume, showHud = false });
        };

        _webView.Source = new Uri("https://catcursor.local/overlay.html");
    }

    private static void MakeChildClickThrough(IntPtr hwnd)
    {
        const int GWL_EXSTYLE = -20;
        int ex = GetWindowLong(hwnd, GWL_EXSTYLE);
        SetWindowLong(hwnd, GWL_EXSTYLE, ex | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE);
    }

    public void SetTarget(double x, double y)
    {
        _targetX = x;
        _targetY = y;
    }

    public (double dx, double dy, double speed) StepFollow(double dt, double nowSec)
    {
        double ox = _targetX + 42;
        double oy = _targetY + 34;
        double dx = ox - _curX;
        double dy = oy - _curY;
        double distSq = dx * dx + dy * dy;
        double speed = 0;

        if (distSq > 2.25)
        {
            // Snappy, frame-rate independent exponential spring follow (60 / 120 / 144 / 240Hz!)
            double follow = 1.0 - Math.Exp(-16.5 * Math.Max(0.001, Math.Min(0.05, dt)));
            double nx = _curX + dx * follow;
            double ny = _curY + dy * follow;
            double stepX = nx - _curX;
            double stepY = ny - _curY;
            speed = Math.Sqrt(stepX * stepX + stepY * stepY) / Math.Max(0.001, dt);
            _curX = nx;
            _curY = ny;

            int wx = (int)Math.Round(_curX - 150);
            int wy = (int)Math.Round(_curY - 190);
            if (wx != _lastWinX || wy != _lastWinY)
            {
                _lastWinX = wx;
                _lastWinY = wy;
                // Only re-assert HWND_TOPMOST every ~2.5s instead of every frame (avoids DWM z-order stutter!)
                if (nowSec - _lastTopmostEnsure > 2.5)
                {
                    _lastTopmostEnsure = nowSec;
                    SetWindowPos(Handle, HWND_TOPMOST, wx, wy, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
                }
                else
                {
                    SetWindowPos(Handle, IntPtr.Zero, wx, wy, 0, 0, SWP_NOZORDER | SWP_NOSIZE | SWP_NOACTIVATE);
                }
            }
        }
        return (dx, dy, speed);
    }

    public void SendMessage(object payload)
    {
        if (!_ready || _webView.CoreWebView2 == null) return;
        try
        {
            _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(payload));
        }
        catch { }
    }
}
