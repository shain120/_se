# WiFi Lab · csma-ca-lab

[在 JSR 查看 @shain120/csma-ca-lab 1.0.0](https://jsr.io/@shain120/csma-ca-lab@1.0.0)

用動畫觀察 Wi-Fi 裝置如何競爭同一個通道。套件提供 CSMA/CA 模擬核心、TypeScript 型別宣告，以及可在本機執行的網頁與命令列工具。使用 Node.js 18 以上，無第三方執行依賴。

## 執行網頁

使用 Deno 2 從 JSR 啟動網頁

```sh
deno run --allow-net=127.0.0.1:4190 jsr:@shain120/csma-ca-lab@1.0.0/web
```

在瀏覽器開啟 [WiFi Lab](http://127.0.0.1:4190/)。按 Ctrl+C 停止伺服器。

第一次開啟時，範例使用 8 台裝置、種子 42，停在第 117 次事件。連按四次「單步」，可以觀察以下過程。

| 事件 | 觀察結果 |
| --- | --- |
| 118 | 通道空閒，裝置共同倒數 |
| 119 | STA 08 傳輸成功 |
| 120 | 通道空閒 1 個時槽 |
| 121 | STA 05 與 STA 06 同時傳送，發生碰撞 |

點選節點查看退避值及重試次數。點選時間軸可重播最近 60 次事件，重播不會改動統計。切換到「視窗比較」可比較不同 CWmin 的吞吐量與碰撞率，並匯出 CSV。

目前進度和設定草稿保存在瀏覽器的 localStorage。請沿用相同瀏覽器和網址，連接埠也需相同。可從「儲存」另外保留最多 100 筆實驗紀錄。超過 100 萬次事件時，重新開啟只會還原設定。

## 命令列模擬

```sh
deno eval 'import {Simulator} from "jsr:@shain120/csma-ca-lab@1.0.0"; console.log(JSON.stringify(new Simulator({stations:8,seed:42}).run(117)))'
```

此命令輸出 JSON。預期成功 51 次、碰撞 11 次、吞吐量約 31.34 Mbps。

## JavaScript 與 TypeScript

```sh
npx jsr add @shain120/csma-ca-lab
```

```js
import { Simulator, sweep, csv } from "@shain120/csma-ca-lab";

const sim = new Simulator({ stations: 8, seed: 42 });
console.log(sim.run(117).success); // 51
console.log(sim.step()); // 第 118 次事件
console.log(sim.stats()); // 累計統計

const rows = sweep({ stations: 20, seed: 42 }, [15, 31, 63], 5000, 3);
console.log(csv(rows));
```

| API | 用途 |
| --- | --- |
| `new Simulator(options)` | 初始化 1 到 100 台裝置，預設 20 台、種子 42、CWmin 15、CWmax 1023 |
| `step()` | 推進一次空閒區間、成功或碰撞事件 |
| `run(n)` | 再執行 n 個事件，每次最多 100 萬次，回傳累計統計 |
| `stats()` | 讀取目前統計，不推進模擬 |
| `sweep(options, windows, events, repeats)` | 比較各初始視窗，使用連續種子重複執行，預設 3 次 |
| `csv(rows)` | 將相同欄位的物件陣列轉成 CSV 字串 |

## 模型範圍

本教學模型假設所有裝置都有封包待傳，且共享單一競爭域。退避計數在通道忙碌時凍結。碰撞後，`binary` 策略把競爭視窗調為 `min(CWmax, 2 × (CW + 1) − 1)`，`fixed` 策略則維持原值。

吞吐量以成功資料位元數除以經過的微秒數計算。事件碰撞率以忙碌事件為分母，嘗試碰撞率以各裝置的傳送嘗試為分母。Jain 公平性在沒有成功封包時為 `null`。

本模型省略實體層、隱藏節點和獨立 ACK 計時。動畫播放速度只影響觀看節奏。

## 從原始碼執行

在 `hw10` 目錄內執行以下命令，或直接開啟 `docs/index.html`。

```sh
npm run build
npm test
npm start -- --port 4190
```

由第 3 週 WiFi Lab 延伸，採用 MIT 授權。
