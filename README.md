<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Select Translate icon">

# Select Translate

Select text on any page, read the translation in a small bubble. That's it.

[![CI](https://github.com/911218sky/select-translate/actions/workflows/ci.yml/badge.svg)](https://github.com/911218sky/select-translate/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/911218sky/select-translate)](https://github.com/911218sky/select-translate/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) · [繁體中文](README.zh-TW.md)

</div>

I wanted the Google Translate bubble without the rest of Google Translate.
Select a word or a paragraph and the translation shows up next to it, with
dictionary rows for single words and a speaker button if you want to hear it.
No account, no sign-up.

## Features

**Reading**

- Translates as soon as you select text — or shows a small floating button
  first, if you'd rather click. Double-clicking a word works too.
- Single words get dictionary rows, phonetics, definitions, examples, and
  other common translations when Google has them.
- 100+ languages, with the ones you used recently pinned to the top.
- Paragraph line breaks survive the round trip, and right-to-left languages
  render right-to-left.
- Works inside iframes. Right-click or `Alt+T` also works.
- If you select a huge chunk of text (say, half an article), it does **not**
  send all of it. The bubble tells you how many characters you picked and
  offers to translate just the first part, up to your character limit.

**Writing**

- `Alt+I` in a text field translates what you typed and can replace it in
  place. Handy for writing in a language you're still learning.
- The toolbar popup translates pasted text, with a character count.

**Keeping things**

- Copy button on every translation.
- Star a translation to keep it in favorites. History is recorded locally so
  you can find that word again; both can be searched and exported (JSON/CSV)
  from the options page, and history can be turned off.
- Disable auto-translate on specific sites (your bank, your email, wherever
  selections shouldn't leave the page).

**Engines**

- Google Translate by default.
- Chrome's built-in offline translation (Chrome 138+), when the language pair
  is available on your device.
- Your own LLM: presets for OpenAI (Chat Completions and Responses API),
  Claude, Gemini, DeepSeek, OpenRouter, local Ollama, or any
  OpenAI-compatible endpoint. If the LLM call fails, it falls back to Google
  and tells you. There's also a compare button that shows a second engine's
  answer under the first.

**Speech**

- Speaker buttons for the original and the translation. Long text is read in
  full, chunk by chunk, and clicking again stops it.

**Appearance**

- Light, dark, system, or follow your Chrome theme. Pick an accent color.
- Interface in English or Traditional Chinese.

## Install

1. Grab `select-translate-*.zip` from the
   [latest release](https://github.com/911218sky/select-translate/releases/latest).
2. Unzip it somewhere it can stay.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.

To upgrade, unzip the new version over the old folder and reload the
extension. Settings, history, and favorites are kept.

## Usage

Select text. Read. That's most of it.

- Change languages right in the bubble; the choice sticks.
- `Alt+T` translates the current selection, `Alt+I` translates the text
  field you're in. Both shortcuts can be changed at
  `chrome://extensions/shortcuts`.
- If the text is already in your target language, the bubble stays out of
  the way. Simplified ↔ Traditional Chinese still translates, as it should.

## Configuration

Everything lives in the options page (right-click the toolbar icon →
**Options**, or the link in the bubble).

- **Trigger**: translate immediately, or show a floating button first.
- **Character limit** (default 2,000, max 5,000): selections longer than
  this are never sent automatically. You get asked first.
- **Engine**: Google, Chrome built-in, or an LLM. For an LLM, pick a preset,
  paste your API key, and optionally fetch the model list from the endpoint.
  Keys are stored on this computer only and are not synced. Plain `http://`
  endpoints are refused except for localhost (that's how Ollama works).
- **History**: on by default, stored locally, capped at 200 entries. Turn it
  off if you don't want it.
- **Disabled sites**: one domain per line. Manual translation (right-click /
  `Alt+T`) still works there.

## Privacy, honestly

When you select text, that text is sent to whichever engine you picked:
Google's translation endpoint, your LLM provider, or nowhere if you use
Chrome's built-in offline engine. There is no server of mine in between and
no analytics. History and favorites never leave your machine. The API key
stays in local extension storage.

One caveat worth knowing: the Google endpoint used here is the public,
unofficial one. It can rate-limit or change without notice. If it fails,
the extension retries, then falls back to MyMemory, and says which one
answered.

## Development

Requires Node.js 22+.

```bash
git clone https://github.com/911218sky/select-translate.git
cd select-translate
npm ci
npm test          # unit tests
npm run typecheck # TypeScript, src + tests
npm run build     # bundle into src/*/index.js
npm run pack      # release zip in dist/
npm run check     # version sync, manifest, i18n parity, zip contents
npm run icons     # regenerate PNG icons from icons/icon.svg
```

Load `dist/extension` (after `npm run pack`) or the repo root (after
`npm run build`) in `chrome://extensions`. After changing code, rebuild,
reload the extension, and refresh the page.

Plain TypeScript, no framework, esbuild bundles each entry point
(background, content, popup, options, offscreen) into a single file Chrome
can load. `AGENTS.md` has the layout and the rules that keep it tidy.

Pushing a `v*` tag runs the release workflow: tests, typecheck, pack,
checksum, and a GitHub Release with the zip attached.

## Contributing

Issues and pull requests are welcome. Small, focused changes are easiest to
review. If you add UI text, add it in both English and Traditional Chinese;
CI checks that the two stay in sync.

## License

[MIT](LICENSE)
