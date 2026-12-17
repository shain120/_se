# 第 13 週習題：使用 AI 與 minilib 學習 Lean 數學證明

## 一、學習目標

這次作業以 minilib 的命題邏輯模組 `Minilib.Logic` 為教材，透過 ChatGPT 協助理解德摩根律（De Morgan's law）的 Lean 證明，並將較精簡的原始證明改寫成容易逐步閱讀的 tactic 版本。

Lean 是一個程式語言，也是一個形式化證明工具。它可以把數學命題寫成型別，並檢查是否有符合該型別的證明。minilib 是以 Lean 4 核心為基礎的小型數學函式庫，不依賴 Mathlib。

## 二、我學習的定理：德摩根律（析取版）

來源：[Minilib/Logic.lean](https://github.com/ccc-lean/lean-minilib/blob/main/Minilib/Logic.lean)，定理名稱為 `Minilib.demorgan_or`。

數學命題：

$$
\neg(P\lor Q)\iff(\neg P\land\neg Q)
$$

意思是「P 或 Q 不成立」等價於「P 不成立而且 Q 不成立」。這裡的「或」是包含式的或：至少一個成立即可。

例如，如果「今天下雨或下雪」是假的，就代表今天沒有下雨，也沒有下雪；反過來，如果今天既沒下雨也沒下雪，那麼「今天下雨或下雪」也一定是假的。

要證明等價關係，必須證明兩個方向：

1. 假設 $\neg(P\lor Q)$，推得 $\neg P\land\neg Q$。
2. 假設 $\neg P\land\neg Q$，推得 $\neg(P\lor Q)$。

## 三、Lean 證明程式碼

minilib 的原始定理已經提供此命題的證明。本次將它改寫成以下較容易閱讀的版本，並用不同的名稱避免與函式庫衝突。

```lean
import Minilib.Logic

theorem week13_demorgan_or (p q : Prop) :
    ¬ (p ∨ q) ↔ ¬ p ∧ ¬ q := by
  constructor
  · intro h
    constructor
    · intro hp
      exact h (Or.inl hp)
    · intro hq
      exact h (Or.inr hq)
  · intro h
    intro hpq
    cases hpq with
    | inl hp => exact h.left hp
    | inr hq => exact h.right hq
```

### Lean 語法

| 語法 | 意義 |
| --- | --- |
| `Prop` | 命題的型別 |
| `¬ p` | 否定 p，等同於 `p → False` |
| `p ∨ q` | p 或 q（析取） |
| `p ∧ q` | p 且 q（合取） |
| `↔` | 若且唯若，要證明兩個方向 |
| `by` | 開始使用證明策略 |
| `constructor` | 將等價或合取的證明拆成兩個子目標 |
| `intro` | 將前提引入目前的證明環境 |
| `Or.inl`、`Or.inr` | 由左側或右側的證明建構析取 |
| `cases` | 根據可能的建構方式分類討論 |
| `h.left`、`h.right` | 取出合取證明的左、右部分 |
| `exact` | 提供符合目前目標型別的證明 |

## 四、為什麼這樣就能證明？

### 方向一：從 ¬(p ∨ q) 推出 ¬p ∧ ¬q

執行第一個 `constructor` 後，等價命題被拆成正向與反向兩個目標。

進入第一個方向時，`intro h` 表示假設 `h : ¬ (p ∨ q)`。此時要證明的是 `¬ p ∧ ¬ q`，因此再執行一次 `constructor`，將目標分成兩部分。

- 證明 `¬ p`：假設 `hp : p`，則 `Or.inl hp` 提供了 `p ∨ q` 的證明。然而 h 表示一旦有 `p ∨ q` 就會推出 `False`。所以 `h (Or.inl hp)` 正好是一個矛盾，證明了 `¬ p`。
- 證明 `¬ q`：同樣地，假設 `hq : q`，利用 `Or.inr hq` 得到 `p ∨ q`，再用 h 得出矛盾。

兩個否定命題都已證明，因此它們的合取也成立。

### 方向二：從 ¬p ∧ ¬q 推出 ¬(p ∨ q)

`intro h` 假設 `h : ¬ p ∧ ¬ q`。要證明否定命題，就再假設 `hpq : p ∨ q`，把目標變成 `False`。

`cases hpq with` 將 p 或 q 的證明分成兩種可能：

| 情況 | 已知條件 | 如何得到矛盾 |
| --- | --- | --- |
| `inl hp` | `hp : p` | `h.left hp`，因為 h.left 是 ¬p |
| `inr hq` | `hq : q` | `h.right hq`，因為 h.right 是 ¬q |

兩個分支都導出 False，而且析取的證明只會由這兩種建構方式產生，所以沒有其他情況需要處理。即使 p 和 q 同時成立，也不會漏掉該情況。

### 為什麼證明結束？

Lean 的 tactic 會將目前的目標轉為更小的子目標，等到全部子目標都得到證明，就能形成原命題的完整證明項（proof term）。

在這個例子中，正向的兩個否定證明都完成了，反向分類討論的兩個分支也都完成了，因此原本的雙向等價關係成立。

成功的 Lean 驗證不只是將幾個例子代入測試，而是由 Lean 的核心（kernel）檢查證明項是否符合定理所宣告的型別。證明必須使用有效的推理規則，不能把尚未證明的內容當成已證明的結果。此證明不需要排中律，也沒有使用 `sorry`。

這也提醒我：沒有紅色錯誤不一定代表沒有依賴未證明的假設（例如 `sorry` 可能只是警告）。可以利用 `#print axioms` 檢查定理依賴的公理，並確認沒有 `sorryAx`。

## 五、使用 minilib 的原始定理

閱讀原始定理後，也可以直接引用已經證明的結果：

```lean
example (p q : Prop) : ¬ (p ∨ q) ↔ ¬ p ∧ ¬ q := by
  exact Minilib.demorgan_or

#print axioms Minilib.demorgan_or
#print axioms week13_demorgan_or
```

`exact Minilib.demorgan_or` 表示使用 minilib 中已經證明的定理，不必每次從頭重寫。這和程式開發時使用經過驗證的函式庫很相似。

## 六、驗證方法

1. 依照 [Lean 官方安裝指南](https://lean-lang.org/install/) 安裝 Lean 4。
2. 下載 minilib 並進入專案：

```bash
git clone https://github.com/ccc-lean/lean-minilib.git
cd lean-minilib
lake build Minilib.Logic
```

3. 將隨附的 `Week13.lean` 放入 minilib 專案根目錄。
4. 使用 VS Code 的 Lean 4 擴充套件查看 Infoview，或在終端機執行：

```bash
lake env lean Week13.lean
```

5. 檢查是否有錯誤、未完成的目標或 `sorryAx`。正常情況下，所有證明目標應完成。

如果尚未安裝 Lean，也可以使用 [Lean 4 線上編輯器](https://live.lean-lang.org/)，將第三節的程式碼中第一行 `import Minilib.Logic` 移除，只執行自行改寫的定理；這個定理只需要 Lean 核心即可表達。但引用 minilib 原始定理的部分仍需在 minilib 專案中執行。

驗證狀態：已比對 minilib 原始碼，並逐步檢查推理；此次 AI 協作環境未安裝 Lean，尚未實際編譯。以上為可自行執行的驗證步驟。

## 七、AI 輔助學習心得

這次透過 AI 將 minilib 中較簡短的證明拆解成一步一步的 tactic，也讓我理解 Lean 並不是直接猜測命題對不對，而是要求我們從已知條件建立完整的證明。

原本在數學課上看到德摩根律，可能只記得公式或利用真值表判斷。透過這個例子，可以理解為什麼證明等價命題必須處理兩個方向，以及為什麼分類討論中的每個分支都需要完成。

對我來說，Lean 的特色是可以像寫程式一樣撰寫數學推理。如果某一步所提供的證明不符合目標，Lean 就可以指出問題。AI 可以協助解釋與改寫程式碼，但最後仍應以 Lean 的實際檢查結果為準。

## 參考資料

- [第 13 週作業 Issue #21](https://github.com/ccc115a/_se/issues/21)
- [lean-minilib GitHub 專案](https://github.com/ccc-lean/lean-minilib/)
- [Minilib.Logic 原始程式碼](https://github.com/ccc-lean/lean-minilib/blob/main/Minilib/Logic.lean)
- [mini-lean-lib 教學：Logic](https://ccc-lean.github.io/lean-minilib-books/book/html/Logic.html)
- AI 工具：OpenAI ChatGPT（協助閱讀定理、拆解證明並說明每個 tactic）。
