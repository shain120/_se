# Docker 實驗紀錄（本機執行後填寫）

本檔為紀錄模板；不是已取得的執行結果。請在自己的 Docker 環境實際執行。

| 實驗 | 指令 | 實際輸出／觀察 |
|---|---|---|
| 版本與 daemon | `docker --version`、`docker compose version`、`docker info` | 待填 |
| Image / Container | `docker pull hello-world`、`docker run --rm hello-world` | 待填 |
| 建置系統 | `docker compose up --build -d --wait` | 待填 |
| 服務狀態 | `docker compose ps` | 待填 |
| 健康檢查 | `curl http://127.0.0.1:8080/api/health`（Windows 使用 curl.exe） | 待填 |
| Web 操作 | 新增部署並更新為成功 | 待填 |
| DB 驗證 | `docker compose exec db psql -U deploylog -d deploylog -c 'SELECT * FROM deployments;'` | 待填 |
| 持久化 | `docker compose down` 再 `docker compose up -d --wait`，查詢原紀錄 | 待填 |
| 完整測試 | `bash tests/compose-smoke.sh`（如可用） | 待填 |
| 停止 | `docker compose down` | 待填 |

建議擷取三張自己的截圖：
1. Compose 三服務健康狀態。
2. Docker 模式 Web 工作台及新增紀錄。
3. 重建容器後 PostgreSQL 查詢結果。
