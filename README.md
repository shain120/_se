# 課程：現代軟體工程 -- 學生作業與專案

[作品集](https://se.4shain.dpdns.org/) · [GitHub Pages](https://shain120.github.io/_se/)

- **HW3-1 Sonora** · [音樂播放器](https://se.4shain.dpdns.org/hw3/hw3-1/) · [原始碼](hw3/hw3-1/)
- **HW4 Git 協作** · [操作筆記](hw4/) · [母專案 main](https://github.com/se-test-example1/git-example/tree/main) · [testbranch](https://github.com/se-test-example1/git-example/tree/testbranch) · [子專案](https://github.com/shain120/git-example)
- **HW6 Docker** · [操作紀錄與系統架構](hw6/) · [容器測試](https://github.com/shain120/_se/actions/workflows/hw6-docker.yml)
- **HW10 WiFi Lab** · [JSR @shain120/csma-ca-lab 1.0.0](https://jsr.io/@shain120/csma-ca-lab@1.0.0) · [原始碼](hw10/)

欄位 | 內容
-----|--------
學期 | 115 學年上學期
教師 | [陳鍾誠](https://www.nqu.edu.tw/educsie/index.php?act=blog&code=list&ids=4)
學校 | [金門大學資訊工程系](https://www.nqu.edu.tw/educsie/index.php)
學生 | xxx
學號 | xx

## 發布作品集

GitHub Pages 由 main 分支的工作流程發布。Cloudflare 使用 Workers 靜態資產，在根目錄執行 `node build-site.mjs` 可預覽輸出目錄 `dist/site`，登入對應 Cloudflare 帳號後執行 `npx wrangler deploy` 會重新建置並發布到子網域。Docker 服務只在本機或測試環境執行。
