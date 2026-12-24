# blood-timeline

Blood package with no device, UI or filesystem requirements. Import `blood_timeline` for source-time conversion, clip bounds, trimming, splitting, linked movement and lane state. Times are milliseconds. The source interval includes its start and excludes its end.

```blood
let clips = [blood_timeline.Clip {
    id: "v", timeline_start_ms: 0.0, timeline_duration_ms: 1000.0,
    source_in_ms: 500.0, source_duration_ms: 1000.0,
}]
let error = blood_timeline.move_group(mut clips, "v", 250.0)
let source = blood_timeline.source_time(clips[0], 350.0)
```

With this input the move succeeds and the source time is 600 ms. A move uses the same delta for every member of a nonempty group. The earliest start clamps to zero. A locked partner, collision, visual lane crossing or end beyond 24 hours rejects the entire move. `set_track` accepts `.Lock(bool)` or `.Enable(bool)`. Locks apply to linked clips. Enable affects the specified track only.

## Beam commands

The composition package maps transaction payloads to the timeline. Run [the example](../../apps/blood-cli/examples/tracks.jsonl) with the compiled CLI and a video with sound.

```sh
BEAM_INPUT=docs/assets/BeamDemo.webm .blood/beam-headless < apps/blood-cli/examples/tracks.jsonl
```

| Edit | Payload | Scope |
| --- | --- | --- |
| `timeline.closeGap` | `clipId` | Remove the shared blank interval before the clip across lanes |
| `clip.move` | `clipId, startMs` | Linked group |
| `clip.lock` | `clipId, locked` | Linked group |
| `track.lock` | `trackId, locked` | Lane plus linked clips |
| `track.enable` | `trackId, enabled` | Only this lane |
| `clip.volume` | `clipId, volume` | Audio clip, 0 to 200 percent |
| `clip.detach` | `clipId` | Remove the selected clip from its group |
| `clip.unlink` | `clipId` | Dissolve the group |

The desktop snaps a dragged span or trim to the playhead, a timeline boundary or an unrelated clip edge. The threshold is 10 pixels with a minimum of 20 ms. The transaction contains the resulting time. Direct JSON moves keep their explicit target. The gap button appears for spaces at least 26 pixels wide. Gap removal refuses cross-track overlaps, locked followers and groups that straddle the gap.

The desktop currently shows V1, V2 and A1. Volume affects export. The preview has no audio playback. Track operations change current clips and do not create persistent empty tracks. The editor still needs arbitrary lanes, multiple selection and ripple deletion.

## Indexed playback

Run `bash scripts/blood/example.sh timeline` from Beam to compile [a standalone consumer](../../blood-docs/examples/timeline/main.blood). The package uses the Blood standard library only. Rebuild the example after updating the pinned SDK. No native bindings or external assets are needed.

`index_track` builds an owned array of positions for a validated, non-overlapping lane. Rebuild after every change of clip order, time, track or document revision. Building costs O(n + k log k) for n clips and k matches. `lookup` returns the clip position in O(log k) or None in a gap or at the exclusive end. The caller retains the original clips. `Axis` maps milliseconds to pixels and back without clamping. Use finite positive dimensions.

`track.zIndex` takes a video trackId and an integer zIndex from 0 to 65535. Unknown tracks, audio and locked clips reject the transaction. Omitting zIndex preserves the original order. [Example transaction](../../apps/blood-cli/examples/layers.jsonl).

The implementation follows Beam's [timeline mapping](../../packages/engine/src/shared/timeline-mapping.ts) and interval semantics. No third-party implementation is bundled. Distribution is pending license review. [Linux x86-64 results](../../blood-docs/PARITE.md#blood-timeline). Windows and macOS execution remains unverified.
