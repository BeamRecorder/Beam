# Writing Blood

Every program is `.blood` files backed by a store directory (`--db DIR`). `blood map --sig std/FILE.blood`
prints the public signatures in any `std` file, `std/` is their source, and `skills/blood/examples/` holds
programs that `check-examples` keeps passing.

## A file, a namespace, a definition

`namespace` is dotted and applies until the next `namespace` or the end of the file. There are no
imports. Use a qualified path to name a public definition. A `std` item marked `@prelude` resolves
bare. Examples include `Vec`, `Box`, `Option`, `Result`, `Map`, `Set`, `Ordering`, `NotFound`,
`Eq`, `Copy`, `Storable`, `Shared`, `Mutex` and `Atomic`. `//` comments run to the end of their line. `///` above a definition
is its doc, and `/* */` is refused.

```blood
namespace shop.cart

/// A line item.
pub struct Line {
    sku: str
    qty: u64 = 1
}

@derive(Copy, Eq)
pub enum Status {
    Open
    Paid { at: u64 }
}

const MAX_LINES: u64 = 100

pub fn add(a: u64, b: u64) -> u64 { a + b }

/// A companion function whose first parameter is the type is a method: `l.total()`.
pub fn Line.total(l: Line) -> u64 { l.qty * 3 }
```

Type arguments fill from the arguments and the expected type; write `Vec.with_capacity<Line>(8)`
only when nothing else fixes them. Constructors are `T.new`, `T.with_capacity(n)` and `T.from_*`,
called on the type's name; a resource opens with `T.open`.

## Visibility

Write `pub` on items and `pub struct` fields other files use. Under the planned visibility target rule
(`pub` only), bare top-level items will be package-private, bare struct fields `(pkg, ns)`-private,
and `@sealed` will mark sealed traits and services. Today the parser still treats bare items as
public, so do not leave new local helpers bare: write `priv` on new items or fields that should stay
hidden until bare flips, and keep existing `priv` markers unless you mean to change name lookup.

Each package can declare `p.helper` once, whether the declaration is `priv`, `pub` or bare.
Changing files or visibility does not make a second declaration legal. Rename one side of a
`duplicate_definition` (`load --allow-partial` was removed). Local variables may
shadow top-level names, and `Left.get` and `Right.get` are different names.

In `namespace p`, `helper()` can use a sibling file's `priv fn helper` in the same package.
A different package may have its own private helper or export that name, but it cannot use
yours by declaring `namespace p`. Public names must be unique across packages.

A public `p.helper` wins the qualified spelling `p.helper()`. Without a public match, only the
file that declares a private helper can use its qualified name. A private companion such as
`priv fn Line.total` is available only in its own file, even for `line.total()`.

Inside a type, `priv` has a different job. If `p.Code` has `priv raw: u64`, keep construction,
struct updates, struct patterns, writes and `mut` borrows at home: in the same package, bound
directly in `p` or on `p.Code`. A companion on `p.Other` is outside that home. A test title
starting with `Name.` can also put it outside. Plain reads can cross namespaces in the
declaring package, but cannot cross into another user package or between user and platform
packages. The vouched standard library and compiler can read each other's private fields.

## Write Idiomatic Blood (Prefer → Avoid)

Every form in the left column checks on `dev`:

| Prefer | Avoid | Note |
|---|---|---|
| `.Some(x)`, `Option.Some(x)`, `.None` | `Option.Some { value: x }`, `.None {}` | Rule P′: sole field takes position 0; bare `Some(x)`/`None` refused as expressions (`unbound_name`) |
| `Result.Ok(x)`, `Result.Err(e)`, `.Ok(x)`, `.Err(e)` | `Result.Ok { value: x }`, `Result.Err { error: e }` | Rule P′ applies to every 1-field named variant (`Event.Tick(n)`, `.Tick(n)`) |
| `match x { .Some(v) => v, .None => 0 }` | `match x { Option.Some { value } => ... }` | Bare `Some(v)`/`None` and leading-dot `.V { f, .. }` also work in `match` & `is` arms |
| `if x is .Some(v) { ... }` / `k is .A \| .B` | `match x { Option.Some { value } => ..., _ => () }` | Also works with guards: `r is .Ok(v) && v > 0` |
| `while step() is .Some(v) { ... }` | `loop { match step() { Option.None => break, ... } }` | Also `while (try v.pop()).ok() is .Some(x)` |
| `let .Some(v) = x else { return }` | `let Option.Some { value: v } = x else { ... }` | Leading-dot (`.Some(v)`, `.Note { score, .. }`), bare `Some(v)`, and qualified `Option.Some(v)` all work in `let ... else` |
| `x += 1`, `x -= 1` (`*= /= %= \|= &= ^= <<= >>=`) | `x = x + 1`, `x = x - 1` | All compound assignments work on locals and `mut` places |
| `'\n'`, `'\r'`, `'\t'`, `' '`, `','`, `'"'`, `'\\'` | `10u8`, `13u8`, `9u8`, `32u8`, `44u8`, `34u8`, `92u8` | A char literal takes its slot's integer type (`c == ','` with `c: u8`, `c - 'a'`, `match`); `b'x'` does not exist |
| `x + 1`, `x == 0`, `16_777_216` | `x + 1u64`, `x == 0u64`, `16777216u64` | Omit suffixes whenever type flows from slot or operand |
| `Vec`, `Option`, `Result`, `Map`, `Set`, `Ordering`, `Shared`, `Mutex`, `Atomic` | `std.Vec`, `std.Option`, `std.Result`, `std.Ordering`, `std.sync.Shared` | `@prelude` items resolve bare |
| `pub fn`, `pub struct` for exports (`priv` for hidden items until bare flips) | leaving a new local helper bare | [Visibility](#visibility) covers the planned visibility rule and migration |
| `@derive(Copy)` / `@derive(Copy, Eq)` | `copy struct`, `copy enum` | Bitwise-copy types derive `Copy` |
| `let i: u64 = 0` | `let mut i: u64 = 0` | `let` is mutable by default until borrowed; `let mut` and `let assert mut` are rejected with `Code.OldSyntax` (`parse_brace_rest` / `let_mut_marker_follows` in `compiler/syntax/parse/control.blood`); `mut` is for params & call sites |
| `continue(i + 1, acc)` | `recur(i + 1, acc)` | Passes a stateful `loop` its next state |
| `provide { std.mem.Arena } { .. }` | `region { .. }` | Arena-allocated slices live inside the block |
| `s.len()`, `xs.len()`, `v.len()` | `s.len` | The field form still works on text, slices and arrays |
| `v.get_view(i)`, `m.get_view(k)`, `.get_cloned(..)` | `v.get(i)?` when absence is normal | `Option<view T>` borrows, `Option<T>` clones |
| `dbg(expr)` | hand-written prints | On native targets, prints to stderr (discarded on Wasm), prefixed with `file:line` when source coordinates are present (omitting the prefix when unlocated); returns the value unchanged without cloning or requiring a service. Release builds (`blood build` without `--dev`, `blood run --release`, `blood test --release`, and `--emit ir` / `--emit-ir`, even with `--dev`) strip `std.dbg` even with `--symbols` (where supported), skipping `std.Show` and stderr output while still evaluating and returning `expr`, and emit `warning[dbg_in_release]` (warm standalone `blood run` cache hits do not replay it). In external dependencies, calling unshadowed `dbg(expr)` or `std.dbg`, or passing `std.dbg` as a callback/`fn` argument, fails `dbg_in_external` — remove it, or accept `needs { std.Log }` and log through `std.Log` (shadowed `dbg` is unaffected; stored generic `fn` values of `std.dbg` are rejected as unsupported) |
| `for i in 0..n` / `for x in xs` | `for i: u64 in 0..n` / `for x: T in xs` | Also omit binder types in comprehensions (`[e * 2 for e in v]`) |
| `[]` / `Map.new()` | `Vec.new<T>()` / `Map.new<K, V>()` | `[]` builds empty typed `Vec`, `Map`, or `Set` (`[:]` is refused) |
| `return` / `break` | `return ()` / `break ()` | Bare exits return `()` |
| `s.trim()`, `a.eq(b)`, `d.is_valid_utf8()`, `b[i..j]` | `std.text.trim(s)`, `std.slice.eq(a, b)`, `std.bytes.is_valid_utf8(d)` | Dot-calls work on `str`, `[T]`, `[u8]` (`DotBuiltin.Bytes`), `buf<T>`, scalars and `simd`; `[u8]` has no `.slice(i, j)` (`buf.slice(start, end)` is `std.buf.slice`; on `Bytes`, use `Bytes.view_span(b, s)` for a `std.bytes.Span` or `Bytes.view_range(b, from, to)` for offsets — there is no `Bytes.slice`), so range-index it |
| `cli.ArgRole`, `std.io.StdoutWriter`, `(str, str)` `arity: 2` | hand-rolled `--` / pair parsing or unbuffered stdout | `@cli.Command(arity: 2)`; `cli.parse_versioned`, `last_wins: true` |
| `std.path.OsPath` options and `cli.RawOperand` positionals, `cli.parse_bytes<T>(std.os.args_bytes())`, `cli.matches_bytes(spec, args)` | scanning raw argv by hand to keep non-UTF-8 paths | In derived CLIs only `OsPath` / `RawOperand` slots keep raw POSIX bytes; on a hand-built `cli.Spec`, opt in with `cli.ArgOptions { raw_bytes: true }` or `cli.ArgOptions { raw_pair_value: true }`; other tokens fail closed on ill-formed UTF-8 |
| `std.path.join(dir, name)`, `std.path.normalize(p)`, `std.path.relative(base, p)`, `p.join_str(seg)` on an `OsPath` | `"$dir/$name"` or a local `join_path` | `std.path.resolve(p)` follows symlinks (`needs { std.sys.Fs }`) |
| `std.test.TempDir.with_prefix("t")?` + `defer std.test.TempDir.close_quiet(move t)` | `"/tmp/..."` literals in tests | `std.sim.NetEnv` gives tests in-memory sockets |
| `std.json.Cursor.new(bytes)` + `.field(k)?` / `.next_elem()?` | a hand-written JSON scanner | Strict RFC 8259 and allocation-free walking; `as_str_raw()` is zero-copy, `as_str()` returns an owned unescaped `str` and may allocate; fails `std.json.Bad` |
| `ui.app.run` (desktop) / `ui.App<Msg>` (iOS, Wasm) + `v.field(..)` / `ui.kit.switch(..)` | writing `sh.core.fb` or `sh.a11y_*` directly | The declared frame keeps hit targets and `A11yNode`s; see `blood guide ui` |
| `provide { std.sys.Clock.Fixed }`, `provide { std.sys.Stdio.Null }` | `provide { std.sys.Clock = std.sys.Clock.Fixed }` | Uniform bare single-service `provide`; reserve `S = L` for disambiguation |
| `std.sys.IoKind.BrokenPipe`, `kind is .BrokenPipe`, `std.sys.Stdio.write_out_or_broken_pipe` | `IoKind.Other { code: std.os.EPIPE }` | `std.sys.io_of(EPIPE, ...)` maps directly to `IoKind.BrokenPipe` |
| `e.kind is std.sys.IoKind.WouldBlock` | `IoKind.Other { code } && code == std.os.EAGAIN` | `std.sys.io_of(EAGAIN, ...)` (Winsock `WSAEWOULDBLOCK` too) maps to `IoKind.WouldBlock` |
| `std.os.target() is .Linux`, `match std.os.target()` | `std.os.target_os() == 0u8` (raw tags) | Typed `std.os.Os` (`.Linux`, `.MacOs`, `.Windows`, `.Wasm`); `linux()`/`macos()`/`windows()` helpers exist (no `wasm()`), and `@target(os: ...)` guards should test `std.os.target()` directly so `prune_target_blocks` folds them |
| `xs.filter { x => x.ok }`, `A -> B`, `ensures { r => r > 0 }` | `xs.filter(\|x\| x.ok)`, `\|A\| -> B`, `ensures \|r\| r > 0` | Canonical brace closures & arrow types (`v0.0.17`+); `retry() { ... }` / `{ => ... }` for 0-arg, parens in `if`/`while`/`match`/`for` headers; legacy pipes still parse ([Closures](#closures)) |

## Values and ownership (Zero-RC)

On 64-bit hosts `buf<T>` is a 24-byte `{ ptr, len, cap }` value. `Vec` wraps one buffer;
`Map` holds five plus a growth counter. A `str` occupies 24 bytes and can store up to 23
bytes inline. Heap storage has one owner; a deep clone makes independent storage.

- `let x: u64 = 0` is mutable; write no `let mut`.
- A parameter is a read borrow unless it says `mut` or `move`: `fn bump(mut n: u64)` is called
  `bump(mut n)`; a dot call supplies the receiver's `mut` itself (`v.push(x)`).
- To return an owner from a borrowed heap parameter, take it by `move` or call `.clone()`.
  Return `view T` to lend it instead; the caller must keep the lender alive.
- For an array, `[T]`, or `Vec`, `for x in xs` borrows, `for x in mut xs` edits each element in
  place (mutating, reassigning, or passing `mut xs` inside the loop is `aliased_loop_source`; a
  read parameter or `view` source is `cannot_mutate_immutable_borrow`), and `for x in move xs`
  consumes a `Vec` and transfers each item to the loop body.
- A type's ownership is declared once: `@derive(Copy)` types copy bitwise, `linear struct`/`linear enum` must be consumed once, and any other type is affine (move or `.clone()`). Use `.clone()` to duplicate an owner, `.to_owned()` to own a view, and nothing for a `Copy` type.
- Construction, variant calls, and destructuring patterns for `linear struct` and
  `linear enum` (including leading-dot/bare variants, bare struct patterns, and `Self` in
  an `impl` written outside the type's home) are sealed whole, even when every field is public.
  Only code in the same package, the exact same stored namespace (including the root namespace; a
  different package declaring the same `namespace` is never home, and unnamed bindings fail
  closed), and the same trusted realm side (`std`/`compiler` bridging trees versus user packages)
  may construct or destructure them; for a target named `std`, `blood`, or `compiler` (or under
  one of those namespaces), the caller must also be in a trusted bridging tree (`std` or
  `compiler`) with a known (non-empty) path, so two user definitions claiming the same such
  namespace still fail. Callers outside fail with `privacy_violation` (or
  `sealed_field_write` when passing a positional linear variant constructor as a function value),
  so expose public constructors and consuming functions for other callers.
- Copy only when there are two owners; a local's last use moves it for free. Never copy a
  read-only view "just in case".
- Plain `<T>` on `fn`, `impl`, and `trait` requires `Discard`, rejecting linear arguments
  (`type_argument`) and redundant bare `T: Discard` (except on `@derive` impls). Write
  `fn pass<T: ?Discard>(move x: T) -> T { x }` to accept linear values; the body must consume or
  return each owned `T` (`linear_not_consumed`), and generic `impl` blocks need their own
  `impl<T: ?Discard>` relaxation. Data headers (`struct`, `enum`, and refined `type` signatures;
  only `struct` and `enum` take `<T>` in source) carry no implicit `Discard`, so plain `<T>` already
  allows linear arguments (such as `Option<std.os.Fd>`) and `?Discard` is rejected
  (`type_argument`); write `<T: Discard>` to opt in, and do not pair `?Discard` with `Discard`,
  `Clone`, or `Copy`. Failure types (`fails { E }`) must satisfy `Discard` (`invalid_error_type`)
  because unwinding can drop them.
- `@interior_mut` (one bare marker on a non-`Copy` struct) is restricted to the `std` and
  compiler realms (`nominal_attrs` in `compiler/resolve/items.blood`); application code uses `std.sync` types
  instead.

## Types

A struct field may declare a default and be left out; `..old` copies the rest, and `Row { next, fields: 0 }`
shorthands a matching local. Variant fields may declare defaults too.

**Variant construction and patterns (Rules P and P′):**
- **Tuple (positional) variants (Rule P):** `enum Shape { Pt(u64, u64), Empty }` builds as `Shape.Pt(3, 4)` or `.Pt(3, 4)` and matches as `.Pt(x, y)` or `Pt(x, y)`.
- **Single-field named variants (Rule P′):** a sole named field takes position `0` in both calls and patterns: write `.Some(x)` / `Option.Some(x)`, `.Ok(x)` / `Result.Ok(x)`, `.Err(e)` / `Result.Err(e)`, and `Status.Paid(ts)` / `.Paid(ts)` (the named form `Option.Some { value: x }` still compiles and is equivalent).
- **Multi-field named variants** keep braces: `.Note { tag: "ok", score: 1 }`. Unit variants take no parentheses or braces: `.None`, `Option.None`, `.Empty`.
- **Qualifiers:** in expressions, bare `Some(x)`/`None`/`Ok(x)`/`Err(e)` are refused (`unbound_name`); prefix `.` when the expected type is known, or the enum name (`Option.Some(x)`, `Option<u64>.None`). In `match`, `is`, and `let ... else` patterns, `.Some(v)`, `Option.Some(v)`, bare `Some(v)`, and `.Note { score, .. }` all work.

```blood
struct Row { n: u64, tag: str = "" }
let a: Row = Row { n: 5 }
let b: Row = Row { n: 6, ..a }
let p: Option<u64> = .None
let q: Option<u64> = .Some(42)
```

A struct cannot contain itself inline (`unsupported_type`). Break the cycle with storage
such as `Vec` or `Box`; wrapping the field in `Option` alone is not enough.
`Box<T>` (`std/mem/box.blood`) is one value on the heap, owned by one handle: `Box.new(x)`,
`.get()` (a copy, `T: std.Clone`), `.view()` (a read where it lies), `.set(x)`, `.take()`.
`where` refines a type (`type Percent = u64 where self <= 100`) and traps at the
constructor when broken. Over an unsigned base the checker proves the rule for a literal or a value
guarded on its path (`if n <= 100 { .. }`); where it cannot, `type_mismatch` names the fix: `Percent(n)`
traps, `Percent.check(n)` answers an `Option`.
`requires cond` and `ensures { r => cond }` (legacy `ensures |r| cond` still parses; `ensures {}` is rejected) are runtime entry/exit contracts on free functions
(pure, total `bool` clauses; unsupported on trait/impl, service/layer, and intrinsic ops) — not a
general static proof system. A failing `requires` traps with `RequiresViolation` blaming the caller
and its call site, and a failing `ensures` (skipped on `fail`) traps with `EnsuresViolation` blaming
the callee; trivial unsigned-literal `requires` violations may be rejected statically
(`contract_violation_static`). These clauses also feed the bounds prover and LLVM optimizer to
eliminate redundant checks inside the body.
Tuples are `(a, b)`; read fields with `.0`/`.1` or `match p { (a, b) => .. }`.

## Control flow

An `if` is an expression. A `for` may carry an `else` for when it finds nothing, and `return`
works anywhere inside it. `while` and `while expr is Pattern` exist; a `loop` passes typed state with `continue(..)`.

```blood
fn first_even(xs: Vec<u64>) -> u64 {
    for i in 0..xs.len() {
        if xs[i] % 2 == 0 { return xs[i] }
    }
    0
}

fn sum_to(n: u64) -> u64 {
    loop (i: u64 = 0, acc: u64 = 0) {
        if i > n { break acc }
        continue(i + 1, acc + i)
    }
}
```

A stateful loop passes its next state as `continue(i + 1, acc)`; it cannot fall through with
unit. A loop that only continues and has no `break` or `return` is refused
(`infinite_loop_without_type`). A `break` value is the loop's value; bare `break` and `return` yield `()`.

`match` and `catch` arms accept a guard (`pat if cond => ...`). Guards must be pure and
read-only — no assignment, mutation, move, `defer`, `fail`, or calls with `needs` — or the
checker refuses them with `invalid_pattern_guard` (`references/errors.md:111`).

## Failures

Declare the failures a function propagates in its `fails` row. Tests infer their failure rows. `?` passes a failure up, and on an
`Option`- or `Result`-shaped value, returns `.None` or `.Err(e)` early when the enclosing function
returns the same enum. `??` turns any failure or `.None` into a default.

```blood
struct TooBig { n: u64 }

fn checked(n: u64) -> u64 fails { TooBig } {
    if n > 100 { fail TooBig { n } } else { n }
}
```

A `catch` must cover every failure the body can raise, or end with `_ => ?`/`_ => v`. `|` joins
alternative patterns within one error type or across distinct error types (with matching bindings).
A last arm `e => ...` catches what the earlier arms leave. If that's one error type, `"$e"` prints it
(with `Show`). If it's several, `e` can only be raised again (`fail e`), so give each type its own
arm: `std.sys.IoError { path, kind } => ...`.
Prefer naming expected error types and re-propagating the rest with `_ => ?`: `SilentCatch` and
`EmptyCatchSwallow` warn on catch-alls that drop the failure (and on arms returning `()` or `""`).
A `main` ends in a `try` that prints a real message; an uncaught failure only prints `blood failure:`.

## Services

Anything outside the program is a service named in `needs`; `provide` supplies the layer. Program entries and tests can wire host layers; helpers need authority for the host services they provide (`service_wiring`). A top-level export with empty `needs` in a
local FFI-enabled package can also wire them within its package ceiling.

```blood
test "fixed clock starts at zero" {
    provide { std.sys.Clock.Fixed } {
        assert std.sys.Clock.now() == 0
    }
}
```

Write single-service layers bare (`provide { std.sys.Clock.Fixed }`, `provide { std.sys.Stdio.Null }`; reserve `Service = Layer` for multi-service disambiguation). A multi-name list (`provide { std.os.Libc, std.sys.Clock.Fixed }`) and a bundle (`provide { std.sys.Host }`) both work, and `needs { ... }` accepts service bundles directly, expanding recursively across member services and member layers.

Inside one `provide { ... }`, the compiler topologically sorts distinct-service dependencies in any order and drops stateful layers in reverse construction order. Same-service wrapping layers (`layer S.Wrap: S needs { S }`) chain left-to-right above the non-wrapping base regardless of base position. Middleware stacks such as `provide { S.Live, S.Auth, S.Log }` therefore need no nested `provide` blocks; `S.Log` sits closest to the body.

`provide { std.sys.Host }` charges capabilities lazily per stateless member actually demanded in the body (covering Fs, Clock, Process, Net, Unix, Dns, Poll, Signals, Env, Stdio, Tty, Random and TlsRoots, but not `std.os.Libc` or `std.tasks.*`). Prefer the narrowest `std.sys.*` service a function actually uses.

Name ordinary service implementations `Service.Impl` with the service name first; both parts are `UpperCamelCase`, and wrappers follow the same rule (`S.Wrap`). Generated adapter layers instead take their derive target as owner even when implementing another service (for example, `layer ApiTodos.App` implements `http.App`). `.Live` is the production implementation backed by real resources (e.g. OS/network), `.Memory` is in-memory, and other suffixes name behavior.

A service may name its default layer, and a bundle groups layers under one name:

```blood
pub service Greeter default Greeter.Plain { fn greet(name: str) -> str; }
pub layer Greeter.Plain: Greeter { fn greet(name: str) -> str { "hi $name" } }
pub bundle Quiet = { std.sys.Clock.Fixed, Greeter.Plain }
```

A `main` that writes `needs { Greeter }` builds `Greeter.Plain` with no `provide`, the way
`needs { std.sys.Stdio }` gets the system layer. A test still writes `provide { Quiet } { .. }` or
swaps in its own layer.

**Forwarding layers:** write `layer S.Wrap: S needs { S } { fn op(...) { ... } .. }` (extra needs may sit
beside `S`) to override a subset of ops. Trailing `..` delegates every omitted non-`priv` op (even
with a default body) to the outer `S`, never `priv` ops (`sn_layer_routes`, `compiler/check/sig/node/layer.blood`).
The target must be one nonempty, non-foreign Blood service also in `needs`: with `..`,
`sn_forward_need` (`compiler/check/sig/node/layer.blood`) rejects an `extern service` target earlier during
signing with `layer_service_mismatch` because `Sig.takes_evidence` excludes foreign (and empty)
services, while `layer_collect_service_ops` (`compiler/check/service/ops.blood`) rejects `extern service`
targets even without `..`. With `..`, multiple targets fail `layer_service_mismatch` during signing
(`sn_forward_need`, `compiler/check/sig/node/layer.blood`) regardless of operation names. Without `..`,
bridging distinct services needs explicit method bodies, and distinct targets sharing an operation
name fail `duplicate_definition` (`layer_ops_subject`, `compiler/check/service/ops.blood`). Explicit
bodies can call a foreign dependency only from a layer targeting a Blood service.

**Stateful layers:** a layer may take `view` or `move` constructor params (`mut` is refused as
`layer_captures_borrow`), declare `fails { .. }` for step failures, bind `let` steps evaluated in
order on the `provide` frame (dropped LIFO), and register `defer` / `errdefer` cleanup steps
(each a single direct, non-generic call — no block or nested call args; `errdefer` cannot fail;
linear `let` state must be consumed exactly once — `provide` emits a deferred release on exit for untaken linear `std.sync.{Shared, Mutex}` `let` fields and `move` state params, unwrapping an inline linear `Mutex` and releasing/freeing on the last `Shared` holder; `Atomic<T>` is affine and drops normally, so `Shared<Atomic<T>>` still receives the outer `Shared` release, while `Channel`, `Sink`, and other linear state still need an explicit `defer` taking them by `move`, and `Shared<Mutex<T>>` with linear `T` needs a `defer` helper calling `Shared.release_mutex_with`, while `Shared<T>` over other linear payloads needs one calling `Shared.release_with`). Layer ops may narrow or omit the service op's
`fails` row, never widen it. For `Shared<Mutex<T>>` where `T: ?Discard + std.Portable` owns a linear
resource, `Shared.release_mutex` requires discardable `T`; use
`Shared.release_mutex_with(move s) { move value => ... }` to consume `T` on the last release (reclaiming
a poisoned box without running the callback; trapping if a live lock is held), or
`Shared.try_unwrap_mutex(move s) -> Result<T, Shared<Mutex<T>>>` when cleanup needs the owned value
in a separate operation (`.Ok(value)` when uniquely owned, `.Err(handle)` with ownership returned
otherwise — retrying immediately cannot make another outstanding reference disappear; traps if
poisoned or locked, freeing a poisoned box first).

## Closures

A closure is second-class: pass the literal directly as a call argument. It cannot be stored in a
local or a field, and a closure literal cannot name a failure set (a closure *type* can only forward `fails E`).

Canonical syntax (`v0.0.17`+) uses brace closures and arrow types; unambiguous legacy pipe literals
(`|x| ...`), pipe/fat-arrow types (`|T| -> R`, `(T) => R`), and `ensures |r| cond` remain accepted.

- **Literals and trailing calls:** Pass `{ x => body }` in argument position, or write a final
  closure argument as a same-line trailing closure outside the parentheses, dropping redundant `()`
  when a binder header is present (`xs.filter { x => x.ok }`, `f<u64> { x => x + 1 }`,
  `v.row("tools", gap: 8.0) { v => v }`). Non-`@inline` trailing-brace callees (such as `sort_by`)
  use normal closure lowering rather than forced splicing. Struct literals (`Thing { a, b }`,
  `.{ a, b }`) have no depth-0 `=>`, so they stay distinct; a newline before `{` does not attach a
  trailing closure. Inside `if`, `while`, `match`, and `for` headers, parenthesize the callback or
  call (`if xs.any({ x => x > 0 }) { ... }` or `if (xs.any { x => x > 0 }) { ... }`; each header
  emits a targeted `syntax_error` hint; see `traps.md`).
- **Zero-argument closures:** Prefer `retry() { refresh() }` (or `retry() {}`) for trailing calls;
  paren-free `retry { => refresh() }` also parses, and `{ => refresh() }` is required in argument
  position (`schedule({ => refresh() })`). `{ refresh() }` stays an ordinary eager block, and bare
  `retry { refresh() }` is rejected.
- **Binders and return types:** Closure parameters default to read borrows. An unannotated parameter
  (`{ v => ... }`, `{ _ => ... }`) inherits `mut` when the expected parameter binder is `mut`;
  `move` stays explicit, explicit `: T` annotations stay immutable unless written
  `{ mut x: T => ... }` (write `{ move x: T => ... }` to take ownership), and named `fn` callbacks
  stay explicit. Omit `-> R` normally; when writing an explicit return type, parenthesize the
  parameter list: `{ (x: T) -> R => body }`, `{ (x) -> R => body }`, `{ () -> R => body }`
  (parenthesized headers without `-> R` such as `{ (x, y) => ... }` or `{ () => ... }`, and
  unparenthesized `{ x -> R => ... }`, are rejected). Inside brace-closure parameter types, `(A, B)`
  is always a tuple; use `->` for callback-typed parameters.
- **Closure types:** Write `A -> B` for a single bare read-borrow parameter (right-associative:
  `A -> B -> C` is `A -> (B -> C)`; use `(A -> B) -> C` to take a closure). Keep zero, multi, tuple,
  and modified parameters parenthesized: `() -> R`, `(A, B) -> R`, `((A, B)) -> R`, `(mut T) -> R`,
  `(move T) -> R`. Prefix `view` and `dyn` bind tighter than bare `->` (`view [T] -> R` is
  `(view [T]) -> R`, `dyn Shape -> R` is `(dyn Shape) -> R`; write `view (A -> R)` to wrap the
  closure), while `fn(A) -> B` is a function pointer (`fn(A) -> B -> C` is `fn(A) -> (B -> C)`).
  Optional clauses appear in the order `from { ... }` then `fails E` (`A -> B from { x } fails E`),
  attaching to the rightmost `->` without parens (write `A -> (B -> C) from { x } fails E` to attach
  to the outer closure); unbraced `from x` remains on the enclosing `fn` signature.

When a callee accepts an inline callback forwarding `fails E` — such as
`std.sync.Shared.with_mutex` (`-> R fails E`) or `try_with_mutex` (`-> Option<R> fails E`) — the
closure body may use `fail` and `?` directly, and the enclosing function declares or handles those
failures. Both write back mutations and unlock on ordinary failure, retaining mutations made before
failing; `try_with_mutex` returns `.None` on contention and traps if poisoned. A second-class
callback parameter can also be passed directly to another compatible callback slot by view (for
example,
`fn ordered(mut xs: [u64], cmp: (u64, u64) -> std.Ordering fails E) fails E { xs.sort_by(cmp)? }`):
pass `cmp` by view and forward `fails E` (propagating with `?`) through the wrapper. The
restriction on storing a closure in a local or field still applies.

```blood
fn twice<T>(x: T, f: T -> T from { f }) -> T { f(f(x)) }
v.sort_by { a, b => b.n.cmp(a.n) }
v.sort_by { (a: Row, b: Row) -> Ordering => b.n.cmp(a.n) }
retry() { refresh() }
schedule({ => refresh() })
```

## Derives, traits, patterns

`@derive(Copy, Eq, Ord, Hash, Show, Default, std.Draw, bind.Pack, cli.Command, abi.C, abi.Metal)` writes the impls (`@derive(abi.C)` also works on `extern service` and `@export` fns; `@derive(Copy)` is the structural marker on a struct or enum)
from the type; a hand-written switch over the same enum drifts.

Do not put `Clone` or `std.Clone` in `@derive(...)` (refused at resolve with `derive_attr`) and do
not write an explicit `impl std.Clone` (refused with `unsupported_type`). `.clone()` is built in,
and `std.Clone` is decided structurally from a type's parts: a non-linear, non-`@interior_mut`
type is `Clone` when its fields are `Clone` (a generic struct or enum is `Clone` for
instantiations whose arguments keep its fields `Clone`; inside generic code, a type parameter `T`
needs a `std.Clone` or `std.Copy` bound), while `linear` and `@interior_mut` types (and types
owning them through fields or elements) are not; views and slices are a borrowing exception, cloning
the reference without requiring `Clone` on the referent (so `[std.cell.Cell<u64>]` is `Clone`,
whereas `mut` references are not). Explicit `impl` blocks are likewise refused (`unsupported_type`) for
the other structural marker traits (`std.Copy`, `std.Discard`, `std.Storable`, `std.Portable`, and
`std.Shareable`), which are all decided structurally from the type's parts.

`==`/`!=` dispatch through
`std.Eq` and `< <= > >=` dispatch through `std.Ord` — the only operator traits (structs and enums
gain them by deriving or implementing `Eq`/`Ord`, while built-in comparisons stay direct). Arithmetic operators (`+`, `-`, `*`, `/`, `%`, plus bitwise, logical, and unary operators)
remain non-overloadable built-ins, and there is no `as` cast: write `x.to_u64()`, `x.to_i64()`,
`x.to_u8()`.

`is` tests a pattern (variant, literal/const, nested, alternative `|`, or `..` rest patterns; use
`==` for plain value equality) and binds its payload for the true branch:
`if d is Door.Open { d.since } else { 0 }`, `if x is .Some(v) { v } else { 0 }`, and
`if k is .A(v) | .B(v) { v } else { 0 }`. `is` binds tighter than `??`, so write `(a ?? .None) is .Some(_)`. Four
caveats:
- `if x is .Some(v) && cond` binds `v` in `cond` and the true branch, so keep `is` on the left of `&&`.
- Negated `||` patterns that try to bind a payload are rejected.
- `if mut ... is ...` is unsupported.
- For `Option<linear T>`, `if expr is .Some(v)` and `while expr is .Some(v)` move fresh temporaries when unmatched variants carry no linear obligation, while `if x is .Some(v)` on a named local borrows unless you write `if move x is .Some(v)`. `let .Some(v) = x else { ... }` consumes an owned local (and fresh temporaries in `v0.0.13`+); nested linear payloads such as `Option<Option<Fd>>` still need `match move x`.

A `match` must cover every case (a wildcard can cover the rest); a `@derive(Eq, Ord)` enum compares tags first.

## Text and bytes

In a string, `$name` inserts a variable and `${expr}` any expression (its type needs `Show`):

- A bare name starts with a letter or `_` and stops at a character no name can have, so `"$user.name"`
  is `user`, then `.name`: write `"${user.name}"`. Likewise `"${a}y"`, not `"$ay"`.
- `$scope`, `$in`, `$view`, `$self` and `$_x` name variables. Keywords (`"$if"`) and `"$_"` are refused:
  for a variable named `if`, write `"${r#if}"` (`"$r#if"` is `$r`, then the text `#if`).
- `$$` is a dollar: `"$$name"` is the text `$name`, and `"$$${n}"` is `$`, then `n`. `\$` isn't an escape.
  A `$` before anything else is plain text (`"5$"`, `"$5"`).

`str` is UTF-8 text. Build one in place with `push`, `push_u64`, `push_i64` and format literals
`"hi $name (${n + 1})"`; raw strings (`r"..."`, `r#"..."#`) are verbatim with no escapes or interpolation, and `"""` block strings require a newline after the opener, strip the closing line's indentation, and still interpolate. There is no `+` on strings and no `$` interpolation in a byte literal
(`$` is a literal byte). Single-quoted character literals (`'\n'`, `','`, `'"'`, `'0'`, `'\0'`, `'\''`) are ASCII code points typed by their
slot like any integer (`let c: u8 = ','`, `let w: u32 = 'a'`; values above 127 are rejected); there is no `b'x'`. With no slot
(`'a'.to_u64()`, `('?' - ' ').to_u64()`) a literal is `untyped_literal`: bind it first
(`let gap: u8 = '?' - ' '`).

`b"AB\x00"` is a fixed array `[u8; 3]`. It fills a `[u8; N]` or `Vec<u8>`, and `[T; N]` literals,
`const`s and locals, `str`, `Vec<T>`, and `std.bytes.Bytes` auto-borrow directly to read
`[T]`/`[u8]` parameters with no `.view_of()` or `provide { std.mem.Arena }`, `mut [T; N]` coerces to `mut [T]`,
and slicing a `str`, `[T]`, `[T; N]` or `Vec<T>` takes either bound or neither (`a[0..2]`, `a[..2]`, `a[1..]`,
`b"AB"[..]`, `v[1..]`, `s[1..]`): an open end is the base's length, the base runs once, and `s[i..]`
keeps the UTF-8 boundary check:

```blood
const KEY: [u8; 3] = b":id"
assert hash_key(b":id") == 3 && hash_key(KEY) == 3
let v: Vec<u8> = b":id"
assert hash_key(v) == 3 && hash_key(v.view_of()[1..3]) == 2
let b: std.bytes.Bytes = std.bytes.Bytes.from_vec(move v)
assert hash_key(b) == 3 && b.to_str()? == ":id"
```

Slices allocated inside `provide { std.mem.Arena } { .. }` (such as `std.slice.new`) live only inside that block.
`std.bytes.Bytes` is the growable byte buffer for hot loops: `push_byte`, `push_bytes`, `push_str`,
`push_u64`, `to_str`, `to_str_range`, `into_vec`, `from_vec` (`Bytes.from_vec(move v)`), `view_span`, `view_range`, `consume`;
decode non-UTF-8 byte slices with `std.text.from_utf8_lossy(bytes)`.

## Numbers, operators, lengths

`/` truncates toward zero and `%` takes the left operand's sign. `+ - *`, unary `-`,
`MIN / -1`, `MIN % -1`, division by zero and a shift at or past the width are checked by default
in both dev and release builds (`blood build` optimizes by default, `--dev` selects the unoptimized
build, and `--release` is accepted by `build`, `run`, `profile`, and `test` (`run` and `test` default to `--dev` / `-O0`); overflow checks stay on in
every mode). `checked_add`/`checked_div`
fail instead; `wrapping_add` wraps on purpose. `@overflow(wrap)` wraps integer addition,
subtraction, multiplication and negation and masks shift counts; division and remainder stay checked. Compound assignment (`+=`, `-=`, `*=`, `/=`, `%=`,
`|=`, `&=`, `^=`, `<<=`, `>>=`) works on locals and `mut` places.

Integer-to-integer `to_*()` conversions (`std/num.blood`, between distinct signed or unsigned 8-,
16-, 32-, and 64-bit integer types) keep the low bits when narrowing, preserve the bit pattern at
equal width, and widen according to the **source** signedness: signed sources sign-extend and
unsigned sources zero-extend. They are unchecked and never trap when the mathematical value does not
fit. For `x: u32`, `x.to_i8().to_i32()` sign-extends its low byte; `x.to_u8().to_i32()`
zero-extends it. `>>` is arithmetic on signed integers and logical on unsigned integers. For a
signed field in the low `bits` of a `u32` (`1 <= bits <= 32`), write `let sh: u32 = 32 - bits` then
`(x << sh).to_i32() >> sh.to_i32()`.

`f32` and `f64` `to_*()` conversions to `i8`–`i64` and `u8`–`u64` (`std/num.blood`, no `needs` or
`fails`) truncate toward zero and saturate to the destination range without trapping: any NaN
yields `0`, and infinities (or out-of-range values) clamp to the nearest endpoint (including `0` for
negative values converted to unsigned). `to_i32_sat()` and `to_u32_sat()` (defined on `f32` and
`f64` only) call `to_i32()` and `to_u32()` directly to make saturation explicit at the call site.
If a format requires a conversion error, check `is_nan()` and range before casting.

`x.rotate_left(n)` and `x.rotate_right(n)` (`std/bits.blood`) accept signed and unsigned 8-, 16-,
32-, and 64-bit integers, with `n` of the same type as `x`. Counts are reduced modulo the bit width
without trapping, even under default checked arithmetic: `0` and a full-width count return `x`, and
a negative signed `n` rotates in the opposite direction. No explicit count mask or `@overflow(wrap)`
is needed.

`x.reverse_bits()` (`std/bits.blood`) reverses all bits across the operand's width for signed and
unsigned 8-, 16-, 32-, and 64-bit integers (signed widths reverse the raw two's-complement bit
pattern) without trapping; for example, `std.u8.reverse_bits(0x12u8) == 0x48u8`. `x.swap_bytes()`
is provided on unsigned 8-, 16-, 32-, and 64-bit integers only (`u8`, `u16`, `u32`, `u64`; not
signed widths) and reverses byte order while preserving the bits within each byte without trapping
(leaving `u8` unchanged).

Tightest first, left-associative (except right-associative `??` and `=`): `-x !x ~x`, `* / %`, `+ -`,
`<< >>`, `&`, `^`, `|`, `< <= > >=`, `== !=`, `is`, `&&`, `||`, `??`, `=`.
`a ?? b ?? c` groups as `a ?? (b ?? c)`.
Binary operators normally require matching operand types, with two implicit widening rules over
unsigned integers (`u8`, `u16`, `u32`, `u64`; Blood has no `usize`): comparisons (`==`, `!=`, `<`,
`<=`, `>`, `>=`) zero-extend whichever side is narrower, and shifts (`<<`, `>>`) with an unsigned
left operand zero-extend a narrower unsigned shift count (a wider shift count does not widen the
left operand). For `i: u32` and `x: u64`, both `i < x` and `x >> i` work. Arithmetic, bitwise
`&`/`^`/`|`, and signed operands do not widen implicitly.
`|x| ..` and `-x` written against the operand start a new statement; put a space between the
operator and its operand (`- x` / `| x`) to continue the line.

`len()` is a method on `str`, `[T]`, `[T; N]`, `Vec` and `Map` (`s.len()`, `xs.len()`, `v.len()`);
the older field form `s.len` still parses on `str` and slices. `v[i]` borrows and traps `bounds_check` out of range; `v.get(i)?` clones or fails `NotFound`.

## Tests

`test "what it checks" { assert <bool> }` beside the code. Every `assert` is one check; failures
list which failed with concrete value diffs (e.g. `"one" != "two"`, truncated when long;
`<value not shown>` only when unrenderable).

## Live today

`blood-dev check-examples` keeps the example programs checking and passing their tests.

- **Slices & bytes:** `[T; N]` literals/`const`s, `str`, `Vec<T>`, and `Bytes` auto-borrow to `[T]`/`[u8]`; `mut [T; N]` coerces to `mut [T]`; open/bounded slicing and `[u8]` dot-calls (`std.bytes.*`) work -> `blood guide bytes`.
- **Resources & files:** `linear` `std.os.{Fd, DirFd}` and `std.ReadMap` (`Fs.{mmap_ro_os, mmap_ro_fd}`, `std.os.mmap_ro`), `BorrowedFd`, `Fs.write_atomic`, symlink-safe `std.os.remove_all` -> `blood show --docs std.sys.Fs std.sys.Fs.write_atomic std.os.remove_all`.
- **Layout, SIMD, FFI & derives:** `size_of<T>()`, `align_of<T>()`, `@align(N)`, `std.sync.CachePadded<T>`, `@repr(C|transparent|uN|iN)` and `@repr(C, uN|iN)`, `f16`, `std.simd`, WASM32 `--target`, `--emit cdylib`/`--emit staticlib` with `--emit-header` (`blood guide ffi`), and `@derive(Copy, Eq, Ord, Hash, Show, Default, std.SoA, std.Draw, bind.Pack, cli.Command, abi.C, abi.Metal)` (`std.SoA` emits `{T}.SoA` with `priv std.Vec<F>` columns sealed to `T`'s home namespace, `{T}.SoA.View` via `view_of`/`view_of_mut`, `{T}.SoA.Ref` via `get_view`, `{T}.SoA.Iter` via `iter`/`next`, `push(move v)`, `pop() -> Option<T>`, `swap_remove(i) -> T fails { NotFound }`, `set(i, move v) fails { NotFound }`, `new`/`with_capacity`/`len`/`is_empty`/`reserve`/`clear`/`truncate`, and `Default`). Use `abi.C` for C FFI declarations/headers and `abi.Metal` for raw 3D or custom shaders (desktop/iOS UIs use `pkg/ui`).
- **WASM32:** single-threaded (`Tasks.width() == 1`; `PoolTasks` runs inline with no OS threads). `--target wasm32-unknown-unknown` (`wasm32`) is freestanding; `wasm32-wasip1` (`wasm32-wasi`, `wasi`, `wasip1`) supports `std.sys.Stdio` I/O. SIMD128 defaults on (`BLOOD_CPU=-mno-simd128` disables). Linker: `wasm-ld` (`$BLOOD_WASM_LD`); `ld_flags`: `blood guide ffi`.
- **Native UI:** `pkg/ui/app` (`ui.app.run`, `ui.app.Runner`) for desktop, `ui.App<Msg>` via `ui.ios.Surface<Msg>` / `ui.web.Surface<Msg>` for iOS/Wasm, and shared `pkg/ui` (`ui.Scene.step`, `ui.Window`, `ui.FakeShell`, `ui.kit.*` in `pkg/ui/kit/`); `pkg/tui` over slab-free `pkg/terminal` (`terminal.Screen`, `pkg/ui/tokens`). UI and TUI call sites use scoped builders; manual `open_*`/`begin_*`/`end` calls belong only inside primitive builders -> `blood guide ui`.
- **Generic derives, concurrency & verification:** generic `Eq`/`Show` derives (`skills/blood/examples/tour.blood`); `scope`/`all`/`race`/`race_ok`/`fork`, `PoolTasks` (threads; inline on `wasm32`) & `Tasks.Deterministic` (`par_map`, `par_for`, `par_for_chunks_mut`, `par_map_dynamic`), linear `Task<T, E>`, `CancelToken`, `std.sync.{Shared, Mutex, WaitFlag}`; `std.Tape` + `@derive(std.Draw)`, `pkg/verify`, typed holes `?N: Type`, `blood test --trace` / `--fuzz`.

## Etiquette

One statement per line (`;` optional, even on `namespace`); `{}` parses as `{ () }`; types,
variants, traits and services are UpperCamel, everything else snake_case. State a fact once:
derive it or use one `const` table before writing a switch twice.
