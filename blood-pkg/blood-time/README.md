# blood_time 0.1.0

Standalone Blood clocks with no dependencies. Only `start()` and `elapsed_ns(clock)` require `std.sys.Clock`. They measure monotonic elapsed nanoseconds including paused time. `milliseconds(ns)` converts to editor time. Keep timestamps in integer nanoseconds until presentation.

- `mapper(origin, session_ns, rate)` takes native ticks, session offset in ns and ticks per second. Zero rate fails with `Error.ZeroRate`.
- `to_session_ns(mut clock, native)` computes floor((native − origin) × 10⁹ / rate) with a wide integer product and saturates at u64 maximum. It rejects ticks before origin and mapped regressions with `BeforeOrigin` and `Regression`. Equal mapped times are legal. Errors leave the last accepted time intact.
- `append(mut series, move anchor)` owns the anchor. It rejects a zero rate or a regression against the immediately preceding anchor of the same track, as in Beam. Use one mapper per track to enforce monotonicity across interleaved tracks. `for_track(series, id)` returns an owned ordered copy in linear time. Track IDs are opaque strings. The caller bounds retention.
- `sample_index(position_ms, duration_ms, count)` maps a bounded preview, holding its last frame at the endpoint. Invalid values return `.None`. `timestamp(ms)` displays minutes, seconds and centiseconds up to 24 h. Invalid values display `--:--`.

With the [pinned SDK](../../blood-docs/BUILD.md), run `scripts/blood/example.sh time` from the repository root. The [standalone consumer](../../blood-docs/examples/time/main.blood) records five anchors including a 3 s pause and prints 4040 ms plus actual processing time. No external resources require closing.

| Linux x86-64 | macOS | Windows |
|---|---|---|
| Built and executed | Portable code, unverified | Portable code, unverified |

Ported from [Beam clock](../../packages/capture/src/clock/). Keep the [MPL-2.0](../../LICENSE) license and source notices for redistribution. No bundled external components. Bump the manifest version and repeat the [parity run](../../blood-docs/PARITE.md#blood-time) on SDK or timebase changes.
