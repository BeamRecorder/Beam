# Blood Liquid Glass for Beam

The optical core in [lens.blood](lens.blood) comes from the user's local [Blood Liquid Glass](https://github.com/ExtraBinoss/blood-liquid-glass) checkout at b0f6c74, originally extracted from Glimpse. Only the namespace and provenance comment differ. The upstream project states that it asserts no separate reuse license. Confirm redistribution terms with the author before publishing the package independently.

The [Blood UI adapter](surface.blood) converts premultiplied BGRA8 into straight RGBA8 and uploads the result to the owning window. Pass a matching BGRA8 background to `texture` for lens refraction, or use `patch` for a sampled horizontal gradient. Accent 1 is Ruby and 2 is Pearl. The current controls cache the results until window close. The application does not inject shaders into the SDK, read back the framebuffer each tick or depend on GTK.
