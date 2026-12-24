#!/usr/bin/env bash
# Compile a standalone consumer outside Beam's dependency graph.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
name=${1:?Pass the package suffix}
[[ $name =~ ^[a-z][a-z0-9-]*$ ]]
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/example" "$work/libs"
copy_library() {
    local path="$root/blood-pkg/blood-$1"
    if [[ ! -d "$path" ]]; then path="$root/blood-pkg/os/blood-$1"; fi
    cp -R "$path" "$work/libs/"
}
copy_library "$name"
if [[ $name == recording ]]; then copy_library webcam; copy_library capture-clock; fi
deps="Dep { name: \"blood_${name//-/_}\" }"
if [[ $name == v4l2 ]]; then
    copy_library webcam
    deps='Dep { name: "blood_v4l2", allow_ffi: true }, Dep { name: "blood_webcam" }'
fi
if [[ $name == camera-input ]]; then
    for lib in capture-clock webcam recording avfoundation media-foundation v4l2; do copy_library "$lib"; done
    deps='Dep { name: "blood_camera_input", allow_ffi: true }, Dep { name: "blood_webcam" },
          Dep { name: "blood_avfoundation", allow_ffi: true }, Dep { name: "blood_media_foundation", allow_ffi: true },
          Dep { name: "blood_v4l2", allow_ffi: true }'
fi
if [[ $name == system-audio ]]; then
    for lib in audio-input capture-clock microphone pipewire wasapi coreaudio; do copy_library "$lib"; done
    deps='Dep { name: "blood_system_audio", allow_ffi: true }, Dep { name: "blood_audio_input", allow_ffi: true },
          Dep { name: "blood_pipewire", allow_ffi: true }, Dep { name: "blood_wasapi", allow_ffi: true },
          Dep { name: "blood_coreaudio", allow_ffi: true }'
fi
if [[ $name == ffmpeg-devices ]]; then
    copy_library x11
    copy_library capture-clock
    copy_library recording
    copy_library webcam
    deps+=', Dep { name: "blood_recording" }'
fi
cp "$root/blood-docs/examples/$name/main.blood" "$work/example/"
cd "$work"
echo 'Workspace { members: ["libs/*", "example"] }' > workspace.blood
printf 'Package { name: "example", entry: "example.main", deps: [%s] }\n' "$deps" > example/package.blood
if [[ $name == v4l2 || $name == camera-input || $name == system-audio ]]; then sed -i 's/entry:/ffi: .Some { value: Ffi {} }, entry:/' example/package.blood; fi
if [[ $name == motion ]]; then blood pkg lock >&2; fi
blood build --dev example.main -o "$work/demo" >&2
"$work/demo"
