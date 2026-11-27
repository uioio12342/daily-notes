# daily-notes

表面是一個普通的園藝／生活博客；在 Logo 上連續點 5 下並輸入通行碼，才會進入「夜間航班情報」（審查規避情報站 + AI 爬蟲 + AI 搜尋）。
內容只談**防守、規避、保護自己**，不含攻擊或入侵第三方系統的做法。

同一份 `site/` 會同時部署到：
- GitHub Pages：`https://uioio12342.github.io/daily-notes/`
- Cloudflare Pages：`https://daily-notes.pages.dev`
AI 搜尋共用同一個 Cloudflare Worker（`worker/`，名稱 `daily-notes-api`）。

## 結構
```
site/            前端（純 HTML/CSS/JS，不需 build；assets/protos.js 由 tools/build.js 產生並一起提交）
  config.js      Worker 網址（要改！）與通行碼雜湊
  data/          protocols.json、latest.json、history/（每日存檔）
src/frag/        一鍵部署腳本的共用 bash 函式（官方來源安裝）
src/proto/       20 個協議各一個檔：伺服器腳本 + v2rayNG/NekoBox/mihomo/sing-box 客戶端模板
worker/          Cloudflare Worker（/api/search、/api/models）
crawler/daily.py 每日 Crawl4AI + AI 分析
tools/           build.js、verify.js（bash -n + JSON/YAML 驗證）、validate_data.py、scan_secrets.py、seed_data.py
.github/workflows/ deploy.yml（兩個網站）、deploy-worker.yml、daily.yml
```

## 本機驗證
```
node tools/build.js && node tools/verify.js && python3 tools/validate_data.py
```
## 注意（誠實說明）
- 所有分數是依已查證事實做的**推論**，不是實測；中國大陸一手實測證據整體稀少。
- 一鍵腳本都過 `bash -n`、客戶端輸出都過 JSON/YAML 解析，但**沒有在真實 VPS 上跑過**。標示「欄位未驗證」的（Sudoku、ShadowQUIC、AmneziaWG）請先在測試機試跑；TrustTunnel 是半自動（需官方精靈互動）。
- 腳本只用官方來源：Xray 用 XTLS/Xray-install、sing-box 用官方 APT 倉庫（有簽章）、Hysteria 用 get.hy2.sh、其餘從官方 GitHub release 下載。
- 這不是法律意見。
