import type { ExtensionMessage, HistoryEntry, MessageResponse, Secrets, Settings, TranslateResult } from "../lib/types.ts";
import {
  charLimitDecision,
  chunkTextForTts,
  DEFAULTS,
  detectLanguage,
  googleTtsUrl,
  isSameLanguageTranslationError,
  LruCache,
  normalizeLang,
  normalizeTextPreserve,
  parseGoogleResult,
  providerLang,
  sanitizeSettings,
  toStorage,
  truncateCodePoints,
  ttsLang
} from "../lib/shared.ts";
import { listLlmModels, llmOrigin, resolveLlmConfig, testLlmConnection, translateWithLlm } from "../lib/llm.ts";
import { t } from "../lib/i18n.ts";

const MENU_ID = "select-translate-selection";
const OFFSCREEN_PATH = "src/offscreen/index.html";
const HISTORY_MAX = 200;
const FAVORITES_MAX = 500;
const FETCH_TIMEOUT_MS = 20_000;
const BACKUP_TIMEOUT_MS = 8_000;
const OFFSCREEN_READY_ATTEMPTS = 5;
const OFFSCREEN_IDLE_MS = 5 * 60_000;

let creatingOffscreen: Promise<void> | null = null;
let menuQueue: Promise<void> = Promise.resolve();
let closeOffscreenTimer = 0;
let cachedSettings: Settings | null = null;
let settingsLoad: Promise<Settings> | null = null;
/** In-flight translates keyed by client (tab:frame or ext). Only same-client requests abort each other. */
const activeTranslates = new Map<string, { requestKey: string; controller: AbortController }>();
let ttsAudioSeq = 0;
/** In-memory TTS payloads for offscreen fetch — keyed by audioId to avoid SPEAK races. */
const pendingTtsAudio = new Map<string, string>();
const translateCache = new LruCache<TranslateResult>(200);
let speakGeneration = 0;

async function readSettings(): Promise<Settings> {
  if (cachedSettings) return cachedSettings;
  if (!settingsLoad) {
    settingsLoad = chrome.storage.sync
      .get(toStorage(DEFAULTS))
      .then((stored) => {
        cachedSettings = sanitizeSettings({ ...DEFAULTS, ...(stored as object) });
        return cachedSettings;
      })
      .finally(() => {
        settingsLoad = null;
      });
  }
  return settingsLoad;
}

function invalidateSettingsCache(): void {
  cachedSettings = null;
}

async function readSecrets(): Promise<Secrets> {
  const stored = (await chrome.storage.local.get(["llmApiKey"])) as { llmApiKey?: string };
  return { llmApiKey: String(stored.llmApiKey || "") };
}

/** Options / popup pages only — not content scripts on arbitrary sites. */
function isTrustedExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  const url = sender.url || "";
  return url.startsWith(chrome.runtime.getURL("/"));
}

function isOffscreenSender(sender: chrome.runtime.MessageSender): boolean {
  const url = sender.url || "";
  return url.startsWith(chrome.runtime.getURL(OFFSCREEN_PATH));
}

function queueContextMenu(): void {
  menuQueue = menuQueue.then(createContextMenu, createContextMenu);
}

chrome.runtime.onInstalled.addListener((details) => {
  void (async () => {
    invalidateSettingsCache();
    const current = await readSettings();
    const next: Settings = sanitizeSettings({ ...DEFAULTS, ...current });
    if (details.reason === "install" || details.previousVersion === "1.0.0") {
      next.trigger = "auto";
    }
    await chrome.storage.sync.set(toStorage(next));
    cachedSettings = next;
    queueContextMenu();
  })();
});

chrome.runtime.onStartup.addListener(() => {
  queueContextMenu();
});

queueContextMenu();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync") {
    invalidateSettingsCache();
    if (changes.uiLocale) queueContextMenu();
  }
});

/** Notify contexts without chrome.theme.onChanged (e.g. content scripts) to re-apply Chrome theme. */
function stampChromeTheme(): void {
  void chrome.storage.local.set({ chromeThemeStamp: Date.now() });
}

if ("theme" in chrome && chrome.theme?.onChanged) {
  chrome.theme.onChanged.addListener(() => {
    stampChromeTheme();
  });
}
const MENU_INPUT_ID = "select-translate-input";

async function createContextMenu(): Promise<void> {
  const settings = await readSettings();
  await chrome.contextMenus.removeAll();
  const create = (props: chrome.contextMenus.CreateProperties) =>
    new Promise<void>((resolve) => {
      chrome.contextMenus.create(props, () => {
        void chrome.runtime.lastError;
        resolve();
      });
    });
  await create({ id: MENU_ID, title: t("contextMenu", settings), contexts: ["selection"] });
  await create({
    id: MENU_INPUT_ID,
    title: t("contextMenuInput", settings),
    contexts: ["editable"]
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_INPUT_ID && tab?.id) {
    void sendToTab(
      tab.id,
      { type: "TRANSLATE_INPUT" },
      typeof info.frameId === "number" ? info.frameId : undefined
    ).catch(() => {});
    return;
  }
  if (info.menuItemId !== MENU_ID || !tab?.id || !info.selectionText) return;
  void sendToTab(
    tab.id,
    {
      type: "TRANSLATE_SELECTION",
      text: info.selectionText
    },
    typeof info.frameId === "number" ? info.frameId : undefined
  ).catch(() => {
    /* unsupported page (chrome://, PDF viewer, etc.) */
  });
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== "translate-selection" && command !== "translate-input") return;
  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    if (command === "translate-input") {
      await sendToTab(tab.id, { type: "TRANSLATE_INPUT" });
      return;
    }
    const frameId = await findFrameWithSelection(tab.id);
    await sendToTab(tab.id, { type: "TRANSLATE_SELECTION" }, frameId);
  })().catch(() => {
    /* unsupported page */
  });
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (message?.type === "OFFSCREEN_SPEAK" || message?.type === "OFFSCREEN_PING" || message?.type === "OFFSCREEN_STOP" || message?.type === "OFFSCREEN_CHROME_TRANSLATE") return;
  const task = handleMessage(message, sender);
  task
    .then((result) => sendResponse(result))
    .catch((error: Error) => {
      sendResponse({ ok: false, error: error.message || String(error) } satisfies MessageResponse);
    });
  return true;
});

async function handleMessage(message: ExtensionMessage, sender: chrome.runtime.MessageSender): Promise<MessageResponse> {
  if (message?.type === "PING") {
    return { ok: true, tabId: sender.tab?.id || null };
  }
  if (message?.type === "OPEN_OPTIONS") {
    // Always open settings as a full browser tab with its own URL, never
    // inside the small toolbar popup frame.
    await chrome.tabs.create({ url: chrome.runtime.getURL("src/options/index.html") });
    return { ok: true };
  }
  if (message?.type === "GET_CHROME_THEME") {
    try {
      const theme = "theme" in chrome ? await chrome.theme.getCurrent() : null;
      return { ok: true, theme };
    } catch {
      return { ok: true, theme: null };
    }
  }
  if (message?.type === "GET_TTS_AUDIO") {
    // Offscreen documents cannot use chrome.storage; only they should pull audio.
    if (sender.tab || !isOffscreenSender(sender)) {
      throw new Error("forbidden");
    }
    const id = typeof message.audioId === "string" ? message.audioId : "";
    return { ok: true, audio: (id && pendingTtsAudio.get(id)) || "" };
  }

  const settings = await readSettings();
  if (message?.type === "TRANSLATE") {
    const result = await translateText(
      message.text,
      message.sourceLang,
      message.targetLang,
      settings,
      translateKey(sender, message.requestId),
      message.providerOverride
    );
    if (!message.compare) {
      void recordHistory(result, settings);
      void rememberRecentLangs(result);
    }
    return { ok: true, result };
  }
  if (message?.type === "SPEAK") {
    await speakText(message.text, message.lang, settings);
    return { ok: true };
  }
  if (message?.type === "STOP_SPEAK") {
    speakGeneration += 1;
    await chrome.runtime.sendMessage({ type: "OFFSCREEN_STOP" }).catch(() => undefined);
    return { ok: true };
  }
  if (message?.type === "ADD_FAVORITE") {
    const favorites = await addFavorite(message.entry);
    return { ok: true, favorites };
  }
  if (message?.type === "GET_LIBRARY") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    const library = await readLibrary();
    return { ok: true, history: library.history, favorites: library.favorites };
  }
  if (message?.type === "CLEAR_HISTORY") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    await chrome.storage.local.set({ history: [] });
    return { ok: true, history: [] };
  }
  if (message?.type === "REMOVE_FAVORITE") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    const library = await readLibrary();
    const favorites = library.favorites.filter((entry) => entry.id !== message.id);
    await chrome.storage.local.set({ favorites });
    return { ok: true, favorites };
  }
  if (message?.type === "GET_SETTINGS") {
    const secrets = await readSecrets();
    const { endpoint } = resolveLlmConfig(settings);
    return {
      ok: true,
      settings: {
        ...sanitizeSettings(settings),
        llmConfigured: Boolean(endpoint && (secrets.llmApiKey || settings.llmEndpoint || settings.translator === "llm"))
      }
    };
  }
  if (message?.type === "GET_SECRETS") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    return { ok: true, secrets: await readSecrets() };
  }
  if (message?.type === "SAVE_SECRETS") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    if (typeof message.llmApiKey !== "string") throw new Error(t("errorUnknown", settings));
    await chrome.storage.local.set({ llmApiKey: message.llmApiKey });
    return { ok: true, secrets: await readSecrets() };
  }
  if (message?.type === "LIST_LLM_MODELS") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    const secrets = await readSecrets();
    const { endpoint } = resolveLlmConfig(settings);
    if (!endpoint) throw new Error(t("errorLlmConfig", settings));
    await ensureHostAccess(endpoint, settings);
    const models = await listLlmModels(settings, secrets.llmApiKey);
    return { ok: true, models };
  }
  if (message?.type === "TEST_LLM") {
    if (!isTrustedExtensionPage(sender)) throw new Error(t("errorUnknown", settings));
    const secrets = await readSecrets();
    const { endpoint } = resolveLlmConfig(settings);
    if (!endpoint) throw new Error(t("errorLlmConfig", settings));
    await ensureHostAccess(endpoint, settings);
    const result = await testLlmConnection(settings, secrets.llmApiKey);
    return { ok: true, result };
  }
  throw new Error(t("errorUnknown", settings));
}

function translateClientKey(sender: chrome.runtime.MessageSender): string {
  const tab = sender.tab?.id ?? "ext";
  const frame = sender.frameId ?? 0;
  return `${tab}:${frame}`;
}

function translateKey(sender: chrome.runtime.MessageSender, requestId?: number): string {
  return `${translateClientKey(sender)}:${requestId ?? Date.now()}`;
}

async function sendToTab(tabId: number, payload: ExtensionMessage, frameId?: number): Promise<void> {
  const options = typeof frameId === "number" ? { frameId } : undefined;
  try {
    await chrome.tabs.sendMessage(tabId, payload, options);
  } catch {
    // Inject only into the target frame (or top frame) — avoid waking every iframe.
    await chrome.scripting.executeScript({
      target: typeof frameId === "number" ? { tabId, frameIds: [frameId] } : { tabId },
      files: ["src/content/index.js"]
    });
    await chrome.tabs.sendMessage(tabId, payload, options);
  }
}

async function findFrameWithSelection(tabId: number): Promise<number | undefined> {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => {
        const active = document.activeElement;
        if (
          (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) &&
          typeof active.selectionStart === "number" &&
          typeof active.selectionEnd === "number" &&
          active.selectionStart !== active.selectionEnd
        ) {
          return active.value.slice(active.selectionStart, active.selectionEnd).trim();
        }
        return window.getSelection()?.toString().trim() || "";
      }
    });
    const hit = results?.find((entry) => typeof entry.result === "string" && entry.result.length > 0);
    return typeof hit?.frameId === "number" ? hit.frameId : undefined;
  } catch {
    return undefined;
  }
}

async function translateText(
  rawText: string,
  sourceLang: string | undefined,
  targetLang: string | undefined,
  settings: Settings,
  key: string,
  providerOverride?: "google" | "llm"
): Promise<TranslateResult> {
  const text = normalizeTextPreserve(rawText);
  if (!text) throw new Error(t("errorEmpty", settings));

  const client = key.slice(0, key.lastIndexOf(":"));
  const previous = activeTranslates.get(client);
  if (previous) previous.controller.abort();
  const controller = new AbortController();
  activeTranslates.set(client, { requestKey: key, controller });
  const signal = controller.signal;

  try {
    const sl = normalizeLang(sourceLang || settings.sourceLang);
    const tl = normalizeLang(targetLang || settings.targetLang);
    // Hard gate: never send more than the limit, whatever the caller did.
    const decision = charLimitDecision(text, settings.maxChars);
    const limited = decision.limited;
    const truncatedWarning = decision.over
      ? t("warningTruncated", settings, { MAX: decision.limit })
      : undefined;
    const engine = providerOverride || settings.translator;
    const cacheKey = JSON.stringify([
      engine,
      engine === "llm" ? `${settings.llmProvider}:${settings.llmEndpoint}:${settings.llmModel}` : "",
      sl,
      tl,
      limited
    ]);
    const cached = translateCache.get(cacheKey);
    if (cached) return { ...cached, warning: cached.warning || truncatedWarning };

    let result: TranslateResult;
    if (engine === "llm") {
      try {
        const secrets = await readSecrets();
        const { endpoint } = resolveLlmConfig(settings);
        if (!endpoint) throw new Error(t("errorLlmConfig", settings));
        await ensureHostAccess(endpoint, settings);
        result = await translateWithLlm(limited, sl, tl, settings, secrets.llmApiKey, signal);
      } catch (llmError) {
        if (signal.aborted || providerOverride === "llm") throw llmError;
        result = await translateWithGoogleOrBackup(limited, sl, tl, settings, signal);
        result = { ...result, warning: joinWarnings(t("warningLlmFallback", settings), result.warning) };
      }
    } else if (engine === "chrome") {
      try {
        result = await translateWithChrome(limited, sl, tl, settings);
      } catch (chromeError) {
        if (signal.aborted) throw chromeError;
        result = await translateWithGoogleOrBackup(limited, sl, tl, settings, signal);
        result = { ...result, warning: joinWarnings(t("warningChromeFallback", settings), result.warning) };
      }
    } else {
      result = await translateWithGoogleOrBackup(limited, sl, tl, settings, signal);
    }
    result = { ...result, warning: joinWarnings(truncatedWarning, result.warning) };
    translateCache.set(cacheKey, result);
    return result;
  } finally {
    const current = activeTranslates.get(client);
    if (current?.requestKey === key) activeTranslates.delete(client);
  }
}

function joinWarnings(...parts: Array<string | undefined>): string | undefined {
  const list = [...new Set(parts.filter(Boolean))];
  return list.length ? list.join(" · ") : undefined;
}

async function translateWithGoogleOrBackup(
  text: string,
  sl: string,
  tl: string,
  settings: Settings,
  signal: AbortSignal
): Promise<TranslateResult> {
  try {
    return await translateWithGoogle(text, sl, tl, settings, signal);
  } catch (googleError) {
    if (signal.aborted) throw googleError;
    return await translateWithBackup(text, sl, tl, settings, signal);
  }
}

async function translateWithChrome(
  text: string,
  sl: string,
  tl: string,
  settings: Settings
): Promise<TranslateResult> {
  await ensureOffscreenReady(settings);
  const source = sl === "auto" ? detectLanguage(text) : sl;
  if (source === "auto") throw new Error(t("errorChromeUnavailable", settings));
  const response = (await chrome.runtime.sendMessage({
    type: "OFFSCREEN_CHROME_TRANSLATE",
    text,
    sourceLang: providerLang(source, "chrome"),
    targetLang: providerLang(tl, "chrome")
  })) as MessageResponse | undefined;
  if (!response?.ok || !response.translated) {
    throw new Error((response && !response.ok ? response.error : "") || t("errorChromeUnavailable", settings));
  }
  return {
    original: text,
    translated: response.translated,
    sourceLang: response.detectedLang ? normalizeLang(response.detectedLang) : source,
    targetLang: tl,
    dictionary: [],
    definitions: [],
    examples: [],
    alternatives: [],
    provider: "chrome"
  };
}

async function readLibrary(): Promise<{ history: HistoryEntry[]; favorites: HistoryEntry[] }> {
  const stored = (await chrome.storage.local.get(["history", "favorites"])) as {
    history?: HistoryEntry[];
    favorites?: HistoryEntry[];
  };
  return {
    history: Array.isArray(stored.history) ? stored.history : [],
    favorites: Array.isArray(stored.favorites) ? stored.favorites : []
  };
}

async function recordHistory(result: TranslateResult, settings: Settings): Promise<void> {
  if (!settings.enableHistory) return;
  try {
    const { history } = await readLibrary();
    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      original: result.original.slice(0, 2000),
      translated: result.translated.slice(0, 2000),
      sourceLang: result.sourceLang,
      targetLang: result.targetLang,
      provider: result.provider,
      ts: Date.now()
    };
    const deduped = history.filter(
      (item) => !(item.original === entry.original && item.targetLang === entry.targetLang)
    );
    await chrome.storage.local.set({ history: [entry, ...deduped].slice(0, HISTORY_MAX) });
  } catch {
    /* history is best-effort */
  }
}

async function addFavorite(entry: Omit<HistoryEntry, "id" | "ts">): Promise<HistoryEntry[]> {
  const original = String(entry?.original || "").slice(0, 2000);
  const translated = String(entry?.translated || "").slice(0, 2000);
  if (!original || !translated) return (await readLibrary()).favorites;
  const { favorites } = await readLibrary();
  if (favorites.some((item) => item.original === original && item.translated === translated)) {
    return favorites;
  }
  const next: HistoryEntry[] = [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      original,
      translated,
      sourceLang: normalizeLang(entry.sourceLang),
      targetLang: normalizeLang(entry.targetLang),
      provider: String(entry.provider || ""),
      ts: Date.now()
    },
    ...favorites
  ].slice(0, FAVORITES_MAX);
  await chrome.storage.local.set({ favorites: next });
  return next;
}

async function rememberRecentLangs(result: TranslateResult): Promise<void> {
  try {
    const stored = (await chrome.storage.local.get(["recentLangs"])) as { recentLangs?: string[] };
    const current = Array.isArray(stored.recentLangs) ? stored.recentLangs : [];
    const next = [...new Set([result.targetLang, result.sourceLang, ...current])]
      .filter((code) => code && code !== "auto")
      .slice(0, 5);
    await chrome.storage.local.set({ recentLangs: next });
  } catch {
    /* best-effort */
  }
}

async function ensureHostAccess(endpoint: string, settings: Settings): Promise<void> {
  const origin = llmOrigin(endpoint);
  const has = await chrome.permissions.contains({ origins: [origin] });
  if (!has) throw new Error(t("errorLlmPermission", settings));
}

function abortableDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

function mergeAbortSignals(signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort();
      break;
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }
  return controller.signal;
}

async function translateWithGoogle(
  text: string,
  sl: string,
  tl: string,
  settings: Settings,
  signal: AbortSignal
): Promise<TranslateResult> {
  const params = new URLSearchParams();
  params.set("client", "gtx");
  params.set("sl", providerLang(sl, "google"));
  params.set("tl", providerLang(tl, "google"));
  params.set("hl", providerLang(tl, "google"));
  params.set("ie", "UTF-8");
  params.set("oe", "UTF-8");
  // t translation, bd dictionary, md definitions, ex examples, ss synonyms, rm transliteration.
  ["t", "bd", "md", "ex", "ss", "rm"].forEach((dt) => params.append("dt", dt));
  params.set("q", text);

  let response: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    response = await fetch("https://translate.googleapis.com/translate_a/single", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
      },
      body: params.toString(),
      signal: mergeAbortSignals([signal, AbortSignal.timeout(FETCH_TIMEOUT_MS)])
    });
    if (response.ok) break;
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === 2 || signal.aborted) break;
    await abortableDelay(400 * 2 ** attempt, signal);
  }
  if (!response?.ok) {
    throw new Error(t("errorGoogle", settings, { STATUS: String(response?.status || 0) }));
  }
  const data = await response.json();
  const result = parseGoogleResult(data, text, sl, tl);
  if (!result.translated.trim()) {
    throw new Error(t("errorMissing", settings));
  }
  return result;
}

async function translateWithBackup(
  text: string,
  sl: string,
  tl: string,
  settings: Settings,
  signal: AbortSignal
): Promise<TranslateResult> {
  const backupText = truncateCodePoints(text, 500);
  const detected = sl === "auto" ? detectLanguage(text) : sl;
  const langpair = `${providerLang(detected, "mymemory")}|${providerLang(tl, "mymemory")}`;
  const url = `https://api.mymemory.translated.net/get?${new URLSearchParams({
    q: backupText,
    langpair
  }).toString()}`;

  const response = await fetch(url, {
    signal: mergeAbortSignals([signal, AbortSignal.timeout(BACKUP_TIMEOUT_MS)])
  });
  if (!response.ok) throw new Error(t("errorBackup", settings));
  const data = (await response.json()) as {
    responseData?: { translatedText?: string };
    responseStatus?: string | number;
  };
  const translated = data?.responseData?.translatedText;
  if (
    !translated ||
    isSameLanguageTranslationError(translated) ||
    String(data?.responseStatus || "") === "403"
  ) {
    if (translated && isSameLanguageTranslationError(translated)) {
      throw new Error(t("errorSameLanguage", settings));
    }
    throw new Error(t("errorMissing", settings));
  }

  return {
    original: backupText,
    translated,
    sourceLang: detected,
    targetLang: tl,
    dictionary: [],
    definitions: [],
    examples: [],
    alternatives: [],
    provider: "mymemory",
    warning:
      backupText !== text ? t("warningBackupTruncated", settings) : t("warningFallback", settings)
  };
}

async function speakText(text: string, lang: string | undefined, settings: Settings): Promise<void> {
  if (!settings.enableTts) throw new Error(t("errorSpeak", settings));
  const utterance = normalizeTextPreserve(text);
  if (!utterance) return;
  const generation = ++speakGeneration;
  await ensureOffscreenReady(settings);
  // Long text is spoken chunk by chunk instead of being silently truncated.
  for (const chunk of chunkTextForTts(utterance)) {
    if (generation !== speakGeneration) return;
    const audio = await fetchGoogleTts(chunk, lang);
    if (generation !== speakGeneration) return;
    const audioId = String(++ttsAudioSeq);
    pendingTtsAudio.set(audioId, audio || "");
    try {
      const response = await sendOffscreenSpeak(
        {
          type: "OFFSCREEN_SPEAK",
          hasAudio: Boolean(audio),
          audioId,
          text: audio ? undefined : chunk,
          lang: ttsLang(lang)
        },
        settings
      );
      if (generation !== speakGeneration) return;
      if (!response?.ok) {
        if (response?.error === "stopped") return;
        throw new Error(response?.error || t("errorSpeak", settings));
      }
    } finally {
      pendingTtsAudio.delete(audioId);
    }
  }
  scheduleCloseOffscreen();
}

async function sendOffscreenSpeak(
  payload: ExtensionMessage,
  settings: Settings
): Promise<MessageResponse | undefined> {
  let last: MessageResponse | undefined;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    last = (await chrome.runtime.sendMessage(payload)) as MessageResponse | undefined;
    if (last?.ok) return last;
    if (last && last.ok === false) break;
    await delay(50 * (attempt + 1));
    await ensureOffscreenReady(settings);
  }
  return last;
}

async function fetchGoogleTts(text: string, lang: string | undefined): Promise<string | undefined> {
  const urls = [
    googleTtsUrl(text, lang || "en"),
    googleTtsUrl(text, lang || "en")
      .replace("https://translate.google.com/translate_tts", "https://translate.googleapis.com/translate_tts")
      .replace("client=tw-ob", "client=gtx")
  ];
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: "audio/mpeg",
          Referer: "https://translate.google.com/"
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
      });
      if (!response.ok) continue;
      const buffer = await response.arrayBuffer();
      if (!buffer.byteLength) continue;
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return `data:audio/mpeg;base64,${btoa(binary)}`;
    } catch {
      /* try next endpoint */
    }
  }
  return undefined;
}

async function ensureOffscreen(): Promise<void> {
  clearCloseOffscreenTimer();
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT" as chrome.runtime.ContextType]
  });
  if (existing.length) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: OFFSCREEN_PATH,
        reasons: ["AUDIO_PLAYBACK" as chrome.offscreen.Reason, "WORKERS" as chrome.offscreen.Reason],
        justification: "Play text-to-speech and run Chrome built-in translation"
      })
      .catch(async (error: unknown) => {
        const contexts = await chrome.runtime.getContexts({
          contextTypes: ["OFFSCREEN_DOCUMENT" as chrome.runtime.ContextType]
        });
        if (contexts.length) return;
        throw error;
      })
      .finally(() => {
        creatingOffscreen = null;
      });
  }
  await creatingOffscreen;
}

async function ensureOffscreenReady(settings: Settings): Promise<void> {
  await ensureOffscreen();
  for (let attempt = 0; attempt < OFFSCREEN_READY_ATTEMPTS; attempt += 1) {
    try {
      const response = (await chrome.runtime.sendMessage({ type: "OFFSCREEN_PING" })) as
        | MessageResponse
        | undefined;
      if (response?.ok) return;
    } catch {
      /* not ready yet */
    }
    await delay(30 * (attempt + 1));
    await ensureOffscreen();
  }
  throw new Error(t("errorSpeak", settings));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clearCloseOffscreenTimer(): void {
  if (closeOffscreenTimer) {
    clearTimeout(closeOffscreenTimer);
    closeOffscreenTimer = 0;
  }
}

function scheduleCloseOffscreen(): void {
  clearCloseOffscreenTimer();
  closeOffscreenTimer = setTimeout(() => {
    closeOffscreenTimer = 0;
    void chrome.offscreen.closeDocument().catch(() => {
      /* already closed */
    });
  }, OFFSCREEN_IDLE_MS) as unknown as number;
}
