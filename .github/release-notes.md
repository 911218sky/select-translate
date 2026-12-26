## What's new in 1.7.0

- Selecting a huge chunk of text no longer sends it all for translation. If a
  selection is over your character limit, the bubble asks first and can
  translate just the first part.
- Simplified ↔ Traditional Chinese selections translate properly now (they
  used to be hidden by mistake).
- Copy button, favorites, local history with search and export, a real
  floating-button mode, double-click word lookup, and per-site disable.
- Single words can show phonetics, definitions, examples, and other
  translations. Paragraph line breaks are kept. Long text is read aloud in
  full instead of stopping partway.
- More languages (100+), with recently used ones pinned to the top.
- New engines: Chrome's built-in offline translation, plus LLM presets for
  OpenAI (Chat Completions and Responses), Claude, Gemini, DeepSeek,
  OpenRouter, and local Ollama. If the LLM fails, it falls back to Google and
  says so. You can also compare two engines side by side from the bubble.
- Alt+I translates the text field you're typing in and can replace it.

## Install / upgrade

1. Download `select-translate-1.7.0.zip` below and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.

Upgrading from an older version: unzip over the old folder (or load the new
folder the same way). Your settings, history, and favorites are kept.
