import type { Settings, UiLocale } from "./types.ts";

/** Keys used by the content-script bubble only (keeps the page bundle small). */
export type ContentMessageKey =
  | "bubbleTranslate"
  | "bubbleSourceLang"
  | "bubbleTargetLang"
  | "bubbleSwap"
  | "bubbleClose"
  | "bubbleTranslating"
  | "bubbleSpeakSource"
  | "bubbleSpeakTarget"
  | "bubbleOptions"
  | "bubbleMore"
  | "bubbleTruncated"
  | "popupFailed"
  | "errorMissing"
  | "errorTimeout"
  | "bubbleCopy"
  | "bubbleCopied"
  | "bubbleFavorite"
  | "bubbleFavorited"
  | "bubbleCompare"
  | "bubbleComparing"
  | "bubbleReplace"
  | "bubbleDisableSite"
  | "bubbleEnableSite"
  | "bubbleDefinitions"
  | "bubbleExamples"
  | "bubbleAlternatives"
  | "bubbleTooLong"
  | "bubbleTranslateFirst"
  | "recentLangs"
  | "allLangs"
  | "errorSpeak";

type ContentCatalog = Record<ContentMessageKey, string>;

const ZH: ContentCatalog = {
  bubbleTranslate: "翻譯選取文字",
  bubbleSourceLang: "來源語言",
  bubbleTargetLang: "目標語言",
  bubbleSwap: "交換語言",
  bubbleClose: "關閉",
  bubbleTranslating: "翻譯中…",
  bubbleSpeakSource: "朗讀原文",
  bubbleSpeakTarget: "朗讀譯文",
  bubbleOptions: "擴充功能選項",
  bubbleMore: "更多 »",
  bubbleTruncated: "已截斷至 MAX 字元",
  popupFailed: "翻譯失敗",
  errorMissing: "找不到譯文",
  errorTimeout: "翻譯逾時，請再試一次",
  bubbleCopy: "複製譯文",
  bubbleCopied: "已複製",
  bubbleFavorite: "加入收藏",
  bubbleFavorited: "已收藏",
  bubbleCompare: "用另一引擎對照",
  bubbleComparing: "對照翻譯中…",
  bubbleReplace: "取代輸入框文字",
  bubbleDisableSite: "在此網站停用",
  bubbleEnableSite: "在此網站啟用",
  bubbleDefinitions: "釋義",
  bubbleExamples: "例句",
  bubbleAlternatives: "其他譯法",
  bubbleTooLong: "選取了 COUNT 字，超過上限 MAX 字。為避免一次送出太多文字，沒有自動翻譯。",
  bubbleTranslateFirst: "只翻譯前 MAX 字",
  recentLangs: "最近使用",
  allLangs: "全部語言",
  errorSpeak: "無法朗讀，請稍後再試"
};

const EN: ContentCatalog = {
  bubbleTranslate: "Translate selection",
  bubbleSourceLang: "Source language",
  bubbleTargetLang: "Target language",
  bubbleSwap: "Swap languages",
  bubbleClose: "Close",
  bubbleTranslating: "Translating…",
  bubbleSpeakSource: "Speak original",
  bubbleSpeakTarget: "Speak translation",
  bubbleOptions: "EXTENSION OPTIONS",
  bubbleMore: "MORE »",
  bubbleTruncated: "Truncated to MAX characters",
  popupFailed: "Translation failed",
  errorMissing: "No translation found",
  errorTimeout: "Translation timed out. Please try again.",
  bubbleCopy: "Copy translation",
  bubbleCopied: "Copied",
  bubbleFavorite: "Add to favorites",
  bubbleFavorited: "Saved",
  bubbleCompare: "Compare with other engine",
  bubbleComparing: "Comparing…",
  bubbleReplace: "Replace input text",
  bubbleDisableSite: "Disable on this site",
  bubbleEnableSite: "Enable on this site",
  bubbleDefinitions: "Definitions",
  bubbleExamples: "Examples",
  bubbleAlternatives: "Alternatives",
  bubbleTooLong: "You selected COUNT characters, over the MAX limit. Nothing was sent automatically.",
  bubbleTranslateFirst: "Translate first MAX characters",
  recentLangs: "Recent",
  allLangs: "All languages",
  errorSpeak: "Could not play speech. Please try again."
};

const CATALOGS: Record<"zh-TW" | "en", ContentCatalog> = {
  "zh-TW": ZH,
  en: EN
};

function resolveLocale(settings?: Pick<Settings, "uiLocale"> | UiLocale | string): "zh-TW" | "en" {
  const value = typeof settings === "string" ? settings : settings?.uiLocale;
  return value === "zh-TW" ? "zh-TW" : "en";
}

export function t(
  key: ContentMessageKey,
  settings?: Pick<Settings, "uiLocale"> | UiLocale | string,
  vars?: Record<string, string>
): string {
  const locale = resolveLocale(settings);
  let message = CATALOGS[locale][key] || CATALOGS.en[key] || key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      message = message.replaceAll(name, value);
    }
  }
  return message;
}
