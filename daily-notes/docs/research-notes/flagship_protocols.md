# 2026 年 11 月中國大陸主流／王炸級翻牆協議組合研究筆記（防守與規避視角）

研究範圍說明：本次在約 15 次工具呼叫內完成。找到的「中國實測」一手資料偏少，多數協議的中國現況只能引用二手文章或俄羅斯案例。缺口都明確標在 Gaps，評分是依據已查證事實所做的推論，不是實測數據。

## 一、各協議針對的 GFW 偵測手段、已知缺點與風險

### Takeaway
目前找到的一手證據只有一項：GFW 自 2024-04-07 起對 QUIC 做 SNI 封鎖，直接影響所有基於 QUIC 的協議（Hysteria2、TUIC）。我沒有找到任何已證實「GFW 專門封鎖 Reality」的一手報告。TUIC v5 與 Shadowsocks-2022 在中國的現況，我找不到可靠來源。

### Cited Findings
- GFW 會大規模解密 QUIC Initial 封包，套用啟發式規則並封鎖特定網域，使用與其他審查機制分開的黑名單。論文稱 GFW 的 QUIC 網域封鎖始於 2024-04-07。解密開銷使其在中等流量負載下變弱，同一機制也可能被濫用來封鎖任意主機之間的 UDP。 — [USENIX Security 2025, Zohaib et al.](https://www.usenix.org/conference/usenixsecurity25/presentation/zohaib)
- 對策時間線（Chrome 124 於 2024-04 分片 Initial；Firefox 137 於 2025-04-30 預設啟用 SNI slicing；quic-go v0.52.0 整合）。 — [net4people/bbs #505](https://github.com/net4people/bbs/issues/505)
- net4people #468「China Extended its SNI Censorship to QUIC」：作者在 2025 年 1 月注意到中國 QUIC 審查，只涵蓋有限的主機名清單，觸發不一致，無 SNI 的連線未被封，作者懷疑仍在推行中。頁面未標明發佈日期，也未提及 Hysteria 或 TUIC。 — [net4people/bbs #468](https://github.com/net4people/bbs/issues/468)。注意此報告的觀察時間（2025-01）與論文的起始日（2024-04-07）並不一致，應視為不同觀察視角。
- 二手文章（botmonster，2026-08-11）稱：quic-go 加入 SNI slicing 後，sing-box 數週內跟進，之後 Xray、Hysteria 也跟進；Hysteria 2.11.0 加入 Chrome QUIC 指紋模仿，2.12.0 加入 mimic（TCP 偽裝）。該文的版本與日期說法我未用官方 release notes 核對。 — [botmonster](https://botmonster.com/self-hosting/vless-reality-vs-hysteria-2/)
- 同一篇二手文章認為 Reality 跑在 TCP 443 上，不受 QUIC 審查直接影響；所有純 UDP 協議都存在被濫用封鎖的風險。這是該文作者的結論，不是實測。 — [botmonster](https://botmonster.com/self-hosting/vless-reality-vs-hysteria-2/)
- XHTTP 的設計目的：隱藏在 CDN 與 HTTP 中間盒之後、串流下行、上下行可走不同路徑、讓封鎖造成附帶損害。模式有 packet-up、stream-up、stream-one、auto（REALITY 時自動選 stream-one）。作者 RPRX 說「Beyond REALITY」是指流行度超越，而非取代。 — [XTLS/Xray-core Discussion #4113（2024-12-05）](https://github.com/XTLS/Xray-core/discussions/4113)
- VLESS Encryption：Xray v25.9.5 帶來 PR #5067，內容為基於 ML-KEM-768 的輕量後量子 PFS 1-RTT／抗重放 0-RTT AEAD 加密，並新增 `./xray vlessenc` 指令。頁面沒有明確發佈日期，tag 推測為 2025-09-05。 — [newreleases.io v25.9.5](https://newreleases.io/project/github/XTLS/Xray-core/release/v25.9.5)
- Reality 目標站選擇原則（二手文章整理，非官方）：目標需為真實第三方站、serverNames 要一致、不可用萬用字元；最佳做法是選與 VPS 同一 ASN 的站；避開 Cloudflare 前置的站（否則伺服器變成 Cloudflare 的開放埠轉發，掃描可發現）；用 `xray tls ping <site>` 預先測試，若要後量子金鑰交換則確認支援 X25519MLKEM768；`minClientVer` 保持新，否則舊客戶端指紋不像真實瀏覽器。 — [botmonster](https://botmonster.com/self-hosting/vless-reality-vs-hysteria-2/)
- 俄羅斯案例（非中國，僅供參考）：Xray-core #5332 中，俄羅斯使用者 Reality 在某些 ISP 被封，維護者 RPRX 結論是封鎖針對同時連線數，而非 Reality 流量模式或指紋；他同時指出各地 UDP/QUIC 在許多地方被封。 — [XTLS/Xray-core #5332](https://github.com/XTLS/Xray-core/issues/5332)
- 俄羅斯另有報告：外國託管商 IP 上，TLS 1.3 單一 TCP 連線約 15–20 KB 伺服器端資料後被靜默凍結，不分真假 HTTPS（2025-06-27）。這是俄羅斯 TSPU，不是 GFW。 — [net4people/bbs #490](https://github.com/net4people/bbs/issues/490)
- 二手文章（作者推廣自家產品，有利益衝突）稱：Hysteria2 在中國被「限制且有些降速」，引用 gfw.report 論文；Shadowsocks「仍可用但越來越不穩，因熵值指紋」；GFW 自 2024 下半年引入 ML 偵測（無來源）。 — [DEV Community 文章](https://dev.to/mint_tea_592935ca2745ae07/bypassing-the-great-firewall-in-2026-active-filtering-protocol-obfuscation-37oj)
- 另一二手文章稱：東京 IP 段受更嚴格監控、Sakura Internet 在 IP 段層級被封（無來源，自述為經驗）。 — [lilting.ch](https://lilting.ch/en/articles/china-vpn-protocol-comparison)

### Inferences
- Reality 走 TCP 443 並借用真實網站 TLS 握手，直接避開了 GFW 已證實存在的 QUIC SNI 封鎖，因此風險主要集中在 IP 層封鎖與目標站選擇。這是推論，未有中國實測資料支持其「最有效」。
- Hysteria2／TUIC 的風險是結構性的：UDP 全包在 GFW 已證實有解密能力的 QUIC 機制底下，且論文指出該機制可被濫用封鎖任意 UDP。Hysteria 的 SNI 分片、Chrome 指紋模仿等對策降低了風險，但我沒找到中國實測驗證它們有效。
- XHTTP 的價值在於可走 CDN 與多路徑，但這也意味著複雜度高，且我找不到中國實測資料。

### Gaps
- 找不到任何一手報告證實 GFW 專門偵測或封鎖 Reality（SNI／目標站偵測、Vision 流量模式）。RPRX 在 #5332 中提到這些可能性，但只是列舉，未證實。
- TUIC v5：沒找到可靠來源。
- Shadowsocks-2022：沒找到針對 2022 版的可靠中國實測。DEV 文章的說法僅適用「Shadowsocks」泛稱，且來源品質低。GFW 對全加密流量的已知偵測論文（Wu et al., USENIX Security 2023）曾在搜尋結果出現，但我沒有打開核對，故不引用其內容。
- 2025–2026 GFW 新增封鎖：2025 年 Geedge／MESA 洩漏事件有相關搜尋結果（如 [Lantern corpus](https://corpus.lantern.io/papers/2025-geedge-mesa-leak/)、[DomainTools](https://dti.domaintools.com/inside-the-great-firewall-part-1-the-dump/)），但我沒有打開閱讀，無法描述其對各協議偵測的具體發現。
- Reddit、V2EX 的實測沒有查到可引用的原文。
- Kaiyan Fan 的 GFW Technical Review 13（Hysteria）未取得內容。 [GFW Technical Review 12](https://kaiyanfan.github.io/blog/2026/gfw12)（2026-03-29）只是附帶提到 Hysteria，沒有 GFW 處置細節。

## 二、各官方倉庫最新 release 版本與日期

### Takeaway
以下為 2026-11-26 當天從 GitHub releases 頁面抓取。頁面多數日期不含年份，年份是依 asset 時間戳推斷（見各項說明）。

### Cited Findings
- XTLS/Xray-core：v26.10.31（2026-10-31，標為 Latest）為緊急安全更新，因 Linux 核心 IPv4 MPTCP 漏洞，預設停用 MPTCP；v26.10.29 被撤回。v26.10.21（10-21）移除三個根憑證，用 Go 1.27.3 建置；v26.10.10、v26.10.17 被撤回。v26.9.30、v26.9.9、v26.7.28、v26.7.11 為 pre-release，頁面無說明。 — [Xray-core releases](https://github.com/XTLS/Xray-core/releases)
- apernet/hysteria：app/v2.13.0（10-05）、v2.12.3（09-16）、v2.12.2（08-23）、v2.12.1（08-09）、v2.12.0（08-06）。頁面不含年份，v2.13.0 asset 時間戳顯示 2026。 — [hysteria releases](https://github.com/apernet/hysteria/releases)
- SagerNet/sing-box：1.14.4（Latest，10-24）、1.15.0-alpha.13（10-24）、1.15.0-alpha.12（10-11）、1.15.0-alpha.11（10-09）、1.14.3（10-09）。頁面不含年份，推測為 2026。 — [sing-box releases](https://github.com/SagerNet/sing-box/releases)
- MetaCubeX/mihomo：v1.19.30（Latest，08-16，asset 時間戳 2026）、v1.19.29（07-18）、v1.19.28（07-08）、v1.19.27（06-06）、v1.19.26（05-31）；另有 Prerelease-Alpha（08-12）。 — [mihomo releases](https://github.com/MetaCubeX/mihomo/releases)

### Inferences
- 若 mihomo 最新穩定版是 8 月，則其更新節奏慢於 Xray 與 sing-box；但可能有頁面分頁或我只讀了前 100000 字元的限制，需要寫報告時謹慎。

### Gaps
- Xray 各 release 沒有看到 Reality／XHTTP 相關更新說明（頁面只有最近兩版有說明）。
- 未查 TUIC 官方倉庫與 shadowsocks-rust 的版本。

## 三、net4people、gfw.report 與各 repo 的實測報告（含省份／運營商差異）

### Takeaway
找到的實測全是 QUIC 審查的測量研究，以及俄羅斯的 Reality 封鎖。中國各省份／運營商對 Reality、XHTTP、Hysteria2 的實測差異，我沒有找到可引用來源。

### Cited Findings
- [USENIX Security 2025 論文（gfw.report 團隊參與）](https://www.usenix.org/conference/usenixsecurity25/presentation/zohaib)、[net4people #505](https://github.com/net4people/bbs/issues/505)、[net4people #468](https://github.com/net4people/bbs/issues/468)：見第一節。
- 二手文章稱：論文量測約 58,000 個網域在 QUIC 上被封，其中約 11,900 個僅被 QUIC 封；SNI 被列入黑名單後，客戶端到伺服器的資料報會被丟棄 180 秒。 — [botmonster](https://botmonster.com/self-hosting/vless-reality-vs-hysteria-2/)（二手轉述，未用論文原文核對）
- 俄羅斯 Reality 封鎖報告（非中國）：[Xray-core #5332（日誌時間戳 2025-11-23，Xray 25.10.15）](https://github.com/XTLS/Xray-core/issues/5332)、[net4people #490（2025-06-27）](https://github.com/net4people/bbs/issues/490)。

### Inferences
- 論文稱解密開銷使 GFW 在中等流量下變弱，意味著 QUIC 封鎖效果可能因負載與地區而異，但這不能當作各省份差異的證據。

### Gaps
- 沒有找到各省份／運營商（電信、聯通、移動、教育網）差異的可引用來源。
- gfw.report 的 2025–2026 個別文章沒有打開讀取，只讀了論文頁面。
- 搜尋結果中有 Telegram GFWReportChannel 的頁面，標題為「BREAKING: The Great Firewall of China Has Evolved its QUIC Censorship Capabilities」，我未打開，不知內容。

## 四、近期在中國被封或降速的組合

### Takeaway
可證實的只有「QUIC 以網域為單位被封」。我沒有可靠一手來源證實 Reality、XHTTP、Hysteria2、TUIC、SS-2022 在 2025–2026 在中國被大規模封鎖或降速。

### Cited Findings
- QUIC 網域封鎖自 2024-04-07 — [USENIX Security 2025](https://www.usenix.org/conference/usenixsecurity25/presentation/zohaib)
- 低品質二手來源稱 Hysteria2 在中國受限／降速 — [DEV Community 文章](https://dev.to/mint_tea_592935ca2745ae07/bypassing-the-great-firewall-in-2026-active-filtering-protocol-obfuscation-37oj)
- 二手來源稱東京、Sakura IP 段在中國受到更嚴格限制 — [lilting.ch](https://lilting.ch/en/articles/china-vpn-protocol-comparison)

### Inferences
- 針對 IP 段（而非協議）的封鎖，似乎是更值得防範的風險，但來源薄弱，只能當作需要驗證的線索。

### Gaps
- 缺少任何有日期、有運營商、有省份的中國封鎖事件記錄。

## 五、建議評分（1–10，個人推論）

### Takeaway
評分是我根據上述證據的主觀判斷，不是實測數據。因為缺少中國實測，抗偵測與穩定性分數的信心較低，尤其是 TUIC 與 SS-2022（沒有來源，僅依協議性質推測）。

### Cited Findings
（評分本身無法引用來源；依據的事實見第一至四節。）

### Inferences
| 組合 | 穩定性 | 抗偵測 | 速度 | 熱度 | 新穎度 | 理由 |
|---|---|---|---|---|---|---|
| VLESS+Reality+Vision | 7 | 7 | 7 | 9 | 5 | TCP 443，避開已證實的 QUIC 封鎖；二手文章普遍推薦；未找到證實被針對封鎖的一手報告；目標站與 IP 段選擇仍關鍵 |
| VLESS+XHTTP+Reality | 6 | 7 | 6 | 7 | 7 | 設計上支援多路徑與 CDN；RPRX 稱預期流行度超越 Reality；但無中國實測，且 #5332 顯示 XHTTP 預設 maxConcurrency=1 會開大量連線，在對連線數敏感的環境（俄羅斯）有風險 |
| VLESS Encryption（ML-KEM-768） | 5 | 6 | 7 | 5 | 9 | 2025-09 左右進入 Xray；屬於加密層，不是偽裝層，本身不解決 IP 封鎖或流量指紋；找不到中國實測 |
| Hysteria2+Salamander | 4 | 5 | 9 | 7 | 6 | UDP/QUIC 位於 GFW 已證實的 QUIC 審查與潛在 UDP 封鎖之下；官方持續更新（v2.13.0）；速度優勢明顯；中國實測缺 |
| TUIC v5 | 3 | 4 | 8 | 4 | 5 | 同為 QUIC，風險同 Hysteria2；沒找到任何 TUIC 來源，分數主要來自推測，信心最低 |
| Shadowsocks-2022 | 4 | 4 | 7 | 6 | 3 | 屬於全加密流量，二手文章稱因熵值指紋不穩；但沒有針對 2022 版的來源，分數信心低 |

### Gaps
- 以上所有分數都缺少中國實測依據；寫報告時應標明這是推論並提醒讀者自行驗證。
