# Beam Native

Experimental Blood 0.0.20 workspace. The installed Beam desktop application still uses its existing capture and editing backends. These binaries run independently.

## Build

From the repository root, with Blood 0.0.20 on PATH, run the following commands.

```sh
blood pkg fetch
blood check
blood build --dev headless.main -o .blood/beam-headless
blood build --dev playground.main -o .blood/beam-playground
```

The headless executable needs no window server. The playground uses Blood UI and its native host libraries. On Linux the renderer needs Vulkan, wgpu-native v29 headers and shared library, Wayland, XCB, xkbcommon, HarfBuzz, FreeType and Fontconfig development files. The loader must find libwgpu_native.so at launch.

Blood 0.0.20 on Fedora with Clang 22 passes `-fno-gnu-inline-asm` even for the official UI host. Its Linux header emits ELF library metadata with GNU assembly. The local build used a compiler adapter allowing that syntax for Blood UI Linux sources only, with the wgpu SDK mounted under /usr/local for that build. A stock Linux build may fail at UI_LINUX_DEP_LIB. macOS and Windows builds remain unverified.

The [Linux build helper](../scripts/blood/playground-linux.sh) scopes the compiler adjustment to the pinned UI sources and uses bubblewrap for temporary SDK mounts. From the repository root, after fetching dependencies, set WGPU_SDK to the directory containing include/webgpu and lib. The helper requires Bash, clang-22 and bwrap. The UI can also run without BEAM_INPUT for the synthetic demo.

```sh
bash scripts/blood/playground-linux.sh "$WGPU_SDK"
LD_LIBRARY_PATH="$WGPU_SDK/lib" BEAM_INPUT=docs/assets/BeamDemo.webm .blood/beam-playground
```

## Architecture

The CLI reads JSON Lines from stdin. The native playground converts its actions into the same JSON requests in memory, then renders the decoded response. Each host owns an independent in-memory session. The headless binary does not control another running window. There is no MCP server yet.

| Package | Responsibility | Direct library dependencies |
| --- | --- | --- |
| blood-geometry | Normalized rectangles, including overscan | None |
| blood-motion | Beam cinematic progress and glide | Blood motion |
| blood-camera | Camera plane before projection and cinematic zoom | blood-geometry, blood-motion |
| blood-webcam | Webcam overlay size and placement | None |
| blood-recording | BGRA queue capacity and macOS pixel dimensions | None |
| blood-ffmpeg | Linux recording argument generation | None |
| blood-transcript | Build a transcript from timed captions | None |
| blood-videotoolbox | Apple hardware decode capability query | VideoToolbox on Apple hosts |
| blood-liquid-glass | Toolbar, inset and selection styles | Blood UI |
| blood-video | Five-second FFmpeg RGBA preview | None |
| blood-x11 | Local x11grab arguments for stills and timed videos | None |
| blood-timeline | Clip geometry and source time mapping | None |
| blood-history | Bounded generic undo and redo | None |
| blood-export | Filter plan for single-track H.264 and AAC export | blood-timeline |
| beam-engine | Request dispatch, session state and frame evaluation | Domain libraries only |

Package manifests use underscore names. The workspace lock pins the upstream dependencies. The Apple service is deliberately outside the portable engine. Its API only queries hardware decoding. Existing macOS recording uses ScreenCaptureKit SCRecordingOutput with H.264 in MP4. Native webcam and microphone input, system audio, transcription inference, desktop integration and hardware encoding remain work for the port.

## Headless workflow

Use trusted local media and an unused output path. FFmpeg and ffprobe must be on PATH. The CLI grants access by process environment. A private staging directory and a hard link publish finished outputs only on filesystems supporting hard links. Commands are synchronous. Export uses libx264 at 30 fps plus AAC when the source has audio.

```sh
.blood/beam-headless < apps/blood-cli/examples/montage.jsonl
BEAM_INPUT=docs/assets/BeamDemo.webm BEAM_OUTPUT=.blood/demo.mp4 \
  .blood/beam-headless < apps/blood-cli/examples/export.jsonl
BEAM_INPUT=blood-docs/preview/motion.mp4 BEAM_OUTPUT=.blood/recut.mp4 \
  .blood/beam-headless < apps/blood-cli/examples/recut.jsonl
```

For X11 only, set BEAM_X11_NUMBER to a local display number you have permission to record. The following calls capture the top left of screen zero. They never select a display automatically. Video requires even dimensions and a duration between 500 and 60000 ms. No audio, pause, recovery, remote display, Wayland portal or window tracking is implemented here.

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

Document calls use version 1 and a method instead of a command. See the [transaction example](../apps/blood-cli/examples/montage.jsonl). Each session owns up to 50 document states and remembers 512 recent operation receipts and 512 history receipts. Opening media resets this state. Edits operate on one track, with at most 128 clips at export.

The playground advances by 20 ms per scheduled tick. Select Editor to open the synthetic scene. With BEAM_INPUT it opens Motion and loads the first five seconds as 60 silent 640 × 360 textures, holding the final frame on shorter videos. Space toggles playback, dragging the ruler seeks, clicking the orange track changes zoom and Escape returns to the toolbar. Escape from the toolbar closes the window. Preview decorations and zoom are session settings. They do not appear in CLI exports. See the [Linux screenshots](preview/README.md).

## Porting references

- [Queue sizing](../packages/capture/src/screen/recording_queue.rs), [point conversion](../packages/capture/src/screen/mac_dimensions.rs) and [macOS recording](../packages/capture/src/screen/mac/capture.rs)
- [FFmpeg arguments](../packages/capture/src/screen/linux/ffmpeg_process.rs) and [encoder filters](../packages/capture/src/screen/linux/ffmpeg_encoder.rs)
- [Webcam geometry](../packages/runtime/src/composition/webcam/webcam-zoom.ts), [caption transcript](../apps/desktop/src/components/editor/captions/caption-transcript.ts) and [camera curves](../packages/engine/src/zoom/zoom-transitions.ts)
