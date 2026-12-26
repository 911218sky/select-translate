<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Select Translate 圖示">

# Select Translate（選字翻譯）

在任何網頁反白文字，譯文直接出現在旁邊的小氣泡裡。就這樣。

[![CI](https://github.com/911218sky/select-translate/actions/workflows/ci.yml/badge.svg)](https://github.com/911218sky/select-translate/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/911218sky/select-translate)](https://github.com/911218sky/select-translate/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) · [繁體中文](README.zh-TW.md)

</div>

我想要 Google 翻譯那個小氣泡，但不想用完整的 Google 翻譯。反白一個單字或
一整段，譯文就出現在旁邊；單字會附詞典條目，想聽發音有喇叭按鈕。不用
帳號、不用註冊。

## 功能

**閱讀**

- 反白就翻譯；也可以改成先出現小浮動按鈕、點了才翻。雙擊單字也可以查。
- 單字會顯示詞典條目，Google 有資料時還附音標、釋義、例句和其他常見譯法。
- 支援 100 多種語言，最近用過的會排在清單最上面。
- 段落換行會保留，由右至左的語言也會正確排版。
- iframe 裡面也能用；右鍵或 `Alt+T` 一樣可以。
- 如果你一次框選了超大一段文字（例如半篇文章），它**不會**全部送出去
  翻譯。氣泡會告訴你選了幾個字，並問你要不要只翻前段，翻到你設定的
  字數上限為止。

**寫作**

- 在輸入框按 `Alt+I`，可以翻譯你打的文字並直接取代。寫外文時很好用。
- 工具列彈窗可以貼上文字翻譯，並顯示字數。

**保存**

- 每個譯文都有複製按鈕。
- 按星號把譯文加入收藏。歷史紀錄存在本機，之後找得到查過的字；兩者都
  可以在設定頁搜尋、匯出（JSON／CSV），歷史也可以關閉。
- 可以停用特定網站的自動翻譯（銀行、信箱，或任何不想讓選取文字離開
  頁面的地方）。

**翻譯引擎**

- 預設 Google 翻譯。
- Chrome 內建離線翻譯（Chrome 138 以上），裝置上有該語言組合時可用。
- 自己的 LLM：內建 OpenAI（Chat Completions 與 Responses API）、Claude、
  Gemini、DeepSeek、OpenRouter、本機 Ollama 等預設，或任何 OpenAI 相容
  節點。LLM 失敗時會自動改用 Google 並告訴你。氣泡裡也有對照按鈕，
  可以在第一個引擎的譯文下面看第二個引擎怎麼翻。

**朗讀**

- 原文和譯文都有喇叭按鈕。長文會分段完整唸完，不會唸到一半停掉；
  再點一次就停止。

**外觀**

- 淺色、深色、跟隨系統，或跟隨 Chrome 主題顏色；強調色可自訂。
- 介面支援英文與繁體中文。

## 安裝

1. 從[最新 Release](https://github.com/911218sky/select-translate/releases/latest)
   下載 `select-translate-*.zip`。
2. 解壓縮到一個可以長期放著的資料夾。
3. 開啟 `chrome://extensions`，打開**開發人員模式**。
4. 按**載入未封裝項目**，選擇剛解壓縮的資料夾。

升級時把新版解壓縮覆蓋舊資料夾，再重新載入擴充功能即可。設定、歷史和
收藏都會保留。

## 使用方式

反白，閱讀。大部分就這樣。

- 語言可以直接在氣泡裡改，改完會記住。
- `Alt+T` 翻譯目前選取的文字，`Alt+I` 翻譯你正在打字的輸入框。兩個
  快捷鍵都可以在 `chrome://extensions/shortcuts` 修改。
- 如果文字本來就是目標語言，氣泡不會跳出來打擾。簡體 ↔ 繁體互轉會
  正常翻譯，這本來就應該如此。

## 設定

全部都在設定頁（右鍵工具列圖示 → **選項**，或氣泡裡的連結）。

- **觸發方式**：反白直接翻譯，或先顯示浮動按鈕。
- **字數上限**（預設 2,000，最多 5,000）：超過的選取不會自動送出，
  會先問你。
- **翻譯引擎**：Google、Chrome 內建，或 LLM。用 LLM 時選一個預設、
  貼上 API 金鑰，也可以從節點抓模型清單。金鑰只存在這台電腦，不會
  同步。一般 `http://` 節點會被拒絕，本機 localhost 例外（Ollama
  就是這樣運作的）。
- **歷史紀錄**：預設開啟，存在本機，最多 200 筆。不想要可以關掉。
- **停用網站**：一行一個網域。手動翻譯（右鍵／`Alt+T`）在這些網站
  仍然可用。

## 隱私，老實說

你反白的文字會送到你選的引擎：Google 的翻譯節點、你的 LLM 服務商，
或使用 Chrome 內建離線引擎時不送出任何地方。中間沒有我的伺服器，也
沒有任何分析追蹤。歷史和收藏不會離開你的電腦，API 金鑰存在本機
擴充功能儲存空間。

有件事要先講清楚：這裡用的 Google 節點是公開的非官方介面，可能被
限流或無預警變更。它失敗時擴充功能會重試，再改用 MyMemory 備援，
並且會告訴你最後是誰回答的。

## 開發

需要 Node.js 22 以上。

```bash
git clone https://github.com/911218sky/select-translate.git
cd select-translate
npm ci
npm test          # 單元測試
npm run typecheck # TypeScript 檢查（含 tests）
npm run build     # 打包到 src/*/index.js
npm run pack      # 在 dist/ 產生 release zip
npm run check     # 版本同步、manifest、i18n 一致性、zip 內容檢查
npm run icons     # 從 icons/icon.svg 重新產生 PNG 圖示
```

在 `chrome://extensions` 載入 `dist/extension`（先跑 `npm run pack`）
或 repo 根目錄（先跑 `npm run build`）。改完程式要重新 build、重新
載入擴充功能、重新整理頁面。

純 TypeScript、不用框架，esbuild 把每個進入點（background、content、
popup、options、offscreen）打包成 Chrome 能直接載入的單一檔案。
專案結構和維護規則寫在 `AGENTS.md`。

推送 `v*` tag 會觸發 release workflow：跑測試、型別檢查、打包、產生
checksum，並建立附上 zip 的 GitHub Release。

## 貢獻

歡迎開 issue 和 pull request。小而專注的修改最好審查。新增介面文字時
請同時提供英文與繁體中文，CI 會檢查兩邊是否一致。

## 授權

[MIT](LICENSE)
