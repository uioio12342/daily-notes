# 醒來後要做的事（逐步）

## A. 把專案放上 GitHub（這次執行無法替你推送）
1. 在 GitHub 建立公開倉庫 `uioio12342/daily-notes`（若已建好就用它）。
2. 把 zip 解壓，整個資料夾內容（含隱藏的 `.github` 與 `site/.nojekyll`）上傳到倉庫根目錄：
   - 網頁：倉庫 → Add file → Upload files，把 `.github` 資料夾也拖進去（網頁上傳不一定帶隱藏資料夾，建議用 GitHub Desktop 或 `git push`）。
   - 或指令：`git init -b main && git add -A && git commit -m init && git remote add origin https://github.com/uioio12342/daily-notes.git && git push -u origin main`
3. 倉庫 Settings → Pages → Source 選 **GitHub Actions**。

## B. 加入 GitHub Secrets（Settings → Secrets and variables → Actions → New repository secret）
- `GEMINI_API_KEY`（Google AI Studio 申請，免費額度）
- `CLOUDFLARE_API_TOKEN`（權限：Workers Scripts Edit、Cloudflare Pages Edit、Workers AI）
- `CLOUDFLARE_ACCOUNT_ID`
- 選填：`ANTHROPIC_API_KEY`、`OPENROUTER_API_KEY`
（`ACCESS_TOKEN` 不用設，workflow 預設用通行碼的 SHA-256 雜湊；想改密碼就改 `site/config.js` 的 ACCESS_HASH，並設同值的 `ACCESS_TOKEN` secret。）

## C. 跑三個 workflow（Actions 分頁 → 選 workflow → Run workflow）
1. `deploy-worker`：部署 Worker 並推送 AI 金鑰到 Worker（只推有填的）。
2. `deploy-sites`：同時部署 GitHub Pages 與 Cloudflare Pages（Cloudflare 金鑰沒填會自動略過，不影響 GitHub Pages）。
3. `daily-intel`：第一次手動跑，之後每天新加坡時間約 06:00 自動跑。

## D. 確認 Worker 網址
Cloudflare 後台 → Workers → `daily-notes-api` 會顯示網址（形如 `https://daily-notes-api.<你的子網域>.workers.dev`）。
把它寫進 `site/config.js` 的 `API_BASE`，commit 後兩個網站會自動重新部署。

## 沒有 GitHub Actions 時的手動方式
- Cloudflare Pages 直接上傳：Cloudflare 後台 → Workers & Pages → Create → Pages → Upload assets → 專案名 `daily-notes` → 上傳 `site/` 資料夾內容。
- Worker：`cd worker && npx wrangler deploy`，再 `npx wrangler secret put ACCESS_TOKEN`（貼雜湊）等。
