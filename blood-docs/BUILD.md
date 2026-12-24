# Beam Native

Experimental Blood dev workspace pinned by [revision](../scripts/blood/revision) and [package.lock](../package.lock). The installed Beam desktop application still uses its existing capture and editing backends. These binaries run independently.

## Build

Run `bash scripts/blood/wallpapers.sh` from the repository root to cache the 49 preview images with FFmpeg. Without this optional cache, the desktop decodes the original WebP files on startup.

On Linux x86-64 bootstrap from the verified Blood 0.0.22 release. The script builds the compiler and its standard library from the same Git commit. Keep them together. The local [Blood skill](../.agents/skills/blood/SKILL.md) comes from that checkout.

The CLI requires development headers for XCB, RandR, Composite, XFixes, GLib/GIO, PipeWire, SPA, GStreamer core, app and video. Install GStreamer plugins for the codecs you use, FFmpeg and ffprobe. A working desktop is only needed for screen capture and the UI.

```sh
bash scripts/blood/bootstrap-linux.sh
export PATH="$PWD/.blood/sdk/$(cat scripts/blood/revision):$PATH"
blood pkg lock --offline
blood check
blood build --dev headless.main -o .blood/beam-headless
blood lint
```

The headless executable needs no window server. The playground uses Blood UI and its native host libraries. On Linux the renderer needs Vulkan, wgpu-native v29 headers and shared library, Wayland, XCB, xkbcommon, HarfBuzz, FreeType and Fontconfig development files. The loader must find libwgpu_native.so at launch.

Blood dev on Fedora with Clang 22 passes `-fno-gnu-inline-asm` even for the official UI host. Its Linux header emits ELF library metadata with GNU assembly. The local build used a compiler adapter allowing that syntax for Blood UI Linux sources only, with the wgpu SDK mounted under /usr/local for that build. A stock Linux build may fail at UI_LINUX_DEP_LIB. macOS and Windows builds remain unverified.

The [Linux build helper](../scripts/blood/playground-linux.sh) scopes the compiler adjustment to the pinned UI sources and uses bubblewrap for temporary SDK mounts. From the repository root, after fetching dependencies, set WGPU_SDK to the directory containing include/webgpu and lib. The helper requires Bash, clang-22 and bwrap. The UI can also run without BEAM_INPUT for the synthetic demo.

```sh
bash scripts/blood/playground-linux.sh "$WGPU_SDK" beam_desktop.main .blood/blood-beam
bash scripts/blood/playground-linux.sh "$WGPU_SDK"
LD_LIBRARY_PATH="$WGPU_SDK/lib" BEAM_INPUT=docs/assets/BeamDemo.webm .blood/beam-playground
```

## Floating capture HUD

Build both `.blood/beam-headless` and `.blood/blood-beam` above. To open the [floating controls](CAPTURE.md#hud-flottant) without an input video, run the launcher from the repository root.

```sh
env -u BEAM_INPUT WGPU_SDK="$WGPU_SDK" bash scripts/blood/hud-linux.sh
```

With `BEAM_INPUT` set, the launcher opens the editor with its normal display backend. The capture HUD uses XWayland when available on a Wayland session and keeps the desktop portal for capture.

## Architecture

The CLI reads JSON Lines from stdin. The native playground converts its actions into the same JSON requests in memory, then renders the decoded response. Each host owns an independent in-memory session. The headless binary does not control another running window. There is no MCP server yet.

See the [package index](PAQUETS.md) for the current graph and [native capture guide](CAPTURE.md) for platform permissions, backend selection, frame formats, size limits and known gaps. OS-specific code lives under `blood-pkg/os/`. The standalone consumer script copies the selected package and its direct requirements to an isolated directory.

```sh
scripts/blood/example.sh camera-input
scripts/blood/example.sh geometry
scripts/blood/example.sh history
scripts/blood/example.sh motion
```

## Headless workflow

Use trusted local media and an unused output path. FFmpeg and ffprobe must be on PATH. The CLI grants access by process environment. A private staging directory and a hard link publish finished outputs only on filesystems supporting hard links. Use `screen-record-async` or `camera-record-async` and collect the job with `capture-wait` for background work. Export uses libx264 at 30 fps plus AAC when the source has audio.

```sh
.blood/beam-headless < apps/blood-cli/examples/montage.jsonl
BEAM_INPUT=docs/assets/BeamDemo.webm BEAM_OUTPUT=.blood/demo.mp4 \
  .blood/beam-headless < apps/blood-cli/examples/export.jsonl
BEAM_INPUT=blood-docs/preview/motion.mp4 BEAM_OUTPUT=.blood/recut.mp4 \
  .blood/beam-headless < apps/blood-cli/examples/recut.jsonl
```

For X11 only, set BEAM_X11_NUMBER to a local display number you have permission to record. The following calls capture the top left of screen zero. They never select a display automatically. Video requires even dimensions and a duration between 500 and 60000 ms. These legacy FFmpeg commands are separate from the [native screen and window commands](CAPTURE.md).

```sh
export BEAM_X11_NUMBER
BEAM_OUTPUT=.blood/shot.png .blood/beam-headless <<'JSON'
{"id":"still","command":"x11-screenshot","x":0,"y":0,"width":940,"height":680,"cursor":false}
JSON
BEAM_OUTPUT=.blood/take.mp4 .blood/beam-headless <<'JSON'
{"id":"video","command":"x11-record","width":940,"height":680,"durationMs":3000}
JSON
```

## Commands

Each request is one JSON object with a string `id`, a kebab-case `command` and flattened parameters. The maximum line length is 1 MiB. Replies use Beam's capture envelope with `requestId`, `ok` and either `result` or `error` containing `code` and `message`. Malformed requests use the ID `unknown`. The prototype has its own command vocabulary and cannot replace the capture executable.

```sh
.blood/beam-headless < apps/blood-cli/examples/session.jsonl
```

| Command | Parameters and behavior |
| --- | --- |
| scene-get | Read the current scene, scale and cursor position |
| capture-open, editor-open | Switch workspace. Returning to capture pauses playback |
| capture-photo, capture-video, capture-web | Select capture mode |
| target-display, target-window, target-area | Select target type |
| scroll-toggle, timer-next | Toggle scrolling capture selection or cycle 0, 3, 5 and 10 seconds |
| commands-list | List commands, methods and document edits exposed by this host |
| document-open | documentId and sourceDurationMs from 40 to 86400000 for a virtual source |
| media-open, export-start | Open BEAM_INPUT as document media or publish the current edit to BEAM_OUTPUT |
| static-open, motion-open | Switch workspace. Static pauses playback |
| background-set, padding-set, radius-set | Integer value from 0 to 3, 80 or 40 respectively |
| zoom-set | Numeric value from 1 to 8 |
| play, playback-pause | Change playback state |
| seek, advance | Nonnegative value in milliseconds. Seek is absolute. Advance applies only during playback |
| session-close | Stop playback and exit the host after responding |
| frame-queue-capacity | Unsigned pixel width and height. Returns a count from 1 through 3 |
| window-pixel-dimensions | Point width, height and positive scale. Returns even encoder dimensions |
| webcam-layout | canvasWidth, canvasHeight, optional appliedZoomScale, reactToZoom, margin, widthPercent, heightPercent and normalized transform |
| build-transcript | durationMs and clips with Beam text captions. Returns beam-transcript schema 1 |
| ffmpeg-arguments | encoder, width, height, fps, bitrateBps, keyframeIntervalSeconds and partialPath. VAAPI also needs device. Returns an argument vector without launching FFmpeg |

Document calls use version 1 and a method instead of a command. See the [transaction example](../apps/blood-cli/examples/montage.jsonl). Each session owns up to 50 document states and remembers 512 recent operation receipts and 512 history receipts. Opening media resets this state. The prototype provides two video tracks and one audio track.

The playground advances by 20 ms per scheduled tick. Select Editor to open the synthetic scene. With BEAM_INPUT it opens Motion and samples the full clip into up to 96 silent 640 × 360 textures per source, for clips up to 60 seconds. Space toggles playback, dragging the ruler seeks, clicking the orange track changes zoom and Escape returns to the toolbar. Escape from the toolbar closes the window. Preview decorations and zoom are session settings. They do not appear in CLI exports. See the [Linux screenshots](preview/README.md).

## Porting references

- [Queue sizing](../packages/capture/src/screen/recording_queue.rs), [point conversion](../packages/capture/src/screen/mac_dimensions.rs) and [macOS recording](../packages/capture/src/screen/mac/capture.rs)
- [FFmpeg arguments](../packages/capture/src/screen/linux/ffmpeg_process.rs) and [encoder filters](../packages/capture/src/screen/linux/ffmpeg_encoder.rs)
- [Webcam geometry](../packages/runtime/src/composition/webcam/webcam-zoom.ts), [caption transcript](../apps/desktop/src/components/editor/captions/caption-transcript.ts) and [camera curves](../packages/engine/src/zoom/zoom-transitions.ts)
