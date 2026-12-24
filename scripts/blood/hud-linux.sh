#!/usr/bin/env bash
# The floating HUD can use XWayland while screen capture keeps the Wayland portal.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ -n ${WGPU_SDK:-} ]]; then export LD_LIBRARY_PATH="$WGPU_SDK/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"; fi
umask 077
export BEAM_RESOURCE_ROOT="${BEAM_RESOURCE_ROOT:-$PWD}"
videos=$(xdg-user-dir VIDEOS 2>/dev/null || true)
export BEAM_USER_DIRECTORY="${BEAM_USER_DIRECTORY:-${videos:-$HOME/Videos}/Beam/user}"
mkdir -p "$BEAM_USER_DIRECTORY"
if [[ -n ${BEAM_INPUT:-} || -n ${BEAM_PROJECT_ID:-} ]]; then exec .blood/blood-beam; fi
if [[ -n ${WAYLAND_DISPLAY:-} || ${XDG_SESSION_TYPE:-} == wayland ]]; then
    export BEAM_SCREEN_ID=portal
    unset BEAM_X11_NUMBER
    if [[ -n ${DISPLAY:-} && ${BEAM_HUD_BACKEND:-x11} == x11 ]]; then unset WAYLAND_DISPLAY; fi
elif [[ ${DISPLAY:-} =~ ^:([0-9]+)(\.0)?$ ]]; then
    export BEAM_X11_NUMBER="${BASH_REMATCH[1]}"
else
    echo "Beam requires a local display." >&2
    exit 1
fi
export BEAM_CAPTURE_ENGINE="${BEAM_CAPTURE_ENGINE:-$PWD/.blood/beam-headless}"
export BEAM_DEFAULT_PROJECTS=1
base="${BEAM_RECORDINGS:-$BEAM_USER_DIRECTORY/projects/studio}"
export BEAM_SCREEN_DISCOVERY=1
export BEAM_MIC_OUTPUT="${BEAM_MIC_OUTPUT:-$base/microphone.wav}"
export BEAM_SYSTEM_OUTPUT="${BEAM_SYSTEM_OUTPUT:-$base/system.wav}"
if [[ -z ${BEAM_CAMERA_ID:-} ]]; then export BEAM_CAMERA_SELECTION="${BEAM_CAMERA_SELECTION:-1}"; fi
exec .blood/blood-beam
