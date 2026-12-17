# MiniCurl Pro — 從 TCP Socket 實作 HTTP/1.1 客戶端

現代軟體工程・HW01｜Python 3.10+｜無第三方套件

MiniCurl Pro 是類似 curl 的命令列工具。不同於使用 `requests` 或 `http.client` 的實作，本專案使用 `socket` 建立 TCP 連線、`ssl` 建立 TLS 通道，自行序列化 HTTP 請求與解析回應。核心程式可在不依賴外部 HTTP 網站的情況下透過本機伺服器驗證。

## 快速開始

```bash
python minicurl.py --help
python minicurl.py https://example.com
python minicurl.py -I https://example.com
python minicurl.py -L -v --stats https://example.com
```

## 功能

| 參數 | 功能 |
|---|---|
| `-X METHOD` | 自訂 HTTP 方法（GET、POST、PUT、PATCH、DELETE 等） |
| `-H 'Name: Value'` | 自訂請求 Header，可重複 |
| `-d DATA` | 傳送內容或 `@filename`，預設使用 POST |
| `-i` / `-I` | 顯示回應標頭 / HEAD |
| `-L` | 跟隨最多十次重新導向 |
| `-o FILE` | 串流下載二進位檔案 |
| `-v` | 除錯資訊（遮蔽常見敏感 Header） |
| `-f` | HTTP 4xx/5xx 回傳錯誤碼 22 |
| `--timeout SECONDS` | 每次 Socket 操作的逾時 |
| `--cacert FILE` | 指定可信 CA 憑證 |
| `--stats` | 在 stderr 輸出狀態、本文大小、總耗時、跳轉次數及最終網址 |

## 專案架構

```text
MiniCurl-Pro/
├── minicurl.py                   # CLI、重新導向、輸出與錯誤處理
├── minicurl_core/
│   ├── __init__.py
│   ├── transport.py              # TCP/TLS 傳輸層
│   └── protocol.py               # HTTP/1.x 請求與回應解析
├── tests/
│   ├── test_minicurl.py           # CLI 整合測試
│   ├── test_protocol.py           # 原始 HTTP 訊息單元測試
│   └── test_tls.py                # 本機 TLS 信任測試
├── examples/demo_server.py        # 本機展示伺服器
├── docs/index.html                # GitHub Pages 互動式展示
├── docs/architecture.md           # 技術設計與限制
├── .github/workflows/test.yml      # CI 測試設定
├── data.json
└── README.md
```

## 技術原理

```mermaid
flowchart TD
    A[CLI 參數] --> B[URL 與 Header 驗證]
    B --> C[TCP Socket]
    C --> D{HTTPS?}
    D -->|是| E[TLS 憑證與主機名稱驗證]
    D -->|否| F[送出 HTTP bytes]
    E --> F
    F --> G[解析 Status Line 與 Headers]
    G --> H{Body framing}
    H --> I[Content-Length]
    H --> J[Chunked]
    H --> K[Connection close / 無 Body]
    I --> L[串流輸出]
    J --> L
    K --> L
```

### Request 序列化

以 `GET /echo?x=1 HTTP/1.1` 為例，`protocol.serialize` 將 request line、Header 與空行用 CRLF 連接後編碼成 bytes。`transport.Connection` 自動建立 Host、Connection 及 Content-Length，最後透過 `sendall` 送出。TLS 使用 Python 標準安全預設值，而非自行實作密碼學。

### Response framing

解析 HTTP/1.0 或 1.1 status line 與 Header，跳過一般 1xx 中間回應。HEAD、204、304 沒有本文；其他回應依照 Transfer-Encoding、Content-Length 或 EOF 決定本文邊界。若同時出現 TE/CL 或不一致的 Content-Length 則拒絕，以避免不明確的訊息邊界。

Chunked 的演算法：讀取十六進位 chunk size（忽略擴充欄位），分段讀取指定 bytes，驗證 CRLF，重複直到 size=0 並消耗 trailer headers。本文最多以 64 KiB 區塊寫入輸出，而非先將全部下載到記憶體。

### Redirect 與安全性

301/302 的 POST 與 303（HEAD 除外）轉為 GET，307/308 保留方法及本文。跨 origin 重新導向移除 Authorization、Cookie、Host、Proxy-Authorization、X-API-Key。自訂 Header 禁止控制字元及手動設定 framing 欄位。TLS 預設驗證 CA 與主機名稱。

## 離線實驗

開啟兩個終端機。第一個執行：

```bash
python examples/demo_server.py
```

第二個執行：

```bash
python minicurl.py --stats http://127.0.0.1:8080/echo
python minicurl.py -H "Content-Type: application/json" -d @data.json http://127.0.0.1:8080/echo
python minicurl.py -i http://127.0.0.1:8080/chunked
python minicurl.py -L http://127.0.0.1:8080/redirect
python minicurl.py -f http://127.0.0.1:8080/error
```

## 測試與 CI

```bash
python -m unittest discover -s tests -v
```

共有 24 個測試方法：13 項 CLI、10 項協定解析與 1 項 TLS 信任測試。TLS 測試使用 OpenSSL CLI 臨時產生憑證；沒有 OpenSSL 時會跳過該測試。CI 已提供設定檔，但需推送到 GitHub 後才會執行。

## GitHub Pages

上傳專案後，在 Repository Settings → Pages → Deploy from a branch，選擇 main 與 `/docs`，即可展示靜態互動頁。頁面是 HTTP 封包的教學模擬，不會實際向外部網站送出請求；真實網路操作由 CLI 完成。

## 限制與 AI 使用聲明

本專案不等同完整 curl：只支援 HTTP/1.x（請求採 HTTP/1.1）、直接 TCP/TLS 連線，不支援 HTTP/2、HTTP/3、代理、連線重用、multipart、壓縮自動解碼等；請求本文目前整體載入記憶體。下載若途中失敗可能留下部分檔案。逾時是單次網路操作限制，而非全程上限。使用 ChatGPT 輔助設計、程式實作、測試及文件，未使用 OpenCode / Big Pickle。程式碼為獨立實作；同學的公開專案僅作為功能與技術深度參考。

協定參考：RFC 9110（HTTP Semantics）、RFC 9112（HTTP/1.1）。
