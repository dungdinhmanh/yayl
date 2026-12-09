# YAYL UI Lab

Static HTML/CSS/JS prototypes for the YAYL launcher. **No build step. No server.** Open `index.html` directly in Edge or Chrome.

## Quick start

1. Copy the official key art into the lab (optional but recommended for realistic review):

   ```powershell
   bun run design:art
   ```

   The copies are gitignored. Without them, pages fall back to a game-colored gradient.

2. Open `index.html`.

   For automated preview or screenshots, an optional local server is available:

   ```powershell
   bun run design:serve
   # http://127.0.0.1:4173/
   ```

3. Use the floating **UI LAB** button (bottom-right) to switch game, state, language, and motion.

## Screens

| File | Purpose |
|---|---|
| `index.html` | Gallery and review checklist |
| `home-sidebar.html` | Home, variant A (icon rail + news) |
| `home-topbar.html` | Home, variant B (top avatars + news) |
| `settings.html` | Settings (General, Game, Network, About) |
| `ui-kit.html` | Buttons, forms, status, progress, modal |
| `download-animations.html` | Five download-avatar animation options to review |
| `bubble-progress.html` | Chosen download effect (rising bubbles), standalone component demo |
| `effects-gallery.html` | 41 progress effects with library tags, weight, sticky scrubber and a simulate-download control |
| `slint-material.html` | Native Slint branch: Material Design 3 surfaces, states, vi/en and reduced motion |

## Query parameters

| Parameter | Values | Notes |
|---|---|---|
| `game` | `arknights`, `stella` | Active game profile |
| `server` | `arknights`, `arknights-jp`, `arknights-kr`, `stella`, `stella-jp`, `stella-kr` | Active regional profile |
| `state` | `ready`, `update`, `install`, `downloading`, `paused`, `verifying`, `running`, `error`, `offline`, `complete` | Home; download supports a subset |
| `lang` | `vi`, `en` | Vietnamese is the default |
| `ui` | `0`, `1` | `0` hides the lab toolbar |
| `tab` | `general`, `game`, `network`, `about` | `settings.html` only |

Examples:

```text
home-sidebar.html?state=install&lang=vi
home-sidebar.html?state=downloading&game=stella
home-sidebar.html?server=stella-jp
settings.html?tab=network
```

## Review checklist

- All strings fit in Vietnamese and English.
- Long install paths truncate in the middle without hiding the drive.
- 1356×734 and 1470×932 both look intentional.
- 150% zoom does not clip the primary action.
- Keyboard focus is visible on every control.
- Disabled and enabled states are clearly different.
- Offline/error states still allow navigation.
- Destructive actions require confirmation.
- The primary action is obvious in every state.

## Rules

- Classic `<script>` only. No ES modules.
- No `fetch()` of local JSON; use the data in `assets/js/mock-data.js`.
- No external fonts, icon CDNs, or analytics.
- `assets/css/tokens.css` is the source of truth for design tokens.
- Keep `design/assets/css/` and `apps/desktop/src/styles/` in sync. `src/styles/tokens.css` mirrors the lab tokens; the app's shared CSS is split into per-component files under `src/styles/` and imported in the original cascade order by `src/styles/app.css`. When a shared style changes, update both `assets/css/app.css` here and the matching `src/styles/` file so the lab and the React app stay identical; never duplicate token values in a component file.
- `assets/css/components/` contains standalone, scalable components. The download badge lives there and is scaled with `--dl-badge-size`; the chosen download effect is `bubble-progress.css` + `assets/js/bubble-progress.js` (`YAYL_BUBBLES.create(host)`).
- `assets/vendor/` holds locally vendored libraries. No CDN at runtime.
- The update-button animation proposals use anime.js (MIT) with a CSS fallback.
- Official art is local-only and gitignored. Never commit it.

When a layout is approved here, it gets ported to the React app with the same tokens.
