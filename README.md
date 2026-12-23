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

## 安全

- 這個專案的程式碼是公開的，但不包含旅程代碼。不要把邀請連結（`#k=` 後面那串）放進專案或公開貼文。
- 拿到邀請連結的人都能看和修改。不要輸入護照號碼、信用卡或密碼。
- 貼上連結時，網址會送到 noembed.com 或 microlink.io 讀取標題。

## 資料來源

積雪實測：日本氣象廳 AMeDAS 湯沢測站。預報：Open-Meteo。
