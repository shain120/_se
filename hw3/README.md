# WiFi Lab — 無線網路競爭實驗室

現代軟體工程 HW03 | 國立金門大學（課程作業，非官方服務）

延伸作業 [HW3-1 · Sonora 音樂播放器](./hw3-1/) · [線上播放](https://se.4shain.dpdns.org/hw3/hw3-1/)

## 使用價值

為無線網路課程學生、教師與初學研究者提供零安裝、可重現的 CSMA/CA 教學實驗。傳統模擬工具適合精密研究，但設定門檻較高；此平台可直接觀察競爭視窗、退避、碰撞與公平性。這是使用價值提案，未進行市場或實際使用者調查，不宣稱商業收益。

## 開始使用

直接開啟 `docs/index.html`，不需要 npm install、伺服器或 API key。GitHub Pages 設定：Settings → Pages → Deploy from a branch → main → /docs。

1. 調整 STA 數、CWmin/CWmax、退避策略、seed 及固定傳輸時間，按「套用參數 / 重置」。
2. 單步或播放觀察退避計數；批次執行取得統計結果。每個事件是一次連續空閒區間或一次忙碌傳輸。
3. 「競爭視窗比較」以連續 seed 重複模擬，顯示各 CW 的吞吐量、標準差、兩種碰撞率、公平性及平均丟棄量。各組事件數相同、模擬時間可能不同。
4. 儲存實驗，日後重現，或將 STA、比較、歷史紀錄匯出成 CSV。瀏覽器若拒絕 localStorage，會回退至記憶體並顯示提示。
5. 網頁底部技術報告說明原理、架構、演算法與限制。

## 模型與指標

單一競爭域，所有 STA 飽和且同質；退避自均勻整數 [0,CW] 抽樣。空閒時共同倒數，忙碌時其餘 STA 凍結。單一歸零 STA 傳輸成功，多個同時歸零則碰撞。成功重置 CW；二進位指數退避在未超出重傳上限時以 `min(CWmax,2*(CW+1)-1)` 更新。固定 CW 策略不擴張視窗。重傳上限為初次傳輸之外允許的重試次數。成功與碰撞的固定忙碌時間由使用者指定。

- Throughput (Mbps) = 成功 payload bits / 模擬時間 µs。
- Collision event rate = collision events / (success + collision events) × 100%。
- Attempt collision rate = collided station attempts / all station attempts × 100%。
- Jain fairness = (Σx)^2 / (NΣx²)，x 為各 STA 成功封包數；沒有成功時為未定義。
- Seeded PRNG：相同參數、seed 和事件數重現相同軌跡。掃描用各 seed 的平均與吞吐量母體標準差。

注意：本工具並非完整 IEEE 802.11ax、ns-3 或 DCFLLM 實驗，不包含 PHY、AIFS/SIFS/ACK 分別計時、隱藏節點、捕獲效應、EDCA 多 AC 或 OFDMA。沒有標準一致性與真實網路校準；結果僅供教學與假設探索。

## 實際範例

`examples/cw-sweep.csv` 是執行模型產生的資料：20 STA、CWmax 1023、binary mode、300 µs 成功/碰撞時間、9 µs slot、1500 bytes、seed 42–44、每次 5000 事件。CWmin 15、31、63、127、255 的平均吞吐量依序約為 27.12、28.58、30.13、31.32、30.41 Mbps。只代表此組參數；不是普遍最優 CW。

## 目錄

```text
WiFi-Lab/
├── docs/index.html       # 自包含 HTML，GitHub Pages 入口
├── docs/preview.png      # Chromium 實際畫面
├── src/model.js          # 純模擬模型、PRNG、sweep、CSV
├── src/app.js            # UI、事件、紀錄
├── src/style.css         # 響應式樣式
├── src/template.html     # HTML 版型
├── tests/model.test.js   # Node.js 內建測試
├── tests/browser_smoke.py
├── tests/results.txt
├── tests/browser-results.txt
├── examples/cw-sweep.csv
├── .github/workflows/test.yml
├── build.py
└── README.md
```

## 開發與測試

Node.js 22 與 Python 3（只有建置需要），核心沒有第三方依賴。

```bash
node --test tests/model.test.js
python build.py
```

15/15 核心測試通過。瀏覽器 smoke test 使用 Python Playwright + Chromium（選用開發工具）；測試環境封鎖 file:// 導航，改用 set_content 和注入模擬 Storage，已驗證單步、批次、紀錄序列化與重現、掃描、CSV 下載、主題及手機寬度，未實測真實 localStorage 跨重新整理行為。GitHub Actions 設定已附，尚未在 GitHub 執行；網站尚未部署。

## 參考資料

- G. Bianchi, Performance Analysis of the IEEE 802.11 Distributed Coordination Function, IEEE JSAC, 2000. https://doi.org/10.1109/49.840210
- ns-3: https://www.nsnam.org/
- MDN localStorage: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage

使用 ChatGPT 輔助開發；未使用 OpenCode、Big Pickle 或 Muse Spark 1.3。
