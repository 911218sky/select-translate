import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canPreHideByScript,
  charLimitDecision,
  chunkTextForTts,
  clampMaxChars,
  detectLanguage,
  isRtlLang,
  isSiteDisabled,
  LANGUAGES,
  LruCache,
  normalizeTextPreserve,
  providerLang,
  sanitizeSettings,
  contrastText,
  DEFAULTS,
  googleTtsUrl,
  isMixedScript,
  languageBanner,
  languageName,
  mixHex,
  normalizeHex,
  normalizeLang,
  normalizePos,
  parseGoogleResult,
  rgbToHex,
  resolveTheme,
  sameLanguage,
  sanitizeHttpUrl,
  isSameLanguageErrorMessage,
  isSameLanguageTranslationError,
  shouldHideTranslation,
  stripTags,
  textLooksLikeLanguage,
  truncateCodePoints,
  ttsLang,
  unique
} from "../src/lib/shared.ts";
import { buildOpenAiChatBody, buildResponsesBody, chatCompletionsUrl, extractResponsesText, isReasoningModel, llmAuthHeaders, modelsListUrl, resolveLlmConfig } from "../src/lib/llm.ts";
import { t } from "../src/lib/i18n.ts";

test("language helpers", () => {
  assert.equal(normalizeLang("zh"), "zh-CN");
  assert.equal(normalizeLang("zh_hant"), "zh-TW");
  assert.equal(normalizeLang("en"), "en");
  assert.equal(ttsLang("zh-TW"), "zh-TW");
  assert.equal(languageName("ja", "zh-TW"), "日本語");
  assert.equal(languageName("ja", "en"), "Japanese");
  assert.equal(languageBanner("ja", "en"), "JAPANESE");
  assert.equal(languageBanner("ja", "zh-TW"), "日本語");
  assert.equal(normalizePos("名詞"), "noun");
  assert.equal(normalizePos("形容詞"), "adjective");
  assert.equal(normalizePos("Adjective"), "adjective");
  assert.equal(stripTags("<b>hello</b> &nbsp;world"), "hello  world");
  assert.equal(JSON.stringify(unique(["a", "a", "", "b"])), JSON.stringify(["a", "b"]));
  assert.equal(sameLanguage("en", "en"), true);
  assert.equal(sameLanguage("zh-TW", "zh_tw"), true);
  assert.equal(sameLanguage("auto", "zh-TW"), false);
  assert.equal(sameLanguage("en", "zh-TW"), false);
  assert.equal(shouldHideTranslation("zh-TW", "zh-TW"), true);
  assert.equal(shouldHideTranslation("en", "zh-TW", "hello", "hello"), true);
  assert.equal(shouldHideTranslation("en", "zh-TW", "hello", "你好"), false);
  assert.equal(textLooksLikeLanguage("這是一段中文內容", "zh-TW"), true);
  assert.equal(textLooksLikeLanguage("這是一段中文內容", "en"), false);
  assert.equal(textLooksLikeLanguage("This is English text", "en"), true);
  assert.equal(textLooksLikeLanguage("This is English text", "zh-TW"), false);
  assert.equal(truncateCodePoints("hello😀world", 6), "hello😀");
  assert.equal(truncateCodePoints("hi", 10), "hi");
  assert.equal(sanitizeHttpUrl("https://api.example.com/v1/chat"), "https://api.example.com/v1/chat");
  assert.equal(sanitizeHttpUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeHttpUrl("http://api.example.com/v1"), "");
  assert.equal(sanitizeHttpUrl("http://localhost:11434/v1"), "http://localhost:11434/v1");
});

test("shouldHideTranslation pre-hide only for script-distinct targets", () => {
  assert.equal(canPreHideByScript("ja"), true);
  assert.equal(canPreHideByScript("en"), false);
  assert.equal(canPreHideByScript("zh-TW"), false);
  assert.equal(canPreHideByScript("zh-CN"), false);
  // Latin↔Latin must not pre-hide (would block fr→en, en→es, …).
  assert.equal(shouldHideTranslation("auto", "en", "Bonjour tout le monde"), false);
  assert.equal(shouldHideTranslation("auto", "es", "This is English text"), false);
  // Han targets never pre-hide: simplified <-> traditional is a real translation.
  assert.equal(shouldHideTranslation("auto", "zh-TW", "这是一段简体中文内容"), false);
  assert.equal(shouldHideTranslation("auto", "zh-CN", "這是一段繁體中文內容"), false);
  assert.equal(shouldHideTranslation("auto", "zh-TW", "這是中文"), false);
  assert.equal(shouldHideTranslation("zh-CN", "zh-TW", "简体字"), false);
  assert.equal(isSameLanguageTranslationError("PLEASE SELECT TWO DISTINCT LANGUAGES"), true);
  assert.equal(isSameLanguageErrorMessage("Source and target language are the same"), true);
  // Script-distinct targets can still pre-hide.
  assert.equal(shouldHideTranslation("auto", "ja", "これは日本語の文章です"), true);
  assert.equal(shouldHideTranslation("auto", "ko", "이것은 한국어 문장입니다"), true);
  assert.equal(shouldHideTranslation("auto", "en", "これは日本語です"), false);
  // After translate: identical text still hides.
  assert.equal(shouldHideTranslation("fr", "en", "hello", "hello"), true);
});

test("shouldHideTranslation keeps mixed Latin+Han glossary selections", () => {
  const mixed =
    "phospholipid bilayer（磷脂雙層）＋ proteins（蛋白質）＋ cholesterol（膽固醇）";
  assert.equal(isMixedScript(mixed), true);
  assert.equal(isMixedScript("這是一段純繁體中文內容"), false);
  assert.equal(isMixedScript("This is English text only"), false);
  assert.equal(isMixedScript("A 級"), false);
  // Google often detects mixed glossary text as zh when target is zh-TW.
  assert.equal(shouldHideTranslation("zh-TW", "zh-TW", mixed, mixed), false);
  assert.equal(shouldHideTranslation("en", "zh-TW", mixed, mixed), false);
  // Pure target-language / plain no-op still hide.
  assert.equal(shouldHideTranslation("zh-TW", "zh-TW", "這是一段純繁體中文內容", "這是一段純繁體中文內容"), true);
  assert.equal(shouldHideTranslation("en", "zh-TW", "hello", "hello"), true);
});

test("google parser", () => {
  const sample = [
    [
      ["工程", "engineering", null, null, 0],
      [null, null, null, null, 0]
    ],
    [
      ["名詞", ["工程", "工程學"], [["工程", ["engineering"], 0, 0.9]]],
      ["形容詞", ["工程的"], [["工程的", ["engineering"], 0, 0.4]]]
    ],
    "en",
    null,
    null,
    [["engineering", null, [["工程", 0, true, false], ["工程學", 0, true, false]]]]
  ];
  const parsed = parseGoogleResult(sample, "engineering", "auto", "zh-TW");
  assert.equal(parsed.translated, "工程");
  assert.equal(parsed.original, "engineering");
  assert.equal(parsed.sourceLang, "en");
  assert.equal(parsed.targetLang, "zh-TW");
  assert.equal(parsed.dictionary[0].pos, "noun");
  assert.equal(JSON.stringify(parsed.dictionary[0].terms), JSON.stringify(["工程", "工程學"]));
  assert.equal(parsed.dictionary[1].pos, "adjective");
  assert.equal(JSON.stringify(parsed.alternatives), JSON.stringify(["工程", "工程學"]));
  const empty = parseGoogleResult(null, "hello", "auto", "zh-TW");
  assert.equal(empty.translated, "");
});

test("theme and tts helpers", () => {
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(rgbToHex([26, 115, 232]), "#1a73e8");
  assert.equal(contrastText("#ffffff"), "#1f1f1f");
  assert.equal(contrastText("#1a73e8"), "#ffffff");
  assert.equal(mixHex("#000000", "#ffffff", 0.5), "#808080");
  const light = resolveTheme({ appearance: "light", accentColor: "#137333" });
  assert.equal(light.scheme, "light");
  assert.equal(light.accent, "#137333");
  const chromeTheme = resolveTheme(
    { appearance: "chrome", accentColor: "#1a73e8" },
    {
      colors: {
        ntp_background: [32, 33, 36],
        toolbar: [48, 49, 52],
        ntp_text: [232, 234, 237],
        button_background: [138, 180, 248]
      }
    }
  );
  assert.equal(chromeTheme.scheme, "dark");
  assert.equal(chromeTheme.bg, "#202124");
  assert.equal(chromeTheme.accent, "#8ab4f8");
  assert.match(googleTtsUrl("你好", "zh-TW"), /translate_tts/);
  assert.match(googleTtsUrl("你好", "zh-TW"), /tl=zh-TW/);
  assert.match(googleTtsUrl("你好", "zh-TW"), /client=tw-ob/);
});

test("i18n", () => {
  assert.equal(t("extName", "zh-TW"), "選字翻譯");
  assert.equal(t("extName", "en"), "Select Translate");
  assert.equal(t("errorGoogle", "en", { STATUS: 429 }), "Google Translate is unavailable (429)");
  assert.equal(t("extName", "auto"), "Select Translate");
});

test("llm config", () => {
  const openai = resolveLlmConfig({
    ...DEFAULTS,
    translator: "llm",
    llmProvider: "openai",
    llmEndpoint: "",
    llmModel: ""
  });
  assert.equal(openai.endpoint, "https://api.openai.com/v1/chat/completions");
  assert.equal(openai.model, "gpt-5.6-luna");
  const custom = resolveLlmConfig({
    ...DEFAULTS,
    translator: "llm",
    llmProvider: "openai",
    llmEndpoint: "https://llm.example.com/v1/chat/completions",
    llmModel: "local-model"
  });
  assert.equal(custom.endpoint, "https://llm.example.com/v1/chat/completions");
  assert.equal(custom.model, "local-model");
  const invalid = resolveLlmConfig({
    ...DEFAULTS,
    translator: "llm",
    llmProvider: "openai",
    llmEndpoint: "127.0.0.1:11434/v1",
    llmModel: "llama"
  });
  assert.equal(invalid.endpoint, "");
  assert.equal(
    modelsListUrl("openai", "https://llm.example.com/v1/chat/completions"),
    "https://llm.example.com/v1/models"
  );
  assert.equal(modelsListUrl("claude", "https://api.anthropic.com/v1/messages"), "https://api.anthropic.com/v1/models");
  assert.equal(
    modelsListUrl("gemini", "https://generativelanguage.googleapis.com/v1beta"),
    "https://generativelanguage.googleapis.com/v1beta/models"
  );
  assert.equal(
    modelsListUrl(
      "openai",
      "https://example.openai.azure.com/openai/deployments/gpt-4o/chat/completions?api-version=2024-01-01"
    ),
    "https://example.openai.azure.com/openai/models?api-version=2024-01-01"
  );
  assert.equal(
    chatCompletionsUrl("openai", "https://llm.example.com/v1"),
    "https://llm.example.com/v1/chat/completions"
  );
  assert.equal(
    chatCompletionsUrl("openai", "https://llm.example.com/v1/chat/completions"),
    "https://llm.example.com/v1/chat/completions"
  );
  assert.equal(
    chatCompletionsUrl("claude", "https://api.anthropic.com/v1"),
    "https://api.anthropic.com/v1/messages"
  );
  assert.equal(
    modelsListUrl("gemini", "https://generativelanguage.googleapis.com/v1beta/models"),
    "https://generativelanguage.googleapis.com/v1beta/models"
  );
  assert.equal(
    modelsListUrl("openai", "https://llm.example.com/v1/chat/completions?api-version=2024-01-01"),
    "https://llm.example.com/v1/models?api-version=2024-01-01"
  );
});


test("char limit gate", () => {
  const big = "字".repeat(30000);
  const decision = charLimitDecision(big, 2000);
  assert.equal(decision.over, true);
  assert.equal(decision.count, 30000);
  assert.equal(decision.limit, 2000);
  assert.equal(Array.from(decision.limited).length, 2000);
  assert.equal(charLimitDecision("hello", 2000).over, false);
  assert.equal(clampMaxChars(0), DEFAULTS.maxChars);
  assert.equal(clampMaxChars("nope"), DEFAULTS.maxChars);
  assert.equal(clampMaxChars(99999), 5000);
  assert.equal(clampMaxChars(5), 100);
});

test("normalizeTextPreserve keeps paragraphs", () => {
  assert.equal(normalizeTextPreserve("a  b\r\n\r\n\r\nc   d  "), "a b\n\nc d");
  assert.equal(normalizeTextPreserve("line1\nline2"), "line1\nline2");
});

test("detectLanguage by script and stopwords", () => {
  assert.equal(detectLanguage("これは日本語の文章です"), "ja");
  assert.equal(detectLanguage("이것은 한국어 문장입니다"), "ko");
  assert.equal(detectLanguage("这是一个简体中文的测试内容"), "zh-CN");
  assert.equal(detectLanguage("這是一個繁體中文的測試內容"), "zh-TW");
  assert.equal(detectLanguage("This is the text and it is in English"), "en");
  assert.equal(detectLanguage("Bonjour, ceci est le texte en français et il est pour vous"), "fr");
  assert.equal(detectLanguage("Это русский текст и он написан по-русски"), "ru");
  assert.equal(detectLanguage("Це український текст і він написаний українською"), "uk");
  assert.equal(detectLanguage("12345 !!!"), "auto");
});

test("chunkTextForTts", () => {
  const long = Array.from({ length: 20 }, (_, i) => `Sentence number ${i} is here.`).join(" ");
  const chunks = chunkTextForTts(long, 60);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) assert.ok(Array.from(chunk).length <= 60, chunk);
  assert.deepEqual(chunkTextForTts(""), []);
  const noSpaces = chunkTextForTts("字".repeat(400), 180);
  assert.equal(noSpaces.length, 3);
});

test("LruCache evicts oldest and refreshes on get", () => {
  const cache = new LruCache<number>(2);
  cache.set("a", 1);
  cache.set("b", 2);
  assert.equal(cache.get("a"), 1);
  cache.set("c", 3);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.size, 2);
});

test("sanitizeSettings rejects junk", () => {
  const clean = sanitizeSettings({
    trigger: "nope",
    translator: "chrome",
    llmProvider: "deepseek",
    maxChars: 0,
    accentColor: "red",
    targetLang: "xx",
    sourceLang: "iw",
    disabledSites: ["https://Example.com/path", "example.com", 42],
    enableHistory: "yes"
  });
  assert.equal(clean.trigger, "auto");
  assert.equal(clean.translator, "chrome");
  assert.equal(clean.llmProvider, "deepseek");
  assert.equal(clean.maxChars, DEFAULTS.maxChars);
  assert.equal(clean.accentColor, DEFAULTS.accentColor);
  assert.equal(clean.targetLang, "zh-TW");
  assert.equal(clean.sourceLang, "he");
  assert.deepEqual(clean.disabledSites, ["example.com"]);
  assert.equal(clean.enableHistory, true);
  assert.equal(isSiteDisabled(["example.com"], "www.example.com"), true);
  assert.equal(isSiteDisabled(["example.com"], "notexample.com"), false);
});

test("languages expanded and provider mapping", () => {
  assert.ok(LANGUAGES.length >= 100, `only ${LANGUAGES.length}`);
  assert.equal(normalizeLang("iw"), "he");
  assert.equal(normalizeLang("jv"), "jw");
  assert.equal(normalizeLang("tl"), "fil");
  assert.equal(normalizeLang("pt-br"), "pt-BR");
  assert.equal(providerLang("fil", "google"), "tl");
  assert.equal(providerLang("jw", "mymemory"), "jv");
  assert.equal(providerLang("no", "mymemory"), "nb");
  assert.equal(providerLang("auto", "mymemory"), "Autodetect");
  assert.equal(ttsLang("fil"), "tl");
  assert.equal(isRtlLang("ar"), true);
  assert.equal(isRtlLang("en"), false);
});

test("google parser definitions examples phonetic synonyms", () => {
  const sample: unknown[] = [];
  sample[0] = [["工程", "engineering", "gōngchéng", "ˌenjəˈniriNG"]];
  sample[1] = [["名詞", ["工程"], [["工程", ["engineering"], 0, 0.9]]]];
  sample[2] = "en";
  sample[11] = [["noun", [[["technology", "mechanics"]]]]];
  sample[12] = [["noun", [["the branch of science and technology", "engineering degree"]]]];
  sample[13] = [[["<b>engineering</b> students"]]];
  const parsed = parseGoogleResult(sample, "engineering", "auto", "zh-TW");
  assert.equal(parsed.phonetic, "ˌenjəˈniriNG");
  assert.equal(parsed.transliteration, "gōngchéng");
  assert.equal(parsed.definitions[0].items[0].definition, "the branch of science and technology");
  assert.equal(parsed.examples[0], "engineering students");
  assert.ok(parsed.alternatives.includes("technology"));
});

test("llm presets and body shaping", () => {
  const deepseek = resolveLlmConfig({ ...DEFAULTS, translator: "llm", llmProvider: "deepseek", llmEndpoint: "", llmModel: "" });
  assert.equal(deepseek.endpoint, "https://api.deepseek.com/v1/chat/completions");
  assert.equal(deepseek.model, "deepseek-flash");
  const ollama = resolveLlmConfig({ ...DEFAULTS, translator: "llm", llmProvider: "ollama", llmEndpoint: "", llmModel: "" });
  assert.equal(ollama.endpoint, "http://localhost:11434/v1/chat/completions");
  assert.equal(
    chatCompletionsUrl("openai-responses", "https://api.openai.com/v1"),
    "https://api.openai.com/v1/responses"
  );
  assert.equal(
    modelsListUrl("openai-responses", "https://api.openai.com/v1/responses"),
    "https://api.openai.com/v1/models"
  );
  assert.equal(isReasoningModel("gpt-5.6-luna"), true);
  assert.equal(isReasoningModel("deepseek-flash"), false);
  const prompt = { system: "s", user: "u" };
  const reasoning = buildOpenAiChatBody("gpt-5.6-luna", prompt, 512);
  assert.equal("temperature" in reasoning, false);
  assert.equal(reasoning.max_completion_tokens, 512);
  const plain = buildOpenAiChatBody("deepseek-flash", prompt, 512, "max_tokens");
  assert.equal(plain.temperature, 0);
  assert.equal(plain.max_tokens, 512);
  const responses = buildResponsesBody("gpt-5.6-luna", prompt, 512);
  assert.equal(responses.max_output_tokens, 1024);
  assert.equal(responses.store, false);
  assert.equal(extractResponsesText({ output_text: " 你好 " }), "你好");
  assert.equal(
    extractResponsesText({ output: [{ content: [{ text: "你" }, { text: "好" }] }] }),
    "你好"
  );
  assert.equal(llmAuthHeaders("claude", "https://api.anthropic.com/v1/messages", "k")["x-api-key"], "k");
  assert.equal(
    llmAuthHeaders("gemini", "https://generativelanguage.googleapis.com/v1beta", "k")["x-goog-api-key"],
    "k"
  );
  assert.equal(
    llmAuthHeaders("custom", "https://example.openai.azure.com/openai/deployments/x/chat/completions", "k")["api-key"],
    "k"
  );
  assert.equal(llmAuthHeaders("openrouter", "https://openrouter.ai/api/v1/chat/completions", "k").Authorization, "Bearer k");
});
