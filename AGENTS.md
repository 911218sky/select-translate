# AGENTS.md — select-translate

Guidance for humans and coding agents working on this repo.

## What this is

Chrome MV3 extension: select text → compact Google Translate–style bubble (dictionary rows, TTS, language menus). Optional OpenAI / Claude / Gemini-compatible LLM. UI: English + Traditional Chinese.

Unofficial Google Translate HTTP API primary; MyMemory fallback; LLM optional via options.

## Prerequisites

- **Node.js ≥ 22** (`package.json` `engines`). Tests use `node --experimental-strip-types` and fail on Node 20.
- `npm install`
- `python3` required for `npm run pack` (zip via `shutil.make_archive`)

## Commands

| Command | Purpose |
|---------|---------|
| `npm test` | Unit tests (`tests/*.test.ts`) |
| `npm run typecheck` | `tsc --noEmit` on `src/` only |
| `npm run build` | Bundle each `src/*/index.ts` → `src/*/index.js` (gitignored) |
| `npm run icons` | PNG icons from `icons/icon.svg` |
| `npm run pack` | Bundle + copy to `dist/extension` + zip |
| `npm run check` | Version sync, manifest refs, i18n parity, zip contents |

Load **`dist/extension`** for release-like testing, or repo root after `npm run build` for local reload. After TS edits: rebuild, reload extension, refresh the page.

## Layout

```
manifest.json          # MV3; points at src/*/index.js (and HTML under src/)
src/
  background/          # SW: translate, TTS, menus, inject, offscreen
  content/             # Selection bubble (closed shadow DOM)
  popup/ options/ offscreen/
  lib/                 # shared, llm, theme, i18n, i18n-content, types
  styles/ui.css        # popup/options (not content bubble CSS)
_locales/              # chrome.i18n for store name/description
scripts/build.mjs      # esbuild + pack
tests/shared.test.ts   # mostly pure helpers in shared/llm/i18n
.agents-teams/         # LOCAL ONLY (gitignored) — agent team scratchpads
```

Keep the entry-per-context shape. Prefer small splits inside `lib/` over new deep trees.

## Source of truth

- Edit **`.ts`**, never the generated `src/**/*.js` (gitignored build output).
- Keep `package.json` `version` and `manifest.json` `version` in sync (release workflow checks tags; PRs do not yet).
- Content bubble strings: `src/lib/i18n-content.ts`. Popup/options/background: `src/lib/i18n.ts`. Overlapping keys must stay identical.
- Content styles live as a string in `src/content/index.ts` (closed shadow). Popup/options use `src/styles/ui.css`.

## Messaging & runtime notes

- Translate / speak go through the background service worker; content/popup send messages.
- One global in-flight translate abort (`activeTranslate`) and one TTS audio slot (`pendingTtsAudio`) — concurrent tabs/popup can race (see known issues).
- Content scripts: `all_frames: true` — bubble runs per-frame, positioned in that frame's viewport.
- Host permissions cover Google / MyMemory / major LLM hosts; custom LLM base URLs need optional host permission grants.

## Testing expectations

- Prefer extracting pure functions and testing them (pattern in `tests/shared.test.ts`).
- `typecheck` does **not** include `tests/` — keep test imports valid manually or extend tsconfig when adding tests.
- Do not assume Node 20 works for `npm test`.

## Agent team scratchpads

Parallel agent discussion and review logs belong in **`.agents-teams/`** (gitignored). Append-only shared markdown (e.g. `REVIEW_LOG.md`) so interrupted subagents leave recoverable progress. Never commit that folder.

## Known issues / tech debt (remaining)

Fixed in 1.7.0: zh-CN↔zh-TW pre-hide, paragraph whitespace collapse,
character-limit gate (oversized selections are never sent automatically),
LLM/MyMemory source-language detection + LLM→Google fallback, settings
sanitization, popup timeout/swap persistence, TTS chunking + stop toggle,
RTL rendering, definitions/examples/phonetic wiring, floating-button mode,
LRU cache, history/favorites, per-site disable, Google retry/backoff,
Chrome built-in Translator engine, dual-engine compare, Alt+I input
translation, LLM provider presets (incl. OpenAI Responses), 100+ languages.

Still open (non-blocking):

1. Build still writes bundles into `src/` — prefer `dist/`-only long-term.
2. `shared.ts` / `content/index.ts` size — split lightly when next touching those areas.
3. Tests cover pure helpers; background/content HTTP and Chrome UI flows are
   not covered by automated tests (manual Chrome check needed).
4. Chrome built-in translation only runs when the model is already
   downloaded (`availability() === "available"`); downloadable models fall
   back to Google instead of prompting a download.
5. Release notes in `.github/release-notes.md` are written per release;
   update them before tagging.

## Change preferences

- Match existing style: plain TypeScript, no framework, esbuild IIFE bundles.
- Small, focused diffs; avoid drive-by refactors unless asked.
- Do not commit secrets, `node_modules`, `dist/`, or `.agents-teams/`.
- Do not force-add `src/**/*.js`.
- User-facing copy: keep EN + zh-TW in sync across both i18n modules when keys overlap.
