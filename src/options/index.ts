import type { Appearance, HistoryEntry, LlmProvider, Settings, Translator } from "../lib/types.ts";
import {
  ACCENT_PRESETS,
  clampMaxChars,
  DEFAULTS,
  escapeAttr,
  escapeHtml,
  languageOptionsHtml,
  llmDefaults,
  normalizeHex,
  sanitizeHttpUrl,
  sanitizeSettings,
  toStorage
} from "../lib/shared.ts";
import { applyDomI18n, t } from "../lib/i18n.ts";
import { apply as applyTheme, watch } from "../lib/theme.ts";

const sourceLang = must(document.getElementById("sourceLang") as HTMLSelectElement | null);
const targetLang = must(document.getElementById("targetLang") as HTMLSelectElement | null);
const trigger = must(document.getElementById("trigger") as HTMLSelectElement | null);
const translator = must(document.getElementById("translator") as HTMLSelectElement | null);
const llmProvider = must(document.getElementById("llmProvider") as HTMLSelectElement | null);
const llmEndpoint = must(document.getElementById("llmEndpoint") as HTMLInputElement | null);
const llmModel = must(document.getElementById("llmModel") as HTMLInputElement | null);
const llmModelSelect = must(document.getElementById("llmModelSelect") as HTMLSelectElement | null);
const llmApiKey = must(document.getElementById("llmApiKey") as HTMLInputElement | null);
const llmSettings = must(document.getElementById("llmSettings"));
const llmFetchModels = must(document.getElementById("llmFetchModels") as HTMLButtonElement | null);
const llmTest = must(document.getElementById("llmTest") as HTMLButtonElement | null);
const llmStatus = must(document.getElementById("llmStatus"));
const skipInputs = must(document.getElementById("skipInputs") as HTMLInputElement | null);
const enableTts = must(document.getElementById("enableTts") as HTMLInputElement | null);
const maxChars = must(document.getElementById("maxChars") as HTMLInputElement | null);
const uiLocale = must(document.getElementById("uiLocale") as HTMLSelectElement | null);
const swatches = must(document.getElementById("swatches"));
const toast = must(document.getElementById("toast"));
const accentSetting = must(document.getElementById("accentSetting"));
const enableHistory = must(document.getElementById("enableHistory") as HTMLInputElement | null);
const disabledSites = must(document.getElementById("disabledSites") as HTMLTextAreaElement | null);
const disabledSitesSave = must(document.getElementById("disabledSitesSave") as HTMLButtonElement | null);
const historySearch = must(document.getElementById("historySearch") as HTMLInputElement | null);
const historyList = must(document.getElementById("historyList"));
const favoritesList = must(document.getElementById("favoritesList"));

let settings: Settings = { ...DEFAULTS };
let toastTimer = 0;
let secrets = { llmApiKey: "" };
let modelChoices: string[] = [];
let llmBusy = false;
let accentTimer = 0;
let library: { history: HistoryEntry[]; favorites: HistoryEntry[] } = { history: [], favorites: [] };

swatches.innerHTML = `
  ${ACCENT_PRESETS.map(
    (color) =>
      `<button type="button" class="swatch" data-color="${color}" style="--swatch:${color}" aria-label="${color}"></button>`
  ).join("")}
  <label class="swatch custom" title="${t("customColor")}">
    <input id="accentColor" type="color" aria-label="${t("customColor")}" />
  </label>
`;
const accentColor = must(document.getElementById("accentColor") as HTMLInputElement | null);

void chrome.storage.sync.get(toStorage(DEFAULTS)).then(async (stored) => {
  settings = sanitizeSettings({ ...DEFAULTS, ...(stored as object) });
  try {
    const response = await chrome.runtime.sendMessage({ type: "GET_SECRETS" });
    if (response?.ok && response.secrets) secrets = response.secrets;
  } catch {
    secrets = { llmApiKey: "" };
  }
  paint();
  watch();
  void loadLibrary();
});

document.querySelectorAll<HTMLButtonElement>(".seg").forEach((button) => {
  button.addEventListener("click", () => {
    void save({ appearance: button.dataset.appearance as Appearance });
  });
});
swatches.querySelectorAll<HTMLButtonElement>(".swatch[data-color]").forEach((button) => {
  button.addEventListener("click", () => {
    const color = button.dataset.color;
    if (color) void save({ accentColor: color });
  });
});
accentColor.addEventListener("input", () => {
  // Debounce: color pickers fire continuously and storage.sync has write quotas.
  settings = { ...settings, accentColor: accentColor.value };
  paint();
  window.clearTimeout(accentTimer);
  accentTimer = window.setTimeout(() => {
    void chrome.storage.sync.set({ accentColor: accentColor.value }).then(() => applyTheme());
    showToast();
  }, 350);
});
targetLang.addEventListener("change", () => void save({ targetLang: targetLang.value }));
sourceLang.addEventListener("change", () => void save({ sourceLang: sourceLang.value }));
trigger.addEventListener("change", () => void save({ trigger: trigger.value as Settings["trigger"] }));
translator.addEventListener("change", () => {
  void (async () => {
    const previous = settings.translator;
    const next = translator.value as Translator;
    const granted = next === "llm" ? await requestLlmOriginNow() : true;
    if (next === "llm" && !granted) {
      translator.value = previous;
      setLlmStatus("error", t("errorLlmPermission", settings));
      return;
    }
    await save({ translator: next });
  })();
});
llmProvider.addEventListener("change", () => {
  const provider = llmProvider.value as LlmProvider;
  const defaults = llmDefaults(provider);
  if (!llmEndpoint.value.trim()) llmEndpoint.placeholder = defaults.endpoint;
  if (!llmModel.value.trim()) llmModel.placeholder = defaults.model;
  modelChoices = [];
  setLlmStatus("info", "");
  paintModelList();
  void (async () => {
    const granted = await requestLlmOriginNow();
    await save({ llmProvider: provider });
    if (!granted) setLlmStatus("error", t("errorLlmPermission", settings));
  })();
});
llmEndpoint.addEventListener("change", () => {
  modelChoices = [];
  setLlmStatus("info", "");
  paintModelList();
  void (async () => {
    const raw = llmEndpoint.value.trim();
    const endpoint = raw ? sanitizeHttpUrl(raw) : "";
    if (raw && !endpoint) {
      llmEndpoint.value = settings.llmEndpoint;
      setLlmStatus("error", t("errorLlmEndpoint", settings));
      return;
    }
    const granted = await requestLlmOriginNow();
    await save({ llmEndpoint: endpoint });
    if ((translator.value as Translator) === "llm" && !granted) {
      setLlmStatus("error", t("errorLlmPermission", settings));
    }
  })();
});
llmModelSelect.addEventListener("change", () => {
  const value = llmModelSelect.value.trim();
  if (!value) return;
  llmModel.value = value;
  void save({ llmModel: value });
});
llmModel.addEventListener("change", () => {
  const value = llmModel.value.trim();
  void save({ llmModel: value });
  syncModelSelect(value);
});
llmApiKey.addEventListener("change", () => void saveSecrets(llmApiKey.value.trim()));
llmApiKey.addEventListener("blur", () => {
  const value = llmApiKey.value.trim();
  if (value !== secrets.llmApiKey) void saveSecrets(value);
});
uiLocale.addEventListener("change", () => void save({ uiLocale: uiLocale.value as Settings["uiLocale"] }));
skipInputs.addEventListener("change", () => void save({ skipInputs: skipInputs.checked }));
enableTts.addEventListener("change", () => void save({ enableTts: enableTts.checked }));
maxChars.addEventListener("change", () => {
  const clamped = clampMaxChars(maxChars.value);
  maxChars.value = String(clamped);
  void save({ maxChars: clamped });
});
enableHistory.addEventListener("change", () => void save({ enableHistory: enableHistory.checked }));
disabledSitesSave.addEventListener("click", () => {
  const sites = disabledSites.value.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
  void save({ disabledSites: sanitizeSettings({ ...settings, disabledSites: sites }).disabledSites });
});
historySearch.addEventListener("input", () => paintLibrary());
document.getElementById("historyClear")?.addEventListener("click", () => {
  void (async () => {
    await chrome.runtime.sendMessage({ type: "CLEAR_HISTORY" }).catch(() => undefined);
    library.history = [];
    paintLibrary();
    showToast();
  })();
});
document.getElementById("historyExportJson")?.addEventListener("click", () => exportLibrary("json"));
document.getElementById("historyExportCsv")?.addEventListener("click", () => exportLibrary("csv"));
llmFetchModels.addEventListener("click", () => void runLlmAction("list"));
llmTest.addEventListener("click", () => void runLlmAction("test"));

async function save(patch: Partial<Settings>): Promise<void> {
  settings = sanitizeSettings({ ...settings, ...patch });
  patch = Object.fromEntries(
    Object.keys(patch).map((key) => [key, (settings as unknown as Record<string, unknown>)[key]])
  ) as Partial<Settings>;
  paint();
  await chrome.storage.sync.set(toStorage(patch));
  await applyTheme();
  showToast();
}

/** Request host access as the first await so the user gesture is still valid. */
async function requestLlmOriginNow(): Promise<boolean> {
  if ((translator.value as Translator) !== "llm") return true;
  const raw = llmEndpoint.value.trim();
  const endpoint = raw ? sanitizeHttpUrl(raw) : llmDefaults(llmProvider.value as LlmProvider).endpoint;
  if (!endpoint) return false;
  try {
    const origin = `${new URL(endpoint).origin}/*`;
    return Boolean(await chrome.permissions.request({ origins: [origin] }));
  } catch {
    return false;
  }
}

async function saveSecrets(value: string): Promise<void> {
  secrets = { llmApiKey: value };
  const response = await chrome.runtime.sendMessage({ type: "SAVE_SECRETS", llmApiKey: value });
  if (!response?.ok) {
    setLlmStatus("error", response?.error || t("errorUnknown", settings));
    return;
  }
  showToast();
}

async function runLlmAction(kind: "list" | "test"): Promise<void> {
  if (llmBusy) return;
  llmBusy = true;
  setLlmBusy(true);
  setLlmStatus("info", t("llmBusy", settings));
  try {
    const patch: Partial<Settings> = {
      translator: translator.value as Translator,
      llmProvider: llmProvider.value as LlmProvider,
      llmEndpoint: (() => {
        const raw = llmEndpoint.value.trim();
        if (!raw) return "";
        const endpoint = sanitizeHttpUrl(raw);
        if (!endpoint) throw new Error(t("errorLlmEndpoint", settings));
        return endpoint;
      })(),
      llmModel: llmModel.value.trim()
    };
    settings = { ...settings, ...patch };
    const key = llmApiKey.value.trim();

    const granted = await requestLlmOriginNow();
    if (!granted) throw new Error(t("errorLlmPermission", settings));

    await chrome.storage.sync.set(toStorage(patch));
    if (key !== secrets.llmApiKey) {
      secrets = { llmApiKey: key };
      await chrome.runtime.sendMessage({ type: "SAVE_SECRETS", llmApiKey: key });
    }

    const response = await chrome.runtime.sendMessage({
      type: kind === "list" ? "LIST_LLM_MODELS" : "TEST_LLM"
    });
    if (!response?.ok) throw new Error(response?.error || t("popupFailed", settings));
    if (kind === "list") {
      modelChoices = Array.isArray(response.models) ? response.models.map(String) : [];
      paintModelList();
      if (!modelChoices.length) {
        setLlmStatus("error", t("llmFetchEmpty", settings));
      } else {
        const current = llmModel.value.trim();
        const next = current && modelChoices.includes(current) ? current : modelChoices[0];
        llmModel.value = next;
        syncModelSelect(next);
        if (next !== settings.llmModel) {
          settings.llmModel = next;
          await chrome.storage.sync.set({ llmModel: next });
        }
        setLlmStatus("ok", t("llmFetchOk", settings, { COUNT: String(modelChoices.length) }));
        llmModelSelect.focus();
      }
      return;
    }
    const translated = String((response.result as { translated?: string } | undefined)?.translated || "").trim();
    setLlmStatus("ok", t("llmTestOk", settings, { RESULT: translated || "…" }));
  } catch (error) {
    setLlmStatus("error", error instanceof Error ? error.message : String(error));
  } finally {
    llmBusy = false;
    setLlmBusy(false);
  }
}

function setLlmBusy(busy: boolean): void {
  llmFetchModels.disabled = busy;
  llmTest.disabled = busy;
}

function setLlmStatus(kind: "ok" | "error" | "info", message: string): void {
  llmStatus.hidden = !message;
  llmStatus.textContent = message;
  llmStatus.classList.toggle("ok", kind === "ok");
  llmStatus.classList.toggle("error", kind === "error");
  llmStatus.classList.toggle("info", kind === "info");
}

function paintModelList(): void {
  const current = (document.activeElement === llmModel ? llmModel.value : settings.llmModel || llmModel.value || "").trim();
  llmModelSelect.hidden = modelChoices.length === 0;
  if (!modelChoices.length) {
    llmModelSelect.innerHTML = "";
    return;
  }
  llmModelSelect.innerHTML = [
    `<option value="">${escapeHtml(t("llmModelCustom", settings))}</option>`,
    ...modelChoices.map((model) => `<option value="${escapeAttr(model)}">${escapeHtml(model)}</option>`)
  ].join("");
  syncModelSelect(current);
}

function syncModelSelect(value: string): void {
  if (!modelChoices.length) {
    llmModelSelect.hidden = true;
    return;
  }
  llmModelSelect.hidden = false;
  llmModelSelect.value = value && modelChoices.includes(value) ? value : "";
}

function setIfBlurred(el: HTMLInputElement | HTMLSelectElement, value: string): void {
  if (document.activeElement === el) return;
  el.value = value;
}

function paint(): void {
  applyDomI18n(document, settings);
  document.documentElement.lang = settings.uiLocale === "zh-TW" ? "zh-Hant" : "en";
  document.title = t("optionsTitle", settings);
  toast.textContent = t("saved", settings);
  const keepSource = document.activeElement === sourceLang ? sourceLang.value : "";
  const keepTarget = document.activeElement === targetLang ? targetLang.value : "";
  sourceLang.innerHTML = languageOptionsHtml(true, settings.uiLocale);
  targetLang.innerHTML = languageOptionsHtml(false, settings.uiLocale);
  trigger.options[0].textContent = t("triggerAuto", settings);
  trigger.options[1].textContent = t("triggerButton", settings);
  translator.options[0].textContent = t("providerGoogle", settings);
  translator.options[1].textContent = t("providerChrome", settings);
  translator.options[2].textContent = t("providerLlm", settings);
  uiLocale.options[0].textContent = t("uiLanguageEn", settings);
  uiLocale.options[1].textContent = t("uiLanguageZh", settings);
  setIfBlurred(targetLang, keepTarget || settings.targetLang);
  setIfBlurred(sourceLang, keepSource || settings.sourceLang);
  setIfBlurred(trigger, settings.trigger);
  setIfBlurred(translator, settings.translator);
  setIfBlurred(llmProvider, settings.llmProvider);
  const defaults = llmDefaults(settings.llmProvider);
  setIfBlurred(llmEndpoint, settings.llmEndpoint);
  llmEndpoint.placeholder = defaults.endpoint;
  setIfBlurred(llmModel, settings.llmModel);
  llmModel.placeholder = defaults.model;
  paintModelList();
  llmModelSelect.setAttribute("aria-label", t("llmModel", settings));
  setIfBlurred(llmApiKey, secrets.llmApiKey);
  llmApiKey.placeholder = t("llmApiKeyPlaceholder", settings);
  llmSettings.hidden = settings.translator !== "llm";
  setIfBlurred(uiLocale, settings.uiLocale);
  skipInputs.checked = Boolean(settings.skipInputs);
  enableTts.checked = Boolean(settings.enableTts);
  enableHistory.checked = Boolean(settings.enableHistory);
  if (document.activeElement !== disabledSites) {
    disabledSites.value = (settings.disabledSites || []).join("\n");
  }
  setIfBlurred(maxChars, String(settings.maxChars));
  if (document.activeElement !== accentColor) {
    accentColor.value = normalizeHex(settings.accentColor) || DEFAULTS.accentColor;
  }
  document.querySelectorAll<HTMLButtonElement>(".seg").forEach((button) => {
    button.classList.toggle("active", button.dataset.appearance === settings.appearance);
  });
  document.querySelectorAll<HTMLButtonElement>(".swatch[data-color]").forEach((button) => {
    button.classList.toggle(
      "active",
      normalizeHex(button.dataset.color) === normalizeHex(settings.accentColor)
    );
  });
  accentSetting.classList.toggle("dim", settings.appearance === "chrome");
  paintLibrary();
}

async function loadLibrary(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({ type: "GET_LIBRARY" });
    if (response?.ok) {
      library = {
        history: Array.isArray(response.history) ? response.history : [],
        favorites: Array.isArray(response.favorites) ? response.favorites : []
      };
    }
  } catch {
    library = { history: [], favorites: [] };
  }
  paintLibrary();
}

function paintLibrary(): void {
  const query = historySearch.value.trim().toLowerCase();
  const matches = (entry: HistoryEntry) =>
    !query ||
    entry.original.toLowerCase().includes(query) ||
    entry.translated.toLowerCase().includes(query);
  const render = (entries: HistoryEntry[], emptyKey: "historyEmpty" | "favoritesEmpty", removable: boolean) => {
    const visible = entries.filter(matches).slice(0, 100);
    if (!visible.length) return `<p class="library-empty">${escapeHtml(t(emptyKey, settings))}</p>`;
    return visible
      .map(
        (entry) => `
        <div class="library-item">
          <div class="library-text">
            <div class="library-original">${escapeHtml(entry.original)}</div>
            <div class="library-translated">${escapeHtml(entry.translated)}</div>
            <div class="library-meta">${escapeHtml(entry.sourceLang)} → ${escapeHtml(entry.targetLang)} · ${escapeHtml(entry.provider)} · ${escapeHtml(new Date(entry.ts).toLocaleString())}</div>
          </div>
          ${removable ? `<button type="button" class="secondary library-remove" data-id="${escapeAttr(entry.id)}">${escapeHtml(t("historyRemove", settings))}</button>` : ""}
        </div>`
      )
      .join("");
  };
  favoritesList.innerHTML = render(library.favorites, "favoritesEmpty", true);
  historyList.innerHTML = render(library.history, "historyEmpty", false);
  favoritesList.querySelectorAll<HTMLButtonElement>(".library-remove").forEach((button) => {
    button.addEventListener("click", () => {
      void (async () => {
        const response = await chrome.runtime
          .sendMessage({ type: "REMOVE_FAVORITE", id: button.dataset.id })
          .catch(() => null);
        if (response?.ok && Array.isArray(response.favorites)) library.favorites = response.favorites;
        paintLibrary();
      })();
    });
  });
}

function exportLibrary(format: "json" | "csv"): void {
  const rows = [
    ...library.favorites.map((entry) => ({ ...entry, kind: "favorite" })),
    ...library.history.map((entry) => ({ ...entry, kind: "history" }))
  ];
  let content: string;
  let type: string;
  if (format === "json") {
    content = JSON.stringify(rows, null, 2);
    type = "application/json";
  } else {
    const cell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    content = [
      "kind,original,translated,sourceLang,targetLang,provider,ts",
      ...rows.map((row) =>
        [row.kind, row.original, row.translated, row.sourceLang, row.targetLang, row.provider, new Date(row.ts).toISOString()]
          .map(cell)
          .join(",")
      )
    ].join("\n");
    type = "text/csv";
  }
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `select-translate-library.${format}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showToast(): void {
  toast.hidden = false;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
    toast.hidden = true;
  }, 1400);
}

function must<T>(value: T | null): T {
  if (!value) throw new Error("Missing options element");
  return value;
}
