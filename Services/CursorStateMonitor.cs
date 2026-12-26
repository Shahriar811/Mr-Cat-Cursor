using System.Runtime.InteropServices;

namespace CatCursor.Services;

/// <summary>
/// Checks whether the current system mouse cursor is Busy (IDC_WAIT) or Working in Background (IDC_APPSTARTING).
/// </summary>
public static class CursorStateMonitor
{
    private const int IDC_WAIT = 32514;
    private const int IDC_APPSTARTING = 32650;
    private const int CURSOR_SHOWING = 0x00000001;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int x; public int y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct CURSORINFO
    {
        public int cbSize;
        public int flags;
        public IntPtr hCursor;
        public POINT ptScreenPos;
    }

    [DllImport("user32.dll")]
    private static extern bool GetCursorInfo(ref CURSORINFO pci);

    [DllImport("user32.dll")]
    private static extern IntPtr LoadCursor(IntPtr hInstance, int lpCursorName);

    private static readonly IntPtr HWait = LoadCursor(IntPtr.Zero, IDC_WAIT);
    private static readonly IntPtr HAppStarting = LoadCursor(IntPtr.Zero, IDC_APPSTARTING);

    public static bool IsBusyCursor()
    {
        try
        {
            var ci = new CURSORINFO { cbSize = Marshal.SizeOf<CURSORINFO>() };
            if (!GetCursorInfo(ref ci) || (ci.flags & CURSOR_SHOWING) == 0)
                return false;
            return ci.hCursor == HWait || ci.hCursor == HAppStarting;
        }
        catch
        {
            return false;
        }
    }
}
