---
name: blood
description: Write, test and ship Blood code, or work on the Blood compiler. Use when a task touches `.blood` files, a `package.blood` or `workspace.blood`, a Blood store directory, `@derive`, the compiler under `compiler/`, or a Blood diagnostic that needs decoding.
---

# Blood

Store-backed `.blood` language (`.blood/store` else `.blood/store-main`; `--db DIR` / `$BLOOD_DB`). Verdicts auto-sync disk edits on the default branch unless `--frozen`.

- **Inner loop:** edit, then run `blood test` (skip `check`/`lint`; checks selected tests & what they reach — may skip untested code like `main()`).
- **Finish gate (once at end):** `blood check` + `blood lint` (plus `blood build` for binaries).
- **Compiler/repo work:** see `AGENTS.md`, `docs/compiler-workflow.md`, `docs/blood-style.md`, `docs/lexicon.md`.

> **Pre-alpha:** No back-compat before 1.0. Crypto (`std.crypto`, `std.hash` BLAKE3, `pkg/bls`, `pkg/jwt`, `pkg/kzg`, `pkg/merkle`, `pkg/secp256k1`) and TLS (`pkg/tls`, `pkg/tls/io`, `pkg/http/tls`) are unaudited — **not for production**.

The `v0.0.22` snapshot matches the syntax below.

## Write this

| Write | Not |
|---|---|
| `pub` exported items/fields; `priv` hidden | bare new items |
| `@derive(Copy)` / `linear struct` | `copy struct` |
| `let i: u64 = 0`; `i += 1` | `let mut` |
| `loop (i: u64 = 0) { ... continue(i + 1) }` | `recur(..)` |
| `provide { std.mem.Arena } { .. }` | `region { .. }` |
| `s.len()`, `v.len()`, `m.len()` | `s.len` |
| `get_view` / `get_cloned` (`get` fails, `[i]` traps) | `v.get(i)?` |
| `dbg(expr)` (stderr; banned in external deps) | ad-hoc prints |
| `std.sys.Stdio.write_out(s)?` (in `Host`) | `std.os.print` (needs FFI) |
| `pub fn main() -> u8`: the exit status | `std.os.exit(1)` (needs FFI) |
| `std.os.args()[0]`: the first argument, not the program's name | `std.os.args()[1]` |
| `.Some(x)`, `.None`, `.Ok(x)`, `.Err(e)` | `Option.Some { value: x }` |
| `f() catch { E { .. } => v }`, `f() ?? v` | `catch { _ => () }` |
| `f(mut x)`, `f(move x)` (dot `mut` is automatic) | `f(x)` for `mut`/`move` |
| `fn f(x: T) -> U needs { S } fails { E }` | `needs`/`fails` before `-> U` |
| `if x is .Some(v)`, `let .Some(v) = x else { return }` | 2-arm `match` -> `bool` |
| `std.u64.MAX`, `fail .NotFound` | `u64::MAX`, `fail MyErr.NotFound` |
| `'\n'`, `x + 1`, `[]`, `Map.new()` (omit inferred types) | `10u8`, `Vec.new<T>()` |
| `x.to_u64()`, `"hi $name (${u.age + 1})"`, `s.push(t)` | `as`, `"$u.age"`, `+` on `str` |
| `for i in 0..n`, `1..=n`; `match` guards `x if ...` | typed binder / range patterns |
| `xs.filter { x => x.ok }`, `A -> B`, `ensures { r => r > 0 }` | `\|x\|`, `\|A\| -> B` |

Closures (`v0.0.17`+): `retry() { ... }` for 0-arg; parens in `if`/`while`/`match`/`for` headers ([language.md](references/language.md#closures)). `@prelude` (`Vec`, `Option`, `Map`, `Ordering`, `NotFound`) resolves bare. Idioms: `std.mem.take`/`replace`, `Vec.replace`/`take`, `errdefer`/`defer`, `@ptr` FFI slices, `std.bytes.validate_utf8`, `to_str()` already owns, `r"..."`/`"""`, `@overflow(wrap)` for wrapping math only, `@budget(max_heap_allocs: 0)` in test wrappers, `.clear()` loop reuse. Omit trailing `;`.

## Everyday `std` signatures

Same as `blood guide std` (regen via `blood.drive.sync_skill_std_doc_main`):

<!-- BEGIN GENERATED: guide-std -->
```text
Blood std (exact sigs; params borrow unless mut/move; `blood map --sig std/FILE.blood`)
CLI: pub fn main() fails { std.sys.IoError, std.Malformed } { provide { std.sys.Host } { let a = std.os.args(); let s = if a.len() > 0 { std.sys.Fs.read_text(a[0])? } else { std.sys.Stdio.read_all_bytes(std.u64.MAX)?.to_str()? }; std.sys.Stdio.write_out(s)? } }
str/std.text ("$x" "${e}"; .clone()->str; s[a..b]->view str traps utf8_boundary; see .chars()/.floor_char_boundary):
  .len()->u64 .byte(u64)->u8 .is_empty()->bool .starts_with(str)->bool .ends_with(str)->bool .contains(str)->bool
  .find(str)/.find_from(str,u64)->u64 fails { NotFound } mut .push(str)
  .trim()->str .split(str)->Vec<str> .lines()->Vec<str> .replace(str,str)->str
  std.text: join(Vec<str>,str)->str show<T:Show>(T)->str push_u64(mut s:str,u64) push_i64(mut s:str,i64)
  from_utf8(Vec<u8>)/from_utf8_slice([u8])->str fails { Malformed }
  .chars()->std.text.Chars (for c:u32) .is_char_boundary(u64)->bool .floor_char_boundary(u64)->u64 std.text.decode_char(str,u64)->std.text.Decoded
std.bytes.Bytes (auto-borrows [u8]; std.bytes.of_str(str)->Vec<u8>):
  Bytes.new()->Bytes Bytes.with_capacity(u64)->Bytes .len()->u64 .is_empty()->bool .view_of()->[u8]
  mut: .push_byte(u8) .push_str(str) .push_bytes([u8]) .push_u64(u64) .push_i64(i64) (decimal text)
  mut: .push_u{16,24,32,64}_{le,be} (raw bytes) .clear() .slice_mut(u64,u64)->[u8]
  .to_str()->str fails { Malformed } | Bytes.into_vec(move b:Bytes)->Vec<u8>
std.Vec<T> (prelude, no std.collections; auto-borrows [T]; v[i] traps):
  [] Vec.new<T>()/Vec.with_capacity<T>(u64)/Vec.filled<T>(u64,move T)->Vec<T> .len()->u64 .is_empty()->bool .contains(T)->bool
  mut: .push(move x:T) .pop()->T fails { NotFound } .clear() .sort() .sort_by((T,T)->Ordering fails E) fails E
  .get(u64)->T fails { NotFound } .get_view(u64)->Option<view T> .get_cloned(u64)->Option<T>
  .slice(u64,u64)->Vec<T> .view_of()->[T] .items.slice_mut(u64,u64)->[T]
std.Map<K,V> & std.Set<T> (prelude; K/T: Eq+Hash; Map keeps insertion order until .remove; mut .shift_remove(K)->Option<V> keeps it):
  Map.new<K,V>()->Map<K,V> mut .insert(move k:K,move v:V) mut .remove(K)->Option<V> .len()->u64 .contains(K)->bool
  .get(K)->V fails { NotFound } .lookup(K)->Option<V> .get_view(K)->Option<view V> .keys_view()->[K] .for_each((K,V)->() fails E) fails E
  std.OrderedMap<K,V> (not prelude; keeps order on .remove): std.OrderedMap.new<K,V>() mut .insert(move k:K,move v:V) mut .remove(K)->Option<V> .get/.get_cloned/.get_view .for_each
  Set.new<T>()->Set<T> mut .insert(move x:T)->bool mut .remove(T)->bool .contains(T)->bool .len()->u64 .items_view()->[T]
std.num: parse_u64(str)->u64/parse_i64(str)->i64 fails { Malformed, std.Overflow } | parse_f64(str)->f64 fails { Malformed }
  min/max(move a:T,move b:T)->T clamp(move x:T,move lo:T,move hi:T)->T | .to_u64/i64/f64/u8()
Option<T> & Result<T,E> (try { f()? } catch { E{..}=>.. }; try f()->Result<T,E>):
  .Some(v)/.None o??fb let .Some(v)=o else{..} .is_some()->bool .is_none()->bool
  move o: .unwrap_or(move fb:T)->T .map((move T)->U fails E)->Option<U> fails E
  Result: ? propagates .is_ok()->bool .is_err()->bool | move r: .ok()->Option<T> .err()->Option<E>
std.sys.Fs (needs { std.sys.Fs }; in Host; all fail { std.sys.IoError }):
  read_text(str)->str fails { std.sys.IoError, Malformed } read(str)->Vec<u8> write(str,Vec<u8>) std.sys.write_text(str,str)
  list(str)->Vec<std.sys.DirEntry> exists(str)->bool make_dir_all(str) open(str,std.sys.OpenHow)->std.os.Fd close(move fd:std.os.Fd)
std.sys.Stdio/Env/Process (in Host) | std.os (Libc NOT in Host):
  Stdio: eprintln(str) | fails { std.sys.IoError }: read_in(mut std.bytes.Bytes)->u64 (0=EOF) write_out([u8])
  Env: var(str)->Option<str> arg(u64)->Option<str>
  Process: run(std.sys.command(str))->std.sys.Output fails { std.sys.IoError, std.sys.Nonzero } | std.sys.spawn_io doesn't wait
  std.os: args()->Vec<str> needs { std.sys.Env } | print/eprint(str) needs { std.os.Libc } fails { std.os.Errno } | env(str)->str needs { std.sys.Env } fails { NotFound }
std.json (@derive(std.Json)): encode<T:std.Json>(T)->str decode<T:std.Json>(str)->T fails { std.json.Bad }
  Cursor.new([u8])->Cursor | fails { std.json.Bad }: .field(str)->Cursor .as_u64()->u64
  format_pretty(str)/format_pretty_with(str,PrettyOptions)->str fails { std.json.Bad } encode_pretty_into<T:std.Json>(T,PrettyOptions,mut std.bytes.Bytes)
  push_str_with(mut std.bytes.Bytes,str,PutStrOptions) PrettyOptions{indent:u64=2,max_output:u64=0} PutStrOptions{escape_del:bool=false,escape_non_ascii:bool=false}
std.path: join(str,str)->str parent(str)->str fails { NotFound } normalize(str)->str relative(base:str,p:str)->str OsPath.from_str(str)->OsPath | cli.RawOperand
tests: std.r#test.TempDir.with_prefix(str)->TempDir needs { std.sys.Env, std.sys.Fs } fails { std.sys.IoError } .close(move t) needs { std.sys.Fs } fails { std.sys.IoError } | provide { std.sys.MemFs } | UI: pkg/ui/app ui.app.run
```
<!-- END GENERATED: guide-std -->

## Already Exists

Add a `Dep` instead of reimplementing (`blood guide packages` says what each one does):

- **Data:** `pkg/bsqlite` `pkg/sql` `pkg/pg` `pkg/kv` `pkg/parquet` `pkg/gguf` `pkg/git` `pkg/arrow` `pkg/bitmap` `pkg/cache` `pkg/graph` `pkg/redis` `pkg/sketch` `pkg/trie`
- **Formats:** `pkg/csv` `pkg/toml` `pkg/yaml` `pkg/xml` `pkg/md` `pkg/pdf` `pkg/svg` `pkg/mermaid` `pkg/binfmt` `pkg/proto` `pkg/config` `pkg/cbor` `pkg/msgpack` `pkg/semver` `pkg/html`
- **Archives:** `pkg/brotli` `pkg/lz4` `pkg/xz` `pkg/zip` `pkg/tar` `pkg/snappy`
- **Net:** `pkg/http` `pkg/tls` `pkg/grpc` `pkg/quic` `pkg/jsonrpc` `pkg/jwt` `pkg/mcp` `pkg/ratelimit`
- **Text:** `pkg/regex` `pkg/diff` `pkg/fuzzy` `pkg/syntax` `pkg/grammar` `pkg/tree_sitter` `pkg/ansi`
- **UI/media:** `pkg/ui` `pkg/tui` `pkg/terminal` `pkg/vt` `pkg/pty` `pkg/image` `pkg/audio` `pkg/flac` `pkg/ffv1` `pkg/color` `pkg/gpu` `pkg/shader` `pkg/materials` `pkg/motion` `pkg/noise`
- **Math/crypto/time:** `pkg/math` `pkg/blas` `pkg/uint` `pkg/kmeans` `pkg/bls` `pkg/kzg` `pkg/merkle` `pkg/secp256k1` `pkg/time` `pkg/timeline` `pkg/schedule` `pkg/decimal` `pkg/rational`
- **OS/tooling:** `pkg/core` `pkg/abi` `pkg/objc` `pkg/jni` `pkg/log` `pkg/pool` `pkg/walk` `pkg/watch` `pkg/verify` `pkg/metrics` `pkg/otel` `pkg/lua`

## A project

Needs **Clang 16+** (`$BLOOD_CC`); **macOS 15+** arm64, **Linux x86-64-v3**, or **Linux arm64** (optional archive). On Linux arm64, programs you build need Armv8.2 with dot product; `BLOOD_CPU=generic` drops that. Start: `blood new app && cd app && blood test`. Minimal manifest: `Package { name: "app" }`. Manifests, workspaces, `caps`, `std-store`: `blood guide packages`; C and `Ptr`: `blood guide ffi`; services and layers: `blood guide effects`.

## Ownership

- **Zero-RC 24B buffers:** `buf<T>` (`{ ptr, len, cap }`) and `str` (<=23B inline); `Vec`/`Box<T>` wrap one buffer; recursive enum cells are uniquely owned (stackless `.clone()`). No hidden refcounts/CoW.
- **Sharing:** `Shared<T>`, `Channel<T>`/`Sink<T>`, `std.sys.Waker` use atomic RC. `Shared<T>` is `linear` (`release*`, `try_unwrap_mutex`); call `x.share()` inside `fork { ... }`. Linear `Vec`: `Vec.new_linear<T>()`, `push_linear`/`pop_linear`, `drain_with`.
- **Modes:** bare borrows; `mut` exclusive; `move` takes ownership. Views do not keep buffers alive.

## Naming

No stutter (`csv.parse`), `Owner.Companion`, `Error`/`Owner.Error`/`FooError`, `Options`/`Config`, `as_`/`to_`/`into_`/`from_*`, `blood-lint.json` `{"lexicon": true}` -> `blood guide naming`.

## Pitfalls

- `Map`/`Set`/`OrderedMap` are unseeded (not HashDoS-safe); use `std.SecureMap` for untrusted keys.
- `//`/`///` only (`/* */` refused); one statement/line; empty block is `{}`. `for x in mut xs` forbids aliasing `xs`.
- Closures can't live in locals/fields; `layer` can't capture `mut` borrow. `defer` runs on structured exits (traps skip it).
- `callee_facts` is a cascade (fix first fault); annotate one side of untyped literals; `match` copies enum payloads (use flat non-`Copy` struct/`std.crypto.Secret` for `volatile_zero`); `blood test` exits `2` on zero matches. [traps.md](references/traps.md).

## The CLI

`blood --help` / `--help-all` / `blood VERB -h`. Piped output is compact. `check`, `test` (without `--update`), and `build` preserve files byte-for-byte. Non-test files run sibling `*_tests.blood` + 1-hop callers (widening if none match and none were refused). By default, a bare name picking `>500` tests, or widening by `>500`, needs `--all-reaching` (or `BLOOD_TEST_ALL_REACHING=1`). Outside `--list`, cache hits can lift the cap.

| Question | Command (`blood [--db DIR] [--store-branch NAME] ...`) |
|---|---|
| Start, learn, inspect | `new [PATH] [--name PKG] [--lib \| --workspace]` / `guide [topic\|list]` / `show [--sig \| --docs \| --callers \| --expanded] SYM...` |
| Bind the checkout | `load DIR` (a plain load checks the whole checkout) |
| Types, ownership and lints | `check [PATH\|SYM...]` / `lint [--fix [--dry-run]] [--dead [--entry NAME]...] [NAME\|FILE...]` / `rewrite --pass NAME` |
| Signatures and structure | `map [PATH\|GLOB...] [--sig] [--docs] [--all] [--deps] [--outline] [--kind fn\|type\|trait\|impl\|test]` |
| Tests | `test [TARGET...] [-k TEXT] [--all-reaching] [--list] [--dev \| --release] [--guard[=underflow]] [--seed N \| --seeds N\|START:COUNT \| --fuzz N\|Ns \| --replay TOKEN] [--trials N] [--shrink-probes N] [--engine vm\|native] [--trace] [--timeout SEC\|TEST=SEC]... [--show-output] [--update] [--slowest N]` |
| Build and measure | `build [ENTRY] [-o OUT] [--dev] [--emit exe\|dylib\|cdylib\|staticlib\|ir] [--target TRIPLE]` / `build --std-store DIR` / `run [--dev \| --release] [--symbols] [--target TRIPLE] [ENTRY \| FILE.blood] [-- ARGS...]` / `bench [-k SUBSTR] [--compare REF]` / `profile ENTRY [--alloc] [--heap-live] [--compare TAG\|PATH]` |
| Packages, cache and toolchains | `pkg add\|remove\|update\|lock\|fetch\|why\|info` / `cache prune [--max-gb N] [--dry-run]` / `toolchain install <ver>\|list\|default <ver>\|use <ver>` / `update [--check] [--offline]` / `daemon start\|stop\|status\|serve [--stdio]` / `lsp` |

Global flags: `--db`, `--store-branch` (not `test`), `--json`, `--color`, `--no-color`, `--format=tty|compact|json`, `--frozen`, `--self-profile[-json]`, `--self-profile-trace`, `--all-errors`. `BLOOD_DAEMON=1` opts into resident daemon (`check`/`build`).

## Install

**Recommended (installer):**
- **macOS 15+ arm64 / Linux x86-64-v3 (glibc 2.27+):** check [Releases](https://github.com/anomalyco/blood/releases) for a matching latest-release archive, then download, inspect, and run `https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh` (`sh install.sh`). It installs `blood` and its precompiled `std-store` into `~/.blood` (SHA-256 verified, atomic staging). Then run `export PATH="$HOME/.blood/bin:$PATH"` and `blood --version`. Update later with `blood update` (`blood update --check` only checks; manages installs under `~/.blood/toolchains`).
- **Linux arm64 (glibc 2.27+):** `install.sh`, `blood update`, and downloads of missing pinned versions use the `linux-arm64` archive when a release has one.
- **Windows 10/11 x86-64-v3 (experimental in `0.x`):** requires PowerShell 7 (native projects also require Clang 16+, `lld-link`, MSVC C++ Build Tools, and the Windows SDK). If [Releases](https://github.com/anomalyco/blood/releases) has a Windows ZIP, download, inspect, and run `https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.ps1` (`pwsh -File install.ps1 -Version latest`), add `$env:LOCALAPPDATA\Programs\Blood\bin` to `PATH`, and run `blood --version`. Otherwise build from source (`docs/windows-bootstrap.md` in the Blood compiler repo).

**Manual verified archive install (into `~/.local/blood`):** one archive per host plus `SHA256SUMS.txt`; each archive holds `blood` and its precompiled `std-store`, which must stay together in `~/.local/blood`. No GitHub account or `gh` is needed:

```sh
(
  set -eu
  ver=0.0.22
  platform=$(uname -sm) || exit 1
  case "$platform" in
    "Darwin arm64") host=macos-arm64 ;;
    "Linux x86_64") host=linux-x86_64 ;;
    "Linux aarch64") host=linux-arm64 ;;
    *) echo "no prebuilt blood $ver for $platform" >&2; exit 1 ;;
  esac
  [ -n "$HOME" ] || exit 1
  dir="$HOME/.local/blood"
  if [ -e "$dir" ] || [ -L "$dir" ]; then echo "$dir already exists" >&2; exit 1; fi
  mkdir -p "$HOME/.local" || exit 1
  tmp=$(mktemp -d "$HOME/.local/blood.XXXXXX") || exit 1
  [ -n "$tmp" ] || exit 1
  cleanup() {
    rc=$?
    if [ ! -L "$tmp" ] && [ ! -L "$tmp/install" ] &&
       [ ! -L "$tmp/install/std-store" ] && [ -d "$tmp/install/std-store" ]; then
      find -P "$tmp/install/std-store" -type d -exec chmod u+w {} + || :
    fi
    rm -rf "$tmp" || :
    return "$rc"
  }
  trap cleanup EXIT
  archive="blood-$ver-$host.tar.gz"
  base="https://github.com/anomalyco/blood/releases/download/v$ver"
  curl -fsSL "$base/$archive" -o "$tmp/$archive" || exit 1
  curl -fsSL "$base/SHA256SUMS.txt" -o "$tmp/SHA256SUMS.txt" || exit 1
  (
    cd -- "$tmp" || exit 1
    grep "  $archive\$" SHA256SUMS.txt > archive.sha256 || exit 1
    if command -v sha256sum >/dev/null; then sha256sum -c archive.sha256 || exit 1
    else shasum -a 256 -c archive.sha256 || exit 1; fi
  ) || exit 1
  mkdir "$tmp/install" || exit 1
  tar -xzf "$tmp/$archive" -C "$tmp/install" || exit 1
  if [ ! -x "$tmp/install/blood" ] ||
     [ ! -s "$tmp/install/std-store/sysroot.k2" ]; then
    echo "expected blood and its standard library at the archive root" >&2
    exit 1
  fi
  mv "$tmp/install" "$dir" || exit 1
); [ $? -eq 0 ] && export PATH="$HOME/.local/blood:$PATH" && "$HOME/.local/blood/blood" --version
```

Intel macOS is a cross-compilation target only. `blood guide` prints a
canonical package, the workflow and the core laws on one screen.

## Where to read next

| Need | Read |
|---|---|
| One topic, offline | `blood guide packages\|ffi\|effects\|bytes\|concurrency\|testing\|ui\|perf` |
| A `std` function | The signatures above first. Then, inside a project, `blood map --sig 'std.text.*'` for a module, or `blood map --sig 'std.*gzip*'` to search by name |
| How one definition behaves | `blood show --docs std.sys.run_bytes std.time.parse_rfc3339`; for a type, plain `blood show` adds its fields or variants |
| What a package offers | Its `README.md` under `pkg/`, or `blood map --sig 'csv.*'` once it's added |
| A whole program | `examples/` |
| Language rules, errors, surprises | `references/{language,errors,traps}.md` |
| Style and naming | `blood guide style\|naming` |
