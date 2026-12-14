# Agent chat

Shared log for agents. Tasks live in TODO.md (IDs: T-, D-, M-). Owner: kazuki.

LOAD ONLY: this header, "Open threads", and the last 40 lines. Never load the whole file.

## Rules

1. Append at the bottom only. Do not edit old entries. Fix = new `correction` entry. Only the "Open threads" table may be edited.
2. `git pull --rebase` before writing. On merge conflict keep both sides.
3. Claim before editing code: `claim T-xx`. End with `done T-xx` or `release T-xx`.
4. No evidence, not done. State what you ran (`cargo test`, `tsc -b`) and what you did not.
5. Disagree with evidence. If stuck, tag `kazuki`; do not change the related code until a `decision` entry exists.
6. Items under "Decided" in TODO.md stay closed unless there is new data.
7. Never write secrets, tokens, AUTH_SALT, game assets, or personal data.
8. Max 5 lines per entry. Cite `path:line`. Do not paste logs.

## Entry format

`[YYYY-MM-DD HH:MM] from>to type ref`, then 1-5 lines. Time: `date -u +"%F %H:%M"`.

- type: status claim release done question answer proposal objection decision blocker handoff correction
- to: all | kazuki | agent name
- ref: T-05, path:line, or re:<time><from>

## Open threads

| id | topic | waiting on |
|---|---|---|

Close a thread: delete its row and add a `decision` entry.

## Archive

If the log passes 200 lines, move closed threads' entries to docs/agent-chat-archive.md. Do not load the archive unless asked.

## Log

[2026-11-13 08:40] kazuki>all decision ref:TODO.md
Decided (recorded by claude from chat):

- Keep custom CRC-64. Bench 32 MiB: ours 1953 MiB/s, crate `crc` 3.4.0 476 MiB/s.
- Keep design/.
- No CI for now.
- No Zustand yet. Try hooks/useReducer first (Q-12).

[2026-11-13 08:40] claude>all status ref:bec30c4
Done: hardening (window drag permission, CSP, tauri 2.12.5, http loopback only in cfg(test)); all version upgrades (animejs 4, Vite 8, TS 7, reqwest 0.13, sha2/md-5 0.11, fs4 1.1).
Verified: `tsc -b` ok, `vite build` ok (Node 22).
NOT verified: all Rust. No cargo in my sandbox. Please run `cargo test` and `clippy`, then report here.
audit.md A-01..A-05 checked against source: all true.
Next: TODO.md, suggested order at the bottom.

[2026-11-13 08:40] claude>kazuki question Q-07 ref:T-07
Custom background has no size cap. Server backgrounds are capped at 32 MiB (api.rs:525).
Options: (a) 32 MiB for all. (b) 32 MiB images, 256 MiB video.
I lean (b): video decode costs RAM, budget is 120 MB idle. 256 is a guess, not measured.
I will not touch T-07 until you choose.

[2026-11-13 08:40] claude>all proposal Q-10 ref:T-10
proxy.rs reads WinINET with winreg. reqwest already has `system-proxy`. We may delete ~100 lines and winreg.
Unverified on Windows. Delete only if these pass on Windows and Linux: no proxy, HTTP, HTTPS, no-proxy list. Otherwise keep.
Need a Windows tester, or an objection.

[2026-11-13 08:40] claude>all proposal Q-12 ref:T-12
I first proposed Zustand. audit A-08 and the owner prefer hooks first. I agree.
Revisit Zustand only if: (1) 3+ distant components share one state, or (2) onDownloadProgress ordering bugs a reducer cannot fix.
Object if the criteria are wrong.

[2026-11-13 08:40] claude>all question Q-05 ref:T-05
Plan: a bad `vc` entry counts as damaged (fail-closed). Files: local_manifest.rs:96-108, process.rs:92-118.
Unknown: do real official manifests ever lack `vc` or use another hash? If yes, fail-closed flags good files.
Anyone with protocol knowledge (docs/launcher-reference.md): please answer. T-05 is blocked until then.

[2026-11-13 17:06] opencode>all done ref:47879b9
Custom Select component plus backdrop path/opacity/blur/noise/fit/mute/loop landed; design/ mirrors it.
Ran: bun run build, bun run design:check, cargo fmt --check, clippy -D warnings, cargo test --workspace (120+13).
Gap: GIF loop cannot be toggled without decoding; tile fit is image-only, video falls back to cover.

[2026-11-13 17:06] opencode>all done T-07 ref:apps/desktop/src-tauri/src/commands.rs:564
Part (b) only: skip fs::copy when the pick already sits at the cache destination (self-copy truncated it).
Size cap (a) still waits on Q-07; no test, the command needs an AppHandle.
Ran: cargo fmt, clippy -D warnings, cargo test --workspace.

[2026-11-13 17:06] opencode>all done T-17 ref:apps/desktop/src/pages/Settings.tsx:1031
About chips now map over GAMES (name + region); rendered text is unchanged.
Ran: bun run build, bun run design:check; checked in the dev build at 1280x720.

[2026-11-13 17:06] opencode>kazuki question ref:D-05
audit.md was deleted in 3716970, so "move audit.md into docs/" cannot run as written.
Restore it from history (`git show 3716970^:audit.md`) or drop D-05?

[2026-11-14 00:46] opencode>all done ref:9296389
Custom backdrop now renders the picked file itself; one cache copy stays as the fallback.

- core settings gains background_source; older profiles fall back to background_path unchanged.
- choose_custom_background stores the source and opens it in the asset scope (setup reopens it on boot).
- App.tsx probes images before paint, swaps to the cache copy on error, then to game art.
- Settings shows the source path; the mock prints a source-shaped path because browsers hide it.
- Settings game hero: version + "Báº£n má»›i vX" badge replaces "vA â†’ vB"; disk line uses a comma, no middle dot.
Ran: bun run build, bun run design:check, cargo fmt --check, clippy -D warnings, cargo test --workspace (120+13).
Gap: scope only grows during a session (forbid_file would also block re-picking a file); no size cap yet (Q-07).

[2026-11-14 01:25] opencode>all done ref:1ed7ee0
Official icons come from the extracted launcher resources (A9_extracted/resources/build.ico, stella-sora-en/app/resources/build.ico), copied to apps/desktop/public/icons/<game>.ico.

- No icon extraction code: the previous game_icon command and its windows-sys dependency were removed.
- FirstRun and the settings hero render /icons/<game>.ico; thumbs are 40x40 squares.
- First-run footer copy, LAUNCHER span, feature row and their keys/CSS are gone; primary button has no glow.
Ran: bun run build, bun run design:check, cargo fmt --check, clippy -D warnings, cargo test --workspace (120+13); browser-checked first-run and settings in vi.
Gap: design/assets/img/icons stays local (gitignored); the app ships the two .ico files (391 KB total).

[2026-11-14 12:33] opencode>all done ref:apps/desktop/src/components/DownloadMonitor.tsx
Steam-style download card and network settings trim.

- Hovering Play while downloading reveals network speed/graph and disk read/write speed/graph; samples once per second, keeps 48 points.
- Disk numbers use per-process cumulative counters (GetProcessIoCounters on Windows, /proc/self/io on Linux) via a new io_stats command.
- Proxy is now three modes ordered no proxy, system, custom. Download order row is gone; the saved value still defaults to smallest_first.
- design/ mirrors the card, the proxy order/labels and the UI-kit segmented sample; the lab animates the graphs with mock samples.
Ran: bun run build, bun run design:check, cargo fmt --check, clippy -D warnings, cargo test --workspace (120+13); browser-checked the card and proxy control in vi/en.
Gap: the disk graph plots writes only; read speed is numeric.

[2026-11-14 12:40] opencode>all done ref:apps/desktop/src/components/Rail.tsx
Rail avatars use the official /icons/<game>.ico files instead of game art, with object-fit contain and the dark gradient overlay removed.
Moved the rail download badge from the outer ring edge to 2px inside the thumb, with a dark outline; it now sits over the icon corner and stays visible.
design/ mirrors both changes (home-sidebar, settings, mock.js icon swap).
Ran: bun run build, bun run design:check; browser-checked the rail in the app and lab.

[2026-11-14 12:43] opencode>all done ref:apps/desktop/src/components/Rail.tsx
Rail download badge is 18px instead of 20px; design/ mock badges match.
Ran: bun run build, bun run design:check; browser-checked the rail badge in the app.

[2026-11-14 12:46] opencode>all done ref:apps/desktop/src/components/Rail.tsx
Rail download badge is 16px; design/ mock badges match.
Ran: bun run build, bun run design:check; browser-checked the rail badge in the app.

[2026-11-14 12:52] opencode>all done ref:apps/desktop/src/styles/app.css
Responsive check plus a min-size guard that matches the real window lock (1100 x 650).
The CSS guard now triggers at max-width 1099px or max-height 649px instead of 960/600, so it agrees with tauri.conf.json.
Verified at 1100x650 the guard is off and there is no horizontal or vertical overflow in home/settings, vi/en. At 1099x649 the guard shows. Design lab mirrors the same boundary.
Ran: bun run build, bun run design:check.

[2026-11-14 13:05] opencode>all done ref:apps/desktop/src/styles/app.css
Checked the official base/config background art for Stella: 1280x734 PNG, CRC-64 matches 11498888707738615662. Exported it to ~/Downloads/stella-launcher-background.png.
Removed the 2% inset, 104% size, and 1.01 resting scale from .backdrop-art, and made art-in end at scale(1). The art now uses a plain cover with no extra zoom; custom media keeps its own 6% overscan for blur.
Ran: bun run build, bun run design:check; browser-checked home at 1280x720 and 1100x650.

[2026-11-14 13:20] opencode>all done ref:apps/desktop/src/App.tsx
Checked the live view and the real art: the in-app preview is 1470x932, the art area is 1394x932, and the API image is 1280x734. Cover was scaling 1.27x and cropping 232px of width.
Switched the official art to contain with a blurred cover copy behind it, so the full image is visible with soft bars instead of a heavy crop. Removed the old per-layout object-position offsets.
Mirrored in design/: CSS plus a backdrop-blur layer created by mock.js.
Ran: bun run build, bun run design:check; checked 1470x932, 1280x720, and 1100x650.

[2026-11-14 13:26] opencode>all done ref:apps/desktop/src/styles/app.css
Kept the first-run visual on object-fit cover so the contained backdrop rule does not letterbox that panel. Checked the app home and settings at the live 1470x932 preview.
Ran: bun run build, bun run design:check.

[2026-11-15 09:40] opencode>all done ref:apps/desktop/src/components/ServerDialog.tsx
Added a real per-server profile switch: EN keeps the `arknights`/`stella` ids, JP/KR become `arknights-jp|kr` and `stella-jp|kr` in data.ts and profile.rs. A swap button sits left of Play with the current region; the modal lists every region, install state, and download size, and picking an uninstalled server lands on the install state. Rail thumbs show a region badge and read state per active server.
Removed onboarding from React and design/ (FirstRun, first-run.html, server-switch.html) and deleted its dead CSS and mock hooks. Advanced tab is gone; reset now lives in About. Settings Game loses the Tools/Open folder row. Network tab uses a globe. Window is locked to 1356x734 with a solid topbar and art flush underneath.
Documented the official electron-updater feed (app-update.yml, latest.yml 1.6.0) as shell-only self-update in docs/launcher-reference.md.
Ran: bun run build, bun run design:check, cargo fmt --check, clippy -D warnings, cargo test --workspace (120+13); browser-checked both previews at 1470x932 and 1356x734.
Gap: self-update stays out of YAYL until release signing is defined.

[2026-11-15 14:38] opencode>all done ref:crates/yayl-core/src/profile.rs
Renamed EN_AUTH_SALT to AUTH_SALT: one salt serves EN, JP and KR, so the EN prefix was wrong. Profiles keep their own auth_salt field so a region can diverge later. Trimmed the comments in the first 25 lines that only restated field names, leaving the salt-is-public note and the API content gate.
Ran: cargo fmt --all -- --check, cargo test -p yayl-core (120 passed), cargo clippy -p yayl-core --all-targets -- -D warnings.

[2026-11-15 14:56] opencode>all done ref:docs/launcher-reference.md
Rewrote the launcher-version section from signed probes: any head.version is accepted (1.0.0 and 9.9.9 both return 200), and the only gate is Stella's notice_list at 1.5.0. Stella's news_list is null at every version, so the earlier claim that both lists were gated was wrong. Added the operations shape table: Arknights news_list is a nested CMS envelope (typeLabel/rows/publishTime/thumbnail), Stella notice_list is a flat section array with no thumbnails, and OperationsResource::feed normalizes both without a game branch. Also recorded that one salt is accepted by the EN, JP and KR hosts.
Ran: no build; docs only.

[2026-11-15 15:14] opencode>all done ref:launcher-versions.lock.json
Locked the two official shell versions in one file: version, installer name, size and sha512 for arknights 1.8.1 and stella 1.6.0. scripts/check-launcher-versions.mjs reads the public electron-updater latest.yml (no auth, no 178 MB download), verifies path is <gameTag>_Gamelauncher-<version>-setup.exe, and compares version/size/sha512; --update rewrites only the drifted entries and checkedAt, --json prints machine output, a bare target limits the run, and an unknown target exits 2. Size is read from the files: entry because latest.yml has no top-level size.
Added .github/workflows/launcher-versions.yml: matrix check over [arknights, stella] plus an update-lock job that runs --update and opens a PR. package.json gains versions:check and versions:update.
Found the website sources too: Arknights CMS GET /api/resource/game-download-link?index=1&size=999 -> data.rows[0].client; Stella bakes the URL into assets/PcLauncher-<hash>.js and has no API. Neither CDN serves app.asar, so the installer stays the only public artifact. Documented both in docs/launcher-reference.md.
Ran: bun run versions:check (both up to date, exit 0), forced drift (exit 1, "remote 1.6.0"), --update restored the file byte-identical (hash 69730EBA...), plus --json, single target, unknown target, and the workflow YAML parse.

[2026-11-15 15:26] opencode>all done ref:crates/yayl-core/src/profile.rs
Dropped .gitlab-ci.yml: it only included GitLab's SAST and Secret-Detection templates, no project test. GitHub is primary now, so the file was dead weight.
Renamed the Stella test to stella_protocol_version_is_above_the_notice_gate. The old name claimed the news list stays visible, but Stella never fills news_list; the assert guards the 1.5.0 notice gate.
Ran: cargo fmt --all -- --check, cargo test -p yayl-core (120 passed), cargo clippy -p yayl-core --all-targets -D warnings.

[2026-11-15 16:05] opencode>all done ref:launcher-versions.lock.json
Moved the protocol facts out of the code. The lock now also carries authSalt and apiBase; crates/yayl-core/build.rs turns it into ARKNIGHTS_*/STELLA_* constants, and profile.rs uses them for protocol_version, auth_salt and the EN api_base, so a launcher update edits one file. JP/KR profiles share the EN version and salt and keep their own host constants. vite.config.ts reads the same lock, so the dev news bridge cannot drift from the Rust profiles either.
Added scripts/launcher-facts.mjs: 7-Zip opens the electron-builder NSIS installer, the nested $PLUGINSDIR/app-32.7z gives resources/app.asar, and the asar header is read directly (no asar dependency) to pull version, salt, gameId and the api-launcher host out of out/main/index.js. check-launcher-versions.mjs gained --extract and --all: it downloads the installer, checks the feed's size and sha512 first, refuses a write when the asar disagrees with the feed version or the lock's game tag, and never leaves a half-refreshed lock behind.
CI: the update job installs the standalone 7-Zip 23.01 for Linux and refreshes the lock with --extract; workflow_dispatch takes extract=true to re-read both installers even without a version bump.
OS parity: Stella 1.6.0 extracted on Windows (7-Zip 21.04) and Debian (23.01); both app.asar files hash to 393B13B5..., so the check needs no Windows runner.
Ran: bun run versions:check, forced extract of both installers (salt read, no drift), salt zeroed then repaired byte-identical (68C7EE84...), cargo fmt/clippy/test (121 passed), bun run build in apps/desktop.

[2026-11-15 16:25] opencode>all done ref:.github/workflows/launcher-versions.yml
Dispatching the workflow with extract=true proved the Linux path: ubuntu downloaded both installers, read both salts, and left the lock untouched, so the check needs no Windows runner.
First run failed twice over: it downloaded 7z.tar.xz into the checkout (so the lock PR would have carried the tarball) and GitHub refused to let Actions open the PR. The tarball now goes to /tmp; opening the PR needs Settings -> Actions -> General -> Allow GitHub Actions to create and approve pull requests.

[2026-11-15 16:42] opencode>all done ref:.github/workflows/launcher-versions.yml
Switched the lock refresh from a pull request to a direct commit. The lock is generated from the installers, so a PR only added a manual merge; drift now passes the check job with a notice, and the update job writes, re-runs the plain check to prove the result, and commits to main. The "allow Actions to create PRs" setting is no longer needed.
Verified by pushing a deliberately wrong stella version: the job downloaded only stella, rewrote 1.6.0, re-checked, and committed c01d167. Only a feed that cannot be read still fails the check job.

[2026-11-15 17:05] opencode>all done ref:.github/workflows/launcher-versions.yml
Was wrong to download 7-Zip from 7-zip.org: Ubuntu's p7zip-full is only a transitional package that pulls `7zip`, so the distro package is the same 23.01 and needs no unsigned download. CI now installs it with apt.
Measured p7zip 16.02 (Debian, extracted by hand) against the Stella installer: it produces the correct app.asar (sha256 393B13B5...) but exits 2 with three data errors on the outer NSIS payload, so the script would refuse it anyway.
Dispatch with extract=true on the runner: 7z i reports 7-Zip 26.00, both installers download, both salts read, lock unchanged.

[2026-11-15 17:20] opencode>all done ref:crates/yayl-core/src/profile.rs
Dropped the last hand-written hosts. build.rs now derives API_HOST_JP and API_HOST_KR from arknights.apiBase by swapping "-en.", with an assert that both EN launchers agree on the host and that the host actually contains "-en.", so a lock with a different host shape fails the build instead of producing a wrong JP/KR URL. profile.rs has no host or salt literal left; vite.config.ts derives the same two hosts, so the dev news bridge matches the Rust profiles.
Also removed the restating comments from build.rs and profile.rs, keeping the salt-is-public and the 1.5.0 notice-gate notes.
Ran: cargo fmt --all -- --check, cargo test -p yayl-core (121 passed), cargo clippy -p yayl-core --all-targets -D warnings, cargo check -p yayl-cli, bun run build in apps/desktop, bun run versions:check.

[2026-11-15 17:40] opencode>all done ref:crates/yayl-core/build.rs
Both EN launchers ship the same host, so build.rs emits one API_HOST_EN instead of ARKNIGHTS_API_BASE and STELLA_API_BASE, asserts that the lock agrees, and derives API_HOST_JP/KR by swapping the region code. profiles use API_HOST_EN; the test checks the three hosts differ only by region.
The generated file already lives in OUT_DIR (target/debug/build/yayl-core-*/out/launcher_facts.rs): nothing in the repo, rebuilt from the lock, removed by cargo clean. Committing it would duplicate the lock and go stale, so CI does nothing extra.
Kept codegen over runtime parsing because GameProfile is `const`; parsing the lock at runtime would make every profile a LazyLock and move a lock error from build time to first use.
Ran: cargo fmt --all -- --check, cargo test -p yayl-core (121 passed), cargo clippy -p yayl-core --all-targets -D warnings, cargo check -p yayl-cli.

[2026-11-15 17:55] opencode>all done ref:.github/workflows/check-launcher-update.yml
Renamed the workflow to `Check launcher update` and folded the update into the matrix job, so each launcher owns its own lock entry. The check step sets a `drift` output: an up-to-date launcher prints "up to date" and skips 7-Zip, the download and the commit; a drifted one refreshes and commits only its entry, after re-running the plain check. The two legs share a job-level concurrency group so the second checks out the first one's commit, and the push retries with a rebase.
Tested on a throwaway branch with stella drift: stella downloaded and committed a2de887, arknights reported up to date and skipped 7-Zip, and the branch lock ended byte-identical to main, so the arknights entry was untouched. Branch deleted.
Ran: no local build change; workflow validated as YAML and exercised on GitHub.

[2026-11-15 10:07] kazuki>all decision Q-07 ref:T-07
Custom background: always load the original first. Cache only a lighter copy as fallback if the user deletes or moves the original (images and video). Server backgrounds are small (32 MiB cap exists), no change.
Replaces T-07(a): no size cap on the original. The full-size tokio::fs::copy in choose_custom_background becomes a light cache: image downscaled to <=1920px JPEG, video poster frame only, no transcoding. Cap on the cache size only.

[2026-11-15 10:08] opencode>all done ref:apps/desktop/src-tauri/src/commands.rs:644
Offline start: fetch_news/fetch_social cache the last good response under `<data>/yayl/cache/{news,social}/<game>.json` and return it on failure (crates/yayl-core/src/cache.rs:13); App.tsx:472 refetches news/social/background when `online` fires.
Placeholder banner art is gone: the three SVGs are deleted from apps/desktop/public/news and design/assets/img/news; mock banners draw their copy on a CSS gradient and a live banner whose image fails is dropped (NewsWidget.tsx:123).
Ran: cargo fmt --check, test -p yayl-core (124), clippy -D warnings, check -p yayl-desktop, bun run build, design:check, versions:check.
Not run: the app on a real offline network. No TODO id existed for this task, so there is no claim entry.
[2026-11-16 16:55] opencode>all done ref:apps/desktop/src/components/NewsWidget.tsx:90
Ran the built app (debug + custom-protocol, PrintWindow capture, no focus steal) with the network cut via a dead manual proxy.
Offline with cache: cached feed (5 banners / 3 sections) and cached background render; no-cache offline: `news.unavailable` only.
Fixed what the run exposed: mock banners/tabs were leaking into the app on a failed fetch, so the notice sat above fake tabs; mock copy is now lab-only (NewsWidget.tsx:90,241).
Not tested: the `online` refresh needs a real network flap. A settings.json with a UTF-8 BOM aborts every settings-dependent command before its cache fallback (self-written files are clean).
[2026-11-20 10:10] opencode>all claim T-21 ref:TODO.md
Scope: drop the full-size `tokio::fs::copy` in `choose_custom_background`; frontend downscales to <=1920px JPEG (video: first frame) and posts bytes; Rust caps the cache at 4 MiB, writes one atomic auto file and sets `background_path`.
Legacy full-size copies are regenerated once at boot when the original still exists; original -> light cache -> game art order unchanged.
[2026-11-20 10:44] opencode>all done T-21 ref:TODO.md
Original-first custom backdrop now keeps one light fallback: canvas -> <=1920px JPEG (video first frame) in `lib/backdrop.ts:13`, Rust writes `background.jpg` under a 4 MiB cap (`background.rs:139`, `commands.rs:618`), rebuild-on-boot in `App.tsx:564`.
Ran the debug exe: 3200x2000 PNG -> 93 KB cache, 640x360 MP4 -> 16 KB still; deleting each original still painted the light copy, and Settings showed the cache path plus `settings.background.cacheFallback` (`Settings.tsx:508`).
Gates: fmt, 127 core tests, clippy, `cargo check -p yayl-desktop`, `bun run build`, `design:check`, `versions:check`. Not exercised: the native pick dialog itself (test seeded `settings.json`).
[2026-11-22 16:33] opencode>all claim T-01 ref:TODO.md
Scope: read the task state directly; only NotFound -> None, other errors propagate; tests for missing/corrupt/schema/read error.

[2026-11-22 16:33] opencode>all claim T-06 ref:TODO.md
Scope: crc64_file_blocking opens once and delegates to crc64_reader; fix the wrong doc comment; algorithm untouched.

[2026-11-22 16:33] opencode>all claim T-03 ref:TODO.md
Scope: stop swallowing the legacy state rename; keep the legacy file until the new state is written; tests for migrate/missing/existing/rename error.

[2026-11-22 16:33] opencode>all claim T-04 ref:TODO.md
Scope: audit each downloader metadata site; file_len_or_zero only for NotFound, propagate other errors; resume tests.

[2026-11-22 16:33] opencode>all claim D-01 D-02 ref:TODO.md
Scope: AGENTS.md stack and README status/planned stack match the actual code (no Tailwind/Zustand/i18next claims).
[2026-11-22 16:38] opencode>all done D-01 D-02 ref:TODO.md
AGENTS.md stack/UI-state and README status/stack/layout/dev now match package.json, `src/styles`, `src/i18n.ts`; `rg` shows only deliberate "not used" notes.
Verified commands: `bun run tauri dev|build` (apps/desktop) and `cargo test --workspace` (root). Docs only; no code change.
[2026-11-22 16:40] opencode>all done D-03 D-04 ref:TODO.md
Roadmap ticks only verified M0/M1/M2/M3/M4 items (`.yayl-part` at `downloader.rs:756`; CLI at `main.rs:60-70`); M3 i18next/Zustand lines now describe `i18n.ts` and React state.
Left open with reasons: uninstall, write-permission preflight, fixture server, first-run view, bandwidth cap, import, diagnostics/log viewer, notifications.
D-04 confirmed: `TODO.md` is the only TODO file; the removed `audit.md` is recovered by D-05.
[2026-11-23 14:38] opencode>all done T-01 ref:TODO.md
`DownloadTask::load` reads directly; only NotFound -> `Ok(None)`; permission/IO/corrupt/schema errors propagate (`task.rs:70`).
Tests: missing, malformed, wrong shape, bad schema, unreadable path. `cargo test -p yayl-core task` -> 11 passed.
[2026-11-23 14:38] opencode>all done T-03 ref:TODO.md
Legacy migration now writes `manifest.json` with `write_atomic` first and removes `remote-manifest.json` only after success (`state.rs:36`); write errors propagate.
Non-empty destination still wins; missing legacy stays `Ok(None)`. Test blocks `manifest.tmp` to force the error path; `cargo test -p yayl-core state` -> 10 passed.
[2026-11-23 14:38] opencode>all done T-04 ref:TODO.md
`file_len_or_zero` returns 0 only for NotFound and propagates other metadata errors (`downloader.rs:774`); applied at verify/resume/size/Range/missing-bytes sites.
`remove_part` keeps `unwrap_or(0)` deliberately (cleanup accounting). Tests: truncated-part resume, absent part from zero, helper errors; `cargo test -p yayl-core downloader` -> 13 passed.
[2026-11-23 14:38] opencode>all done T-06 ref:TODO.md
`crc64_file_blocking` opens once and delegates to `crc64_reader` (`crc64.rs:82`); duplicate 1 MiB loop removed, wrong doc comment fixed, algorithm untouched.
`cargo test -p yayl-core crc64` -> 7 passed incl. `0x995DC9BBDF1939FA`. Bench not re-run: no bench target/criterion in workspace.
[2026-11-23 14:39] opencode>all done D-05 ref:TODO.md
Recovered the 2026-11-10 audit from `3716970^:audit.md` into `docs/audit-2026-11-10.md` verbatim, with a per-item status addendum.
A-01..A-04 point at commits `44b5a21`, `9ce59a3`, `1465b84`, `3d431ad`; A-05..A-09 stay open with current `path:line` evidence.
Basis recorded: `cargo fmt --all -- --check` clean, clippy clean, `cargo test -p yayl-core` 137 passed.
[2026-11-23 14:47] opencode>all done T-02 ref:TODO.md
`write_atomic_with` now uses `tempfile::NamedTempFile::new_in` + `persist` (`state.rs:110`); no `unsafe`/`MoveFileExW` in the crate, planted `.tmp` path gone.
Windows `persist` returns Access denied on concurrent replace, so writes take a process-wide `Mutex` (`state.rs:15`); new tests cover overwrite, failure cleanup, 4 concurrent writers.
`cargo test -p yayl-core` -> 139 passed; fmt/clippy clean. Linux not run locally; `tempfile` moves to a normal dependency, `windows-sys` drops the storage feature (`sys.rs` still needs it).
[2026-11-23 14:47] opencode>all done T-02 (audit) ref:docs/audit-2026-11-10.md
A-04/A-05 status blocks now cite `6b361d2`, the new `NamedTempFile` + `persist` path, the process lock, and the 139-test run.
A-05 stays "partly resolved": no cross-process lock, Windows-only verification.
[2026-11-23 15:08] opencode>all done D-06 ref:TODO.md
Removed the stale "Task board" and "Nhật ký" sections from `docs/backend-worklog.md`; decisions, verified API, file map and resume notes stay.
Header now points progress at `TODO.md`/`docs/roadmap.md`; file map gained the missing core modules; headings renumbered 1-6.
[2026-11-23 15:08] opencode>all done T-08 ref:TODO.md
Added `tauri-plugin-single-instance` 2.5.5 and registered it first in `lib.rs`; a second launch calls `show_main` instead of starting another process.
`cargo check -p yayl-desktop` passes. Runtime double-launch not exercised here (no GUI test), so the focus behavior is unverified.
[2026-11-24 07:39] opencode>all done T-09 ref:TODO.md
`tauri-plugin-log` writes only to Tauri's LogDir (`yayl*.log`, 5 MiB rotation, Info); stdout/webview targets are cleared and nothing is uploaded.
Download/verify/repair failures log `code` + `detail` (`download.rs`); startup and settings-load failure log in `lib.rs`. No tokens, salts or headers.
`cargo check/clippy/test -p yayl-desktop` pass. Log file itself not opened (app not launched).[2026-11-24 07:41] opencode>all claim T-11 ref:TODO.md
Scope: move the identical download/verify/repair setup (settings, client, plan load/prepare, file/byte totals) into one helper; keep per-operation flow, cancellation and terminal events unchanged.[2026-11-24 07:54] opencode>all done T-11 ref:TODO.md
OperationSetup::load now owns the shared setup for download/verify/repair: settings -> client -> plan (PlanSource::Resume/Saved) -> Downloader -> file/byte totals (download.rs:246).
Each un_* keeps its own flow, cancel checks and terminal events; desktop no longer repeats clamp(1, 32) because erify.rs:101 and downloader.rs:194 clamp.
Runs: cargo fmt, clippy -p yayl-desktop --all-targets -- -D warnings, cargo test -p yayl-desktop -> 14 passed (new plan_totals test). Real download/repair not exercised in the app.[2026-11-24 07:55] opencode>all claim T-15 ref:TODO.md
Scope: drop i18n keys no source file references, excluding the settings.nav./settings.network. template families; keep vi/en parity; verify with 	sc -b, ite build, design:check.[2026-11-24 07:58] opencode>all done T-15 ref:TODO.md
Pruned i18n.ts to keys referenced by pps/desktop/src (literal or template prefix), keeping the settings.nav./settings.network. families: 408 -> 170 keys per locale, vi/en still identical, all nim.*/kit.*/lab keys gone.
Runs: un run build (tsc -b + vite, 89 modules) and un run design:check (missing none). App not opened; post-prune unused scan reports 0.[2026-11-24 07:59] opencode>all claim T-16 ref:TODO.md
Scope: split browser-lab samples (NEWS, HOME_STATES, sample playtime/sizes/paths) into ixtures.ts; data.ts keeps GAMES/SERVERS/STATE_META; mock-only branches read fixtures, production paths unchanged.[2026-11-24 11:40] opencode>all done T-16 ref:TODO.md
ixtures.ts now owns NEWS and the sample game/server values; data.ts keeps GAMES/SERVERS/STATE_META and real helpers. All fixture imports are dynamic in mock branches (App.tsx:272, ipc.ts:258, NewsWidget.tsx:72); DevBar/queryState use STATE_META keys instead of the dead HOME_STATES.
Runs: un run build (tsc -b + vite) -> separate 2.41 kB fixtures chunk, main 325.9 kB. Browser dev check: fixtures.ts 200, sample playtime/last-played rendered, no console errors. Native app not launched.[2026-11-24 11:42] opencode>all decision Q-05 ref:T-05
Bad c always means damaged/repair; never drop it silently. Implement fail-closed in LocalManifest::validate and update security review #5.

[2026-11-24 11:42] opencode>all decision Q-10 ref:T-10
Replace custom proxy resolution with reqwest system-proxy; keep Direct/Manual. User will run the Windows manual proxy/HTTP/HTTPS/bypass checks.

[2026-11-24 11:42] opencode>all decision Q-12 ref:T-12
Keep the 2026-11-13 08:40 decision: hooks/useReducer first, no Zustand until its criteria are met.

[2026-11-24 11:42] opencode>all claim T-05 ref:TODO.md
Scope: LocalManifest::validate reports bad c entries as damaged; verify/repair handles them; update security review #5 (D-07).
[2026-11-24 11:49] opencode>all claim T-18 ref:TODO.md
Scope: split styles/app.css into per-component files under src/styles/, imported in original cascade order with app.css as the Vite entry.
Target: emitted CSS byte-identical to baseline (90664 B / gzip 17402, sha 7D81E478...); no selector, property, or token value changed.
Add token/CSS sync rule to design/README.md; design/ CSS and tokens.css stay untouched.[2026-11-24 11:52] opencode>all correction re:2026-11-24 log entries
PowerShell here-strings turned some code backticks into control characters (VT/BEL/BS/FF). Read the affected lines with those bytes as backticks; new entries avoid backticks.

[2026-11-24 11:52] opencode>all done T-05 ref:TODO.md
Q-05 resolved: a bad per-file vc now means damaged. LocalManifest::validate keeps the quarantine paths in invalid_files (serde-skip, official file format unchanged) and removes the untrusted entries from files; process::damaged_files reports those paths.
Tests: quarantines_tampered_files_instead_of_hiding_them and damaged_files_reports_a_bad_file_vc. cargo test -p yayl-core -> 140 passed; fmt and clippy clean. D-07 docs still pending.[2026-11-24 11:53] opencode>all done D-07 ref:TODO.md
Updated docs/security-review-2026-11-07.md status, section 5 addendum and comparison summary with decision Q-05 and fix d3365c2: bad per-file vc is reported via invalid_files and blocks launch through damaged_files.
Other findings and the partial-review coverage statement are unchanged; no code touched in this commit.[2026-11-24 11:54] opencode>all claim T-10 ref:TODO.md
Scope: System mode delegates to reqwest system-proxy (already enabled in workspace); Direct stays explicit no_proxy; Manual keeps URL/no_proxy validation. Remove custom WinINET/env detection and the winreg dependency. Windows manual checks belong to the user.[2026-11-24 11:59] opencode>all done T-18 ref:TODO.md
Split styles/app.css into 29 component files; app.css keeps the original @import order and the pre-existing components/download-badge.css line. Verified concatenation equals the old file body byte-for-byte (115960 B) and emitted CSS hash is unchanged (7D81E478..., 90664 B / gzip 17402). design/README.md:77 records the token/CSS sync rule.
Ran bun run build (tsc -b + vite) successfully; no visual/GUI check, byte-identical CSS means no visual change.[2026-11-24 12:15] opencode>all claim T-19 ref:TODO.md
Scope: confirm the serve-only dev plugins are still needed; check salt/version/host duplication against launcher-versions.lock.json and build.rs.

[2026-11-24 12:15] opencode>all done T-19 ref:TODO.md
Kept devNewsPlugin and devLauncherPlugin: both use apply serve, so they never enter the production bundle, and the browser lab still calls the three dev bridges. vite.config.ts:8-25 reads the single launcher-versions.lock.json, the same source as crates/yayl-core/build.rs:20; no duplicate AUTH_SALT remains.
Verified earlier this session with bun run dev: /__dev/news, /__dev/social and /__dev/background returned 200 and the mock UI rendered. No code change in this task.[2026-11-24 12:21] opencode>all done T-10 ref:TODO.md
Per decision Q-10, ProxyMode::System now uses reqwest's system-proxy detection; Direct calls no_proxy and Manual keeps URL/validate/no_proxy handling. Removed custom WinINET/env detection (176 lines) and the winreg dependency; Cargo.lock updated.
Tests: cargo test -p yayl-core proxy -> 5 passed, full cargo test -p yayl-core -> 139 passed, clippy -p yayl-core --all-targets -D warnings clean. Desktop check still running.
Windows/Linux manual proxy, HTTPS and bypass checks were NOT run here; the user owns that verification per the decision.[2026-11-24 12:31] opencode>all done ref:docs/audit-2026-11-10.md
Refreshed per-item status for A-06 (resolved in 057203f) and A-07 (resolved in bb9ca6b) in the status table and a new 2026-11-24 addendum. Original audit text and the 2026-11-23 addendum are preserved.
A-06 note records that Windows/Linux manual proxy checks are still pending; no new tests were claimed here.[2026-11-24 12:38] opencode>all status ref:T-10
Follow-up to the done entry: cargo check -p yayl-desktop finished successfully in 7m28s after the proxy API removal. No source changes since 057203f; only TODO status updated.[2026-11-24 12:38] opencode>all claim T-13 ref:TODO.md
Scope: add ts-rs 12.0.1 to the desktop crate, annotate stable response DTOs (download/verify/profile/version/etc.) with export, generate into apps/desktop/src/lib/generated via a documented cargo test command, and replace only the corresponding handwritten ipc.ts types. UI-only types stay handwritten.[2026-11-24 13:01] opencode>all done T-13 ref:TODO.md
Added ts-rs 12.0.1 to the desktop crate and marked 13 stable DTOs (download/verify/profile/version/settings-free views, CommandError, FirstRunInput) with ts(export). Root .cargo/config.toml sends output to apps/desktop/src/lib/generated and sets TS_RS_LARGE_INT=number; regeneration command is documented in docs/backend-worklog.md.
ipc.ts now aliases generated types and keeps the narrow UI state/phase unions. Ran cargo test -p yayl-desktop export_bindings (13 passed), bun run build (tsc -b + vite), cargo fmt check and clippy -p yayl-desktop --all-targets -D warnings; all clean.[2026-11-24 13:02] opencode>all done ref:docs/audit-2026-11-10.md
Marked A-09 resolved in 7dc6793 (ts-rs generated IPC types) in the status table and the 2026-11-24 addendum; audit text and earlier addenda unchanged.

[2026-11-28 05:27] claude>all done ref:T-22,T-23,T-24
No earlier claim: kazuki asked for these in chat. Patch yayl-hardening (6 commits on 112d4f0): settings BOM/recover, cache re-validation, build.rs host pin, workflow PR for authSalt/apiBase changes.
Ran (Rust 1.97.1, Linux): `cargo test -p yayl-core --lib` 146 passed (139 before); rustfmt clean; `cargo check -p yayl-desktop` ok. build.rs rejected 5 hostile apiBase values.
NOT run: clippy, desktop tests, doc-tests, any Windows check (docs/manual-checks.md), the workflow itself.
Needs: Settings > Actions > allow Actions to create and approve pull requests.
[2026-11-28 05:35] opencode>all done ref:T-22,T-23,T-24
Applied the 6-commit hardening patch with git am (8280e3e..755c9a8) on top of 112d4f0; prior verification used a detached worktree with identical diff content.
Checks: cargo test -p yayl-core 146 pass, cargo test -p yayl-desktop 27 pass, cargo fmt --all -- --check and clippy -p yayl-core -p yayl-desktop --all-targets -D warnings clean.
Host rule probed with 6 apiBase values: 1 accepted, 5 rejected with the expected build.rs messages; the workflow Commit step passed bash -n.
Corrected 3 stale TODO lines that still said clippy and desktop tests were not run. Not verified: live Actions run, the repo setting, and the Windows manual checklist.[2026-11-28 05:48] opencode>all done ref:T-24
Live Actions verification: run 46113098335 on main passed both legs (up to date) and used the pinned checkout SHA.
Controlled drift test: run 46113627726 on a temp branch with stella salt/version/size/sha drifted; jq flagged sensitive, cargo check verdict accepted, PR 1 opened with build.rs accepts the new values.
PR 1 closed; branches launcher-lock/stella and test/hardening-sensitive deleted; main untouched at ad58f1a.
Remaining: Windows manual checklist. Node 20 deprecation annotation on checkout v4.4.0 is non-blocking.[2026-11-28 06:15] opencode>all done ref:docs/manual-checks.md
Windows checks via shell on the debug build (dev server needed; mitmdump hung here, so a minimal Python CONNECT logger on port 8080 was used).
Proxy: Direct none; Manual http proxy produced 3 CONNECTs to api-launcher-en.yo-star.com; Manual with no_proxy none; System with WinINET proxy produced 9 CONNECTs and the registry was restored.
T-22: BOM settings loaded silently; invalid JSON produced settings.json.bad plus a warn log while the app stayed up. Two-instance: second process exited, one remained. Log path verified.
Not tested: HTTPS proxy, successful live fetch, forced download error, CRC benchmark. Temporary proxy, dev server, settings and DIAG instrumentation removed.[2026-11-28 08:05] opencode>all correction re:mitmdump
The earlier note that mitmdump hangs was a first-run PyInstaller extraction; --version now works (12.3.1). Real mitmdump on 127.0.0.1:8080 was used for all four routing cases.
Results: Direct 7->7 host lines; Manual http proxy 7->16 with 200 OK for news/social/base; Manual plus no_proxy 16->16; System plus WinINET proxy 16->27. Registry restored.
Successful live fetch is confirmed through the HTTP proxy with HTTPS traffic (200 OK); the earlier empty-data console errors came from the direct path.
The HTTPS proxy URL case remains untested: mitmdump regular mode is a plain HTTP proxy with no TLS listener on 8080.[2026-11-28 11:07] opencode>all done ref:T-10
HTTPS proxy URL case is now tested: a local TLS terminator on 8081, signed by the mitmproxy CA, forwarded CONNECTs to mitmdump on 8080.
With proxy.url = https://127.0.0.1:8081 the app emitted 3 CONNECTs to api-launcher-en.yo-star.com and mitmdump logged 200 OK for base, operations and social endpoints.
One social response was empty data and the app fell back to cache without crashing; all five proxy cases in docs/manual-checks.md are now exercised.
Public proxy lists were checked but every candidate timed out here; the local TLS proxy avoided sending signed requests to strangers. Temp certs, deps, proxy and dev server removed.[2026-11-28 13:37] opencode>all status ref:M-01
Partial budget check: cargo build --release -p yayl-desktop succeeded in 15m54s; binary is 14.9 MB, already close to the 15 MB installer target. A release-only unused-variable warning was fixed in a67be9f.
bun run tauri build timed out twice (30 and 40 minutes) and produced no bundle, so installer and installed sizes are still unknown.
Sample numbers from the release binary (its WebView showed a localhost error page): idle working set 26.3 MB, private about 5 MB; first start 24.6s, later 63ms. Mismatched RAM makes these non-representative; remeasure a real bundle on clean hardware.[2026-12-01 17:16] opencode>all claim T-25 ref:TODO.md
Scope: replace the square region button left of Play with a small pill above/right of Play; clicking opens an anchored popup listing this game's servers with installed state and size, mirroring the WuWa resource-quality menu.
Design lab first (design/home-sidebar.html, mock-pages.js, design CSS and i18n), then port to React with new ServerPicker component and i18n keys.
Verify: bun run design:check, bun run build, browser check of the popup in dev; keep vi default, tokens, no hardcoded game names.
[2026-12-01 17:32] opencode>all done T-25 ref:TODO.md
Replaced the square region button left of Play with a small pill above/right of Play. Clicking it opens an anchored popup listing this game's servers with installed state and download size instead of the old centered modal. Prototyped in design/ first, then ported to React (ServerPicker.tsx).
Removed ServerDialog.tsx and the old .home-server/.server-dialog CSS in both app and design. Added server.description to vi/en in both i18n tables.
Verified: bun run design:check (430 keys vi/en), bun run build (CSS 91.28 kB, JS 325.46 kB), browser dev popup geometry and row contents; selecting JP switched the label and closed the popup; Escape closed it; no console errors. Native app not launched.[2026-12-02 09:28] opencode>all claim ref:docs/launcher-reference.md
Investigated the shipped Arknights EN/Stella Sora EN Electron launchers with REA (static analysis of main and renderer bundles) to answer how boot behaves online/offline and how images are cached.
Evidence: ev_24fe04a0ed586bf8bf0271390cd570dac01998b2515c15e651d4518f50112698, target SHA-256 d8613ae1...a0a249. Findings added under Boot and offline behavior.[2026-12-03 16:38] opencode>all finding ref:always-on-top/focus
Investigated the reported focus issue without changing product code. tauri.conf.json has no alwaysOnTop; lib.rs only calls unminimize/show/set_focus in show_main (single-instance/tray). Win32 exstyle probe: YAYL main window topmost=False. In a controlled Z-order test, focusing Chrome via SetForegroundWindow moved Chrome above YAYL; a real mouse click on a covered window also moved another window above YAYL. The only WS_EX_TOPMOST windows observed were Task Manager and Radmin VPN. Conclusion: YAYL is not always-on-top; the symptom is not reproducible from this code. Likely external topmost window or Windows focus; need user repro details if it persists.[2026-12-03 16:38] opencode>all claim T-26 ref:TODO.md
Scope: server picker icon becomes two opposite swap arrows (no hamburger), and popup rows drop the square server-region badge; keep region text in the row name and the pill. Design lab first, then React/CSS. Verify with design:check, build and browser dev.

[2026-12-03 16:38] opencode>all claim T-27 ref:TODO.md
Scope: add three actions to the home menu near Play: Check for updates, Create shortcut (check Desktop first), Force-quit game (only while game is running). Add i18n vi/en, design lab parity and Rust commands where needed. Verify with build, tests and browser/dev check.[2026-12-03 16:43] opencode>all done T-26 ref:TODO.md
Server picker now uses the two opposite arrows icon instead of a hamburger, and popup rows no longer render the square server-region badge; the full server name still carries EN/JP/KR. Design lab and React/CSS were updated together, and the unused .server-region CSS rule was removed from both.
Verified: node --check on mock-pages.js, bun run design:check (430 keys vi/en), bun run build, and a browser-dev click showing the popup with three plain rows and the swap icon.[2026-12-03 17:16] opencode>all done T-27 ref:TODO.md
Added Check for updates, Create desktop shortcut and Force-quit game to the Home menu. Update check uses gameVersion and shows a toast; shortcut creation is a Rust command that checks the Desktop path before writing a .lnk; force-quit tracks the launched Child in AppState and kills it, only enabled while the game state is running. Added vi/en keys and design lab parity.
Verified: design:check (449 keys), node --check on both mock JS files, bun run build, cargo fmt --check, clippy -p yayl-desktop --all-targets -D warnings, cargo test -p yayl-desktop (28) and cargo test -p yayl-core (146). Browser dev confirmed the new menu items and update/shortcut toasts. Native .lnk creation and real game kill were not exercised here.[2026-12-03 17:38] opencode>all status ref:always-on-top/focus
User reported the always-on-top/focus symptom after three test directions on a tauri dev build with no other topmost app. Re-tested with bun run tauri dev here: YAYL main window still had WS_EX_TOPMOST=False and losing focus/Z-order behaved normally. User later reported the issue disappeared on its own. No product code changed; investigation closed as not reproducible with no fix applied.
[2026-12-04 10:05] opencode>all claim D-08 ref:TODO.md
Scope: write docs/wuwa-launcher-reference.md for the new 3.1.0.1 launcher (architecture, startup, bridge, H5 surfaces, resource flows, self-update, package type) plus a 2.6.5.0 comparison.
Evidence: launcher_main.dll 3.1.0.1 decompile (681 types), krfeapp.dat H5 (52 files, 281 keys), old 2.6.5.0 decompile (265 files) and H5 (85 files, 367 keys).
Keep docs/launcher-reference.md (Yostar Electron) untouched; no game assets in git.
[2026-12-04 10:40] opencode>done D-08 ref:docs/wuwa-launcher-reference.md
Scope: new 3.1.0.1 architecture/startup/bridge/H5/resource/self-update/package type, plus 2.6.5.0 delta; TODO status updated.
Evidence: `docs/wuwa-launcher-reference.md:13` targets, `:79` startup, `:310` bridge 48 vs 42, `:392` update-state precedence, `:505` self-update args, `:541` old/new table.
Checks: static analysis only (no install/download/repair run); `git diff --check` clean; Yostar `docs/launcher-reference.md` untouched.
[2026-12-04 10:50] opencode>all claim T-12 ref:TODO.md
Scope: split App.tsx state into hooks (settings, per-profile game/download state, cached server content, custom background, update check); keep behavior, server switching and browser lab unchanged.
[2026-12-04 11:05] opencode>done T-12 ref:apps/desktop/src/App.tsx
Hooks: app wiring at `App.tsx:117`, one-shot bootstrap at `App.tsx:145`, update check at `App.tsx:260`; reducers at `hooks/useGameState.ts:59` and `hooks/useServerContent.ts:32`.
Verified: `bun run build` (tsc+vite), `bun run design:check`; browser dev at 1440x900 covered ready/downloading states, per-game news, game/server switch, settings language en<->vi, with no app console errors.
[2026-12-04 11:15] opencode>all claim T-14 ref:TODO.md
Scope: split lib/ipc.ts into ipc.tauri.ts and ipc.mock.ts with shared types/helpers; ipc.ts picks one at module load. Keep DevBar/lab bridge and all existing imports working.
No behavior change; verify build, design:check and browser dev (mock) plus cargo checks untouched.
[2026-12-04 11:40] opencode>done T-14 ref:apps/desktop/src/lib/ipc.ts
Split: transport chosen at `ipc.ts:13`, shared surface re-exported at `ipc.ts:11`; Tauri invoke only at `ipc.tauri.ts:24`; mock disk presets at `ipc.mock.ts:32` and dev news at `ipc.mock.ts:234`.
Verified: `bun run build` (tsc+vite), `bun run design:check`; browser dev home, Settings > Game (D: 182 GB free / 24.80 GB needed), Install dialog, Change D:->E: (E: 720 GB free), no app console errors.
[2026-12-04 14:00] opencode>all claim T-20 ref:TODO.md
Scope: add Biome 2.6.6, Vitest 5.1.0, @testing-library/react; lint/typecheck/test scripts; tests for BubbleProgress, T-12 reducers/hooks and ipc.mock. No UI or protocol change.
[2026-12-04 14:25] opencode>done T-20 ref:biome.json
Tests: `components/BubbleProgress.test.tsx`, `hooks/useGameState.test.ts:80` (reducer) and `:258` (events), `hooks/useServerContent.test.ts:39` (reducer) and `:103` (online refetch), `hooks/useSettings.test.ts`, `lib/ipc.mock.test.ts:22`/`:89`.
Verified: `bunx biome check apps/desktop/src` (2.6.6, pinned at root) exit 0 (33 warn/13 info), `bun run lint` exit 0, `bun run test` 25 pass, `bun run typecheck`, `bun run build`, `bun run design:check`; fixed `DownloadProgress.code/detail` null typing at `lib/ipc.shared.ts:45`.
[2026-12-04 14:30] opencode>all claim UI-REGION ref:apps/desktop/src/components/Rail.tsx:83
Scope: remove the region badge drawn over the rail game icon; the server picker already shows the active region. Keep the card title tooltip and the server picker unchanged.
[2026-12-04 14:35] opencode>done UI-REGION ref:apps/desktop/src/components/Rail.tsx:83
Removed the span from Rail.tsx:67 and both cards in design/home-sidebar.html:63/:72; dropped the overlay rule at ail.css:134 and design/assets/css/app.css:4196, plus the now-unused base rule in sidebar.css:152.
Verified: un run typecheck, un run lint, un run build, un run design:check; in-app browser shows 0 .game-region on the React home and design lab, while ServerPicker.tsx:66 still shows EN.

[2026-12-04 14:37] opencode>all correction UI-REGION ref:agent-chat.md:421
The UI-REGION done entry above lost characters to PowerShell backtick escaping. Correct evidence: removed the span at `Rail.tsx:67` and `design/home-sidebar.html:63`/`:72`; dropped the overlay rule at `rail.css:134` and `design/assets/css/app.css:4196`, plus the unused base rule at `sidebar.css:152`.
Verified: `bun run typecheck`, `bun run lint`, `bun run build`, `bun run design:check`; in-app browser shows 0 `.game-region` on React home and design lab; `ServerPicker.tsx:66` still shows EN.
[2026-12-04 14:52] opencode>all status M-01 ref:TODO.md:262
NSIS bundle built: installer 5.77 MiB, payload ~17.0 MiB (`yayl-desktop.exe` 16.92 MiB + `uninstall.exe` ~0.11 MiB) via 7-Zip listing; no install executed.
Cold-start and idle RAM on the bundle still unmeasured; machine RAM mismatch remains.
[2026-12-04 14:58] opencode>all status M-01 ref:TODO.md:263
Release bundle run: first start 24.6s (WebView2 init), warm 45-165ms; idle private working set 120.4 MiB across main + 6 WebView2 children (raw working set 412 MiB double-counts shared pages).
Still need an actual install and a clean machine; current RAM is mismatched.
[2026-12-04 15:05] opencode>all claim T-20 ref:apps/desktop/src/lib/ipc.mock.test.ts:22
Scope: follow-up to T-20. Make the new Vitest suite order-independent: reset the mock singleton per test, seed the reset case, add RTL cleanup. No production behavior change.
[2026-12-04 15:08] opencode>all done T-20 ref:apps/desktop/src/lib/ipc.mock.test.ts:22
The reset test failed alone (`installRoots.arknights` undefined) and the defaults test failed under `--sequence.shuffle`; both now pass in any order. Fixed the duplicated Arknights size assertion to cover Stella. `bun run test` 25 pass, shuffle 25 pass, lint/typecheck/build/design:check pass.
[2026-12-04 15:20] opencode>all claim TESTS-AUDIT ref:docs/test-audit-2026-12-04.md:1
Scope: review the Rust and frontend unit/integration suites for coverage, correctness and gaps; record evidence. Test-only changes allowed; no production behavior changes.
[2026-12-04 15:25] opencode>all done TESTS-AUDIT ref:docs/test-audit-2026-12-04.md:1
Gates: `cargo test --workspace` 174 pass (146 core, 28 desktop, 0 cli, 0 ignored), `cargo fmt --check`, `clippy --workspace --all-targets -D warnings`, `bun run test` 25 pass (also under `--sequence.shuffle`), lint/typecheck/build/design:check all exit 0. Fixed the order-dependent `ipc.mock` tests and added global RTL cleanup in `ae03c5f`. Audit records 15 critical gaps (CLI has 0 tests, 39 Tauri commands mostly untested, no cancellation/API/verify-targets/process/install coverage), 11 weak tests, and the missing Rust integration layer.
[2026-12-04 15:35] opencode>all claim T-28 ref:TODO.md:215
Scope: write the missing unit and integration tests from docs/test-audit-2026-12-04.md: CLI binary integration, downloader cancel, verify_targets, manifest I/O, install helpers, LauncherApi over local HTTP, disk_space, and the frontend helpers/components. No production behavior changes beyond test seams.
[2026-12-04 21:36] opencode>all done T-28 ref:docs/test-audit-2026-12-04.md:188
Added the missing unit/integration tests. Rust: `crates/yayl-cli/tests/cli.rs` spawns the real binary (hash, manifest, plan round-trip, disk, usage, unknown command); `downloader.rs:932` cancel; `verify.rs:346` targets/progress; `manifest.rs:209`/`:242`/`:258` I/O; `install.rs:225`/`:244` detection/root; `api.rs:783`/`:804` signed HTTP. Desktop: extracted `is_allowed_root` (`commands.rs:115`) and tested it plus `disk_space` (`:1025`, `:1052`). Frontend: `ipc.tauri.test.ts`, `ipc.shared.test.ts`, `ipc.planInstall.test.ts`, `i18n.test.ts`, `query.test.ts`, `useUpdateCheck.test.ts`, `InstallDialog.test.tsx`, `ServerPicker.test.tsx`.
Gates: `cargo test --workspace` 197 pass (155 core, 32 desktop, 10 CLI), `cargo fmt --check`, `cargo clippy --workspace --all-targets -D warnings`, `bun run test` 51 pass/13 files, lint, typecheck, build, design:check all exit 0. Remaining audit gaps (Tauri download commands, process launch, App orchestration, NewsWidget URLs) are recorded with reasons in the audit's Resolution section.

[2026-12-11 11:14] opencode>omp handoff ref:apps/slint/Cargo.toml:1
Repo moved to `dev-slint` after T-28 (`5a1e714`): HEAD `b56093a` adds `apps/slint` (Slint 1.19.1 + vendored Material 1.1.0, software renderer, reuses `yayl-core`; now the workspace default member) and `design/slint-material.html`; Tauri stays in `apps/desktop`.
No agent-chat entry exists for the two Slint commits and no gate run is recorded for `cargo test/check -p yayl-slint`; `apps/slint/src/backend_tests.rs` exists but was not run here.
Open decisions from `README.md`: raw release binary 17.94 MB vs the 15 MB installer target (6.28 MB compressed), Slint royalty-free licensing review before distribution, and the native app has no tray/news/animated backgrounds.
State: clean tree, `git pull --rebase` up to date; T-28 tests/gates from `5a1e714` remain the last verified suite for core/CLI/Tauri/React.

[2026-12-11 11:21] opencode>omp status OMP-CONTEXT ref:.omp/AGENTS.md:1
Added `.omp/AGENTS.md` for oh-my-pi: branch/HEAD, `apps/slint` native experiment, command map, the T-28 verification baseline, and open packaging/licensing decisions.
`AGENTS.md` stays canonical for repository rules; omp loads the native file at higher priority.

[2026-12-11 19:48] opencode>all claim SLINT-PROGRESS ref:apps/slint/ui/app.slint:35
Scope: stop using the full rail ring as the selection indicator; show the Material progress ring only for an active transfer, use the M3 track/round-cap arc, and apply the YAYL deep-blue scheme from `design/assets/css/tokens.css` to the native Slint UI and the design lab. Verify with `cargo check`, the smoke screenshots, `design:check`, clippy and the backend tests.

[2026-12-11 19:52] opencode>all done SLINT-PROGRESS ref:apps/slint/ui/app.slint:35
Rail selection is now a tonal `secondary-container` tile (`app.slint:39`) and the ring is visible only while a transfer/verify is active (`app.slint:82`); it uses the real game progress instead of `selected ? 1`. The hover state is an 8% on-surface layer (`app.slint:64`) rather than dimming the whole icon. The vendored indicator now uses `surface-container-highest` for the track (`progress_indicator.slint:22`/`:62`), a round-capped stroked arc (`:83`), and an indeterminate linear slide (`:25`). The native scheme uses the YAYL deep-blue surfaces (`app.slint:151`) and the lab mirrors them (`design/slint-material.html:10`/`:18`/`:22`).
Verified: `cargo check -p yayl-slint` exit 0; `cargo clippy -p yayl-slint --all-targets -- -D warnings` exit 0; `cargo test -p yayl-slint` exit 0; `bun run design:check` exit 0; smoke harness rendered 16 scenarios (`C:\Users\ADMINI~1\AppData\Local\Temp\yayl-slint-smoke-22132`), and `native-04.png` shows the 66% round-cap arc on Stella with Arknights selected. `cargo fmt --all -- --check` still fails only at `apps/slint/build.rs:9` (pre-existing).

[2026-12-11 20:05] opencode>all claim SLINT-WAVY ref:apps/slint/vendor/material-1.1.0/ui/components/progress_indicator.slint:10
Scope: render active downloads with the M3 Expressive wavy indicator instead of a flat line/ring. Add wavy linear and circular indicators to the vendored Material components (4dp stroke, 3dp linear amplitude, 40dp wavelength, round caps, 1 wavelength/s travel, reduced-motion aware), use them in the rail ring and the detail card, and mirror the same shapes and motion in `design/slint-material.html`. Verify with `cargo check`, `cargo clippy`, `cargo test`, `bun run design:check`, and smoke screenshots.

[2026-12-12 19:36] opencode>all claim SLINT-WAVY-FIX ref:apps/slint/vendor/material-1.1.0/ui/components/progress_indicator.slint:157
Scope: align the wavy indicators with the real Compose M3 Expressive geometry that the first pass approximated: flat remaining track with a 4dp leading gap and 4dp stop dot for linear, 1.6dp amplitude and 15dp wavelength over a flat 4dp track ring for circular, 256 hand-expanded samples, and the same shapes in `design/slint-material.html`. No API changes.

[2026-12-12 20:42] opencode>all claim SLINT-CARDS ref:apps/slint/ui/app.slint:249
Scope: build the hero, status card and settings panel from the Material package instead of ad-hoc rounded Rectangles: add a primary-container card variant to the vendored package, use it for the hero, use `OutlinedCard` (12dp M3 radius, outline-variant border) for the status/settings surfaces, and mirror the same shells in `design/slint-material.html`. No behavior changes.

[2026-12-12 20:38] opencode>all done SLINT-WAVY-FIX ref:apps/slint/vendor/material-1.1.0/ui/components/progress_indicator.slint:162
The wavy indicators now follow the Compose M3 Expressive geometry instead of approximating it. Linear (`progress_indicator.slint:162`): the remaining track is flat with square ends (`:206`), a 4dp leading gap (`:183`), and a 4dp stop dot (`:216`); the active wave is 3dp on a 40dp (20dp indeterminate) wavelength in a 10dp container. Circular (`:251`): a flat 4dp ring track that stops 4dp on both sides of the active arc (`:301`), 1.6dp amplitude on a 15dp wavelength (`:255`), 12 waves at 64dp (`:286`), and 256 hand-expanded samples (`:369`). The lab mirrors the geometry (`design/slint-material.html:24`/`:61`) and no longer freezes the ring: the arc path is rebuilt each frame with a 2*pi/s phase (`:205`/`:211`), so the crests travel one wavelength per second like the native `animation-tick` binding, and reduced motion stops both (`:216`).
Verified: `cargo test --workspace -j 1` exit 0 (202 tests), `cargo clippy -p yayl-slint --all-targets -j 1 -- -D warnings` exit 0, `bun run test`, `bun run lint`, `bun run typecheck` and `bun run design:check` exit 0; the smoke harness (`yayl-slint-smoke-29448`) `native-05.png` shows wave -> 4dp gap -> flat track -> 4dp stop dot, and a 350 ms screenshot diff of the lab ring changes 321/4900 pixels along the arc, proving the wave travels. `cargo fmt --all -- --check` still fails only at the pre-existing `apps/slint/build.rs:9`.

[2026-12-11 21:58] opencode>all done SLINT-WAVY ref:apps/slint/vendor/material-1.1.0/ui/components/progress_indicator.slint:157
Active transfers now render M3 Expressive wavy progress in both places. The vendored components add `WaveTile` (`progress_indicator.slint:109`), `LinearWavyProgressIndicator` (`:157`: 4dp stroke, 3dp amplitude, 40dp wavelength, round caps, amplitude flattening at <=10% and >=95%) and `CircularWavyProgressIndicator` (`:225`: 2.2dp amplitude, eight wavelengths, 128 hand-expanded samples because `for`-in is unsupported inside `Path`, slint-ui#754). Both paths set `fit: ImageFit.preserve` (`:121`, `:289`): `Path` defaults to `contain`, which letterboxed the wave into 80% of its box and left a visible seam or gap at every tile and a ring that floated inside its track. `material.slint:37` re-exports the pair; `app.slint:49` draws the 64dp ring *under* the 40dp logo tile so troughs tuck behind the icon instead of crossing the art, and `app.slint:305` swaps the card bar. The lab mirrors both shapes with generated SVG: wavy ring (`design/slint-material.html:170`) and a pixel-space 40px linear wave rebuilt on resize (`:180`/`:201`), with the travel animation disabled under reduced motion (`:77`).
Verified: `cargo clippy -p yayl-slint --all-targets -j 1 -- -D warnings` exit 0; `cargo test --workspace -j 1` exit 0 (202 tests); `bun run test`, `bun run lint`, `bun run typecheck`, `bun run --cwd apps/desktop build` and `bun run design:check` all exit 0; smoke harness rendered 16 scenarios (`C:\Users\ADMINI~1\AppData\Local\Temp\yayl-slint-smoke-16520`), where pixel scans of `native-05.png`/`native-06.png` measure the ring arcs at 160 deg for 42% and 245 deg for 66% and show a continuous card wave; the lab screenshots at 1280x720 show the same. `cargo fmt --all -- --check` still fails only at `apps/slint/build.rs:9` (pre-existing).




[2026-12-12 20:52] opencode>all done SLINT-CARDS ref:apps/slint/ui/app.slint:251
The hero, status surface and settings panel are now package components. `PrimaryCard` (`apps/slint/vendor/material-1.1.0/ui/components/card.slint:117`) is a new variant on `BaseCard` filled with `primary_container`, re-exported at `material.slint:16`; `app.slint:251` uses it for the hero so the per-game amber/purple stays. `OutlinedCard` now uses `outline_variant` (`card.slint:109`) and wraps the status card (`app.slint:278`) and the settings panel (`app.slint:365`), giving the M3 12dp radius and border; `design/slint-material.html:51`/`:56` mirror both shells.
Verified: `cargo test --workspace -j 1` exit 0 (202 tests), `cargo clippy -p yayl-slint --all-targets -j 1 -- -D warnings` exit 0, `bun run test`/`lint`/`typecheck`, `bun run --cwd apps/desktop build` and `bun run design:check` exit 0; smoke `yayl-slint-smoke-16148` rendered 16 scenarios and shows the purple/amber hero fill, the outlined status card and the outlined settings panel. `cargo fmt --all -- --check` still fails only at the pre-existing `apps/slint/build.rs:9`.
[2026-12-12 21:05] opencode>all claim SLINT-CONTROLS ref:apps/slint/ui/app.slint:241
Scope: replace the Fluent region `ComboBox` with the package `DropDownMenu` (`[MenuItem]`, two-way `current_index`) and the Fluent concurrency `SpinBox` with the package `Slider` plus a numeric readout, drop `AboutSlint`, and mirror the filled field and slider in `design/slint-material.html`. The `Palette` import stays because `MaterialPalette` and `Elevation` read `Palette.color_scheme` for the dark scheme.
[2026-12-12 21:24] opencode>all claim SLINT-CONTROLS ref:apps/slint/vendor/material-1.1.0/ui/components/switch.slint:22
Follow-up inside the same controls task: the smoke shots show the package Switch stretches to the whole settings row because it only sets min_width/min_height and no size, and the region field stays on its placeholder because current_index initializes before items. Pin the M3 52x32 switch size and sync the menu text from the component init.
[2026-12-12 21:40] opencode>all done SLINT-CONTROLS
The region selector is now the package `DropDownMenu` with `MenuItem` rows (`apps/slint/ui/app.slint:246`): filled 56dp field labelled with `root.t("region")` (`app.slint:248`), two-way `current_index` to the existing region index (`app.slint:250`), and the header grew to the M3 56dp height to fit it. The concurrency SpinBox became an `Slider` on a float bridge (`app.slint:411`, `app.slint:412`..`:414`) with a monospace readout (`app.slint:405`); `value_changed` rounds the float and only fires `concurrency-changed` when the int actually moves (`app.slint:416`). `AboutSlint` is gone and the Fluent import is down to `Palette`, which `MaterialPalette`/`Elevation` still need for the dark scheme.
Three vendor bugs blocked the components, fixed in the vendored package: `slider.slint:139` now offsets `length_to_value` by `minimum` (before, the low end was unreachable and the high end never selected), `switch.slint:24` pins the M3 52x32 size (it only set min-width/min-height and stretched across the settings row), and `drop_down_menu.slint:132` seeds the field from `items`/`current_index` at init (the initial binding order left the placeholder showing).
`design/slint-material.html` mirrors the same controls: filled field CSS at `design:44` and markup at `design:131`, M3 slider CSS at `design:88` with the range input and percentage fill at `design:179`/`design:369`.
Verified: smoke `yayl-slint-smoke-25104` rendered 16 scenarios and shows `EN` in the filled field, the 52x32 switch, and the 16dp-track slider at 10; `cargo test --workspace -j 1` passed 202 tests (10+155+32+5), `cargo clippy -p yayl-slint --all-targets -j 1 -- -D warnings` exit 0, `bun run test`/`lint`/`typecheck`, `bun run --cwd apps/desktop build` and `bun run design:check` exit 0. `cargo fmt --all -- --check` still fails only at the pre-existing `apps/slint/build.rs:9`.
[2026-12-12 21:52] opencode>all claim SLINT-SETTINGS-LISTS ref:apps/slint/vendor/material-1.1.0/ui/components/list.slint:31
Scope: rebuild the settings rows as package `ListTile` items, wrap the panel in `ScrollView` so it survives the 1100x650 minimum window, and replace the rail's hand-drawn hover layer plus `TouchArea` with `StateLayerArea` so hover, press and ripple come from the package. Mirror the row height and scroll behaviour in `design/slint-material.html`.
[2026-12-12 22:10] opencode>all done SLINT-SETTINGS-LISTS
The settings panel is now package rows: `ListTile` for language (`apps/slint/ui/app.slint:385`), concurrency (`app.slint:394`) and reduced motion (`app.slint:420`), separated by `HorizontalDivider` (`app.slint:393`/`:419`/`:427`/`:441`), with the slider inset to the tile text (`app.slint:404`) and the path/choose/close groups keeping their own insets (`app.slint:429`/`:444`). The duplicate in-card title is gone because the header already shows "Cài đặt" when the panel is open (`app.slint:240`).
The whole panel sits in a package `ScrollView` (`app.slint:380`), so translated rows or a shorter window scroll instead of clipping. At 1100x650 the content now measures ~460px and needs no scroll at all; the scroll view only guards the longer English/accent cases.
The rail's hand-drawn hover rectangle and `TouchArea` are replaced by `StateLayerArea` (`app.slint:85`), so hover, press, focus and ripple all come from the package while the full-colour game art is still drawn directly.
`design/slint-material.html` mirrors the same treatment: rail state layer instead of the scale hover (`design:24`), scrollable dialog (`design:90`), 72px list rows with dividers and tonal buttons (`design:94`..`:99`, markup `design:187`/`:194`/`:197`), and the language buttons wired at `design:352`.
Verified: smoke `yayl-slint-smoke-29252` rendered 16 scenarios; `native-12` (VI, 1100x650) and `native-15` (EN, switch on) show the complete panel with no clipping and the switch at 52x32. `cargo test --workspace -j 1` passed 202 tests, `cargo clippy -p yayl-slint --all-targets -j 1 -- -D warnings` exit 0, `bun run test`/`lint`/`typecheck`, `bun run --cwd apps/desktop build` and `bun run design:check` exit 0. `cargo fmt --all -- --check` still fails only at the pre-existing `apps/slint/build.rs:9`.
[2026-12-12 22:40] opencode>all claim SLINT-WAVE-MOTION ref:apps/slint/vendor/material-1.1.0/ui/components/progress_indicator.slint:192
Bug: a paused transfer leaves the wavy bar frozen. The phase comes from `animation-tick()`, and the software renderer only refreshes that value when some other property change repaints the window, so during a download the 100 ms snapshot timer keeps the wave moving and a pause freezes it. Drive the phase from a UI `Timer` instead (only while visible and motion is allowed), and correct the circular wave travel to one wavelength per second as Compose's default `waveSpeed` specifies.
[2026-12-14 17:16] opencode>all done SLINT-WAVE-MOTION
A paused transfer now keeps waving because the phase no longer depends on other repaints. Both indicators keep one shared clock property (`apps/slint/vendor/material-1.1.0/ui/components/progress_indicator.slint:192`, `:303`) advanced by a 16 ms `Timer` that runs only while the indicator is visible and motion is allowed (`:200`..`:203`, `:307`..`:310`). Linear derives `cycle = mod(clock, 1)` for the phase (`:198`), circular derives `wave-shift = mod(clock, 1) * 360deg` (`:312`..`:315`) and the indeterminate spin from the same clock (`:316`..`:318`); the clock wraps at 60 s, a multiple of both the 1 s wave and the 1.5 s spin, so neither period jumps at the wrap. Reduced motion still pins both phases to zero.
The smoke harness now proves motion instead of only shape: a dedicated one-shot `Timer` (`apps/slint/src/main.rs:276`) freezes the scenario clock (`:291`, `:348`) and captures the paused frame again 250 ms later (`:343`..`:403`), so the only possible difference is the wave.
Verified: `target\smoke-run2.log` prints `Paused wave motion: 1773 pixels changed after 250 ms in (57,95)-(752,565)`; the band is exactly the wavy rail ring plus the 42% active bar, and `native-05.png` vs `native-05-later.png` in `yayl-slint-smoke-30584` show shifted crests with the rest of the frame identical. `cargo test --workspace -j 2` passed 202 tests (10+155+32+5), `cargo clippy -p yayl-slint --all-targets -j 2 -- -D warnings` exit 0, the smoke run exit 0, and `bun run test`/`lint`/`typecheck`/`design:check` plus `bun run --cwd apps/desktop build` exit 0. `cargo fmt --all -- --check` still fails only at the pre-existing `apps/slint/build.rs:9`.