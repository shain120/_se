# HW7：今日任務

使用 Node.js 建立的待辦事項網站，支援新增、完成、刪除任務。資料保存在伺服器記憶體中；重新啟動伺服器後會清空。

## 執行

需求：Node.js 20 以上、npm。

```sh
cd hw7
npm install
npm start
```

開啟 <http://localhost:3000>。

## 測試

```sh
npm run test:unit    # 伺服器任務邏輯的單元測試
npm run test:system  # 啟動 HTTP 伺服器，測試 Web API
npx playwright install chromium  # 首次執行 E2E 前安裝瀏覽器
npm run test:e2e     # Playwright 無頭瀏覽器測試
npm test             # 依序執行以上三種測試
```

若已安裝 Google Chrome，也可以設定 `PLAYWRIGHT_BROWSER_CHANNEL=chrome` 使用本機瀏覽器，免下載 Playwright 的 Chromium。

### 單元測試

執行 `npm run test:unit`，使用 Node.js 內建測試工具驗證伺服器的任務邏輯：標題清理與驗證、任務新增、完成、刪除，以及錯誤情況。共 4 項測試通過。

![單元測試終端機輸出](docs/images/unit-terminal.png)

### 系統測試

執行 `npm run test:system`，啟動真正的 HTTP 伺服器並透過 `fetch` 呼叫 Web API，驗證任務完整流程、錯誤狀態碼和首頁回應。共 3 項測試通過。

![系統測試終端機輸出](docs/images/system-terminal.png)

### E2E 測試

執行 `npm run test:e2e`，Playwright 會以無頭 Chromium 開啟網站，模擬使用者新增、完成、重新載入及刪除任務。共 1 項測試通過。

![E2E 測試終端機輸出](docs/images/e2e-terminal.png)

三張圖片由 `npm run screenshots` 重新執行對應測試，依實際終端機輸出產生；執行前請先準備 Playwright 瀏覽器，或設定 `PLAYWRIGHT_BROWSER_CHANNEL=chrome`。

API：`GET /api/tasks`、`POST /api/tasks`、`PATCH /api/tasks/:id`、`DELETE /api/tasks/:id`。
