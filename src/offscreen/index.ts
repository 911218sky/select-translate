import type { ExtensionMessage, OffscreenSpeakMessage } from "../lib/types.ts";
import { ttsLang } from "../lib/shared.ts";

let currentAudio: HTMLAudioElement | null = null;
let playGeneration = 0;
let stopCurrent: (() => void) | null = null;

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (sender.tab) {
    if (
      message?.type === "OFFSCREEN_PING" ||
      message?.type === "OFFSCREEN_SPEAK" ||
      message?.type === "OFFSCREEN_CHROME_TRANSLATE"
    ) {
      sendResponse({ ok: false, error: "forbidden" });
      return false;
    }
    return false;
  }
  if (message?.type === "OFFSCREEN_PING") {
    sendResponse({ ok: true });
    return false;
  }
  if (message?.type === "OFFSCREEN_STOP") {
    stop();
    sendResponse({ ok: true });
    return false;
  }
  if (message?.type === "OFFSCREEN_CHROME_TRANSLATE") {
    void chromeTranslate(message.text, message.sourceLang, message.targetLang).then(
      (result) => sendResponse({ ok: true, ...result }),
      (error: unknown) =>
        sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
    );
    return true;
  }
  if (message?.type !== "OFFSCREEN_SPEAK") return false;
  void play(message).then(
    () => sendResponse({ ok: true }),
    (error: unknown) =>
      sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
  );
  return true;
});

async function play(message: OffscreenSpeakMessage): Promise<void> {
  stop();
  const generation = playGeneration;
  let audio = message.audio;
  if (!audio && message.hasAudio) {
    const response = (await chrome.runtime.sendMessage({
      type: "GET_TTS_AUDIO",
      audioId: message.audioId
    })) as { ok?: boolean; audio?: string; error?: string } | undefined;
    if (!response?.ok) throw new Error(response?.error || "No audio available");
    audio = typeof response.audio === "string" && response.audio ? response.audio : undefined;
  }
  if (generation !== playGeneration) throw new Error("stopped");
  if (audio) {
    await playAudio(audio, generation);
    return;
  }
  const text = String(message.text || "").trim();
  if (!text || !window.speechSynthesis) throw new Error("No audio available");
  await speakWithSynthesis(text, ttsLang(message.lang), generation);
}

function playAudio(src: string, generation: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(src);
    currentAudio = audio;
    stopCurrent = () => reject(new Error("stopped"));
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (generation !== playGeneration) reject(new Error("stopped"));
      else reject(new Error("Speech failed"));
    };
    audio.play().catch((error: unknown) => {
      if (generation !== playGeneration) reject(new Error("stopped"));
      else reject(error instanceof Error ? error : new Error("Speech failed"));
    });
  });
}

function speakWithSynthesis(text: string, lang: string, generation: number): Promise<void> {
  return new Promise((resolve, reject) => {
    stopCurrent = () => reject(new Error("stopped"));
    const start = () => {
      if (generation !== playGeneration) {
        reject(new Error("stopped"));
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      const voices = window.speechSynthesis.getVoices();
      const voice =
        voices.find((item) => item.lang.toLowerCase() === lang.toLowerCase()) ||
        voices.find((item) => item.lang.toLowerCase().startsWith(lang.split("-")[0].toLowerCase()));
      if (voice) utterance.voice = voice;
      utterance.onend = () => resolve();
      utterance.onerror = (event) => {
        // Cancel/interrupt is the user pressing stop, not a failure.
        if (generation !== playGeneration || event.error === "canceled" || event.error === "interrupted") {
          reject(new Error("stopped"));
        } else {
          reject(new Error("Speech failed"));
        }
      };
      window.speechSynthesis.speak(utterance);
    };
    if (window.speechSynthesis.getVoices().length > 0) {
      start();
      return;
    }
    const timer = window.setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
      start();
    }, 500);
    const onVoices = () => {
      window.clearTimeout(timer);
      window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
      start();
    };
    window.speechSynthesis.addEventListener("voiceschanged", onVoices);
  });
}

function stop(): void {
  playGeneration += 1;
  const reject = stopCurrent;
  stopCurrent = null;
  currentAudio?.pause();
  currentAudio = null;
  window.speechSynthesis?.cancel();
  reject?.();
}

/* Chrome built-in Translator / LanguageDetector (Chrome 138+, feature-detected). */

interface BuiltInTranslator {
  translate(text: string): Promise<string>;
  destroy?: () => void;
}
interface BuiltInTranslatorFactory {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: { sourceLanguage: string; targetLanguage: string }): Promise<BuiltInTranslator>;
}
interface BuiltInLanguageDetector {
  detect(text: string): Promise<Array<{ detectedLanguage: string; confidence: number }>>;
  destroy?: () => void;
}
interface BuiltInLanguageDetectorFactory {
  availability(): Promise<string>;
  create(): Promise<BuiltInLanguageDetector>;
}

async function chromeTranslate(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<{ translated: string; detectedLang?: string }> {
  const scope = globalThis as unknown as {
    Translator?: BuiltInTranslatorFactory;
    LanguageDetector?: BuiltInLanguageDetectorFactory;
  };
  if (!scope.Translator) throw new Error("Chrome built-in Translator API is not available");
  let source = sourceLang;
  let detectedLang: string | undefined;
  if (source === "auto" && scope.LanguageDetector) {
    const availability = await scope.LanguageDetector.availability().catch(() => "unavailable");
    if (availability === "available") {
      const detector = await scope.LanguageDetector.create();
      try {
        const results = await detector.detect(text);
        if (results[0]?.detectedLanguage) {
          source = results[0].detectedLanguage;
          detectedLang = source;
        }
      } finally {
        detector.destroy?.();
      }
    }
  }
  if (!source || source === "auto") throw new Error("Could not detect the source language on-device");
  const availability = await scope.Translator.availability({
    sourceLanguage: source,
    targetLanguage: targetLang
  }).catch(() => "unavailable");
  if (availability !== "available") {
    // "downloadable" needs a user gesture to fetch the model; fall back instead
    // of silently downloading or hanging.
    throw new Error(`Chrome built-in translation model is ${availability}`);
  }
  const translator = await scope.Translator.create({
    sourceLanguage: source,
    targetLanguage: targetLang
  });
  try {
    const translated = await translator.translate(text);
    if (!translated?.trim()) throw new Error("Chrome built-in translation returned nothing");
    return { translated, detectedLang: detectedLang || source };
  } finally {
    translator.destroy?.();
  }
}
