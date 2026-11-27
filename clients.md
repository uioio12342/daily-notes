# 五個代理客戶端最新版本與協議支援（研究日期 2026-11-26）

註：本輪僅抓取到各 repo release 頁、mihomo wiki 部分頁面與 v2rayNG 源碼。未逐項核實的內容一律標「未證實」。GitHub 部分 API 回傳失敗，改用 releases 頁面，日期取自頁面（部分只有日月）。

## 1. 各客戶端最新 release 版本與日期

### Takeaway
v2rayNG 2.3.15（2026-11-01，Xray-core v26.10.31）、Clash Verge Rev v2.5.10（2026-11-03）、Clash Party v2.0.3（2026-09-20）、FlClash v0.8.99（2026-10-03）均在持續更新。NekoBox for Android 最後版本 1.4.2（2026-02-09），官方稱輕度維護、不接受功能請求；PC 版 NekoRay 停在 4.0.1（2024-12-12），後繼 Throne 最新 1.3.2（2026-09-29）。mihomo 核心最新穩定版 v1.19.30（2026-08-16）。

### Cited Findings
- v2rayNG 最新 2.3.15，發佈 2026-11-01；介面遷移到 Jetpack Compose；新增 v2rayn:// 匯入、TCP ping、訂閱自訂 HTTP header、WireGuard remoteDNS 欄位；緊急更新 Xray-core 至 v26.10.31；**移除 allowInsecure 參數（破壞性變更）** — [v2rayNG releases API](https://api.github.com/repos/2dust/v2rayNG/releases/latest)；[Releases](https://github.com/2dust/v2rayNG/releases)
- v2rayNG README：支援 Xray core 與 v2fly core，需 Android 7.0+（API 24） — [README](https://raw.githubusercontent.com/2dust/v2rayNG/master/README.md)
- NekoBox for Android 最新 1.4.2，2026-02-09；sing-box 核心升至 1.12.19-neko-1；release 說明稱是給有技術背景用戶的節點除錯工具，輕度維護、不接受功能請求，小 bug 可能不修；建議訂閱用戶改用 Clash Meta for Android 或 FlClash，Xray 用戶用 v2rayNG，sing-box 用戶用官方 sing-box for Android — [NekoBoxForAndroid releases API](https://api.github.com/repos/MatsuriDayo/NekoBoxForAndroid/releases/latest)
- NekoRay（PC）最新 release 4.0.1，2024-12-12；4.x 核心不再支援 Xray；sing-box 1.9.7-neko1；移除 HY1、重新加入內建 HY2 端口跳躍；新增 httpupgrade；不再支援 Win7/macOS — [nekoray releases API](https://api.github.com/repos/Matsuridayo/nekoray/releases/latest)
- Throne（throneproj/Throne，NekoRay 繼承者）最新 1.3.2，2026-09-29（頁面僅顯示 "29 Sep"，年份依資產時間推定）；1.3.0 新增 Masque、Snell、Hysteria Gecko obfs、OpenVPN/OpenConnect、TrustTunnel 改進、WARP 生成器；1.2.2 新增 AmneziaWG（Amnezia v3）；1.3.0-beta.3 Xray 更新至 v26.9.9 並支援 finalMask；sing-box 版本號頁面未給 — [Throne releases](https://github.com/throneproj/Throne/releases)
- FlClash 最新 v0.8.99，約 2026-10-03（頁面僅 "03 Oct"）；前一版 v0.8.98 2026-09-14（日期為頁面所載）；release notes 未列 mihomo 版本 — [FlClash releases](https://github.com/chen08209/FlClash/releases)
- Clash Party 最新 v2.0.3，約 2026-09-20；前版 v2.0.2 2026-08-14；含針對惡意 rule-providers 可執行任意命令的安全修復；notes 未列 mihomo 版本 — [clash-party releases](https://github.com/mihomo-party-org/clash-party/releases)
- Clash Verge Rev 最新 v2.5.10，2026-11-03；僅修 bug（GLOBAL 組缺失、服務模式 SSH 私鑰、GEO 更新不同步、DNS 覆寫開關顯示、Windows 覆蓋安裝）；notes 未列 mihomo 版本 — [clash-verge-rev releases API](https://api.github.com/repos/clash-verge-rev/clash-verge-rev/releases/latest)
- mihomo 最新穩定 v1.19.30（2026-08-16）：新增 MASQUE/ZeroTier/WireGuard/OpenVPN 的 ip-stack、AmneziaWG v3.0/3.1、ZeroTier 出站、crypto/tls CVE-2026-56862 修復；v1.19.29（2026-07-18）加入 JLS、restls、shadowtls 於多協議、ShadowQUIC、anytls 同步；v1.19.28（2026-07-08）加入 rematch、default-selected、xhttp 新選項；另有 Prerelease-Alpha — [mihomo releases](https://github.com/MetaCubeX/mihomo/releases)

### Inferences
- NekoBox for Android 實質進入維護模式；需要新協議（AnyTLS 以外的新特性）應選 Throne 或 sing-box 官方客戶端。
- 三個 Clash 系 GUI 實際內建的 mihomo 版本在 release notes 查不到，需看各自 resources/core 或 CI 設定。

### Gaps
- 三個 mihomo GUI 內建核心確切版本：未證實。
- FlClash、Clash Party、Throne 年份由資產時間戳推定，精確到日的 API 時間未取得（API 請求失敗）。
- Throne 所含 sing-box 版本：未證實。

## 2. v2rayNG 分享連結格式與 NekoBox sn://

### Takeaway
v2rayNG 解析 vmess/ss/socks/socks4/socks5/trojan/vless/wireguard/hysteria2(hy2) 協議 URI，另有 v2rayn:// 批量匯入、JSON 完整設定、WireGuard .conf；程式碼中未見 tuic://（未證實 v2rayNG 支援 TUIC）。Hysteria2 解析 obfs、obfs-password、mport、pinSHA256、insecure、sni、alpn；gecko obfs 預設封包 512/1200。NekoBox 的 sn:// 本輪未抓到官方規格。

### Cited Findings
- AngConfigManager 的 configFmtParsers：vmess、ss、socks、socks4、socks5、trojan、vless、wireguard、hysteria2、hy2；另有 V2rayNFmt、CustomFmt（含 inbounds/outbounds/routing 的 JSON）、WireGuard conf 檔；程式碼未見 TUIC — [AngConfigManager.kt](https://raw.githubusercontent.com/2dust/v2rayNG/master/V2rayNG/app/src/main/java/com/v2ray/ang/handler/AngConfigManager.kt)
- VlessFmt：無 query 則解析失敗；fragment 為備註；userinfo 為 UUID；`encryption` 參數預設 "none"（承載 VLESS Encryption/mlkem 字串）；type、security、pbk、sid、fp、flow、sni、path、host、mode 等其餘參數由 FmtBase 處理（該檔未取得，細節未證實） — [VlessFmt.kt](https://raw.githubusercontent.com/2dust/v2rayNG/master/V2rayNG/app/src/main/java/com/v2ray/ang/fmt/VlessFmt.kt)
- Hysteria2Fmt：解析 obfs（none 忽略）、obfs-password、minPacketSize/maxPacketSize、mport（端口跳躍）、pinSHA256；輸出 security、sni、alpn、insecure；obfs 可為 salamander 或 gecko — [Hysteria2Fmt.kt](https://raw.githubusercontent.com/2dust/v2rayNG/master/V2rayNG/app/src/main/java/com/v2ray/ang/fmt/Hysteria2Fmt.kt)
- 2.3.15 移除 allowInsecure 參數，舊連結中 allowInsecure/insecure=1 不再可靠 — [v2rayNG releases API](https://api.github.com/repos/2dust/v2rayNG/releases/latest)

### Inferences
- 新版 v2rayNG 要用自簽證書需改用憑證固定（pinSHA256 等），分享連結作者應避免依賴 allowInsecure。

### Gaps
- vless://、trojan://、ss:// 各參數全表（FmtBase.kt、wiki）：未抓取，未證實。
- XHTTP 在 v2rayNG 連結中的 extra/mode 參數寫法：未證實。
- NekoBox sn:// 格式及插件（naive、hysteria、mieru 等）連結：未抓取，未證實。
- tuic://、anytls://、ssh:// 等於 v2rayNG：源碼未見，視為不支援（未證實完整）。

## 3. mihomo 各協議 YAML 欄位

### Takeaway
mihomo wiki 已列 HTTP/SOCKS/SS/SSR/Snell/VMess/VLESS/Trojan/AnyTLS/Mieru/Sudoku/Hysteria/Hysteria2/TUIC/ShadowQUIC/WireGuard/EasyTier/Tailscale/SSH/MASQUE/TrustTunnel/ZeroTier/OpenVPN。AnyTLS、VLESS 等可掛 shadow-tls-opts / restls-opts / jls-opts。

### Cited Findings
- 協議清單 — [Proxies 索引](https://wiki.metacubex.one/en/config/proxies/)
- VLESS：`flow: xtls-rprx-vision`；`reality-opts: {public-key, short-id}`；`client-fingerprint`；`servername`；`packet-encoding: xudp|packetaddr`；`network: ws|http|h2|grpc|xhttp`（其餘為 tcp）；`encryption` 為客戶端字串如 `mlkem768x25519plus.native/xorpub/random.1rtt/0rtt...`，金鑰用 `mihomo generate vless-x25519` / `vless-mlkem768`；padding 預設 `100-111-1111.75-0-111.50-0-3333`；頁面示例含 shadow-tls-opts、restls-opts、jls-opts；xhttp-opts 內容該頁未列 — [VLESS](https://wiki.metacubex.one/en/config/proxies/vless/)
- Hysteria2：`ports`（端口跳躍，設定後忽略 port）、`hop-interval`（預設 30 秒，可寫 `15-30`）、`obfs: salamander|gecko`、`obfs-password`、`obfs-min-packet-size`/`obfs-max-packet-size`（僅 gecko）、`up`/`down`、`sni`、`skip-cert-verify`、`fingerprint`、`alpn`、`realm-opts`、`handshake-timeout`、`bbr-profile` — [Hysteria2](https://wiki.metacubex.one/en/config/proxies/hysteria2/)
- TUIC：V5 用 `uuid`+`password`，V4 用 `token`；`udp-relay-mode: native|quic`、`congestion-controller: cubic|new_reno|bbr`、`reduce-rtt`、`heartbeat-interval`、`disable-sni`、`alpn` 等 — [TUIC](https://wiki.metacubex.one/en/config/proxies/tuic/)
- AnyTLS：`type: anytls`、`password`、`client-fingerprint`、`idle-session-check-interval`(30)、`idle-session-timeout`(30)、`min-idle-session`(0)、`sni`、`alpn`；`client-metadata` 自 v1.19.30 起預設不送；不支援 AnyTLS+Reality，隱藏 SNI 用 ECH 或搭 ShadowTLS/ResTLS/JLS — [AnyTLS](https://wiki.metacubex.one/en/config/proxies/anytls/)
- ShadowTLS v3 於 mihomo：`shadow-tls-opts: {version: 3, password: ...}` 掛在 anytls 範例上；v1.19.29 加入「shadowtls 於多協議」 — [AnyTLS](https://wiki.metacubex.one/en/config/proxies/anytls/)；[mihomo releases](https://github.com/MetaCubeX/mihomo/releases)
- Mieru：`type: mieru`、`port` 或 `port-range`（二選一）、`transport: TCP|UDP`、`username`、`password`、`multiplexing: MULTIPLEXING_OFF|LOW|MIDDLE|HIGH`、`handshake-mode: HANDSHAKE_STANDARD|HANDSHAKE_NO_WAIT`、`traffic-pattern`（base64） — [Mieru](https://wiki.metacubex.one/en/config/proxies/mieru/)
- 另有 Sudoku、TrustTunnel、WireGuard（AmneziaWG v3.0/3.1 自 v1.19.30）頁面存在 — [Proxies 索引](https://wiki.metacubex.one/en/config/proxies/)；[mihomo releases](https://github.com/MetaCubeX/mihomo/releases)

### Inferences
- mihomo 沒有 NaiveProxy、Juicity、Brook 的出站頁面（索引中未列），可推定不支援。
- v1.19.28 有 xhttp 新選項，說明 XHTTP 較早已支援，具體引入版本須查 changelog。

### Gaps
- xhttp-opts 欄位（path/host/mode/extra/reuse-settings 等）：transport 頁面抓取失敗，未證實。
- SS-2022、Trojan、Sudoku、TrustTunnel 的欄位寫法：未抓取。
- 各協議最低 mihomo 版本（如 VLESS Encryption、AnyTLS、Mieru、Sudoku 首次加入版）：未取得 changelog，未證實。

## 4. 協議 × 客戶端矩陣

圖例：✓ 有證據支援；？ 未證實；✗ 無證據/索引未列；「版本」欄只在本輪證據明確時填寫。
NekoBox / Throne 以 sing-box 核心（NekoBox Android 1.4.2 為 sing-box 1.12.19-neko-1；NekoRay 4.0.1 為 1.9.7-neko1）。

| 協議 | v2rayNG 2.3.15（Xray v26.10.31） | NekoBox Android 1.4.2（sing-box 1.12.19） | Throne 1.3.2 | FlClash / Clash Party / Verge Rev（mihomo） |
|---|---|---|---|---|
| VLESS+Reality+Vision | ✓（vless URI；細節？） | ？（sing-box 本身支援） | ？ | ✓ reality-opts + flow（mihomo wiki） |
| VLESS+XHTTP | ？（Xray 支援；App 版本未證實） | ✗/？（sing-box 無 XHTTP，未證實） | ✓ 經 Xray 核心（1.3.0-beta.3 提及 Xray finalMask） | ✓ network: xhttp（≥ 早於 1.19.28） |
| VLESS Encryption (mlkem) | ✓ URI 帶 encryption 參數；最低版本？ | ✗/？ | ？（經 Xray 可能） | ✓ encryption: mlkem768x25519plus…（最低版本？） |
| Hysteria2（salamander、端口跳躍） | ✓ obfs/mport（hy2:// 亦可） | ？（sing-box 支援 hy2；跳躍？） | ？ | ✓ ports / hop-interval / obfs |
| TUIC v5 | ✗（源碼未見） | ？（sing-box 支援） | ？ | ✓ uuid+password |
| AnyTLS | ✗（未見） | ？（sing-box ≥1.12 支援，未證實） | ？ | ✓ anytls |
| ShadowTLS v3 | ✗ | ？ | ？ | ✓ shadow-tls-opts v3（多協議自 v1.19.29） |
| SS-2022 | ✓？（Xray 支援；未證實） | ？ | ？ | ？（未抓取） |
| Trojan | ✓ | ✓？ | ✓？ | ✓ |
| Mieru | ✗ | ？ | ？ | ✓ type: mieru |
| NaiveProxy | ✗ | ？（歷史上為插件；未證實） | ？ | ✗（索引未列） |
| Juicity | ✗ | ？ | ？ | ✗（索引未列） |
| WireGuard / AmneziaWG | WireGuard ✓；Amnezia ✗（未見） | WireGuard ？ | AmneziaWG ✓（≥1.2.2） | WireGuard ✓；AmneziaWG v3.0/3.1 ✓（核心 ≥1.19.30，GUI 內建核心未證實） |
| Brook | ✗ | ？ | ？ | ✗（索引未列） |
| Sudoku | ✗ | ？ | ？ | ✓ 頁面存在（版本？） |
| TrustTunnel | ✗ | ？ | ✓（1.3.0 改進，早先支援） | ✓ 頁面存在（版本？） |

### 使用說明
- 「？」表示本輪未取得官方資料；請勿視為不支援。
- NekoBox/Throne 欄的 sing-box 能力需對照 sing-box 官方文件 https://sing-box.sagernet.org/ （本輪未抓取）；Xray 能力對照 https://xtls.github.io/ （本輪未抓取）。

## 附：本輪使用 URL 清單
- https://api.github.com/repos/2dust/v2rayNG/releases/latest
- https://api.github.com/repos/MatsuriDayo/NekoBoxForAndroid/releases/latest
- https://api.github.com/repos/Matsuridayo/nekoray/releases/latest
- https://api.github.com/repos/clash-verge-rev/clash-verge-rev/releases/latest
- https://github.com/chen08209/FlClash/releases
- https://github.com/mihomo-party-org/clash-party/releases
- https://github.com/MetaCubeX/mihomo/releases
- https://github.com/throneproj/Throne/releases
- https://raw.githubusercontent.com/2dust/v2rayNG/master/README.md
- https://raw.githubusercontent.com/2dust/v2rayNG/master/V2rayNG/app/src/main/java/com/v2ray/ang/handler/AngConfigManager.kt
- https://raw.githubusercontent.com/2dust/v2rayNG/master/V2rayNG/app/src/main/java/com/v2ray/ang/fmt/VlessFmt.kt
- https://raw.githubusercontent.com/2dust/v2rayNG/master/V2rayNG/app/src/main/java/com/v2ray/ang/fmt/Hysteria2Fmt.kt
- https://wiki.metacubex.one/en/config/proxies/ （及 vless、hysteria2、anytls、mieru、tuic 子頁）
