# blood_motion 0.1.0

Run `scripts/blood/example.sh motion` to build the [standalone consumer](../../blood-docs/examples/motion/main.blood). `begin`, `sample` and `retarget` use seconds, position and velocity per second. Reduced motion snaps to the target at the start. Sampling is constant time with no clock or external resources. Keep input segments to evaluate times before retargeting. Blood motion uses f32 internally.

`camera_step` accepts milliseconds and limits the step to 1–80 ms. `follow` accepts seconds up to 100 ms and accounts for target velocity. Both use f64. Supply finite inputs. See [cursor motion](../../packages/engine/src/cursor/cursor-motion-evaluator.ts) and [zoom transitions](../../packages/engine/src/zoom/zoom-transitions.ts).

Linux x86-64 executed. Portable macOS and Windows code remains unverified. Keep the official Blood motion revision aligned with the workspace lock and retain its MIT notice. Recheck [parity](../../blood-docs/PARITE.md#blood-motion) on upgrades. Beam code remains internal.
