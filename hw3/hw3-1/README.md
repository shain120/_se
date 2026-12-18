# HW3-1 · Sonora

[開啟播放器](https://se.4shain.dpdns.org/hw3/hw3-1/) · [GitHub Pages](https://shain120.github.io/_se/hw3/hw3-1/)

## 使用方式

1. 在導覽列中央輸入「給我特別的」、「給我 Rap 和 J-Pop」或「以 YOASOBI 的〈アイドル〉開始」。也能貼上 YouTube Music 的歌曲網址。
2. 點選歌曲開始播放。點底部播放條的封面可展開播放器。星號可以收藏歌曲，星光按鈕會以目前歌曲建立新歌單。
3. 每次 AI 搜尋只建立 10 首。開啟「自動接續」後，最後一首播完會用 YouTube Music 電台繼續推薦。想重播同一份歌單或單曲，可以切換循環按鈕。
4. 最近 6 份 AI 歌單、30 首播放紀錄、收藏和播放位置儲存在目前瀏覽器。桌機用側欄，手機點「資料庫」。清除網站資料會移除紀錄。

## 資料來源與限制

- 音樂目錄、封面與電台來自 YouTube Music。`music.mjs` 查詢其網頁使用的非公開規格介面，回傳格式或可用性可能改變。電台使用匿名推薦，沒有登入個人的 YouTube Music 帳號。
- 播放使用可見的 [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference)。部分歌曲受地區、授權或瀏覽器播放政策限制，可點播放器下方連結到 YouTube Music 收聽。網站不下載或轉存音訊。
- `POST /hw3/hw3-1/api/mix` 用 Cloudflare 的 `request.cf.country` 驗證台灣 IP，無地區資訊時拒絕請求。搜尋文字會送到 Workers AI。模型每次只呼叫一次，指定起始曲時再選 9 首。若結果重複或部分曲目找不到，會從電台補足並提示。失敗時保留原歌單。
- `POST /hw3/hw3-1/api/radio` 只查詢 YouTube Music。首頁的快速選歌、電台與續播都不使用 AI。
- 在每個 Cloudflare 節點，AI 搜尋限制每個 IP 每分鐘 3 次、合計每分鐘 12 次，電台每個 IP 每分鐘 20 次。[速率限制](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) 無法保證全帳戶的每日費用上限。請參閱 [Workers AI 計費](https://developers.cloudflare.com/workers-ai/platform/pricing/)。

## 開發與驗證

從儲存庫根目錄執行 `node --test hw3/hw3-1/worker.test.mjs`。測試會模擬模型及音樂服務，檢查地區、限流、曲數、去重和續播。

`node build-site.mjs` 只複製播放器的 HTML、CSS、前端 JavaScript 與初始歌單到 `dist/site/hw3/hw3-1/`。後端由根目錄 `wrangler.jsonc` 設定。API 只接受作品集和指定 GitHub Pages 來源。本機靜態預覽可以檢查排版及嵌入播放，完整搜尋和電台請用上面的正式網址。

## 介面參考

- [BitChord](https://github.com/kushagrasinghx/BitChord) 的 [TopPicksShelf](https://github.com/kushagrasinghx/BitChord/blob/main/sharedUi/src/jvmSharedMain/kotlin/com/music/bitchord/ui/screens/TopPicksShelf.kt) 與 [GlassNavBar](https://github.com/kushagrasinghx/BitChord/blob/main/app/src/main/java/com/music/bitchord/ui/components/GlassNavBar.kt) 提供直式封面、下緣模糊及手機底部導覽的設計參考。
- [BitChord PC](https://github.com/TeamBitChord/BitChord-PC) 的 [Sidebar](https://github.com/TeamBitChord/BitChord-PC/blob/main/app/src/shell/Sidebar.tsx)、[PlayerBar](https://github.com/TeamBitChord/BitChord-PC/blob/main/app/src/shell/PlayerBar.tsx) 和 [深色樣式](https://github.com/TeamBitChord/BitChord-PC/blob/main/app/src/styles/tokens.css) 提供桌機版的配置、尺寸與配色參考。

本作業以原生 HTML、CSS、JavaScript 實作，與 BitChord、Google 及 YouTube 無隸屬關係。
