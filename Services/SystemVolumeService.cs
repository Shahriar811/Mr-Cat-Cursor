using System.Runtime.InteropServices;

namespace CatCursor.Services;

/// <summary>
/// Minimal Windows Core Audio COM interop for reading & setting real master system volume.
/// </summary>
public sealed class SystemVolumeService : IDisposable
{
    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumeratorCom { }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
        int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice
    {
        int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioEndpointVolume
    {
        int RegisterControlChangeNotify(IntPtr pNotify);
        int UnregisterControlChangeNotify(IntPtr pNotify);
        int GetChannelCount(out int pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
    }

    private IAudioEndpointVolume? _endpoint;
    private static readonly Guid EmptyCtx = Guid.Empty;

    public SystemVolumeService()
    {
        try
        {
            var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
            enumerator.GetDefaultAudioEndpoint(0 /* eRender */, 1 /* eMultimedia */, out var device);
            var iid = typeof(IAudioEndpointVolume).GUID;
            device.Activate(ref iid, 23 /* CLSCTX_ALL */, IntPtr.Zero, out var obj);
            _endpoint = obj as IAudioEndpointVolume;
        }
        catch
        {
            _endpoint = null;
        }
    }

    public double? GetVolume()
    {
        if (_endpoint == null) return null;
        try
        {
            _endpoint.GetMasterVolumeLevelScalar(out float level);
            return Math.Clamp(level, 0f, 1f);
        }
        catch
        {
            return null;
        }
    }

    public void SetVolume(double volume)
    {
        if (_endpoint == null) return;
        try
        {
            var ctx = EmptyCtx;
            _endpoint.SetMasterVolumeLevelScalar((float)Math.Clamp(volume, 0, 1), ref ctx);
        }
        catch
        {
            // Ignore audio device errors gracefully
        }
    }

    public void Dispose()
    {
        if (_endpoint != null && Marshal.IsComObject(_endpoint))
        {
            Marshal.ReleaseComObject(_endpoint);
            _endpoint = null;
        }
    }
}
