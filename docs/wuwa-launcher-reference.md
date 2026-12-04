# Wuthering Waves launcher reference

Static notes from the shipped Wuthering Waves (Kuro Games) launcher for
Windows. This is a behavioral reference, not copied source. No official
assets, keys, or code are reproduced here.

Scope: the new `3.1.0.1` launcher, plus a comparison with the older
`2.6.5.0` build that is still installed side by side. Both were read
statically from the installed files; no install, download, repair, or
self-update was exercised end to end. Runtime notes come from the shipped
logs and cache files.

## Targets

| | New | Old |
|---|---|---|
| Version | `3.1.0.1` | `2.6.5.0` |
| Install root | `C:\Program Files\Wuthering Waves\3.1.0.1` | `C:\Program Files\Wuthering Waves\2.6.5.0` |
| Root jumper | `C:\Program Files\Wuthering Waves\launcher.exe` (same file as the 3.1.0.1 copy) | same filename, different build |
| UI shell | .NET 8 WPF + WebView2 `133.0.3065.59` | .NET 8 WPF + WebView2 `133.0.3065.59` |
| `launcher_main.dll` | 1,410,480 B | 1,085,360 B |
| Decompiled C# | 345 files, 681 types, 4,734 methods | 265 files |
| H5 bundle | `krfeapp.dat`, 3,259,799 B, 52 files | `krfeapp.dat`, 9,708,964 B, 85 files |
| H5 stack | Vue 3 + vue-router + vue-i18n, code-split | Vue 3 + vue-router + vue-i18n, one 1.2 MB chunk |
| Bridge | 48 commands, 5 client→H5 events | 42 commands, 3 client→H5 events |
| EN key table | 281 keys / 10 locales | 367 keys / 10 locales |

`launcher_main.dll` `3.1.0.1`:

- SHA-256 `88193482bf4224eabef82db3de16a5904e2efe2cb3b909727ff79a7b88ad201e`
- MVID `871bae70-9179-4cf3-bfb6-8825e98f5388`

Old assembly version is `2.6.5.0+d3665c48b80de52f050b0e0d666332a78ea29579`.

Both builds ship a self-contained .NET 8 runtime, WPF, the WebView2 fixed
runtime, `uninst.exe`, `hpatchz.exe`, and `KRInstallExternal.exe`.

## Install layout (`3.1.0.1`)

| File / directory | Size | Role |
|---|---:|---|
| `launcher.exe` | 569,264 B | Root bootstrapper/jumper; same file as the version folder copy |
| `launcher_main.exe` | 563,632 B | App host for `launcher_main.dll` |
| `launcher_main.dll` | 1,410,480 B | The launcher application |
| `launcher_updater.exe` | 563,640 B | App host for `launcher_updater.dll` |
| `launcher_updater.dll` | 634,296 B | Self-update worker |
| `KRLauncherUpdater.SkinRes.dll` | 30,742,456 B | Updater skin resources |
| `krfeapp.dat` | 3,259,799 B | Password-protected ZIP holding the H5 UI |
| `KRWebViewRuntime/` | — | Bundled WebView2 `133.0.3065.59` |
| `Assets/KRApp.conf` | 18,016 B | Base64 + XOR-encoded launcher config |
| `filechecklist.json` | 177,083 B | Launcher install integrity list |
| `KRInstallExternal.exe` | 194,480 B | Install/uninstall helper |
| `hpatchz.exe` | 471,984 B | HDiffPatch binary |
| `uninst.exe` | 57,029,504 B | Native uninstaller |

`launcher.exe` has no managed metadata (`BSJB` absent). It is a small
bootstrapper whose string table contains `--game`, `--LauncherRootDir`,
`://game`, `Assets\KRApp.conf`, `launcher_main`, `launcher_helper.runas`,
and a versioned pipe template `\\.\pipe\%s.3.1.0.1.%s`. The old jumper
contains `launcher_main` and `--LauncherRootDir` but no pipe template and
no version constant. The jumper→main handoff itself is native and was not
decompiled.

## Startup

### Command line

`launcher_main.dll` parses:

- `--LauncherRootDir <path>` — install root passed by the jumper.
- `--game <identity>` — preselect a game, used by shortcuts and the single-instance handoff.
- `--updateFrom <value>` — set after a self-update relaunch.
- Any absolute URL with a `?game=<identity>` query is also accepted as a game selector.

New configs are multi-game: `KRApp.conf` has a `games[]` array. The
`3.1.0.1` file ships exactly one entry (`G153`, identity `Aki`), but the
code path and the H5 layout are per-game.

### WPF `App_Startup` order

1. Register dispatcher/domain exception handlers.
2. Parse `CommandLine`.
3. `KRLauncherAppInfo.Init(root)` — resolve versioned paths, updater, `hpatchz`, jumper, assets.
4. `KRLauncherConfig.Init()` — read `Assets\KRApp.conf` (or the cached `KRConfig.json`).
5. `KRPlatformMigration.Execute()` — migrate old registry/install layout; new in 3.1.
6. `KRShortcutIconStore.SyncAllIcons()` — refresh desktop/start-menu icons.
7. `InitLog()` — per-run log under the launcher log directory.
8. `UpdateUninstallDisplayVersionIfNeeded()`.
9. `UpdateLauncherDeeplinkProtocolIfNeeded()` — register the `wutheringwaves://` style protocol.
10. `FillCpsFieldsIfNeeded()` — CPS/advertising parameters.
11. Create `KRSelfUpdater`.
12. `SetLanguage()`.
13. Single-instance check. If another instance owns the mutex, send
    `NavigateToGame:<identity>` or `RestoreWindow` over the named pipe and exit.
14. Register the navigate handler and, if `--game` was passed, store a pending navigation.
15. `InitTrackReport()`.
16. Merge launcher skin dictionaries and the updater skin dictionary.
17. `InitFont()`.
18. `RemoveAutoStartIfOptionInvisible()`.

`MainWindow_Loaded` then creates the tray icon (`Open` / `Exit`), centers
the window on the primary screen using DPI-aware working-area math,
reports the first-run setting, and calls self-update check with
`maxRequestTimes = -1` and a 10 s timeout.

The tray `Exit` sends `kr_notify_exit_launcher` to H5 before closing.
Minimize/restore sends `kr_window_state` (`{state:1}` minimized,
`{state:0}` normal).

### Single instance

`KRSingleInstance` uses `launcherSingleInstanceKey` from the config
(`KRInstall-9746455A-...`) as both a named mutex and a named pipe name.
The pipe accepts one line:

- `RestoreWindow` — show, un-minimize, focus.
- `NavigateToGame:<identity>` — restore and surface that game.

The pipe ACL grants read/write to `WorldSid`. The second process exits
with code 0 after sending the signal.

## Configuration

`Assets\KRApp.conf` is a Base64 string; after Base64 decode, every byte is
XORed with `0x63` (`99`) and the result is UTF-8 JSON.

New top-level keys (observed in `3.1.0.1`):

`appId`, `launcherIdentity`, `appKey`, `launcherName`, `launcherConfigUrl`,
`launcherBackUpConfigUrl`, `launcherSingleInstanceKey`,
`exitAfterGameStarted`, `showStartupOption`, `hideLauncherOptionVisible`,
`enableDetectRuntimeEnvironment`, `enableReportAdParameters`,
`isCPSPackage`, `enableSourceCpsConfig`, `gameId`, `pkgId`,
`enableLauncherDeeplink`, `launcherDeeplinkProtocolName`,
`launcherAutoStartRegName`, `uninstallRegName`, `feappMD5`,
`supportLanguageArrays`, `defaultLanguage`, `termsOfServiceUrl`,
`privacyUrl`, CrashSight/ShuShu/KuroData telemetry blocks, `games`,
`installPackageSkin`.

Notable values:

- `appId` `50004`, game `G153`, bundle id `A1730`, identity `Aki`.
- 10 locales: `zh-Hans`, `zh-Hant`, `en`, `ja`, `ko`, `fr`, `de`, `es`, `th`, `pt-BR`; default `en` in the shipped file.
- Launcher config URL:
  `https://prod-alicdn-gamestarter.kurogame.com/launcher/app/50004_<appKey>/index.json`
- Backup host: `prod-volcdn-gamestarter.kurogame.net`.
- Game config URL uses
  `.../launcher/game/<appId>_<appKey>/<gameId>/<serverCode>/index.json`
  with `serverCode` from the game entry (here `official`).
- CDNs observed in the game config: `hw-pcdownload-qcloud`,
  `pcdownload-huoshan`, `hw-pcdownload-akamai`, `hw-pcdownload-aws`.
- `feappMD5` pins the H5 bundle; a mismatch fails the WebView check.

Each `games[]` entry carries:

`gameId`, `pkgId`, `resId`, `appKey`, `gameIdentity`, `clearThirdParty`,
`serverCode`, `gameIcon`, `gameDirName`, `gameExeName`, `gameName`,
`enableRoleComponent`, `gameLogPath`, `gameScreenshotPath`, `configUrl`,
`backUpConfigUrl`, `defaultFingerPrints`, `bundleRecommendPriority`,
`defaultBundleName`, `legacyResourceMigration`, `bundles`,
`keyFileCheckList`, `enableGameRestarting`, `gameRestartingLockFilePath`,
`packageStatePath`.

For Wuthering Waves: default bundle `HD`, priority `UHD HD SD`, game dir
`Wuthering Waves Game`, exe `Wuthering Waves.exe`, restart lock
`Client/Saved/KRLauncherGameRestarting.lock`, package state
`Client/Saved/LauncherBridge/PackageState.json`.

The old `2.6.5.0` file is a flat single-game config: `gameId`, `appId`,
`pkgId`, `gameIdentity`, paths, `configUrl`, `launcherConfigUrl`, and so
on at the top level. It has no `games[]`, no `bundleRecommendPriority`,
and no `packageStatePath`.

### Local runtime state

Under `C:\Program Files\Wuthering Waves\kr_game_cache`:

- `RHI_cache.json` — cached RHI command (e.g. `-krqlv=hd`).
- `RHI_setting.json` — user RHI choice.
- `webview_config.json` — persisted WebView zoom.
- `platform_ui_state.bin` — recent games, sidebar games, last surface.
- `migration_v3.marker` — platform migration marker.

The game itself gets `Client/Saved/LauncherBridge/PackageState.json` for
the selected package tier.

### Logs

Logs are written per run and each line is XOR-encoded with a single-byte
key. Observed launcher keys are `9`, `74`, and `75` depending on the
producer; the updater log used `11`. This is obfuscation, not encryption.

## H5 UI

The `3.1.0.1` `krfeapp.dat` is a ZIP protected with password `123456`;
the `2.6.5.0` file is a plain ZIP. `KRWebView` reads the archive into
memory, calls `AddWebResourceRequestedFilter("*", All)`, and serves the
mapped files through `WebResourceRequested`. The entry URL is
`file:///krfeapp.dat`. A `KR_FRONTEND_URL` environment variable overrides
the bundle with an external dev server. The context menu is suppressed,
DevTools is F12-only in test environments, and copy/paste/select-all are
allowed. Zoom is restored from `webview_config.json`.

The bundle is MD5-checked against `KRApp.conf` `feappMD5`; a mismatch
reports `40102 starter_open_fail` with `error_code = -2`.

### New (`3.1.0.1`)

Main chunks:

| Chunk | Size |
|---|---:|
| `index-9cdacc9e.js` | 897,660 B |
| `launcher-shell-7aa8475e.js` | 291,956 B |
| `single-game-app-layout-6df90f92.js` | 92,631 B |
| `transition-state-1f8ac29d.js` | 56,602 B |

Routing: `/` renders `SingleGameAppLayout`; its child `""` renders
`LauncherShell`. The catch-all redirects to `/`, so the launcher is always
in a single-game shell for the current process. Selection of another game
comes from config / `--game`, not from an in-app multi-game grid.

Surfaces and components seen in the chunks:

- Full-bleed background image/video layer with `ready` state.
- Window controls: drag, minimize, settings, close.
- Primary action button with download/continue/play/update/repair states and hover video.
- Downloader panel: step indicator, speed, pause/resume/stop, disk info.
- Repair and pre-download panels with their own progress and completion states.
- `assist-row` for the startup option and secondary links.
- Settings popup (language, startup option, exit behavior, terms/privacy).
- Package-type selection and preempt/queue confirmation dialogs.
- Announcement / external-link handling through the bridge.

H5 maps native values as follows.

`installState`:

| Value | Meaning |
|---|---|
| 0, 1 | not installed |
| 2, 3 | installed |
| 4 | broken / needs repair |
| 5 | installed |

Button state:

| Value | Button |
|---|---|
| 0 | DOWNLOAD |
| 1 | CONTINUE |
| 2 | PLAY |
| 3 | UPDATE |
| 4 | REPAIR |
| 5 | PLAY |

Task enum:

| Value | Phase |
|---|---|
| 0 | CHECKING |
| 1 | DOWNLOADING |
| 2 | EXTRACTING |
| 3 | VERIFYING_MD5 |
| 4 | REDOWNLOADING |
| 5 | MOVING |
| 6 | COMPLETED |
| 7 | REPAIR_FAILED |
| 8 | REPAIR_COMPLETED_NO_MISSING_FILE |
| 9 | VERIFYING_DOWNLOAD_FILE |
| 10 | SUSPENDED_OR_QUEUED |

### Old (`2.6.5.0`)

85 files, one big `index-770ac829.js` (1,204,767 B). Routes:

```js
{ path: "/", name: "launcher", component: s8,
  children: [{ path: "/setting", name: "LauncherSetting", component: W8 }] }
```

So the old shell has a dedicated `/setting` surface. The new build drops
that route and moves settings into a popup. The old key table has 367
entries and still contains Punishing: Gray Raven strings; the new table
has 281 entries and removes the multi-game/PGR copy while adding queue,
package-type, and pre-download strings.

## Bridge

Transport is WebView2 `postMessage`, not host objects:

- H5 → client: `window.kr_webview_client.kr_h5_call_client_async(json)`.
- Client → H5: `window.chrome.webview` message event.

Request envelope:

```json
{ "event_id": "kr_...", "cb_id": 123, "params": { } }
```

Response envelope:

```json
{ "event_id": "kr_...", "cb_id": 123, "code": 0, "msg": "success", "data": { } }
```

Long-running commands keep the `cb_id` and answer later; progress is
reported through the same callback channel.

### Commands

`3.1.0.1` registers 48 commands. Grouped:

| Area | Commands |
|---|---|
| Window | `kr_drag_start`, `kr_minimized_window`, `kr_close_window` |
| Resource | `kr_check_update_status`, `kr_update`, `kr_pause`, `kr_resume`, `kr_stop`, `kr_repair`, `kr_pause_repair`, `kr_resume_repair`, `kr_stop_repair`, `kr_task_preempt_confirm_result`, `kr_check_res_valid`, `kr_pre_download`, `kr_pause_pre_download`, `kr_resume_pre_download`, `kr_stop_pre_download`, `kr_reset_all_flow`, `kr_redirect_game_dir`, `kr_abort_game_process` |
| Settings / log | `kr_get_launcher_settings`, `kr_set_launcher_settings`, `kr_print_log`, `kr_report_data`, `kr_open_external_browser`, `kr_get_launcher_language_code` |
| Self-update / shell | `kr_check_launcher_update`, `kr_launcher_update`, `kr_exit_launcher`, `kr_get_launcher_conf` |
| Paths / disks | `kr_get_game_dir_path`, `kr_set_game_dir_path`, `kr_start_game_process`, `kr_get_disk_info`, `kr_get_launcher_disk_Info`, `kr_select_game_install_dir`, `kr_open_dir`, `kr_check_screenshot_dir` |
| System info | `kr_get_gpu_info`, `kr_get_device_info`, `kr_set_rhi_info` |
| SDK / commands | `kr_get_sdk_user_launcher_cache`, `kr_get_extend_command_list`, `kr_alter_command` |
| Extra | `kr_create_desktop_shortcut`, `kr_uninstall_game`, `kr_set_package_type` |

Added in `3.1.0.1` compared with `2.6.5.0` (none removed):

`kr_create_desktop_shortcut`, `kr_get_device_info`, `kr_get_gpu_info`,
`kr_set_package_type`, `kr_task_preempt_confirm_result`,
`kr_uninstall_game`.

`kr_check_update_status` params: `useLocalState`, `isFirst`, `timeout`,
`gameId`, `bundleName`.

`kr_check_launcher_update` params: `maxRequestTimes`,
`singleRequestTimeout`, `currentScene`.

### Events (client → H5)

| Event | Payload |
|---|---|
| `kr_navigate_to_game` | `{game}` plus `gameId`/`bundleName` when `KRPlatformUiState.RecentGames` has them |
| `kr_use_message` | `{type:1, content:"networkRequestTimeout", gameId, bundleName}` |
| `kr_task_preempt_confirm` | `{currentTask:{gameId,bundleName,taskType}, newTask:{gameId,bundleName,taskType}}` |
| `kr_notify_exit_launcher` | none |
| `kr_window_state` | `{state:1}` minimized, `{state:0}` normal |

`2.6.5.0` has only `kr_use_message`, `kr_notify_exit_launcher`, and
`kr_window_state`; navigation and task preemption are new.

## Resource model

The game server config exposes `cdnList`, `bundles`, `resourcePacks`,
`config`, `resourcesGray`, and `predownload`. The old config had
`default`, `resourcesGray`, `predownload`, `RHIOptionSwitch`,
`RHIOptionList`, and `command` instead; bundles and resource packs are new.

A game installation is a bundle plus a set of resource packs. Per-bundle
records track version, installed state (`STATE_REPAIRING`,
`STATE_DOWNLOAD_COMPLETE`, ...), pack versions, and paths. Local state is
used when the server is unreachable.

### Native states

`KRResState` (UI resolution):

| Value | Meaning |
|---|---|
| 0 | DOWNLOAD |
| 1 | CONTINUE_DOWNLOAD |
| 2 | ENTER_GAME |
| 3 | UPDATE |
| 4 | REPAIR |
| 5 | ONLY_ENTER_GAME |

`KRUpdateState`:

| Value | Phase |
|---|---|
| 0 | CHECK |
| 1 | DOWNLOADING |
| 9 | CHECK_DOWNLOADED_FILE |
| 2 | APPLY |
| 3 | CHECK_MD5 |
| 4 | RE_DOWNLOAD |
| 5 | MOVE |
| 6 | COMPLETE |
| 7 | FAIL |
| 10 | PENDING (queue; new in 3.1) |

`KRRepairState` adds `8` = `COMPLETE_CHECK_ALL_VALID`.

### Update check

`KRCheckUpdateFlow.CheckUpdateStateImpl` decides the H5 button state from
local bundle/pack records and the installed config:

- Not installed: download (`0`) or continue (`1`) if a partial download is resumable.
- Installed bundle record missing but all packs present: try to rebuild the
  record; success gives enter-game (`2`, or `5` when a pack's local version is
  ahead of the server), failure gives repair (`4`).
- Missing pack version records, no installed config with a game exe present,
  or a bundle left in `STATE_REPAIRING`: repair (`4`).
- Installed with newer packs: update (`3`), or continue (`1`) when a normal
  download is resumable.
- Installed and consistent: enter game (`2`) or only-enter-game (`5`).

A final guard turns `2`/`5` into `4` when the game executable is missing.

`ParseCheckUpdateResult` sends:

`success`, `state`, `bundleName`, `enablePreDownload`,
`preDownloadComplete`, `showPreDownloadRedDot`, `isFirstPreDownload`,
`downloadSize`, `unCompressSize`, `originSize`, `preDownloadSize`,
`preDownloadUnCompressSize`, `preDownloadOriginSize`, `newVersion`,
`usingVersion`, `preDownloadVersion`, `packageTypeInfo`, `packageSizes`,
`predownloadPackageSizes`, `functionCode`, `errorCode`, `errorMessage`,
`rhiConfigInfos` (JSON string).

### Update flow

`KRUpdateFlow.Exec` → `OnPrepareCompleted` → download → download MD5
check (`9`) → apply (`2`, chooses group/patch/zip/nop) → apply integrity
MD5 (`3`) → move (`5`) → delete redundant files → save installed config →
complete (`6`).

Failures at prepare, download, apply, or move call back with the failing
state, an error code, and an error type. A network download error is
reported as `ERROR_TYPE_NETWORK`; a missing/unreadable index is reported
as `ERROR_TYPE_GET_INDEX_FILE_ERROR`.

### Repair flow

`KRRepairFlow.Exec` writes `STATE_REPAIRING` to the installed config, then:

download origin index → check every file → if all valid, complete with
state `8` → delete wrong files → download only the wrong files → download
MD5 check (`9`) → move (`5`) → post-move directory check → complete (`6`).

Repair shares the download state machine with update; the difference is
that it only fetches the files that failed the check.

### Pre-download flow

`KRPredownloadFlow.Exec` → prepare → download → download MD5 check (`9`) →
mark the bundle `STATE_DOWNLOAD_COMPLETE`. It deliberately does **not**
apply or move; the payload stays staged until the user updates.

### Queue and recovery

`3.1.0.1` introduces `KRResUpdateModuleManager` and the `PENDING` state:
a second task (another bundle, repair, or pre-download) is queued instead
of replacing the running one. Before switching, the client sends
`kr_task_preempt_confirm` and waits for
`kr_task_preempt_confirm_result`. The old build had a single
`KRResUpdateModule` and pause/resume families without a queue.

The update flow saves moving/download state (`launcher_download_config`)
and records recovered pack names, recovered bundle cache directories, and
"all moving packs recovered". A start after a crash can finish or roll
back an interrupted move instead of re-downloading.

`Pause`, `Stop`, and `Resume` exist for update, repair, and pre-download
in both builds. `kr_reset_all_flow` clears the accumulated state.

## Package type

Package type is a per-game install tier (`max` / `min`), not the same as
the HD/quality bundle.

- `KRPackageStateHelper` reads the game's `packageState` tiers from
  `packageStatePath` (`Client/Saved/LauncherBridge/PackageState.json`).
- `KRPackageTypePreference` persists the choice per `resId#bundle`.
- H5 maps `max` → `full`, `min` → `lite`.
- `KRPackageTypeInfo` tells H5 whether a choice is required:
  `needSelectPackageType`, `needSelectPredownloadPackageType`,
  `isFirstSelectPackageType`, `lastSelectPackageType`.
- The choice becomes `-krpkg=<type>` on the game command line and also
  drives `ResolveRequiredTags()` when resolving pack contents.
- The launcher syncs the choice to the game before launch; if the game is
  not package-type-aware or the state file is absent, it skips the flag.

`kr_set_package_type` is new in 3.1. The old build has no package type,
no `packageStatePath`, and no `-krpkg` argument.

## Game launch

`KRResUpdateModule.StartGameProcess` builds the argument list in this
order:

1. RHI command from the cached/user RHI config (`-krqlv=uhd|hd|sd`, or
   `-dx11` when applicable).
2. Bundle launch args (`KRBundleLaunchArgsResolver`).
3. `-krpkg=<type>` when the game is package-type-aware.
4. Forwarded launcher args (`KRLauncherArgUtils.GetLauncherArgs` with
   inner args excluded).

The working directory is the game directory. When game restarting is
enabled, the restart lock path `Client/Saved/KRLauncherGameRestarting.lock`
is passed to `KRGameProcess` together with the argument list.
`kr_abort_game_process` force-quits a running game; normal exit goes
through the process-status callback. After launch the launcher can hide
to the tray depending on the "hide after game start" setting, and can
exit after the game starts when `exitAfterGameStarted` is set.

## Self-update

`KRSelfUpdater.CheckUpdate` fetches the server config (primary + backup
hosts, retry count and per-request timeout supplied by H5). If
`GrayConfig.Switch` is on and a gray URL is set, it fetches the gray
config and uses it when its launcher resource version is not older than
the primary one.
`CrashInitSwitch` controls CrashSight initialization.

`CheckUpdate` compares the server's launcher resource version with the
local version and stores the newer resource. `ExecUpdate` then starts
`launcher_updater.exe` with:

- `--lang <code>`.
- `--data <base64 JSON>` containing `cdnList`, the launcher
  `resource{path, md5, size, version, fileCheckListMd5}`, and
  `unzipPath`.
- `--updateFrom <current version>`.
- `--skin <skin name>`.
- Optional `--logDir`, `--font`, `--crashSight`, `--trackReport`, and
  `--experiment`; the font, CrashSight, tracking, and experiment values
  are Base64 JSON blobs.

The updater walks `PRECHECK → DOWNLOAD → DECOMPRESS → VERIFICATION →
REPLACE → FINISHED`. On success it:

1. updates the desktop shortcut icon, then
2. starts the jumper assembly from the new `unzipPath` with `--updateFrom`.

The jumper name comes from the `JumperAssemblyName` assembly metadata,
which is `launcher` in this build. The launcher package itself is
`launcher.zip` (465,259,014 B, MD5 `2af24546fb82585b14dfad8913e09507`);
the separately bundled WebView2 runtime is 249,517,572 B.

Exit code `10020` is reserved for the WebView2 component-update path.

## Old vs new (`2.6.5.0` → `3.1.0.1`)

| Area | `2.6.5.0` | `3.1.0.1` |
|---|---|---|
| Config shape | Flat single-game JSON | `games[]` array + `launcherName` + `installPackageSkin` |
| Bundles / packs | Not modeled | Bundles + resource packs, per-bundle version records |
| Install migration | `UpdateSingleLauncherInstallPathIfNeeded` | `KRPlatformMigration.Execute` |
| Shortcut icons | No startup `SyncAllIcons` step | `KRShortcutIconStore.SyncAllIcons` at startup |
| Single instance | `RestoreWindow` pipe only | `RestoreWindow` + `NavigateToGame:<identity>` |
| Bridge commands | 42 | 48 (6 added, 0 removed) |
| Client events | 3 | 5 (+ `kr_navigate_to_game`, `kr_task_preempt_confirm`) |
| Task model | One update module, pause/resume families | `KRResUpdateModuleManager`, `PENDING` state, preempt confirmation |
| Package type | None | `max`/`min` tiers, `-krpkg`, full/lite in H5 |
| H5 | One 1.2 MB chunk, `/` + `/setting` | 4 main chunks, single-game layout, settings popup |
| i18n | 367 EN keys, PGR strings present | 281 EN keys, queue/package/predownload strings |
| Jumper | No pipe template, no version constant | Versioned pipe template, `Assets\KRApp.conf` in strings |
| Game config URL | Single `configUrl` in the flat file | Per-game `configUrl` with `serverCode` (`official`) |
| WebView2 | 133.0.3065.59 | 133.0.3065.59 |

Unchanged or near-unchanged:

- .NET 8 + WPF + WebView2 host model.
- `KRResState` / `KRUpdateState` values (except new `PENDING = 10`).
- Preparation → download → MD5 → apply → MD5 → move → save → complete order.
- Self-update stages and the jumper relaunch with `--updateFrom`.
- Mutex-based single instance and the tray behavior.

## Open questions / limits

- The jumper's native code was not decompiled; its versioned pipe template
  is visible only as a string, and its exact handoff payload is unknown.
- Updater internals beyond stage callbacks and the argument shape were not
  reconstructed.
- H5 visual layout, spacing, and exact copy were not reviewed pixel by
  pixel; the component and key inventory above is structural.
- Installer size, install time, and true cold-start were not measured.
- Live CDN responses, gray-channel behavior, and error-code coverage
  depend on the server; only the client-side logic was read.
