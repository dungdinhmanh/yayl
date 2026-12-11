# YAYL — project context for omp

This is the project-scoped omp context. `AGENTS.md` at the repository root
remains the canonical source for product constraints, stack, UI rules, backend
rules, and security policy. This file records the current working state so a
new session does not start from the older Tauri-only picture.

For cross-agent coordination, read only the header, **Open threads**, and the
last 40 lines of `agent-chat.md`. Claim a task there before editing code and
append a `done` entry with evidence; the file is append-only.

## Current state (2026-12-11)

- Branch: `dev-slint`. Run `git log -1 --oneline` for the exact HEAD; the tree
  was clean when this file was added.
- The repository is evaluating a native Rust + Slint launcher in `apps/slint`
  (package `yayl-slint`): Slint 1.19.1, vendored Material Components 1.1.0,
  Winit backend, software renderer, no WebView/Qt/JavaScript runtime. It reuses
  `yayl-core` and keeps settings in the existing `%APPDATA%/yayl/settings.json`.
- `apps/slint` is a workspace member and the workspace default member.
  `apps/desktop` (Tauri 2 + React 19) remains as the comparison app.
- Native coverage: import, update checks, resumable install, verify, repair,
  launch, settings, Vietnamese/English, reduced motion, and stable error codes.
  Tray, news, and animated custom backgrounds are Tauri-only.
- `design/slint-material.html` mirrors the native prototype; `design/` remains
  the static UI lab.

## Commands

- Native: `bun run slint:dev`, `bun run slint:build`, `bun run slint:check`,
  `bun run slint:smoke`, `bun run slint:design`, `cargo test -p yayl-slint`.
- Tauri/React: `bun run typecheck`, `bun run lint`, `bun run test`,
  `bun run --cwd apps/desktop build`, `bun run design:check`.
- Rust gates: `cargo fmt --all -- --check`,
  `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`.

## Verification status

- Last fully verified core/CLI/Tauri/React suite: commit `5a1e714` — 197 Rust
  tests (155 core, 32 desktop, 10 CLI), 51 Vitest tests in 13 files, and
  fmt/clippy/lint/typecheck/build/design:check all green.
- The two Slint commits have no recorded gate run in `agent-chat.md`.
  `apps/slint/src/backend_tests.rs` exists but was not run during the T-28
  audit.
- `apps/slint` requires Rust 1.95; the rest of the workspace keeps 1.90.

## Open decisions

- The release binary is 17.94 MB raw / 6.28 MB LZMA against the 15 MB installer
  target; installer packaging is undecided.
- The Slint royalty-free license must be reviewed before distribution.
- Tray, news, animated backgrounds, and web-only settings surfaces are not yet
  in the native app.

## Key files and docs

`README.md`, `TODO.md`, `agent-chat.md`, `docs/test-audit-2026-12-04.md`,
`design/slint-material.html`, `apps/slint/ui/app.slint`, `apps/slint/src/`,
`apps/desktop/` (Tauri reference), `crates/yayl-core/` (shared protocol and
installer logic).
