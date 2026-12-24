# blood_geometry 0.1.0

Run `scripts/blood/example.sh geometry` to build this [consumer](../../blood-docs/examples/geometry/main.blood) outside the workspace. All operations are pure and constant time. No dependencies, OS handles or allocations are required for transforms.

`display(logical, pixels, scale)` maps logical coordinates into display pixels. Use positive finite scale. `rotation` takes degrees. `then_apply` composes in argument order. `inverse` and `apply` return None for invalid transforms. `normalize` preserves overscan. `crop` takes a positive normalized rectangle inside the source, with right and bottom exclusive. The optional encoder alignment uses even sizes with at least two pixels per dimension.

Linux x86-64 executed. Portable macOS and Windows code remains unverified. Derived from Beam's [capture model](../../packages/capture/src/model/config.rs) and [crop logic](../../packages/capture/src/screen/crop.rs). Keep the example and [parity record](../../blood-docs/PARITE.md#blood-geometry) current on upgrades. Internal distribution under Beam's terms only.

`place(Placement)` finds an integer origin for a floating rectangle. Use one coordinate system throughout, including negative screen positions. The optional minimum permits a smaller rectangle when the desired size cannot fit. Up to four obstacles are supported. The search uses bounded temporary vectors and prefers a larger area before a shorter displacement. Validate the request with `valid_placement` to distinguish invalid input from a valid request with no space. See the [headless example](../../apps/blood-cli/examples/panel-place.jsonl).
