#!/usr/bin/env bash
# Bootstrap on Linux x86_64 from the published toolchain, then use Beam's pinned Git tree.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
revision=$(cat "$root/scripts/blood/revision")
[[ $revision =~ ^[a-f0-9]{40}$ ]]
prefix="$root/.blood/sdk/$revision"
mkdir -p "$prefix"
if [[ ! -x "$prefix/blood" || ! -s "$prefix/std-store/sysroot.k2" ]]; then
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    url=https://github.com/anomalyco/blood/releases/download/v0.0.22
    archive=blood-0.0.22-linux-x86_64.tar.gz
    curl -fsSL "$url/$archive" -o "$archive"
    echo "f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b  $archive" | sha256sum -c -
    tar -xzf "$archive"
    git init -q source
    cd source
    git fetch --depth 1 https://github.com/anomalyco/blood.git "$revision"
    git checkout -q --detach "$revision"
    export BLOOD_STD_STORE=0
    "$work/blood" load --stage-only .
    "$work/blood" build --dev blood.drive.main -o "$prefix/blood"
    "$prefix/blood" build --std-store "$prefix/std-store"
fi
cd "$root"
"$prefix/blood" pkg fetch
printf 'export PATH="%s:$PATH"\n' "$prefix"
