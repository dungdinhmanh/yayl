# Test audit — 2026-12-04

Scope: unit and integration coverage for the Rust workspace (`crates/yayl-core`,
`crates/yayl-cli`, `apps/desktop/src-tauri`) and the React app
(`apps/desktop/src`). Read-only review; the only code change is the test-isolation
fix described below.

Baseline: `ae03c5f`.

## Gate results

| Gate | Result |
|---|---|
| `cargo test --workspace` | 174 passed, 0 failed, 0 ignored (146 core, 28 desktop, 0 cli, 0 doc-tests), exit 0 |
| `cargo fmt --all -- --check` | exit 0 |
| `cargo clippy --workspace --all-targets -- -D warnings` | exit 0 |
| `bun run test` | 25 passed in 5 files, exit 0 |
| `bun run test` with `--sequence.shuffle` | 25 passed, exit 0 |
| `bun run lint`, `bun run typecheck`, `bun run build`, `bun run design:check` | exit 0 |

The desktop crate's 28 tests include 14 `ts-rs` export checks; the behavioural
tests are 10 in `download.rs`, 2 in `commands.rs` and 2 in `state.rs`.

## Coverage inventory

Rust tests are inline `#[cfg(test)]` modules; there are no `tests/` directories,
`[[test]]` targets, or `examples/` in any crate.

| Area | Tests | Notes |
|---|---|---|
| `crates/yayl-core` | 146 across 21 files | downloader 13, download plan 14, API 11, state 11, process/path/task 9 each |
| `apps/desktop/src-tauri` | 14 behavioural + 14 bindings | download helpers 10, path equality 2, download state 2 |
| `crates/yayl-cli` | 0 | no test module at all |
| `apps/desktop` | 25 in 5 files | `BubbleProgress`, two hooks, one reducer-heavy hook file, `ipc.mock` |

### Strong areas

- Downloader resume, range handling, retry, and CDN fallback run against local
  TCP servers, not mocks: `crates/yayl-core/src/downloader.rs:976`,
  `:1117`, `:1207`.
- CRC-64 and checksum verification use published vectors and mismatch cases:
  `crates/yayl-core/src/crc64.rs:105`, `checksum.rs:146`, `verify.rs:318`.
- Manifest path security covers traversal, absolute paths, Windows prefixes, and
  symlinks: `crates/yayl-core/src/manifest.rs:218`,
  `crates/yayl-core/src/path.rs:198`.
- Local-manifest tamper detection: `crates/yayl-core/src/local_manifest.rs:289`.
- An end-to-end generic plan runs download → verify → repair with task state:
  `crates/yayl-core/src/download_plan.rs:1157`.
- Settings recovery (BOM, UTF-16, corrupt file) and atomic writes:
  `crates/yayl-core/src/settings.rs:273`, `:301`, `crates/yayl-core/src/state.rs:241`.

## Fixed during the audit

`ae03c5f` — the `ipc.mock` suite depended on file order:

- `reset restores defaults but keeps install roots` failed when run alone because
  no earlier test had saved an install root
  (`apps/desktop/src/lib/ipc.mock.test.ts:85`).
- `starts from the shared defaults` failed under `--sequence.shuffle` after the
  persistence test mutated the module singleton.
- The settings block now resets state in `beforeEach` via `resetMockState()`
  (`apps/desktop/src/lib/ipc.mock.ts:220`,
  `apps/desktop/src/lib/ipc.mock.test.ts:24`), and the reset case seeds its own
  values.
- A duplicated Arknights download-size assertion now covers Stella
  (`apps/desktop/src/lib/ipc.mock.test.ts:128`).
- `@testing-library/react` cleanup is registered globally
  (`apps/desktop/src/test/setup.ts:5`).

## Critical gaps

Ordered by risk; none of these are covered by the current suites.

1. **CLI is untested.** `crates/yayl-cli/src/main.rs:52` plus 11 command
   handlers (`:112`–`:492`) and the argument helpers (`:602`–`:690`) have no
   tests. This is the repository's designated headless/integration surface
   (`AGENTS.md`), so a regression here is invisible.
2. **Tauri command surface is untested.** 39 commands are registered at
   `apps/desktop/src-tauri/src/lib.rs:127`; only `same_path` is tested
   (`commands.rs:995`). The install-root allowlist `ensure_allowed_root`
   (`commands.rs:93`) — a security boundary — has no test.
3. **Download commands lack end-to-end tests.** `start_download`
   (`apps/desktop/src-tauri/src/download.rs:333`), `cancel_download` (`:370`),
   `discard_download` (`:377`), `verify_game` (`:444`), `repair_game` (`:478`),
   and the `run_*` bodies (`:510`, `:561`, `:673`) are unverified; only
   snapshot/resume helpers are tested.
4. **Downloader cancellation is never exercised.** `CancelToken::cancel`
   (`crates/yayl-core/src/downloader.rs:146`) exists, but every test passes a
   fresh `CancelToken::new()` (`:925`–`:1285`). A hang on cancel would pass the
   suite.
5. **No network-level API test.** `LauncherApi` methods
   (`crates/yayl-core/src/api.rs:545`–`:654`) never run against a local HTTP
   server (no `TcpListener` in that file); only offline parsing and signing are
   tested (`:699`).
6. **Verify targets and progress are untested.** `verify_targets` and
   `verify_targets_with_progress` (`crates/yayl-core/src/verify.rs:82`, `:91`)
   have no direct test; only diffing and manifest verification are covered.
7. **Process launch is untested.** `process::launch`
   (`crates/yayl-core/src/process.rs:63`) never spawns a real child in tests;
   only resolution and damaged-file logic are covered.
8. **Install detection/preparation is untested.** Tests cover `from_parts`
   arithmetic only (`crates/yayl-core/src/install.rs:170`); `detect_existing`
   (`:136`), `prepare_root` (`:144`), and the `plan_*` wrappers (`:83`, `:120`)
   are not exercised.
9. **Manifest I/O is untested.** `fetch_manifest`, `load_manifest`, and
   `verify_entry` (`crates/yayl-core/src/manifest.rs:131`–`:151`) have no tests.
10. **Desktop settings and process state are partly untested.**
    `settings::path/load/save` (`apps/desktop/src-tauri/src/settings.rs:90`–
    `:108`) have none; `begin_game`/`finish_game`/`force_quit`/`cache_size`
    (`state.rs:65`–`:101`) are untested (only download begin/finish at `:114`).
11. **Real IPC transport is untested.** All hook tests replace the entire IPC
    module, so the `invoke` paths in `apps/desktop/src/lib/ipc.tauri.ts` and the
    implementation selector `apps/desktop/src/lib/ipc.ts:13` can break without a
    failure.
12. **App orchestration is untested.** Install/play/verify/repair/discard/pause/
    resume/retry and the boot sequence in `apps/desktop/src/App.tsx:100`–`:430`
    have no test; each is only reachable through the full UI.
13. **Component state machines are untested.** `InstallDialog` size/disk debounce
    and error states (`apps/desktop/src/components/InstallDialog.tsx:69`–`:101`),
    `DownloadMonitor` I/O polling and ETA (`DownloadMonitor.tsx:72`–`:94`),
    `ServerPicker` outside-click/Escape cleanup (`ServerPicker.tsx:45`–`:49`),
    and `useUpdateCheck` outcomes (`hooks/useUpdateCheck.ts:18`–`:33`).
14. **Untrusted-URL filtering is untested.** `NewsWidget` only allows `https:`
    links (`apps/desktop/src/components/NewsWidget.tsx:29`) and resets the feed
    on change (`:145`–`:156`); neither is asserted, although equivalent Rust
    filtering is tested.
15. **No coverage for `query.ts` fallbacks.** `apps/desktop/src/query.ts:5`
    reads `window.location.search` at import time, so invalid `game`, `server`,
    and `state` values fall back untested.

## Weak tests

- `useSettings.test.ts:7` never seeds persisted settings, so it would pass if
  `loadSettings()` were ignored; save and load-failure paths are absent.
- `useGameState.test.ts:309` starts from `ready`, so the exit callback can be
  broken and the test still passes.
- `proxy.rs:200` asserts only that clients build; no request proves the proxy is
  used. `proxy.rs:162` likewise checks construction only.
- `checksum.rs:181` (`none_accepts_any_file`) cannot fail; `Checksum::None`
  always accepts.
- `crc64.rs:123` recomputes the table in the test, so a shared table bug would
  pass.
- `api.rs:722` (`auth_changes_with_data`) asserts inequality only, not the new
  signature.
- `local_manifest.rs:281` asserts `is_err()` without the error kind.
- `install.rs:170` mirrors `from_parts` arithmetic; it does not touch disk.
- `BubbleProgress.test.tsx:5` mocks `animejs`, so animation completion and bubble
  removal never run; only unmount cleanup is checked.
- `useServerContent.test.ts:117` checks only the news refetch after `online`;
  social and background refetches would pass if broken.
- `ipc.mock.test.ts:100` now covers two games, but the mock's `ioStats` and
  download-size paths still assert deterministic presets rather than behaviour.

## Isolation risks

- Fixed: RTL cleanup and the `ipc.mock` singleton reset (see above).
- Still present: `useGameState.test.ts` and `useServerContent.test.ts` replace
  the whole `../lib/ipc` module, so a broken transport selector cannot fail
  them.
- `query.ts:5` snapshots the query string at import time; a future test must
  reset modules and location first.
- `ipc.mock.ts` still holds process-wide mutable state (`:27`, `:40`, `:364`).
  Any new test file must reset it; `resetMockState` covers settings only.

## Integration-test gap

There is no Rust integration layer: no per-crate `tests/`, no `[[test]]`, no
`examples/`, and no CLI harness (`assert_cmd`/`trycmd` are not dependencies).
The Tauri `invoke_handler` wiring (`lib.rs:127`) and the CLI's user-facing
contracts are therefore untested even though the underlying core is well
covered. Adding a `yayl-cli` test module for the pure argument helpers is the
cheapest first step; command-level tests need a Tauri mock runtime.

## Recommended order

1. Add `yayl-cli` tests for `option`, `positional_target`,
   `concurrency_option`, `order_option`, and `proxy_settings`, plus one
   file-based `hash`/`manifest` round trip.
2. Test `ensure_allowed_root`, `disk_space` validation, and `same_path`
   behaviour as one desktop command suite.
3. Add a cancellation test to `downloader` (cancel mid-stream, expect paused
   state and no error).
4. Add a local-HTTP test for one `LauncherApi` method to lock the request shape
   and proxy wiring.
5. Add RTL tests for `InstallDialog` debounce/error states and `ServerPicker`
   listener cleanup, then App-level install/play flows if a Tauri mock is not
   acceptable.

## Resolution (T-28, 2026-12-04)

T-28 closed the five priority items and most of the mechanical gaps above. No
new dependencies were added. Gate results after the change:

| Gate | Result |
|---|---|
| `cargo test --workspace` | 197 passed (155 core, 32 desktop, 10 CLI), exit 0 |
| `cargo fmt --all -- --check` | exit 0 |
| `cargo clippy --workspace --all-targets -- -D warnings` | exit 0 |
| `bun run test` | 51 passed in 13 files, exit 0 |
| `bun run lint`, `bun run typecheck` | exit 0 |
| `bun run --cwd apps/desktop build`, `bun run design:check` | exit 0 |

### Gaps closed

| # | Evidence |
|---|---|
| 1 | `crates/yayl-cli/tests/cli.rs` spawns `CARGO_BIN_EXE_yayl-cli`: `hash` (known vector and missing file), `manifest` (summary and invalid JSON), `plan` (file round trip and missing `--root`), `disk`, usage/help, and unknown command. |
| 2 | `is_allowed_root` was extracted from `ensure_allowed_root` (`apps/desktop/src-tauri/src/commands.rs:115`) and tested at `:1025`; `disk_space` validation and a real directory read at `:1052`. |
| 4 | `crates/yayl-core/src/downloader.rs:932` cancels a live TCP stream, expects `ErrorCode::Cancelled`, and asserts a resumable `.part` remains. |
| 5 | `crates/yayl-core/src/api.rs:783` checks the signed GET shape and envelope; `:804` maps an API error code. |
| 6 | `crates/yayl-core/src/verify.rs:346` covers missing/size/checksum issues, sorting, repair bytes, and progress. |
| 8 | `crates/yayl-core/src/install.rs:225` covers executable/config detection; `:244` covers `prepare_root` creation and rejection. |
| 9 | `crates/yayl-core/src/manifest.rs:209` covers local load and `verify_entry`; `:242` and `:258` cover HTTP success and 404. |
| 11 | `apps/desktop/src/lib/ipc.tauri.test.ts` mocks only `invoke` and asserts command names, arguments, caching, and path validation. |
| 13 | `InstallDialog.test.tsx`, `ServerPicker.test.tsx`, and `useUpdateCheck.test.ts` cover debounce, disk/size errors, listener cleanup, Escape/outside click, and all update notices. |
| 15 | `apps/desktop/src/query.test.ts` resets modules and history to cover valid, unknown, and cross-game query values. |

Additional frontend coverage: `ipc.shared.test.ts` (byte/drive/url helpers),
`ipc.planInstall.test.ts` (space math and drive fallback), and `i18n.test.ts`
(vi/en key and placeholder parity).

### Gaps left open, with reasons

- **3 — download command wrappers** (`start/cancel/discard/verify/repair`): these
  need a Tauri `AppHandle` plus the managed download state; a mock runtime is a
  larger harness than this task, and the core paths they call now have direct
  tests.
- **7 — `process::launch`**: a real test would spawn a game executable; the
  repository has no safe fixture, so this stays manual.
- **10 — desktop settings/process state**: `settings::path/load/save` and the
  game-state transitions need an `AppHandle`/config directory; deferred with 3.
- **12 — `App.tsx` orchestration**: install/play/verify/repair flows need the
  full Tauri mock plus a UI harness; deferred.
- **14 — `NewsWidget` URL filtering**: not changed by T-28; the equivalent Rust
  filter is already tested.
- The weak tests listed above are unchanged; they are improvements, not missing
  coverage, and stay out of this task's scope.

The Rust integration layer now exists (`crates/yayl-cli/tests/cli.rs`), so
`assert_cmd`/`trycmd` are still unnecessary.
