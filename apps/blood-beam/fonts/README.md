# Hanken Grotesk

These static faces come from [Beam’s variable font](../../../public/font/HankenGrotesk-VariableFont_wght.ttf) under the [SIL Open Font License](OFL.txt). The Linux Blood UI file loader opens the default instance regardless of the requested weight. Bundle the three files and license under `apps/blood-beam/fonts` relative to the Beam resource root.

To regenerate with fontTools 4.69.1, run the following command at the repository root with weights 400 (Regular), 600 (SemiBold) and 700 (Bold).

```sh
python -m fontTools.varLib.instancer public/font/HankenGrotesk-VariableFont_wght.ttf wght=600 --update-name-table --no-recalc-timestamp -o apps/blood-beam/fonts/HankenGrotesk-SemiBold.ttf
```
