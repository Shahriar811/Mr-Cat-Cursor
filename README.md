# Mr Cat Cursor

A die-cut sticker 3D skeletal cat cursor and desktop companion for **Windows 10/11**, built with **.NET 9 (WPF/WinForms + WebView2)** and **Three.js**.

[![Release](https://img.shields.io/badge/Windows-MrCatCursor.exe-e8b337?style=flat-square&logo=windows)](https://github.com/Shahriar811/Mr-Cat-Cursor/releases)

| Playground | Sprite sheet | Mechanism (`Show bones`) |
| :---: | :---: | :---: |
| ![Playground](docs/playground.png) | ![Sprite sheet](docs/spritesheet.png) | ![Mechanism](docs/mechanism.png) |

## Download

- Grab the standalone **`MrCatCursor.exe`** from the **[Releases page](https://github.com/Shahriar811/Mr-Cat-Cursor/releases)** (or [`release/MrCatCursor.exe`](release/MrCatCursor.exe) in this repo).
- No installation needed — just double-click `MrCatCursor.exe` (uses the built-in Windows Edge WebView2 Runtime).
- Press **`Ctrl+Alt+C`** anytime to toggle the **Live desktop cursor** overlay on/off across all Windows apps.

## Features

- **Real 3D Articulated Skeletal Cat** (`web/src/catRig.js`):
  - Full bone hierarchy (`hips → spine → chest → neck → head`, ears, 4 jointed legs, 10-segment tail, plus compact rolling ball for scrolling).
  - **2 Skins**: matte **Black cat** (golden hollow ring eyes + subtle internal depth creases) and **Orange tabby** (striped marmalade coat, dark eyes with cream rim, pink nose).
  - **Fast 2-pass separable Gaussian silhouette shader** producing a smooth, uniform pure-white die-cut vinyl sticker border and auto-aligned contact shadow.
- **16 Procedural Animations + Comic Effects + Synthesized Audio**:
  - `Idle`, `Walk`, `Run`, `Sit`, `Loading` (spinning golden forehead ring), `Lie down`, `Sleep` (`Zzz`), `Wake up`, `Left paw`, `Right paw`, `Both paws` (impact dust ticks), `Spin and fall` (dizzy golden stars), `Purr and turn` (vibration arcs & floating golden hearts), `Stretch`, `Meow` (open mouth + `MEOW!` thought bubble), and `Roll`.
  - Built-in Web Audio synthesizer (meow, purr, paw tap, yarn bounce) with zero external sound files.
  - Exponential frame-rate-independent skeletal pose blending (`createPoseBlender`).
- **3 Studio Views**:
  - **Playground**: Interactive `meow.txt` (drag, double-click preview, right-click context menu with `Open`, `Get Info`, `Rename`, `Duplicate` → `meow copy.txt`, colored tags), throwable golden yarn ball with horizontal S-string, vertical golden volume slider synced to Windows master volume, and a 2×6 live action dock.
  - **Sprite sheet**: All 16 animations in a 2×8 overview (4 frames each); click any row for a 4×4 16-frame view with **Export PNG**.
  - **Mechanism**: Drag-to-orbit 3D turntable, 8-way compass rose, aligned indicator dot, timeline scrubber, `<` / `⏸` / `>` transport, `0.25x` / `0.5x` / `1x` playback speeds, and live color-coded **`Show bones`** X-ray overlay.
- **High-FPS Live Windows Desktop Cursor Overlay**:
  - Always-on-top, per-pixel transparent, click-through overlay (`DwmExtendFrameIntoClientArea` + `WS_EX_TRANSPARENT`).
  - Lock-free `GetCursorPos` tracking on VSync-locked `CompositionTarget.Rendering` with `timeBeginPeriod(1)` (`1 ms` timer precision), `SWP_NOZORDER` cached `SetWindowPos`, and GPU rasterization flags for smooth `60 / 120 / 144+ Hz` roaming.
  - Reacts to real Windows clicks (`WH_MOUSE_LL` clicks & wheel only — zero move-hook latency), busy cursors (`IDC_WAIT` / `IDC_APPSTARTING`), shakes, idle timeout, and master volume changes.
  - System tray icon with quick toggles (**Live desktop cursor**, **Black / Orange cat**, **Mute sounds**, **Quit**).

## Build from Source

Requirements: **.NET 9 SDK**, **Node.js 20+**, and **WebView2 Runtime** (pre-installed on Windows 11 / modern Windows 10).

```powershell
# 1. Build the Three.js / Vite frontend into wwwroot/
cd web
npm install
npm run build

# 2. Build the WPF desktop app
cd ..
dotnet build MrCatCursor.csproj -c Release

# 3. Publish standalone single-file executable
dotnet publish MrCatCursor.csproj -c Release -r win-x64 --self-contained false `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o publish
```

*(Pass `--self-contained true` instead if you want to bundle the .NET 9 Desktop Runtime inside the executable as well.)*

## Controls

| Action | Effect |
| --- | --- |
| `Ctrl+Alt+C` | Toggle Live desktop cursor overlay anywhere |
| Move mouse | Walk / Run smoothly toward cursor |
| Left / Right / Middle click | Left paw / Right paw / Both paws swipe |
| Scroll wheel | Curl into ball and roll |
| Gentle / hard shake | Purr and turn (hearts) / Spin and fall (stars) |
| Idle | Sit → Lie down → Sleep (`Zzz`) |
| Volume change | Golden volume slider + `MEOW!` |
| System tray icon | Show window, toggle live cursor, switch skin, mute, quit |

## License

MIT
