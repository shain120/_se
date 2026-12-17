# DeployLog | Docker 部署紀錄管理平台

國立金門大學・現代軟體工程・第六週 Docker 使用（Issue #10）

[開啟網頁示範](https://shain120.github.io/_se/hw6/docs/) · [Dockerfile](Dockerfile) · [docker-compose.yml](docker-compose.yml) · [容器測試紀錄](https://github.com/shain120/_se/actions/workflows/hw6-docker.yml)

DeployLog 是一個由 Nginx、Python REST API、PostgreSQL 組成的三服務教學專案。使用者可以建立部署版本、記錄不同環境的部署結果、重試失敗紀錄、標記回滾、搜尋與匯出 CSV，並保留操作歷史。它是**部署紀錄管理器**，不是自動部署執行器，也不會控制 Docker daemon。

## 1. 兩種操作模式

| 模式 | 啟動方式 | 資料來源 |
|---|---|---|
| Docker 模式 | `docker compose up --build -d --wait` | Python API → PostgreSQL named volume |
| 網頁示範 | GitHub Pages `/docs` 或開啟 `DeployLog-Demo.html` | 瀏覽器 localStorage；不可用時暫存在記憶體 |

`docs/runtime.js` 預設標示 demo。Nginx 在 Docker 模式下覆寫 `/runtime.js`，令前端使用真正的 API；API 故障時會顯示錯誤，不會偷偷切換成示範資料。初始 Docker 資料庫為空，網頁示範則有三筆明確標示的假資料。

![網頁預覽（示範模式）](docs/preview.png)

## 2. 系統架構

```text
Browser ── HTTP 127.0.0.1:8080 ──> web (Nginx :80)
                                     │ edge network
                                     └── /api/* ──> api (Gunicorn / Python :8000)
                                                        │ data network (internal)
                                                        └──> db (PostgreSQL :5432)
                                                                 │
                                                                 └── db_data volume
```

- Nginx 提供靜態網頁、反向代理、8 KiB 請求限制，以及 Docker DNS 重新解析。
- Python API 以 WSGI 實作 REST 介面，透過 Gunicorn 執行；不用 Flask。資料庫驅動為 psycopg 3。
- PostgreSQL 使用 `db_data` named volume 保存資料，`db/init.sql` 只在新資料目錄初始化時執行。
- `web` 只連 edge，`db` 只連 private data network，`api` 同時連接兩者。只有 web 連接埠綁定主機的 loopback，API 與 DB 未發布主機連接埠。
- Dockerfile 以 Python 3.12 slim 建置 API Image，安裝明確版本的依賴、建立非 root 帳號後執行 Gunicorn。
- Compose healthcheck 確認 DB、API、Nginx 可用；`depends_on` 設定啟動順序。

## 3. Docker 使用操作紀錄與教學

從儲存庫根目錄執行 `cd hw6`。本機驗證了 Python 的 19 項測試與 JavaScript 的 9 項測試。這台電腦沒有安裝 Docker，容器實測交給 GitHub Actions 的 Ubuntu 環境，逐步輸出見上方連結。

### 驗證重點

[實測紀錄 7a05724](https://github.com/shain120/_se/actions/runs/50093671032) 已通過。Ubuntu 執行環境從 Dockerfile 建置 API，啟動三個服務後，測試經由 Nginx 新增部署、檢查狀態變更、重建容器後讀回原紀錄，最後刪除測試資料並查到刪除事件。

1. 用 `docker compose config --quiet` 檢查設定，再用 `up --build -d --wait` 建置 API，等資料庫、API 與 Nginx 通過健康檢查。
2. 從 Nginx 首頁確認網頁可讀，再透過同一個連接埠呼叫 `/api/health`，確認請求確實經過 Python 到 PostgreSQL。
3. 新增一筆部署，記下 ID。以 `down` 移除容器後重新啟動，依 ID 查回同一筆資料，就能檢查 volume 是否保留資料。測試腳本用獨立專案名稱，只清理測試專用的 volume。

### 3.1 安裝與確認

Windows：啟動 Docker Desktop（Linux containers / WSL 2）。Linux/macOS 使用 Docker Engine 或 Docker Desktop 與 Compose V2。

在解壓縮後的 DeployLog 目錄執行：

```sh
docker --version
docker compose version
docker info
docker compose config
```

可使用預設課堂設定，不需建立 `.env`。如需修改，複製 `.env.example` 為 `.env`，將 `WEB_PORT` 設為未占用埠。若更換 `POSTGRES_PASSWORD`，請使用 URL-safe 字元（例如英數字、底線、連字號），因 Compose 使用資料庫 URI；已有 volume 時，改環境變數不會改既有 DB 密碼。

### 3.2 基礎 Image 與 Container 練習

```sh
docker pull hello-world
docker run --rm hello-world
docker image ls
```

`pull` 下載 Image，`run` 建立並啟動 Container，`--rm` 在容器退出後移除容器，不移除 Image。

### 3.3 啟動完整系統

```sh
docker compose up --build -d --wait
docker compose ps
docker compose images
docker compose logs --tail=100
```

預期三個服務都為 running/healthy。開啟 <http://127.0.0.1:8080>（若修改埠，請使用新埠）。頁面應顯示 `Docker 模式 · API ok / PostgreSQL ok`。若啟動失敗，先看 `docker compose logs db api web`，確認 Docker Desktop 已運行、8080 埠未被占用、初始資料庫密碼一致。

### 3.4 API 驗證

在 PowerShell 使用 `curl.exe` 而非舊版 PowerShell 的 `curl` alias：

```sh
curl http://127.0.0.1:8080/api/health
curl http://127.0.0.1:8080/api/deployments
```

預期 health 回應：`{"api":"ok","database":"ok"}`。Linux/macOS/Git Bash 的 POST 範例：

```sh
curl -X POST http://127.0.0.1:8080/api/deployments \
  -H 'Content-Type: application/json' \
  -d '{"service":"research-api","version":"v1.0","environment":"staging","note":"first deployment"}'
```

PowerShell 可直接使用：

```powershell
$body = @{service='research-api';version='v1.0';environment='staging';note='first deployment'} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8080/api/deployments -ContentType 'application/json' -Body $body
```

也可由網頁新增，然後把狀態從待部署改成部署中，再改成成功或失敗。系統會記錄操作時間與新舊狀態。

### 3.5 觀察容器與資料庫

```sh
docker compose top
docker stats --no-stream
docker compose exec api python --version
docker compose exec db psql -U deploylog -d deploylog -c 'SELECT * FROM deployments;'
docker compose exec db psql -U deploylog -d deploylog -c 'SELECT * FROM deployment_events;'
docker volume ls
```

### 3.6 持久化實驗與關閉

先建立一筆有辨識度的紀錄，確認其 ID，然後：

```sh
docker compose down
docker compose up -d --wait
curl http://127.0.0.1:8080/api/deployments
docker compose down
```

預期容器重建後原 ID 與狀態仍存在，因 named volume 不會隨一般 `down` 移除。`docker compose down -v` **會刪除資料庫 volume**，請勿在需要保留資料的專案執行。

若要自動化實驗，執行 `bash tests/compose-smoke.sh`（需要 Bash、Python 3 與 Docker Compose V2）。它會使用獨立 Compose project 及預設 18080 測試埠，驗證代理、REST API、非法狀態轉換、資料持久化及刪除後 audit，最後清理該測試專案的 volume。若測試埠占用，可設 `SMOKE_PORT`。

### 3.7 實際操作紀錄（繳交前填寫）

詳見 [Docker 實驗紀錄模板](docs/operations.md)。請將本機真正執行的 `docker compose ps`、`/api/health`、PostgreSQL 查詢和重啟前後的結果貼入，並附上自己的操作截圖。

## 4. API 與狀態機

| Method | Path | 回應 |
|---|---|---|
| GET | `/api/health` | 200，資料庫或 schema 不可用則 503 |
| GET | `/api/deployments` | 200，部署清單 |
| POST | `/api/deployments` | 201，建立待部署紀錄 |
| PATCH | `/api/deployments/:id` | 200，更新狀態 |
| DELETE | `/api/deployments/:id` | 204，刪除紀錄 |
| GET | `/api/events` | 200，最近 100 筆操作紀錄 |

資料錯誤 400、找不到 404、不允許的操作方法 405、非法狀態轉換 409。

```text
planned ──> running ──> success ──> rolled_back
               │
               └──> failed ──> running
```

API 在交易中用 `SELECT ... FOR UPDATE` 鎖定資料列、檢查合法轉換、更新資料與寫入事件；任一步失敗就回滾交易。所有 SQL 使用參數綁定。事件保留部署 ID、服務名稱、版本、新舊狀態及時間，即使部署紀錄刪除仍保留事件（故不設必須指向尚存部署紀錄的外鍵）。

## 5. 檔案架構

```text
DeployLog/
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── requirements.txt
├── .env.example
├── api/
│   ├── app.py
│   ├── domain.py
│   └── store.py
├── db/init.sql
├── docs/
│   ├── index.html
│   ├── runtime.js
│   ├── model.js
│   ├── app.js
│   ├── style.css
│   ├── preview.png
│   └── operations.md
├── tests/
│   ├── test_api.py
│   ├── model.test.js
│   ├── browser_smoke.py
│   ├── compose_smoke.py
│   ├── compose-smoke.sh
│   └── *-results.txt
├── .github/workflows/test.yml
├── build_demo.py
├── DeployLog-Demo.html
└── README.md
```

## 6. GitHub Pages

上傳專案到自己的 repository。在 Settings → Pages 選 Deploy from a branch、`main`、`/docs`。如與其他作業合併在同一個 repo，亦可把 `docs/` 內容複製到 `hw6/`（GitHub Pages 必須發布包含該資料夾的根目錄），並以 `/hw6/` 存取。GitHub Pages 不執行 Python 或 PostgreSQL，只支援瀏覽器示範模式。

若只想預覽，雙擊 `DeployLog-Demo.html`。修改 `docs/` 後可執行 `python build_demo.py` 重建單檔 HTML。

## 7. 實際測試結果

| 驗證 | 結果 | 範圍 |
|---|---|---|
| Python WSGI/API 測試 | 19/19 PASS | 以記憶體測試儲存層驗證路由、輸入、狀態、錯誤與 audit |
| JavaScript 模型測試 | 9/9 PASS | 新增、狀態、序列化、CSV 及刪除 |
| Chromium 離線操作 | 7 項檢查通過 | 注入 Storage；不代表實際 localStorage 跨重整 |
| Nginx 設定語法 | PASS | 主機 nginx -t，使用臨時外層設定；未在容器中啟動 |
| Compose YAML 結構 | PASS | YAML parser + 服務/網路/port 結構檢查，非 `docker compose config` |
| Docker 建置、反向代理、SQL 與 volume 保存 | [查看最新執行結果](https://github.com/shain120/_se/actions/workflows/hw6-docker.yml) | [整合測試](tests/compose-smoke.sh) |

重現核心測試：

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
node --test tests/model.test.js
```

瀏覽器測試使用 Python Playwright 與 Chromium。設定 `CHROMIUM_PATH` 指向瀏覽器後執行 `python tests/browser_smoke.py`。它讀取離線 HTML 並使用測試用 Storage adapter，不需要 Docker。[GitHub Actions 工作流程](../.github/workflows/hw6-docker.yml) 在 main 更新 HW6 時執行 Python、Node 與 Compose 整合測試。

## 8. 限制與延伸

- 本系統為本機課堂展示，未加入登入、RBAC、HTTPS、公網安全與多使用者管理。不得直接暴露在公網。
- 課堂資料庫密碼非正式環境用；正式服務應使用 secrets、憑證、備份、資料庫 migration、固定映像 digest 與最小權限帳號。
- 管理的是部署紀錄而非真實部署，成功/失敗由使用者手動登錄，不連線 GitHub Actions 或 Docker socket。
- 未來可串接 CI/CD webhook、登入、監控與真實部署事件。
- 由 ChatGPT 輔助開發，未使用 OpenCode、Big Pickle 或其他模型；參考同學的三服務與雙模式展示概念，程式自行實作。

## 9. 參考資料

- [作業 Issue #10](https://github.com/ccc115a/_se/issues/10)
- [同學參考專案](https://github.com/cindycallista/_se/tree/main/hw6)
- [Docker Compose 文件](https://docs.docker.com/compose/)
- [Docker Volume 文件](https://docs.docker.com/engine/storage/volumes/)
- [Nginx Reverse Proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)
- [PostgreSQL 16](https://www.postgresql.org/docs/16/)
