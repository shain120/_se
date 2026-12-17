# NQU Campus Hub — 校務管理系統（HW02）

> 現代軟體工程作業 / 非官方教學展示。所有人物、課程資訊、公告及規則均為虛構示範；請勿輸入真實個資或校務帳密。

## 專案概述

將大學校務流程建模為學生、教師、課程與選課關係，提供學生、教師和管理員三種工作台，以及同一頁面內的技術報告。以 HTML/CSS/JavaScript 實作，零執行期外部套件，支援 GitHub Pages 靜態部署。課程資料與成績可互相連動，而非僅有靜態頁面。

![學生工作台](docs/preview.png)

## 快速開始

- 解壓縮後直接開啟 `docs/index.html`。此檔案已將所有 CSS 與 JS 內嵌，不依賴 CDN。
- 建議使用本機 HTTP 伺服器（瀏覽器對 file:// 的 localStorage 行為不一致）：

```sh
python -m http.server 8000 --directory docs
```

瀏覽 `http://localhost:8000/`，右上角直接切換示範角色。無需註冊、密碼或正式校務帳號。

## 功能與情境

| 角色 | 功能 |
|---|---|
| 學生 | 搜尋課程、加退選、週課表、加權平均、學分、成績 CSV |
| 教師 | 查看授課課程、課表、學生名單、成績登錄 |
| 管理員 | 新增學生、開設課程、發布公告、查看系統統計 |
| 共用 | 校務公告、技術報告、明暗主題、操作紀錄、重設資料 |

1. 學生 A 初始選修 8 學分，已評分課程的加權平均為 89。
2. 加選 CS304：與既有課程衝堂，拒絕。加選 CS305：額滿，拒絕。加選 CS303：成功，選修學分變成 11，課表同步更新。
3. 切換學生 B 並加選 CS303：不具先修資格，拒絕。
4. 切換教師 T01，將學生 A 的 CS301 成績改為 100，返回學生 A，平均變為 93。
5. 管理員新增 S004、開設 CS401（週五第 1–3 節，教師 T01，任一空教室），發布公告。所有角色在同一瀏覽器可看到更新後的資料。
6. 由系統設定重設示範資料。

## 架構

```mermaid
flowchart LR
 UI[HTML/CSS 工作台] --> APP[app.js 控制器]
 APP --> MODEL[Campus 領域模型]
 MODEL --> VALID[業務規則驗證]
 VALID --> STATE[JSON 狀態]
 STATE --> STORAGE[localStorage]
 STATE --> UI
```

`Campus` 封裝業務邏輯，不依賴 DOM 或儲存 API。控制器先複製狀態，再執行操作；成功則序列化、重繪，失敗則還原。這是教學用單一瀏覽器資料模型，並非伺服器資料庫交易。

```mermaid
erDiagram
 STUDENT ||--o{ ENROLLMENT : enrolls
 COURSE ||--o{ ENROLLMENT : contains
 TEACHER ||--o{ COURSE : teaches
 STUDENT {
 string id PK
 string name
 string dept
 int year
 }
 COURSE {
 string id PK
 string teacher FK
 int credits
 int day
 int start
 int end
 int capacity
 }
 ENROLLMENT {
 string student FK
 string course FK
 number grade
 }
 TEACHER {
 string id PK
 string name
 }
```

### 選課規則

先確認示範角色、學生與課程存在，再檢查重複選課、課程名額、先修、衝堂、25 學分上限。衝堂判斷為 `a.day === b.day && a.start <= b.end && b.start <= a.end`，節次為含首尾區間。人數包含不可操作的背景示範人數與實際示範選課紀錄。已評分課程不允許退選。所有規則為專案自訂，不代表校方政策。

### 成績引擎

已評分課程的加權平均 = Σ(分數 × 學分) / Σ(已評分學分)。無評分顯示 —；及格學分以示範門檻 60 計算。此處為百分制加權平均，不是 4.0 GPA，也不是校方正式成績計算。

### 資料持久化

本專案使用 JSON + localStorage，非 Python pickle。成功的更新寫入 `nqu-campus-hub-v1`，資料包含 schema 版本與最近 100 筆操作紀錄。儲存不可用時降級為暫存模式，並顯示提示。重新開啟頁面會嘗試載入已儲存的狀態。不同瀏覽器或不同網站來源不共享資料。

## 目錄

```text
NQU-Campus-Hub/
├── docs/index.html          # 可獨立執行的完整展示頁
├── docs/preview.png         # 實際 Chromium 畫面
├── src/model.js             # 領域類別及業務規則
├── src/app.js               # UI 控制器與資料儲存
├── src/style.css            # 響應式介面
├── src/template.html        # HTML 模板
├── tests/model.test.js      # 24 項 Node.js 自動化測試
├── tests/browser_smoke.py   # 選用 Chromium 操作測試
├── tests/results.txt        # 實際模型測試輸出
├── tests/browser-results.txt
├── .github/workflows/test.yml
├── build.py                 # 將原始碼組合成展示頁
└── README.md
```

## 開發與測試

Python 3 用於建置，Node.js 18+ 用於核心測試；直接使用展示網頁不需安裝兩者。

```sh
python build.py
node --test tests/model.test.js
```

選用瀏覽器測試：

```sh
pip install playwright
playwright install chromium
python tests/browser_smoke.py
```

本次執行環境 24/24 項領域測試通過。Chromium 操作測試通過（選課、課表、成績、CSV、管理員表單、公告、技術報告、主題、手機寬度、JS 錯誤檢查）。環境禁止 localhost/file URL 導航，因此改用 HTML 直接載入及記憶體 Storage test double，未驗證真實 localStorage 跨重整；模型 JSON 序列化與儲存呼叫已驗證。一般環境執行瀏覽器測試會使用 localhost 與真實 localStorage。

## GitHub Pages

上傳完整資料夾內容至自己的 Repository，Settings → Pages → Deploy from a branch → main → /docs → Save。完成後由老師透過 GitHub Pages URL 使用，無需 Python 後端。GitHub Actions 已提供核心測試工作流程，尚未於遠端執行。

## 限制與未來延伸

- 非官方、完全虛構資料，示範角色切換不是登入或安全授權，前端資料可被使用者修改。
- 無伺服器端 API、資料庫、跨裝置同步或多使用者交易；容量競爭只是單一瀏覽器模擬。
- 未實作正式身份驗證、跨學期、學位審核、候補抽籤及學費金流。
- 可延伸為 Flask/FastAPI + SQLite/PostgreSQL 後端，加入伺服器端驗證、交易鎖與角色授權。

## 參考及 AI 使用說明

- [老師作業 Issue #2](https://github.com/ccc115a/_se/issues/2)
- [samdrcr/nqu_system](https://github.com/samdrcr/nqu_system)：參考學生、教師、課程與持久化的設計概念，未複製原始碼。
- [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

本專案使用 ChatGPT 輔助設計、實作、測試與文件撰寫，未使用 OpenCode 或 Big Pickle。
