# blood_transcript 0.1.0

Pure Blood implementation of the Beam v1 transcript. No OS, UI, inference, filesystem or other package dependency. Inputs are borrowed. Results own their data, with no external handles.

- `has_transcript(clips, duration_ms)` stops on the first visible text segment.
- `build(clips, duration_ms)` takes finite, nonnegative timeline duration and absolute millisecond timestamps. It clips words to their sentence and clip, orders by start then end, and preserves ties. Source offsets and playback rates do not remap captions. A manual override clears word alignment. Blank overrides, disabled or non-text clips produce no segments. The empty document is valid for preview.
- `export_json(doc)` returns pretty JSON with a final newline, or `.None` if unpublished. Limits are 100,000 segments, one million words, 600 UTF-16 units per ID and 16 MiB formatted UTF-8. At least one segment is required.
- `normalize(json)` accepts a byte slice, validates v1 fields, strips unrelated fields and applies the same publication checks. Callers must bound untrusted input before parsing. The Beam JSONL host allows 1 MiB per line.

From the repository root with the [pinned SDK](../../blood-docs/BUILD.md) run
`scripts/blood/example.sh transcript`. The [standalone consumer](../../blood-docs/examples/transcript/main.blood) exports “Café 👋” from 100 to 1000 ms, no words and null sentence/layer IDs. Sorting is O(n log n) for segments and for each sentence's words. JSON materializes in memory.

| Linux x86-64 | macOS | Windows |
|---|---|---|
| Built and executed | Portable code, unverified | Portable code, unverified |

Ported from [Beam captions](../../apps/desktop/src/components/editor/captions/caption-transcript.ts) and [export](../../apps/desktop/electron/captions/transcript-export-ipc.cjs). Keep the [MPL-2.0](../../LICENSE) license and source notices for redistribution. No bundled model or media. Bump the package version and repeat the [parity run](../../blood-docs/PARITE.md#blood-transcript) when updating the schema or SDK.
