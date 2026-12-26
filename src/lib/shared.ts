import type {
  ChromeThemeColors,
  ChromeThemeLike,
  ColorScheme,
  DefinitionGroup,
  DictionaryItem,
  Language,
  Settings,
  ThemeTokens,
  TranslateResult
} from "./types.ts";
import { resolveUiLocale } from "./i18n.ts";

export const LANGUAGES: Language[] = [
  { code: "auto", name: "Detect language", native: "自動偵測" },
  { code: "zh-TW", name: "Chinese (Traditional)", native: "中文（繁體）" },
  { code: "zh-CN", name: "Chinese (Simplified)", native: "中文（簡體）" },
  { code: "en", name: "English", native: "English" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "ko", name: "Korean", native: "한국어" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "fr", name: "French", native: "Français" },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "it", name: "Italian", native: "Italiano" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "ru", name: "Russian", native: "Русский" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt" },
  { code: "th", name: "Thai", native: "ไทย" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu" },
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "tr", name: "Turkish", native: "Türkçe" },
  { code: "nl", name: "Dutch", native: "Nederlands" },
  { code: "pl", name: "Polish", native: "Polski" },
  { code: "sv", name: "Swedish", native: "Svenska" },
  { code: "uk", name: "Ukrainian", native: "Українська" },
  { code: "cs", name: "Czech", native: "Čeština" },
  { code: "el", name: "Greek", native: "Ελληνικά" },
  { code: "he", name: "Hebrew", native: "עברית" },
  { code: "hu", name: "Hungarian", native: "Magyar" },
  { code: "ro", name: "Romanian", native: "Română" },
  { code: "da", name: "Danish", native: "Dansk" },
  { code: "fi", name: "Finnish", native: "Suomi" },
  { code: "no", name: "Norwegian", native: "Norsk" },
  { code: "af", name: "Afrikaans", native: "Afrikaans" },
  { code: "am", name: "Amharic", native: "አማርኛ" },
  { code: "az", name: "Azerbaijani", native: "Azərbaycan" },
  { code: "be", name: "Belarusian", native: "Беларуская" },
  { code: "bg", name: "Bulgarian", native: "Български" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "bs", name: "Bosnian", native: "Bosanski" },
  { code: "ca", name: "Catalan", native: "Català" },
  { code: "ceb", name: "Cebuano", native: "Cebuano" },
  { code: "co", name: "Corsican", native: "Corsu" },
  { code: "cy", name: "Welsh", native: "Cymraeg" },
  { code: "eo", name: "Esperanto", native: "Esperanto" },
  { code: "et", name: "Estonian", native: "Eesti" },
  { code: "eu", name: "Basque", native: "Euskara" },
  { code: "fa", name: "Persian", native: "فارسی" },
  { code: "fy", name: "Frisian", native: "Frysk" },
  { code: "ga", name: "Irish", native: "Gaeilge" },
  { code: "gd", name: "Scottish Gaelic", native: "Gàidhlig" },
  { code: "gl", name: "Galician", native: "Galego" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "ha", name: "Hausa", native: "Hausa" },
  { code: "haw", name: "Hawaiian", native: "ʻŌlelo Hawaiʻi" },
  { code: "hmn", name: "Hmong", native: "Hmong" },
  { code: "hr", name: "Croatian", native: "Hrvatski" },
  { code: "ht", name: "Haitian Creole", native: "Kreyòl ayisyen" },
  { code: "hy", name: "Armenian", native: "Հայերեն" },
  { code: "ig", name: "Igbo", native: "Igbo" },
  { code: "is", name: "Icelandic", native: "Íslenska" },
  { code: "jw", name: "Javanese", native: "Basa Jawa" },
  { code: "ka", name: "Georgian", native: "ქართული" },
  { code: "kk", name: "Kazakh", native: "Қазақша" },
  { code: "km", name: "Khmer", native: "ខ្មែរ" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ku", name: "Kurdish", native: "Kurdî" },
  { code: "ky", name: "Kyrgyz", native: "Кыргызча" },
  { code: "la", name: "Latin", native: "Latina" },
  { code: "lb", name: "Luxembourgish", native: "Lëtzebuergesch" },
  { code: "lo", name: "Lao", native: "ລາວ" },
  { code: "lt", name: "Lithuanian", native: "Lietuvių" },
  { code: "lv", name: "Latvian", native: "Latviešu" },
  { code: "mg", name: "Malagasy", native: "Malagasy" },
  { code: "mi", name: "Maori", native: "Te reo Māori" },
  { code: "mk", name: "Macedonian", native: "Македонски" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "mn", name: "Mongolian", native: "Монгол" },
  { code: "mr", name: "Marathi", native: "मराठी" },
  { code: "mt", name: "Maltese", native: "Malti" },
  { code: "my", name: "Burmese", native: "မြန်မာ" },
  { code: "ne", name: "Nepali", native: "नेपाली" },
  { code: "ny", name: "Chichewa", native: "Chichewa" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "ps", name: "Pashto", native: "پښتو" },
  { code: "sk", name: "Slovak", native: "Slovenčina" },
  { code: "sl", name: "Slovenian", native: "Slovenščina" },
  { code: "sm", name: "Samoan", native: "Gagana Samoa" },
  { code: "sn", name: "Shona", native: "chiShona" },
  { code: "so", name: "Somali", native: "Soomaali" },
  { code: "sq", name: "Albanian", native: "Shqip" },
  { code: "sr", name: "Serbian", native: "Српски" },
  { code: "st", name: "Sesotho", native: "Sesotho" },
  { code: "su", name: "Sundanese", native: "Basa Sunda" },
  { code: "sw", name: "Swahili", native: "Kiswahili" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "tg", name: "Tajik", native: "Тоҷикӣ" },
  { code: "ur", name: "Urdu", native: "اردو" },
  { code: "uz", name: "Uzbek", native: "O‘zbek" },
  { code: "xh", name: "Xhosa", native: "isiXhosa" },
  { code: "yi", name: "Yiddish", native: "ייִדיש" },
  { code: "yo", name: "Yoruba", native: "Yorùbá" },
  { code: "zu", name: "Zulu", native: "isiZulu" },
  { code: "pt-BR", name: "Portuguese (Brazil)", native: "Português (Brasil)" },
  { code: "fil", name: "Filipino", native: "Filipino" },
  { code: "nb", name: "Norwegian Bokmål", native: "Norsk bokmål" },
  { code: "ak", name: "Akan", native: "Akan" },
  { code: "ay", name: "Aymara", native: "Aymar aru" },
  { code: "bho", name: "Bhojpuri", native: "भोजपुरी" },
  { code: "brx", name: "Bodo", native: "बड़ो" },
  { code: "ckb", name: "Kurdish (Sorani)", native: "کوردیی ناوەندی" },
  { code: "doi", name: "Dogri", native: "डोगरी" },
  { code: "dv", name: "Dhivehi", native: "ދިވެހި" },
  { code: "ee", name: "Ewe", native: "Eʋegbe" },
  { code: "ff", name: "Fulfulde", native: "Fulfulde" },
  { code: "gn", name: "Guarani", native: "Guarani" },
  { code: "gom", name: "Konkani", native: "कोंकणी" },
  { code: "ilo", name: "Ilocano", native: "Ilokano" },
  { code: "kok", name: "Konkani (Goan)", native: "कोंकणी" },
  { code: "kri", name: "Krio", native: "Krio" },
  { code: "lg", name: "Luganda", native: "Luganda" },
  { code: "ln", name: "Lingala", native: "Lingála" },
  { code: "mai", name: "Maithili", native: "मैथिली" },
  { code: "mni", name: "Manipuri", native: "মৈতৈলোন্" },
  { code: "nso", name: "Northern Sotho", native: "Sepedi" },
  { code: "om", name: "Oromo", native: "Afaan Oromoo" },
  { code: "qu", name: "Quechua", native: "Runasimi" },
  { code: "rw", name: "Kinyarwanda", native: "Ikinyarwanda" },
  { code: "sa", name: "Sanskrit", native: "संस्कृतम्" },
  { code: "sd", name: "Sindhi", native: "سنڌي" },
  { code: "si", name: "Sinhala", native: "සිංහල" },
  { code: "ts", name: "Tsonga", native: "Xitsonga" },
  { code: "tt", name: "Tatar", native: "Татарча" },
  { code: "ug", name: "Uyghur", native: "ئۇيغۇرچە" },
  { code: "wo", name: "Wolof", native: "Wolof" }
];

export const DEFAULTS: Settings = {
  targetLang: "zh-TW",
  sourceLang: "auto",
  trigger: "auto",
  enableTts: true,
  skipInputs: true,
  maxChars: 2000,
  appearance: "system",
  accentColor: "#1a73e8",
  uiLocale: "en",
  translator: "google",
  llmProvider: "openai",
  llmEndpoint: "",
  llmModel: "",
  enableHistory: true,
  disabledSites: []
};

export const LLM_DEFAULTS: Record<
  Settings["llmProvider"],
  { endpoint: string; model: string }
> = {
  openai: {
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-5.6-luna"
  },
  "openai-responses": {
    endpoint: "https://api.openai.com/v1/responses",
    model: "gpt-5.6-luna"
  },
  claude: {
    endpoint: "https://api.anthropic.com/v1/messages",
    model: "claude-haiku-5-5"
  },
  gemini: {
    endpoint: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-3.5-flash-lite"
  },
  deepseek: {
    endpoint: "https://api.deepseek.com/v1/chat/completions",
    model: "deepseek-flash"
  },
  openrouter: {
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "deepseek/deepseek-v4-flash"
  },
  ollama: {
    endpoint: "http://localhost:11434/v1/chat/completions",
    model: "qwen3:4b"
  },
  custom: {
    endpoint: "",
    model: ""
  }
};

/** Wire protocol behind each preset. */
export function llmProtocol(provider: Settings["llmProvider"]): "openai" | "responses" | "claude" | "gemini" {
  if (provider === "claude") return "claude";
  if (provider === "gemini") return "gemini";
  if (provider === "openai-responses") return "responses";
  return "openai";
}

export const ACCENT_PRESETS = [
  "#1a73e8",
  "#0b57d0",
  "#137333",
  "#c5221f",
  "#e37400",
  "#9334e6",
  "#5b7a99",
  "#d93025"
];

export const THEMES: Record<ColorScheme, ThemeTokens> = {
  light: {
    scheme: "light",
    bg: "#f0f4f9",
    surface: "#ffffff",
    surface2: "#f8fafc",
    text: "#1f1f1f",
    muted: "#5f6368",
    border: "#dbe1ea",
    accent: "#0b57d0",
    accentText: "#ffffff",
    success: "#137333",
    danger: "#b3261e",
    shadow: "0 1px 2px rgba(31,31,31,.06), 0 12px 32px rgba(31,31,31,.08)"
  },
  dark: {
    scheme: "dark",
    bg: "#0f1113",
    surface: "#1a1c1e",
    surface2: "#222529",
    text: "#e3e3e3",
    muted: "#c4c7c5",
    border: "#3c4043",
    accent: "#a8c7fa",
    accentText: "#062e6f",
    success: "#81c995",
    danger: "#f2b8b5",
    shadow: "0 12px 32px rgba(0,0,0,.42)"
  }
};

export const POS_MAP: Record<string, string> = {
  noun: "noun",
  verb: "verb",
  adjective: "adjective",
  adverb: "adverb",
  preposition: "preposition",
  conjunction: "conjunction",
  pronoun: "pronoun",
  interjection: "interjection",
  particle: "particle",
  determiner: "determiner",
  article: "article",
  numeral: "numeral",
  prefix: "prefix",
  suffix: "suffix",
  abbreviation: "abbreviation",
  phrase: "phrase",
  "auxiliary verb": "auxiliary verb",
  名詞: "noun",
  动词: "verb",
  動詞: "verb",
  形容词: "adjective",
  形容詞: "adjective",
  副词: "adverb",
  副詞: "adverb",
  介词: "preposition",
  介詞: "preposition",
  介系詞: "preposition",
  连词: "conjunction",
  連接詞: "conjunction",
  代词: "pronoun",
  代名詞: "pronoun",
  感叹词: "interjection",
  感嘆詞: "interjection",
  助词: "particle",
  助詞: "particle",
  冠词: "article",
  冠詞: "article",
  数词: "numeral",
  數詞: "numeral",
  缩写: "abbreviation",
  縮寫: "abbreviation",
  短语: "phrase",
  片語: "phrase",
  助动词: "auxiliary verb",
  助動詞: "auxiliary verb"
};

export function normalizePos(pos: unknown): string {
  const raw = String(pos || "").trim();
  if (!raw) return "";
  return POS_MAP[raw] || POS_MAP[raw.toLowerCase()] || raw.toLowerCase();
}

export function languageName(code: string, locale?: string): string {
  const item = LANGUAGES.find((entry) => entry.code === code);
  if (!item) return code || "";
  const resolved = locale ? resolveUiLocale(locale) : resolveUiLocale();
  return resolved.startsWith("zh") ? item.native : item.name;
}

export function languageBanner(code: string, locale?: string): string {
  const item = LANGUAGES.find((entry) => entry.code === code);
  if (!item || item.code === "auto") return "";
  return languageName(item.code, locale).toUpperCase();
}

export function normalizeLang(code?: string | null): string {
  if (!code || code === "auto") return "auto";
  const lower = String(code).toLowerCase().replace(/_/g, "-");
  if (lower === "iw") return "he";
  if (lower === "jv") return "jw";
  if (lower === "tl") return "fil";
  if (lower === "pt-br") return "pt-BR";
  if (lower === "nb" || lower === "nn") return "nb";
  if (lower === "zh-tw" || lower === "zh-hant" || lower === "zh-cht") return "zh-TW";
  if (lower === "zh-cn" || lower === "zh" || lower === "zh-hans" || lower === "zh-chs") {
    return "zh-CN";
  }
  const match = LANGUAGES.find((item) => item.code.toLowerCase() === lower);
  return match ? match.code : lower;
}

export function ttsLang(code?: string | null): string {
  const normalized = normalizeLang(code);
  if (normalized === "auto") return "en";
  if (normalized === "fil") return "tl";
  if (normalized === "nb") return "no";
  return normalized;
}

export const GOOGLE_TTS_LIMIT = 180;

/** Truncate by Unicode code points (avoids splitting surrogate pairs). */
export function truncateCodePoints(text: string, max: number): string {
  const value = String(text || "");
  if (max <= 0 || value.length <= max) return value;
  return Array.from(value).slice(0, max).join("");
}

export function googleTtsUrl(text: string, lang?: string | null): string {
  const params = new URLSearchParams({
    ie: "UTF-8",
    q: truncateCodePoints(text, GOOGLE_TTS_LIMIT),
    tl: ttsLang(lang),
    client: "tw-ob"
  });
  return `https://translate.google.com/translate_tts?${params.toString()}`;
}

export function sameLanguage(source: string | undefined, target: string | undefined): boolean {
  const sl = normalizeLang(source);
  const tl = normalizeLang(target);
  if (!tl || tl === "auto") return false;
  if (!sl || sl === "auto") return false;
  return sl.toLowerCase() === tl.toLowerCase();
}

export function compactText(value: unknown): string {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function isNoOpTranslation(original: unknown, translated: unknown): boolean {
  const source = compactText(original);
  const target = compactText(translated);
  return Boolean(source) && source === target;
}

/** MyMemory returns these as translatedText when source and target match. */
export function isSameLanguageTranslationError(text: unknown): boolean {
  const sample = compactText(text);
  if (!sample) return false;
  return /PLEASE SELECT TWO DISTINCT LANGUAGES/i.test(sample);
}

export function isSameLanguageErrorMessage(message: unknown): boolean {
  const sample = compactText(message);
  if (!sample) return false;
  if (isSameLanguageTranslationError(sample)) return true;
  return (
    /source and target language are the same/i.test(sample) ||
    /來源與目標語言相同/.test(sample)
  );
}

function countMatches(text: string, pattern: RegExp): number {
  return (text.match(pattern) || []).length;
}

/**
 * Cheap script heuristic for “selection already looks like this language”.
 * Only reliable for script-distinct targets (see canPreHideByScript).
 */
export function textLooksLikeLanguage(text: string, lang: string | undefined): boolean {
  const tl = normalizeLang(lang);
  if (!tl || tl === "auto") return false;
  const sample = compactText(text);
  if (!sample) return false;

  const han = countMatches(sample, /\p{Script=Han}/gu);
  const hiragana = countMatches(sample, /\p{Script=Hiragana}/gu);
  const katakana = countMatches(sample, /\p{Script=Katakana}/gu);
  const hangul = countMatches(sample, /\p{Script=Hangul}/gu);
  const latin = countMatches(sample, /\p{Script=Latin}/gu);
  const cyrillic = countMatches(sample, /\p{Script=Cyrillic}/gu);
  const arabic = countMatches(sample, /\p{Script=Arabic}/gu);
  const thai = countMatches(sample, /\p{Script=Thai}/gu);
  const hebrew = countMatches(sample, /\p{Script=Hebrew}/gu);
  const total = han + hiragana + katakana + hangul + latin + cyrillic + arabic + thai + hebrew;
  if (total === 0) return false;
  const share = (n: number) => n / total;
  const cjkOther = hiragana + katakana + hangul;

  if (tl === "zh-TW" || tl === "zh-CN") {
    return share(han) >= 0.5 && share(cjkOther) < 0.12;
  }
  if (tl === "ja") {
    return share(hiragana + katakana) >= 0.12 || (share(han) >= 0.35 && share(hiragana + katakana) >= 0.05);
  }
  if (tl === "ko") return share(hangul) >= 0.45;
  if (tl === "ru" || tl === "uk") return share(cyrillic) >= 0.5;
  if (tl === "ar") return share(arabic) >= 0.5;
  if (tl === "th") return share(thai) >= 0.5;
  if (tl === "he") return share(hebrew) >= 0.5;
  // Latin-script targets (en, es, fr, …) — shared across many languages.
  return share(latin) >= 0.55 && share(han + cjkOther) < 0.2;
}

/**
 * Pre-hide before an API call is only safe when the target script is distinctive.
 * Skip Latin (shared by en/es/fr/…) and Han (zh-CN vs zh-TW need conversion).
 */
export function canPreHideByScript(lang: string | undefined): boolean {
  const tl = normalizeLang(lang);
  return tl === "ja" || tl === "ko" || tl === "ru" || tl === "uk" || tl === "ar" || tl === "th" || tl === "he";
}

/**
 * True when the text has meaningful amounts of two or more major scripts
 * (e.g. English terms with Chinese glosses). Used to keep the bubble after
 * a same-language / no-op result that would otherwise auto-hide.
 */
export function isMixedScript(text: string): boolean {
  const sample = compactText(text);
  if (!sample) return false;
  const latin = countMatches(sample, /\p{Script=Latin}/gu);
  // Require enough Latin letters so a lone brand glyph in Chinese (e.g. "A 級")
  // does not count as a bilingual glossary selection.
  if (latin < 4) return false;
  const han = countMatches(sample, /\p{Script=Han}/gu);
  const kana = countMatches(sample, /\p{Script=Hiragana}/gu) + countMatches(sample, /\p{Script=Katakana}/gu);
  const hangul = countMatches(sample, /\p{Script=Hangul}/gu);
  const cyrillic = countMatches(sample, /\p{Script=Cyrillic}/gu);
  const arabic = countMatches(sample, /\p{Script=Arabic}/gu);
  const thai = countMatches(sample, /\p{Script=Thai}/gu);
  const hebrew = countMatches(sample, /\p{Script=Hebrew}/gu);
  return (
    han >= 2 ||
    kana >= 2 ||
    hangul >= 2 ||
    cyrillic >= 2 ||
    arabic >= 2 ||
    thai >= 2 ||
    hebrew >= 2
  );
}

export function shouldHideTranslation(
  sourceLang: string | undefined,
  targetLang: string | undefined,
  original?: unknown,
  translated?: unknown
): boolean {
  const postResult = original !== undefined && translated !== undefined;
  if (sameLanguage(sourceLang, targetLang)) {
    // Post-result: keep mixed bilingual selections (Google often detects them as
    // already being the target, e.g. en+zh glossary → zh-TW).
    if (postResult && isMixedScript(String(original))) return false;
    return true;
  }
  if (postResult && isNoOpTranslation(original, translated)) {
    if (isMixedScript(String(original))) return false;
    return true;
  }
  // Before translate: hide when auto-detect would likely match the target.
  if (original !== undefined && translated === undefined) {
    const sl = normalizeLang(sourceLang);
    const tl = normalizeLang(targetLang);
    if ((!sl || sl === "auto") && tl && tl !== "auto" && !isMixedScript(String(original))) {
      if (canPreHideByScript(tl) && textLooksLikeLanguage(String(original), tl)) {
        return true;
      }
      // Han targets never pre-hide: zh-CN ↔ zh-TW conversion is a real
      // translation, and script alone cannot tell simplified from traditional.
    }
  }
  return false;
}

export function stripTags(html: unknown): string {
  return String(html)
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
}

export function unique(items: Array<string | null | undefined>): string[] {
  return [...new Set((items || []).filter((item): item is string => Boolean(item)))];
}

export function parseGoogleResult(
  data: unknown,
  original: string,
  sl: string,
  tl: string
): TranslateResult {
  const root = Array.isArray(data) ? data : [];
  const sentences = Array.isArray(root[0]) ? root[0] : [];
  const translated = sentences
    .map((item) => (Array.isArray(item) ? item[0] : ""))
    .filter(Boolean)
    .join("");
  const detected = normalizeLang((root[2] as string) || sl);
  const sourceText =
    sentences
      .map((item) => (Array.isArray(item) ? item[1] : ""))
      .filter(Boolean)
      .join("") || original;

  const dictionary: DictionaryItem[] = [];
  if (Array.isArray(root[1])) {
    for (const entry of root[1]) {
      if (!Array.isArray(entry)) continue;
      dictionary.push({
        pos: normalizePos(entry[0]),
        terms: Array.isArray(entry[1]) ? entry[1].filter(Boolean) : [],
        entries: Array.isArray(entry[2])
          ? entry[2].map((item: unknown) => {
              const row = Array.isArray(item) ? item : [];
              return {
                word: String(row[0] || ""),
                reverse: Array.isArray(row[1]) ? row[1].map(String) : [],
                score: typeof row[3] === "number" ? row[3] : null
              };
            })
          : []
      });
    }
  }

  const definitions: DefinitionGroup[] = [];
  if (Array.isArray(root[12])) {
    for (const entry of root[12]) {
      if (!Array.isArray(entry)) continue;
      definitions.push({
        pos: normalizePos(entry[0]),
        items: Array.isArray(entry[1])
          ? entry[1].map((item: unknown) => {
              const row = Array.isArray(item) ? item : [];
              return {
                definition: String(row[0] || ""),
                example: String(row[2] || "")
              };
            })
          : []
      });
    }
  }

  const examples: string[] = [];
  const exampleRoot = Array.isArray(root[13]) ? root[13][0] : null;
  if (Array.isArray(exampleRoot)) {
    for (const item of exampleRoot.slice(0, 3)) {
      const html = Array.isArray(item) ? item[0] : "";
      if (html) examples.push(stripTags(html));
    }
  }

  const alternatives: string[] = [];
  // dt=ss synonyms: [[pos, [[syn, ...], ...]], ...]
  if (Array.isArray(root[11])) {
    for (const group of root[11]) {
      const rows = Array.isArray(group) && Array.isArray(group[1]) ? group[1] : [];
      for (const row of rows) {
        const syns = Array.isArray(row) && Array.isArray(row[0]) ? row[0] : [];
        for (const syn of syns) if (typeof syn === "string" && syn) alternatives.push(syn);
      }
    }
  }
  if (Array.isArray(root[5])) {
    for (const chunk of root[5]) {
      const words = Array.isArray(chunk?.[2])
        ? chunk[2].map((item: unknown) => (Array.isArray(item) ? item[0] : "")).filter(Boolean)
        : [];
      if (words.length) alternatives.push(...words.slice(0, 5));
    }
  }

  // dt=rm transliteration rows: [null, null, targetTranslit, sourceTranslit]
  let phonetic = "";
  let transliteration = "";
  for (const item of sentences) {
    if (!Array.isArray(item)) continue;
    if (!transliteration && typeof item[2] === "string" && item[2]) transliteration = item[2];
    if (!phonetic && typeof item[3] === "string" && item[3]) phonetic = item[3];
  }

  return {
    phonetic: phonetic || undefined,
    transliteration: transliteration || undefined,
    original: sourceText,
    // Keep empty when Google returned no sentences — callers must treat as error,
    // not as a no-op hide (translated === original).
    translated,
    sourceLang: detected === "auto" ? sl : detected,
    targetLang: tl,
    dictionary,
    definitions,
    examples,
    alternatives: unique(alternatives).slice(0, 8),
    provider: "google"
  };
}

export function clampChannel(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(rgb: unknown): string {
  if (!rgb) return "";
  if (typeof rgb === "string") return normalizeHex(rgb);
  if (!Array.isArray(rgb) || rgb.length < 3) return "";
  const hex = rgb
    .slice(0, 3)
    .map((item) => clampChannel(item).toString(16).padStart(2, "0"))
    .join("");
  return `#${hex}`;
}

export function normalizeHex(value: unknown): string {
  const raw = String(value || "").trim();
  const short = raw.match(/^#([0-9a-f]{3})$/i);
  if (short) {
    return `#${short[1]
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toLowerCase()}`;
  }
  const full = raw.match(/^#([0-9a-f]{6})$/i);
  return full ? `#${full[1].toLowerCase()}` : "";
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16)
  ];
}

export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1;
  const linear = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function mixHex(a: string, b: string, amount: number): string {
  const left = hexToRgb(a);
  const right = hexToRgb(b);
  if (!left || !right) return normalizeHex(a) || normalizeHex(b);
  const t = Math.max(0, Math.min(1, amount));
  return rgbToHex(left.map((channel, index) => channel + (right[index] - channel) * t));
}

export function contrastText(bg: string): string {
  return luminance(bg) > 0.45 ? "#1f1f1f" : "#ffffff";
}

export function systemScheme(): ColorScheme {
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function chromeThemeColors(theme: ChromeThemeLike | null | undefined): ChromeThemeColors {
  const colors = theme?.colors || {};
  return {
    bg: rgbToHex(colors.ntp_background || colors.frame || colors.toolbar),
    surface: rgbToHex(colors.toolbar || colors.ntp_background || colors.frame),
    text: rgbToHex(colors.ntp_text || colors.tab_text || colors.bookmark_text || colors.tab_background_text),
    accent: rgbToHex(colors.button_background || colors.frame || colors.toolbar)
  };
}

export function resolveTheme(settings: Partial<Settings> = {}, chromeTheme: ChromeThemeLike | null = null): ThemeTokens {
  const appearance = settings.appearance || DEFAULTS.appearance;
  const customAccent = normalizeHex(settings.accentColor) || DEFAULTS.accentColor;
  let scheme: ColorScheme | AppearanceLike = appearance;
  if (appearance === "system" || appearance === "chrome") scheme = systemScheme();

  const chromeColors = appearance === "chrome" ? chromeThemeColors(chromeTheme) : emptyChromeColors();
  if (appearance === "chrome" && chromeColors.bg) {
    scheme = luminance(chromeColors.bg) < 0.45 ? "dark" : "light";
  }

  const resolvedScheme: ColorScheme = scheme === "dark" ? "dark" : "light";
  const base: ThemeTokens = { ...THEMES[resolvedScheme] };
  if (chromeColors.bg) base.bg = chromeColors.bg;
  if (chromeColors.surface) base.surface = chromeColors.surface;
  if (chromeColors.text) {
    base.text = chromeColors.text;
    base.muted = mixHex(chromeColors.text, base.bg, 0.35);
  }
  if (appearance === "chrome" && chromeColors.surface) {
    base.surface2 = mixHex(chromeColors.surface, resolvedScheme === "dark" ? "#000000" : "#ffffff", 0.08);
    base.border = mixHex(chromeColors.surface, resolvedScheme === "dark" ? "#ffffff" : "#000000", 0.16);
  }

  const accent = appearance === "chrome" && chromeColors.accent ? chromeColors.accent : customAccent;
  base.accent = accent;
  base.accentText = contrastText(accent);
  base.scheme = resolvedScheme;
  return base;
}

type AppearanceLike = ColorScheme | "system" | "chrome";

function emptyChromeColors(): ChromeThemeColors {
  return { bg: "", surface: "", text: "", accent: "" };
}

export function applyTheme(
  settings: Partial<Settings>,
  chromeTheme: ChromeThemeLike | null,
  root?: HTMLElement | null
): ThemeTokens {
  if (!root || !root.style) return resolveTheme(settings, chromeTheme);
  const tokens = resolveTheme(settings, chromeTheme);
  const map: Record<string, string> = {
    bg: tokens.bg,
    surface: tokens.surface,
    surface2: tokens.surface2,
    text: tokens.text,
    muted: tokens.muted,
    border: tokens.border,
    accent: tokens.accent,
    "accent-text": tokens.accentText,
    success: tokens.success,
    danger: tokens.danger,
    shadow: tokens.shadow
  };
  Object.entries(map).forEach(([key, value]) => {
    root.style.setProperty(`--st-${key}`, value);
  });
  root.style.colorScheme = tokens.scheme;
  if (root.dataset) root.dataset.theme = tokens.scheme;
  if (root === document.documentElement) {
    document.body?.setAttribute("data-theme", tokens.scheme);
  }
  return tokens;
}

export function languageOptionsHtml(
  includeAuto: boolean,
  locale?: string,
  recent: string[] = [],
  recentLabel = "Recent",
  allLabel = "All languages"
): string {
  const items = includeAuto ? LANGUAGES : LANGUAGES.filter((item) => item.code !== "auto");
  const option = (item: Language) =>
    `<option value="${item.code}">${escapeHtml(languageName(item.code, locale))}</option>`;
  const recentItems = unique(recent.map((code) => normalizeLang(code)))
    .map((code) => items.find((item) => item.code === code))
    .filter((item): item is Language => Boolean(item) && item!.code !== "auto")
    .slice(0, 5);
  if (!recentItems.length) return items.map(option).join("");
  const rest = items.filter((item) => !recentItems.includes(item));
  return (
    `<optgroup label="${escapeAttr(recentLabel)}">${recentItems.map(option).join("")}</optgroup>` +
    `<optgroup label="${escapeAttr(allLabel)}">${rest.map(option).join("")}</optgroup>`
  );
}

export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function escapeAttr(value: unknown): string {
  return escapeHtml(value).replace(/'/g, "&#39;");
}

export function googleTranslateUrl(text: string, sl: string, tl: string): string {
  const params = new URLSearchParams({
    sl: sl || "auto",
    tl: tl || "zh-TW",
    text
  });
  return `https://translate.google.com/?${params.toString()}`;
}

export function toStorage(value: Partial<Settings> | Settings): { [key: string]: unknown } {
  return { ...(value as unknown as { [key: string]: unknown }) };
}

export function llmDefaults(provider: Settings["llmProvider"]): { endpoint: string; model: string } {
  return LLM_DEFAULTS[provider] || LLM_DEFAULTS.openai;
}

export function sanitizeHttpUrl(value: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol === "https:") return url.toString();
    // Plain http would leak the API key and selected text; allow local nodes only.
    if (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
    ) {
      return url.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function originPattern(url: string): string {
  const parsed = new URL(url);
  return `${parsed.origin}/*`;
}


export const MAX_CHARS_HARD = 5000;
export const MAX_CHARS_MIN = 100;

export function clampMaxChars(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return DEFAULTS.maxChars;
  return Math.min(Math.max(Math.floor(n), MAX_CHARS_MIN), MAX_CHARS_HARD);
}

export function codePointLength(text: string): number {
  return Array.from(String(text || "")).length;
}

/** Decide whether a selection exceeds the character limit before sending anything. */
export function charLimitDecision(
  text: string,
  maxChars: unknown
): { over: boolean; count: number; limit: number; limited: string } {
  const limit = clampMaxChars(maxChars);
  const count = codePointLength(text);
  return { over: count > limit, count, limit, limited: truncateCodePoints(text, limit) };
}

/** Normalize whitespace while preserving paragraph line breaks. */
export function normalizeTextPreserve(value: unknown): string {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isRtlLang(code: string | undefined): boolean {
  const lang = normalizeLang(code);
  return ["ar", "he", "fa", "ur", "ps", "yi", "ckb", "sd", "ug", "dv"].includes(lang);
}

const SIMPLIFIED_ONLY = "这们个为国时过进远运还对开关闭问间闻阅队阳阴际陆陈随难雾静页顶项顺须顾顿颁颂预领频题颜风飞饭饮饰饱饲饶馆馈馒马驱驳驻驶驾骂骄骆验骑骗骚骤骨骸髅鱼鲁鲜鲸鸟鸡鸣鸥鸭鹅鹏鹤鹰鹿麦麻黄黑默";
const TRADITIONAL_ONLY = "這們個為國時過進遠運還對開關閉問間聞閱隊陽陰際陸陳隨難霧靜頁頂項順須顧頓頒頌預領頻題顏風飛飯飲飾飽飼饒館饋饅馬驅駁駐駛駕罵驕駱驗騎騙騷驟骨骸髏魚魯鮮鯨鳥雞鳴鷗鴨鵝鵬鶴鷹鹿麥麻黃黑默麼麼裡裏點萬與專東絲丟兩嚴喪豐臨為麗舉麼義烏樂喬習鄉書買亂爭於虧亞產畝親褻褻";

function countCharsIn(text: string, set: string): number {
  let n = 0;
  for (const ch of text) if (set.includes(ch)) n += 1;
  return n;
}

const LATIN_STOPWORDS: Record<string, string[]> = {
  en: ["the", "and", "is", "of", "to", "in", "that", "it", "was", "for", "on", "are", "with", "as", "this"],
  es: ["el", "la", "de", "que", "los", "del", "las", "por", "con", "una", "para", "está", "como"],
  fr: ["le", "la", "de", "et", "les", "des", "est", "une", "dans", "que", "qui", "pour", "pas"],
  de: ["der", "die", "und", "ist", "das", "den", "von", "mit", "sich", "des", "auf", "für", "ist"],
  pt: ["o", "a", "de", "e", "do", "da", "em", "um", "para", "com", "não", "uma", "os"],
  it: ["il", "di", "che", "e", "la", "per", "un", "in", "con", "del", "sono", "le"],
  nl: ["de", "het", "een", "van", "ik", "te", "dat", "die", "in", "een", "hij", "het", "niet"],
  id: ["yang", "dan", "di", "untuk", "tidak", "ini", "dengan", "dari", "adalah", "akan"],
  vi: ["của", "và", "là", "trong", "không", "có", "người", "được", "cho", "một"],
  tr: ["bir", "ve", "bu", "da", "de", "için", "çok", "en", "ne", "kadar"]
};

/**
 * Best-effort source-language detection from script + stopwords.
 * Used when an engine (LLM/MyMemory/Chrome) does not report the source,
 * so TTS voice / swap / more-link use the real language instead of "auto".
 */
export function detectLanguage(text: string): string {
  const sample = compactText(text);
  if (!sample) return "auto";
  const han = countMatches(sample, /\p{Script=Han}/gu);
  const kana = countMatches(sample, /[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  const hangul = countMatches(sample, /\p{Script=Hangul}/gu);
  const cyrillic = countMatches(sample, /\p{Script=Cyrillic}/gu);
  const arabic = countMatches(sample, /\p{Script=Arabic}/gu);
  const hebrew = countMatches(sample, /\p{Script=Hebrew}/gu);
  const thai = countMatches(sample, /\p{Script=Thai}/gu);
  const greek = countMatches(sample, /\p{Script=Greek}/gu);
  const devanagari = countMatches(sample, /\p{Script=Devanagari}/gu);
  const latin = countMatches(sample, /\p{Script=Latin}/gu);
  const total = han + kana + hangul + cyrillic + arabic + hebrew + thai + greek + devanagari + latin;
  if (total === 0) return "auto";
  if (kana >= 1 && kana / total >= 0.08) return "ja";
  if (hangul / total >= 0.3) return "ko";
  if (han / total >= 0.3) {
    const simp = countCharsIn(sample, SIMPLIFIED_ONLY);
    const trad = countCharsIn(sample, TRADITIONAL_ONLY);
    if (simp > trad) return "zh-CN";
    if (trad > simp) return "zh-TW";
    return "zh-TW";
  }
  if (cyrillic / total >= 0.3) {
    if (/[іїєґІЇЄҐ]/.test(sample)) return "uk";
    if (/[ўЎ]/.test(sample)) return "be";
    if (/[ѓќЃЌ]/.test(sample)) return "mk";
    return "ru";
  }
  if (arabic / total >= 0.3) {
    if (/[پچگژ]/.test(sample)) return "fa";
    if (/[ٹڈڑے]/.test(sample)) return "ur";
    return "ar";
  }
  if (hebrew / total >= 0.3) return "he";
  if (thai / total >= 0.3) return "th";
  if (greek / total >= 0.3) return "el";
  if (devanagari / total >= 0.3) return "hi";
  if (latin / total >= 0.4) {
    const words = sample.toLowerCase().split(/[^a-zà-ÿ']+/).filter(Boolean);
    let best = "en";
    let bestScore = 0;
    for (const [lang, stops] of Object.entries(LATIN_STOPWORDS)) {
      const score = words.filter((w) => stops.includes(w)).length;
      if (score > bestScore) {
        bestScore = score;
        best = lang;
      }
    }
    if (/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/.test(sample.toLowerCase())) return "vi";
    if (/[ğışİ]/.test(sample)) return "tr";
    if (/[ñ¿¡]/.test(sample) && best === "en") return "es";
    if (/[äöüß]/.test(sample.toLowerCase()) && best === "en") return "de";
    if (/[àâçéèêëîïôûù]/.test(sample.toLowerCase()) && best === "en") return "fr";
    return best;
  }
  return "auto";
}

/** Split text into TTS chunks (sentence-aware, each ≤ limit code points). */
export function chunkTextForTts(text: string, limit = GOOGLE_TTS_LIMIT): string[] {
  const clean = normalizeTextPreserve(text).replace(/\n+/g, " ");
  if (!clean) return [];
  const sentences = clean.match(/[^.!?。！？;；\n]+[.!?。！？;；]?/g) || [clean];
  const chunks: string[] = [];
  let current = "";
  const pushLong = (piece: string) => {
    let rest = piece;
    while (codePointLength(rest) > limit) {
      const head = truncateCodePoints(rest, limit);
      const cut = Math.max(head.lastIndexOf(" "), head.lastIndexOf("，"), head.lastIndexOf(","));
      const take = cut > limit * 0.4 ? head.slice(0, cut) : head;
      chunks.push(take.trim());
      rest = rest.slice(take.length).trim();
    }
    if (rest) current = rest;
  };
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (codePointLength(sentence) > limit) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      pushLong(sentence);
      continue;
    }
    const joined = current ? `${current} ${sentence}` : sentence;
    if (codePointLength(joined) <= limit) {
      current = joined;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

/** Bounded LRU cache (pure logic, unit-tested). */
export class LruCache<V> {
  private map = new Map<string, V>();
  private capacity: number;
  constructor(capacity = 200) {
    this.capacity = capacity;
  }
  get(key: string): V | undefined {
    const value = this.map.get(key);
    if (value === undefined) return undefined;
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }
  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value as string;
      this.map.delete(oldest);
    }
  }
  get size(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
}

const APPEARANCES = ["light", "dark", "system", "chrome"];
const TRIGGERS = ["auto", "button"];
const TRANSLATORS = ["google", "llm", "chrome"];
const LLM_PROVIDERS = ["openai", "openai-responses", "claude", "gemini", "deepseek", "openrouter", "ollama", "custom"];

/** Validate untrusted stored settings; unknown/invalid values fall back to defaults. */
export function sanitizeSettings(raw: unknown): Settings {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(value: unknown, allowed: string[], fallback: T): T =>
    typeof value === "string" && allowed.includes(value) ? (value as T) : fallback;
  const langOr = (value: unknown, fallback: string, allowAuto: boolean): string => {
    const normalized = normalizeLang(typeof value === "string" ? value : "");
    if (!normalized || normalized === "auto") return allowAuto ? "auto" : fallback;
    return LANGUAGES.some((item) => item.code === normalized) ? normalized : fallback;
  };
  return {
    targetLang: langOr(input.targetLang, DEFAULTS.targetLang, false),
    sourceLang: langOr(input.sourceLang, DEFAULTS.sourceLang, true),
    trigger: pick(input.trigger, TRIGGERS, DEFAULTS.trigger),
    enableTts: typeof input.enableTts === "boolean" ? input.enableTts : DEFAULTS.enableTts,
    skipInputs: typeof input.skipInputs === "boolean" ? input.skipInputs : DEFAULTS.skipInputs,
    maxChars: clampMaxChars(input.maxChars),
    appearance: pick(input.appearance, APPEARANCES, DEFAULTS.appearance),
    accentColor: normalizeHex(input.accentColor) || DEFAULTS.accentColor,
    uiLocale: input.uiLocale === "zh-TW" ? "zh-TW" : "en",
    translator: pick(input.translator, TRANSLATORS, DEFAULTS.translator),
    llmProvider: pick(input.llmProvider, LLM_PROVIDERS, DEFAULTS.llmProvider),
    llmEndpoint: typeof input.llmEndpoint === "string" ? sanitizeHttpUrl(input.llmEndpoint) : "",
    llmModel: typeof input.llmModel === "string" ? input.llmModel.trim().slice(0, 200) : "",
    enableHistory: typeof input.enableHistory === "boolean" ? input.enableHistory : DEFAULTS.enableHistory,
    disabledSites: Array.isArray(input.disabledSites)
      ? unique(
          input.disabledSites
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0])
            .filter(Boolean)
        ).slice(0, 200)
      : []
  };
}

export function isSiteDisabled(disabledSites: string[] | undefined, hostname: string): boolean {
  const host = String(hostname || "").toLowerCase();
  return Boolean(host) && (disabledSites || []).some((site) => host === site || host.endsWith(`.${site}`));
}


/** Map our language codes to what each provider's endpoint expects. */
export function providerLang(code: string, provider: "google" | "mymemory" | "tts" | "chrome"): string {
  const lang = normalizeLang(code);
  if (lang === "auto") return provider === "mymemory" ? "Autodetect" : "auto";
  if (provider === "google") {
    if (lang === "fil") return "tl";
    if (lang === "nb") return "no";
    return lang;
  }
  if (provider === "mymemory") {
    if (lang === "fil") return "tl";
    if (lang === "jw") return "jv";
    if (lang === "nb" || lang === "no") return "nb";
    return lang;
  }
  if (provider === "chrome") {
    if (lang === "fil") return "tl";
    if (lang === "jw") return "jv";
    if (lang === "no") return "nb";
    return lang;
  }
  return lang;
}
