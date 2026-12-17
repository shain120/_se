# HW4 · Git 分支與 Fork

| 入口 | 觀察重點 |
| --- | --- |
| [母專案 main](https://github.com/se-test-example1/git-example/tree/main) | 查看主分支與提交歷史 |
| [母專案 testbranch](https://github.com/se-test-example1/git-example/tree/testbranch) | 同一個儲存庫內的另一條分支 |
| [子專案 shain120/git-example](https://github.com/shain120/git-example) | 自己帳號下的 Fork |

## 在本機比較兩個分支

```sh
git clone https://github.com/shain120/git-example.git
cd git-example
git remote add upstream https://github.com/se-test-example1/git-example.git
git fetch upstream
git branch -r
git log --oneline --left-right upstream/main...upstream/testbranch
git diff --stat upstream/main upstream/testbranch
```

這裡用 `origin` 代表自己的 Fork，`upstream` 代表母專案。切換母專案的分支時，擁有者和儲存庫名稱維持不變。Fork 則有自己的遠端網址，能獨立管理分支。比較提交歷史時，左箭頭與右箭頭分別標示兩側獨有的提交，檔案內容是否不同則看最後一行指令的輸出。
