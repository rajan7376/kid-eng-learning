# 單字動物王國 (KidEngLearing) 交接筆記

最後更新：2026-12-05

## 1. 專案簡介與架構
- **專案名稱**：單字動物王國 (`kid-eng-learning`)，兒童英文單字遊戲化學習網站。
- **三大角色**：
  - **家長 (`/parent`)**：上傳每週「親師小語」（JPG / PNG / PDF / Word），由 AI 自動整理單字卡與發音。
  - **學生 (`/study`)**：單字卡、聽力測驗、測驗紀錄、錯字大魔王、我的動物園（照顧/裝飾商店/草地寶箱）、逛動物園、排行榜。
  - **管理員 (`/admin`)**：管理帳號、學生進度、商店設定。
- **主要檔案位置**：
  - 學生主介面：`components/StudyClient.tsx`
  - 聽力測驗：`components/ListeningTest.tsx`
  - 錯字大魔王：`components/BossBattle.tsx`、`app/api/student/mistakes/route.ts`、`lib/useStudent.ts`
  - 動物園與寶箱：`components/Zoo.tsx`、`app/api/student/claim-treasure/route.ts`、`lib/careServer.ts`、`lib/rules.ts`
  - 講義上傳與 AI 解析：`app/api/analyze/route.ts`、`lib/gemini.ts`
  - 早期架構文件：`docs/DATA_ARCHITECTURE.md`（未涵蓋後期新增的鑽石商店、寵物取名、草地寶箱等）

## 2. 已完成功能與本次修改（2026-12-05）
1. **錯字大魔王改成「答對才完成今天複習」**：
   - 答錯時顯示正確答案並提供「再試一次」按鈕，不標記今天已完成、不發掃把，直到答對才記帳並前往下一題。
   - 修改檔案：`components/BossBattle.tsx`、`app/api/student/mistakes/route.ts`、`lib/useStudent.ts`。
2. **草地寶箱改顯示「實拿數量」（做法 A）**：
   - 維持胡蘿蔔與掃把上限 5 個，改計算實際增加數量；包包滿時提示「包包已滿（上限 5 個）」。
   - 修改檔案：`app/api/student/claim-treasure/route.ts`、`components/Zoo.tsx`。
3. **聽力測驗去爆雷**：
   - 無例句的題目第 2 步不再印出第 1 步的中文答案，改為「2. 聽發音，拼出英文單字：」。
   - 修改檔案：`components/ListeningTest.tsx`。
4. **AI 講義解析防碎碎念與防鬼打牆＋補讀「三、片語」與自動造句**：
   - 要求中文詞義精簡（20 字內、禁止思考過程與解釋），加上輸出長度上限與失敗自動重試機制。
   - 跳過「二、本週名句精選」，連同「三、片語」全部收錄並自動為無例句的片語造簡單英文例句與翻譯。
   - 修改檔案：`lib/gemini.ts`。
5. **升級真人美語發音（Azure Speech + 優先等真人音檔）**：
   - 已於 Vercel 填入 `AZURE_SPEECH_KEY` 與 `AZURE_SPEECH_REGION`（Free F0 免費方案）。
   - 修改 `lib/speak.ts` 優先等待真人語音生成並播放（不再搶快播機器人瀏覽器語音）；`lib/edgeTts.ts` 備用預設音色改為標準美式女聲 `en-US-AvaNeural`，慢速調整為 `0.7`。
6. **聽力測驗純中文選項過濾 ＋ 缺中文卡片 AI 自動補齊**：
   - 新增 `cleanChineseMeaning`（`lib/rules.ts`）清除詞性與英文雜質，`ListeningTest.tsx` 只顯示純中文選項。
   - 新增 `/api/fix-meanings` 與 `fillMissingMeanings`（`lib/gemini.ts`），打開舊週次時若發現卡片缺純中文，背景自動請 AI 補齊並寫回倉庫；新上傳講義規則亦要求純繁體中文且缺中文自動補上。
7. **管理後台「資料管理」補上講義修改與刪除功能**：
   - `app/admin/page.tsx` 與 `components/AdminClient.tsx` 接上既有的 `/api/admin/data`，支援依班級與週次瀏覽單字卡、修改／刪除整份週次講義、以及編輯／刪除單張單字卡。

## 3. 待解決問題 / 後續可優化項目
- **W15 (12/07-12/11) 已存在的異常單字卡**：`4A` 班 W15 裡有一筆中文意思殘留 AI 思考長文（「擅長於助人/擅長於某事…」），可透過後台或資料庫手動修正，或重新上傳該週講義覆蓋。
- **聽力測驗與錯字大魔王批改標準不一致**：
  - 聽力測驗未忽略括號/標點；錯字大魔王未剝除無括號詞性（如 `run v.`）。之後若需統一可再處理。
- **錯字大魔王作答詳細紀錄**：目前資料庫不記錄每次輸入內容與對錯，若家長需要查看小孩錯在哪裡，需另行新增紀錄表或欄位。

## 4. 下次開新對話注意事項
- 本機修改完成後，記得需要部署（推上線到 Vercel）線上網站才會更新。
- 執行任何終端機指令、安裝套件或查資料庫前，請先用繁體中文向使用者說明目的與安全性並取得同意。
