#!/usr/bin/env bash
# Build from the repository root on Fedora with Blood 0.0.20 and wgpu-native v29.
set -euo pipefail
gpu=$(realpath "${1:?Pass the wgpu-native SDK directory containing include and lib}")
test -r "$gpu/include/webgpu/webgpu.h"
test -r "$gpu/lib/libwgpu_native.so"
export BEAM_CLANG=$(command -v clang-22)
test -x "$BEAM_CLANG"
export BEAM_UI_ROOT="$PWD/.blood/pkgs/7d73194d0170ff0dfd9c5ce9f749f7bdbdfc2f1be353820c39cc56daa152d930/linux"
test -f "$BEAM_UI_ROOT/ui_linux.h"
adapter=$(mktemp -d)
trap 'rm -f "$adapter/clang-22"; rmdir "$adapter"' EXIT
cat > "$adapter/clang-22" <<'CLANG'
#!/usr/bin/env bash
set -eu
# UI_LINUX_DEP_LIB emits ELF .deplibs metadata in precisely this SDK.
for arg in "$@"; do
    case "$arg" in
        *.c)
            src=$(realpath "$arg")
            for unit in a11y protocols shell text wgpu wayland x11; do
                if [[ "$src" == "$BEAM_UI_ROOT/${unit}_linux.c" ]]; then
                    args=()
                    for opt in "$@"; do
                        if [[ "$opt" != -fno-gnu-inline-asm ]]; then args+=("$opt"); fi
                    done
                    exec "$BEAM_CLANG" "${args[@]}"
                fi
            done
            ;;
    esac
done
exec "$BEAM_CLANG" "$@"
CLANG
chmod +x "$adapter/clang-22"
export PATH="$adapter:$PATH"
export LIBRARY_PATH="$gpu/lib${LIBRARY_PATH:+:$LIBRARY_PATH}"
bwrap --bind / / --dev-bind /dev /dev --proc /proc \
    --ro-bind "$gpu/include" /usr/local/include --ro-bind "$gpu/lib" /usr/local/lib \
    -- blood build --dev "${2:-playground.main}" -o "${3:-.blood/beam-playground}"
