# 日本家族旅行 2027

全家共用的行程規劃網站（2027/1/14–1/20）。純靜態網頁，放在 GitHub Pages，資料即時同步用 Firebase Realtime Database。

## 讓全家同步（只要做一次）

1. 到 <https://console.firebase.google.com/> 用 Google 帳號建立專案。
2. 左側找到 **Realtime Database**，按「建立資料庫」，地點選新加坡，用「鎖定模式」開始。
3. 打開「規則」分頁，把 `database.rules.json` 的內容整個貼上，按「發布」。
4. 回「資料」分頁，複製上方的資料庫網址（`https://…firebasedatabase.app`）。
5. 貼進 `config.js` 的引號裡並存檔。
6. 打開網站，按「建立旅程」，再把邀請連結傳給家人。

## 開啟網站

GitHub 專案 → Settings → Pages → Source 選 **Deploy from a branch** → 分支 `main`、資料夾 `/ (root)` → Save。

## 資訊怎麼整理

1. 家人把任何資訊丟進「收藏 → 待整理」，不用分類。
2. AI 讀待整理的內容，合併重複、分類、寫重點，放到「整理好」。每一筆都能看到原始資訊。
3. 家人投票，再按「排進行程」。AI 不會更動行程、清單和票券。

AI 整理用 `tools/ai-inbox.mjs` 讀寫資料，旅程代碼從環境變數 `TRIP_KEY` 讀取，不要寫進專案：

```
TRIP_KEY=… node tools/ai-inbox.mjs pull 資料夾     # 列出待整理的資訊，截圖和影片畫面存到資料夾
TRIP_KEY=… node tools/ai-inbox.mjs push 結果.json   # 寫回整理結果
```

只貼 IG、TikTok、臉書連結時，整理工具會試著下載公開影片來看（需要 ffmpeg 和影片主機的網路權限）。抓不到時才需要家人附截圖。

## 安全

- 這個專案的程式碼是公開的，但不包含旅程代碼。不要把邀請連結（`#k=` 後面那串）放進專案或公開貼文。
- 拿到邀請連結的人都能看和修改。不要輸入護照號碼、信用卡或密碼。
- 貼上連結時，網址會送到 microlink.io、noembed.com 或 Meta 的公開介面讀取內容。

## 資料來源

積雪實測：日本氣象廳 AMeDAS 湯沢測站。預報：Open-Meteo。
