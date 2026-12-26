import type { Settings, TranslateResult } from "../lib/types.ts";
import {
  charLimitDecision,
  DEFAULTS,
  escapeHtml,
  isRtlLang,
  languageName,
  languageOptionsHtml,
  normalizeTextPreserve,
  sanitizeSettings,
  toStorage
} from "../lib/shared.ts";
import { applyDomI18n, t } from "../lib/i18n.ts";
import { watch } from "../lib/theme.ts";

const sourceText = must(document.getElementById("sourceText") as HTMLTextAreaElement | null);
const sourceLang = must(document.getElementById("sourceLang") as HTMLSelectElement | null);
const targetLang = must(document.getElementById("targetLang") as HTMLSelectElement | null);
const result = must(document.getElementById("result"));
const errorBox = must(document.getElementById("error"));
const charCount = document.getElementById("charCount");

let settings: Settings = { ...DEFAULTS };
let translating = false;
let speaking = false;
let confirmedTruncate = false;
let lastResult: TranslateResult | null = null;

void (async () => {
  const [stored, local] = await Promise.all([
    chrome.storage.sync.get(toStorage(DEFAULTS)),
    chrome.storage.local.get(["recentLangs"]).catch(() => ({}))
  ]);
  settings = sanitizeSettings({ ...DEFAULTS, ...(stored as object) });
  const recent = Array.isArray((local as { recentLangs?: unknown }).recentLangs)
    ? ((local as { recentLangs: string[] }).recentLangs)
    : [];
  applyDomI18n(document, settings);
  document.documentElement.lang = settings.uiLocale === "en" ? "en" : "zh-Hant";
  document.title = t("extName", settings);
  sourceLang.innerHTML = languageOptionsHtml(true, settings.uiLocale, recent, t("recentLangs", settings), t("allLangs", settings));
  targetLang.innerHTML = languageOptionsHtml(false, settings.uiLocale, recent, t("recentLangs", settings), t("allLangs", settings));
  sourceLang.value = settings.sourceLang;
  targetLang.value = settings.targetLang;
  updateCharCount();
})();
watch();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  for (const [key, value] of Object.entries(changes)) {
    if (value.newValue !== undefined) {
      (settings as unknown as Record<string, unknown>)[key] = value.newValue;
    }
  }
  settings = sanitizeSettings(settings);
  updateCharCount();
});

document.getElementById("options")?.addEventListener("click", (event) => {
  // Open settings in a full tab; a plain link would load the options page
  // inside this small popup frame.
  event.preventDefault();
  void chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" }).finally(() => window.close());
});

document.getElementById("translate")?.addEventListener("click", () => {
  void translate();
});
document.getElementById("swap")?.addEventListener("click", () => {
  if (sourceLang.value === "auto") return;
  const currentSource = sourceLang.value;
  sourceLang.value = targetLang.value;
  targetLang.value = currentSource;
  void persistLanguages();
  if (lastResult && sourceText.value.trim()) void translate(true);
});
sourceLang.addEventListener("change", () => void persistLanguages());
targetLang.addEventListener("change", () => void persistLanguages());
sourceText.addEventListener("input", () => {
  confirmedTruncate = false;
  updateCharCount();
});
sourceText.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void translate();
});

async function persistLanguages(): Promise<void> {
  settings.sourceLang = sourceLang.value;
  settings.targetLang = targetLang.value;
  await chrome.storage.sync.set({
    sourceLang: sourceLang.value,
    targetLang: targetLang.value
  });
}

function updateCharCount(): void {
  if (!charCount) return;
  const decision = charLimitDecision(normalizeTextPreserve(sourceText.value), settings.maxChars);
  charCount.textContent = `${decision.count} / ${decision.limit}`;
  charCount.classList.toggle("over", decision.over);
}

async function translate(skipGate = false): Promise<void> {
  if (translating) return;
  const text = normalizeTextPreserve(sourceText.value);
  errorBox.hidden = true;
  if (!text) {
    showError(t("popupNeedText", settings));
    return;
  }
  const decision = charLimitDecision(text, settings.maxChars);
  if (decision.over && !confirmedTruncate && !skipGate) {
    confirmedTruncate = true;
    showError(
      t("popupTooLong", settings, { COUNT: decision.count, MAX: decision.limit })
    );
    return;
  }
  result.hidden = true;
  const button = document.getElementById("translate") as HTMLButtonElement | null;
  translating = true;
  if (button) button.disabled = true;
  try {
    const response = await withTimeout(
      chrome.runtime.sendMessage({
        type: "TRANSLATE",
        text: decision.limited,
        sourceLang: sourceLang.value,
        targetLang: targetLang.value
      }),
      30_000,
      t("errorTimeout", settings)
    );
    if (!response?.ok) throw new Error(response?.error || t("popupFailed", settings));
    const data = response.result as TranslateResult;
    lastResult = data;
    result.hidden = false;
    const speakButton = settings.enableTts
      ? `<button class="speak-btn" type="button">${escapeHtml(t("popupSpeak", settings))}</button>`
      : "";
    result.innerHTML = `
      ${data.warning ? `<div class="warning">${escapeHtml(data.warning)}</div>` : ""}
      <div class="translated" dir="${isRtlLang(data.targetLang) ? "rtl" : "ltr"}">${escapeHtml(data.translated)}</div>
      <div class="meta">${escapeHtml(languageName(data.sourceLang, settings.uiLocale))} → ${escapeHtml(languageName(data.targetLang, settings.uiLocale))}</div>
      <div class="result-actions">
        <button class="copy-btn" type="button">${escapeHtml(t("popupCopy", settings))}</button>
        ${speakButton}
      </div>
    `;
    result.querySelector(".copy-btn")?.addEventListener("click", (event) => {
      void copyText(data.translated, event.currentTarget as HTMLButtonElement);
    });
    result.querySelector(".speak-btn")?.addEventListener("click", (event) => {
      void speak(data, event.currentTarget as HTMLButtonElement);
    });
    await persistLanguages();
  } catch (error) {
    showError(error instanceof Error ? error.message : t("popupFailed", settings));
  } finally {
    translating = false;
    if (button) button.disabled = false;
  }
}

async function copyText(text: string, button: HTMLButtonElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  const original = button.textContent;
  button.textContent = t("bubbleCopied", settings);
  window.setTimeout(() => {
    button.textContent = original;
  }, 1400);
}

async function speak(data: TranslateResult, button: HTMLButtonElement): Promise<void> {
  if (speaking) {
    speaking = false;
    await chrome.runtime.sendMessage({ type: "STOP_SPEAK" }).catch(() => undefined);
    return;
  }
  speaking = true;
  button.classList.add("speaking");
  try {
    const response = await chrome.runtime.sendMessage({
      type: "SPEAK",
      text: data.translated,
      lang: data.targetLang
    });
    if (response && response.ok === false) {
      throw new Error(response.error || t("errorSpeak", settings));
    }
  } catch (error) {
    showError(error instanceof Error ? error.message : t("errorSpeak", settings));
  } finally {
    speaking = false;
    button.classList.remove("speaking");
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function showError(message: string): void {
  errorBox.hidden = false;
  errorBox.textContent = message;
}

function must<T>(value: T | null): T {
  if (!value) throw new Error("Missing popup element");
  return value;
}
