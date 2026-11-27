# 中國大陸針對性「冷門」翻牆協議/工具研究筆記

> 研究日期 2026-11-26。研究方式受限：GitHub API（gh）在本次執行不可用；僅能用 WebFetch/WebSearch 讀取頁面。多數 releases 頁面不顯示年份，已標「年份未證實」。
> 本筆記僅涵蓋防守／規避／保護自己的角度。**未達成目標**：15 個項目中，只有約 9 個取得官方頁面一手資料；其餘列於 Gaps。中國實測證據整體極少。

## 一、各協議的官方倉庫、類型、設計目標與針對的偵測手段

### Takeaway
已有一手來源的項目：Mieru、Sudoku、NaiveProxy、AnyTLS、ShadowTLS、ShadowQUIC、Juicity、AmneziaWG、TrustTunnel、Xray XHTTP。各自針對的 GFW 偵測面不同：全加密流量啟發式（Mieru/Sudoku）、TLS-in-TLS（AnyTLS/XHTTP/NaiveProxy）、主動探測（NaiveProxy/Sudoku/ShadowQUIC）、握手簽名（AmneziaWG）、QUIC SNI（ShadowQUIC 偽裝 SNI 為其設計目標，但未見中國實測）。

### Cited Findings

**Mieru** — 倉庫 https://github.com/enfein/mieru
- 類型：TCP 或 UDP；不使用 TLS，故無需域名或假網站；XChaCha20-Poly1305，金鑰由用戶名、密碼與系統時間導出；客戶端 mieru、伺服器 mita。 — [README](https://github.com/enfein/mieru)
- 設計目標：隨機 padding 與重放攻擊偵測，宣稱讓 GFW 無法偵測；README 未明確使用「主動探測」一詞。 — [README](https://github.com/enfein/mieru)
- 最近版本：releases 頁列 v3.2.1、v3.2.0、v3.1.0（頁面無日期）。 — [releases](https://github.com/enfein/mieru/releases)
- 伺服器安裝：README 連到 docs/server-install.md，內容未取得。
- 風險背景：GFW 2021 年起以「前 6 byte 可列印字元比例 <70%」等啟發式動態封鎖全加密流量（非熵）；只針對 TCP、UDP 當時不受影響、對象含部分 VPS 商。這是對 fully-encrypted 設計的普遍威脅，該文未提及 mieru（推論）。 — [Geneva/GFW Report 文章](https://geneva.cs.umd.edu/posts/fully-encrypted-traffic/en/)

**Sudoku（正確官方倉庫：SUDOKU-ASCII/sudoku）** — https://github.com/SUDOKU-ASCII/sudoku
- 類型：TCP 原生，UDP 走 TCP（UoT）；以 4x4 數獨映射資料塊，padding 可任意插入；可選 AES-128-GCM / ChaCha20-Poly1305。 — [README](https://github.com/SUDOKU-ASCII/sudoku)
- 針對：熵／Hamming weight 封鎖範圍（引用 GFW Report 3.4–4.6）、位元組分佈分析（ASCII 比例 65%–100%）、主動探測（可疑連線 fallback 至誘餌伺服器）。 — [README](https://github.com/SUDOKU-ASCII/sudoku)
- 版本：專案 2025-10-22 開始，首次 release 2025 年 11 月底；v0.5.2.0 約「一個月前」（精確日期未證實）；新增使用者白名單、流量配額、Clash 相容 controller。 — [newreleases v0.5.2.0](https://newreleases.io/project/github/SUDOKU-ASCII/sudoku/release/v0.5.2.0)
- mihomo 支援：客戶端需 Mihomo > v1.19.21。 — [README](https://github.com/SUDOKU-ASCII/sudoku)
- 關鍵欄位（mihomo 文件）：key（ED25519 私鑰或 UUID）、aead-method、padding-min/max、table-type（prefer_ascii/prefer_entropy/up_ascii_down_entropy/up_entropy_down_ascii）、custom-table(s)、multiplex、httpmask.mode（legacy/stream/poll/auto/ws）、httpmask.tls/host/path-root、enable-pure-downlink（須與伺服器一致）。 — [mihomo wiki](https://wiki.metacubex.one/en/config/proxies/sudoku/)
- 伺服器欄位：key（用 -keygen 產生）、aead、httpmask、suspicious_action="fallback"、fallback_address。 — [README](https://github.com/SUDOKU-ASCII/sudoku)
- 中國實測：README 無任何測試結果，僅引用 GFW Report。 — 同上

**NaiveProxy** — https://github.com/klzgrad/naiveproxy
- 類型：TCP（HTTP/2 CONNECT，亦可 HTTP/3）。使用 Chromium 網路堆疊。 — [README](https://github.com/klzgrad/naiveproxy)
- 針對：網站指紋/流量分類（HTTP/2 多工、仿瀏覽器前導）、TLS 參數指紋（Chrome 真實 TLS）、主動探測（application fronting：前端 server 依授權標頭轉送）、長度分析（padding 與分片，前 8 次讀寫 padding，最大 255）。 — [README](https://github.com/klzgrad/naiveproxy)
- 最新：v154.0.8037.49-2（9/25，頁面標 Latest，資產時間戳顯示 2026）；前兩版 v150.0.7871.63-1（7/3）、v149.0.7827.114-1（6/14）。 — [releases](https://github.com/klzgrad/naiveproxy/releases)
- 伺服器：用 xcaddy 編譯 klzgrad 的 forwardproxy（naive 分支）；forward_proxy 區塊啟用 basic_auth、hide_ip、hide_via、probe_resistance；搭配 file_server 誘餌站；需 :443。 — [README](https://github.com/klzgrad/naiveproxy)

**AnyTLS** — https://github.com/anytls/anytls-go
- 針對 TLS-in-TLS 握手指紋；特性：彈性封包切分與 padding 策略、連線多工、設定簡單。README 說明這是參考實作，非生產級客戶端；範例伺服器/客戶端預設不安全。 — [README](https://github.com/anytls/anytls-go)
- 版本：v0.0.13（6/27，Latest）、v0.0.12（1/12）、v0.0.11（9/22）；年份依頁面推測為 2026/2026/2025，未證實。 — [releases](https://github.com/anytls/anytls-go/releases)
- 伺服器參數：-l 監聽、-p 密碼（僅此兩項有文件）。 — [README](https://github.com/anytls/anytls-go)

**ShadowTLS v3** — https://github.com/ihciah/shadow-tls
- 類型：TCP；與真實握手伺服器完成有效憑證的 TLS 握手，之後轉發資料；自身不加密，需搭配 Shadowsocks 等。 — [README](https://github.com/ihciah/shadow-tls)
- 版本：v0.2.25（12/13，Latest）、v0.2.23（5/18）；年份未證實。 — [releases](https://github.com/ihciah/shadow-tls/releases)
- 部署：Docker Compose 或預編譯執行檔；`./shadow-tls server --help`；不支援 Windows；io_uring 失敗時設 MONOIO_FORCE_LEGACY_DRIVER=1。 — [README](https://github.com/ihciah/shadow-tls)
- v3 協議細節文件（docs/protocol-v3-en.md）未取得，故 v3 的具體機制未寫。

**ShadowQUIC** — https://github.com/spongebob888/shadowquic
- 類型：QUIC/UDP；最小標頭、全錐形 NAT、0-RTT；以 JLS 專案提供任意域名 SNI 偽裝且不需憑證；宣稱「抗劫持」與「抗主動探測」。 — [README](https://github.com/spongebob888/shadowquic)
- 與 QUIC SNI 封鎖的關係：GFW 自 2025 年 1 月起具備 QUIC Initial 封包 SNI 審查（實測 en.m.wikipedia.org 觸發，無 SNI 不被封）；殘留封鎖多數約 3 分鐘，只影響上行。這是威脅背景，並非 ShadowQUIC 的實測報告（推論）。 — [UPB 部落格](https://upb-syssec.github.io/blog/2025/quic-china)
- 版本與完整設定：README 未顯示（Gap）。

**Juicity** — https://github.com/juicity/juicity
- QUIC 代理，受 TUIC 啟發；目標：更穩定、積極維護、更好的 UDP、更佳 Go 客戶端相容。授權 AGPL-3.0。分享連結參數：congestion_control、sni、allow_insecure、pinned_certchain_sha256。 — [README](https://github.com/juicity/juicity)
- 最新版本與日期：未取得；專案是否仍活躍：未證實。

**AmneziaWG** — https://github.com/amnezia-vpn/amneziawg-go
- 類型：UDP（WireGuard 衍生）。參數：Jc/Jmin/Jmax（握手前垃圾封包）、S1–S4（各訊息 padding）、H1–H4（取代 WireGuard 固定訊息類型值）、I1–I5（握手前自訂簽名封包，AWG 3+）。目標：對抗 DPI 對 WireGuard 固定簽名的辨識。 — [README](https://github.com/amnezia-vpn/amneziawg-go)
- 版本未取得；中國實測未取得。AmneziaWG 在中國的有效性未證實。

**TrustTunnel** — https://github.com/TrustTunnel/TrustTunnel
- 類型：VPN，HTTP/1.1、HTTP/2、QUIC；可隧道 TCP/UDP/ICMP；Apache-2.0；目標：看起來像一般 HTTPS 以對抗節流與 DPI。 — [README](https://github.com/TrustTunnel/TrustTunnel)
- 安裝：官方 install script（curl ... | sh -s -）下載最新 release 到 /opt/trusttunnel，可用 -V 指定版本；之後跑設定精靈，可建 systemd 服務；預編譯：linux-x86_64、linux-aarch64、macos-universal。 — 同上
- README 宣稱「無法被偵測與封鎖」為廠商宣稱，無獨立驗證；未見中國實測（我的評註）。

**Xray XHTTP（原 SplitHTTP）** — https://github.com/XTLS/Xray-core/discussions/4113
- 設計（2024-12-05 討論）：分包上行、串流下行；針對 CDN/中間盒緩衝、單連線 TLS-in-TLS 特徵（上下行可分路徑）、固定長度標頭（xPaddingBytes）、長連線模式（XMUX）；TLS 指紋不由 XHTTP 解決，需搭配 TLS/REALITY；可經 CDN 走 H3。 — [Discussion #4113](https://github.com/XTLS/Xray-core/discussions/4113)
- 模式：packet-up、stream-up、stream-one、auto；欄位 path、host、mode、extra（xPaddingBytes 等）、xmux、downloadSettings。 — 同上
- 官方維護者澄清模式與 ALPN 獨立、gRPC 標頭僅是偽裝；並稱社群圖解「幾乎完全錯誤」。 — [net4people/bbs #440](https://github.com/net4people/bbs/issues/440)
- 本文只讀了討論前 100000 字元（共 181107），後半未讀。版本引入號未證實。

### Inferences
- Sudoku 與 Mieru 同屬「全加密但隨機」路線，Sudoku 明確針對 GFW 的可列印比例/熵規則設計；但無中國實測，不可視為已驗證。
- NaiveProxy、AnyTLS、XHTTP+REALITY 均走 TLS 合規外觀路線，風險重點在 TLS-in-TLS 與 SNI/IP 信譽。
- QUIC 系（ShadowQUIC、Juicity、TUIC、TrustTunnel 的 QUIC 模式）面對 2025 年起的 QUIC SNI 審查，偽造 SNI 的選擇需謹慎（推論）。

### Gaps
- Restls、TUIC v5、Brook、Trojan-Go、Shadowsocks-2022、mKCP/gRPC/HTTPUpgrade、sing-box/mihomo 新傳輸、Conjure：頁面抓取被限流或未執行，**沒有一手資料，未寫入**。
- Snowflake、Conjure 只有下述 Tor 論壇回報，無完整資料。
- 各項目精確 release 日期與年份、完整伺服器設定文件（mieru、shadow-tls v3、shadowquic、juicity）未取得。

## 二、中國實測證據

### Takeaway
本次只找到少量一手證據：Tor 2025 年 4 月回報、QUIC SNI 審查研究、河南地方防火牆研究。**沒有找到任何關於 Mieru/Sudoku/AnyTLS/ShadowQUIC 等的 net4people 實測貼文。**

### Cited Findings
- 2025-04-04 大陸使用者（未註明省份/運營商）回報：obfs4 完全被封、meek-azure 無法用、Snowflake 無法連、webtunnel 先連上但數分鐘至數小時內被封；dcf 在 4/7 提醒 Tor Metrics 仍顯示中國 Snowflake 用戶，不代表對所有人有效。 — [Tor 論壇](https://forum.torproject.org/t/feedback-from-china-april-2025-increased-gfw-censorship-obfs4-meek-snowflake-unusable-webtunnel-connects-but-is-quickly-blocked/18233)
- 2025 年 QUIC SNI 審查：在一台中國伺服器對德國測試，3–4 月量測；無 SNI 不觸發；約 58% 封 3-tuple、37% 封 4-tuple、約 5% 無封鎖；殘留約 3 分鐘。 — [UPB](https://upb-syssec.github.io/blog/2025/quic-china)
- 河南省自 2023 年 8 月起有獨立的 SNI/HTTP Host 過濾，出省流量被檢查；至測量期封過 175,925 個域名，全國 GFW 為 25,441；北京、上海、廣東、浙江、江蘇、四川未見區域性審查。 — [China Digital Times](https://chinadigitaltimes.net/2025/05/henan-develops-its-own-regional-great-firewall-adding-layers-to-chinas-censorship/)
- 2025 年 9 月 Geedge Networks 洩漏約 572 GiB；FOCI 2026 論文只討論域名審查，不涉及代理協議偵測。 — [FOCI 2026](https://petsymposium.org/foci/2026/foci-2026-0006.php)
- GFW 2021 年全加密流量封鎖：限特定 VPS 商（如 Vultr、阿里雲 HK/SG、DigitalOcean）；封鎖 120–180 秒；TLS/HTTP/SSH 前綴豁免。 — [GFW Report 文章](https://geneva.cs.umd.edu/posts/fully-encrypted-traffic/en/)

### Inferences
- 推論：TLS 偽裝類（webtunnel）仍可被基於 IP/行為的後續封鎖打掉，故單靠偽裝不等於穩定。

### Gaps
- 省份/運營商分項實測：僅河南研究有區域資料；其他協議無。
- 未能查閱 net4people/bbs 針對具體項目的 issue（搜尋只找到 #440，內容與實測無關）。

## 三、評分建議（我的主觀判斷，非來源；僅限已讀資料的項目，缺實測者分數保守）

| 項目 | 穩定 | 抗偵測 | 速度 | 熱度 | 新穎 | 備註 |
|---|---|---|---|---|---|---|
| NaiveProxy | 7 | 7 | 6 | 7 | 4 | 版本持續更新，設計貼近 Chrome |
| XHTTP+REALITY | 6 | 7 | 7 | 8 | 7 | 無本次中國實測 |
| ShadowTLS v3 | 6 | 6 | 7 | 6 | 4 | 需配加密層 |
| AnyTLS | 5 | 6 | 7 | 6 | 7 | 官方稱參考實作 |
| Mieru | 5 | 5 | 7 | 5 | 6 | 全加密類，遭 2021 規則同類威脅 |
| Sudoku | 4 | 5 | 5 | 4 | 9 | 新專案，無實測 |
| ShadowQUIC | 4 | 4 | 7 | 3 | 7 | QUIC SNI 審查風險 |
| Juicity | 3 | 4 | 7 | 3 | 4 | 活躍度未證實 |
| AmneziaWG | 4 | 4 | 8 | 5 | 6 | 無中國實測 |
| TrustTunnel | 4 | 5 | 7 | 4 | 8 | 官方宣稱，無驗證 |

### Gaps
- 沒有實測數據支撐任何分數，僅為排序參考。

## 來源 URL 總表
- https://github.com/enfein/mieru ; https://github.com/enfein/mieru/releases
- https://github.com/SUDOKU-ASCII/sudoku ; https://newreleases.io/project/github/SUDOKU-ASCII/sudoku/release/v0.5.2.0 ; https://wiki.metacubex.one/en/config/proxies/sudoku/
- https://github.com/klzgrad/naiveproxy ; https://github.com/klzgrad/naiveproxy/releases
- https://github.com/anytls/anytls-go ; https://github.com/anytls/anytls-go/releases
- https://github.com/ihciah/shadow-tls ; https://github.com/ihciah/shadow-tls/releases
- https://github.com/spongebob888/shadowquic ; https://github.com/juicity/juicity
- https://github.com/amnezia-vpn/amneziawg-go ; https://github.com/TrustTunnel/TrustTunnel
- https://github.com/XTLS/Xray-core/discussions/4113 ; https://github.com/net4people/bbs/issues/440
- https://geneva.cs.umd.edu/posts/fully-encrypted-traffic/en/
- https://upb-syssec.github.io/blog/2025/quic-china
- https://forum.torproject.org/t/feedback-from-china-april-2025-increased-gfw-censorship-obfs4-meek-snowflake-unusable-webtunnel-connects-but-is-quickly-blocked/18233
- https://chinadigitaltimes.net/2025/05/henan-develops-its-own-regional-great-firewall-adding-layers-to-chinas-censorship/
- https://petsymposium.org/foci/2026/foci-2026-0006.php
