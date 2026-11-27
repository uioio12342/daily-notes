# GFW 近期動態與洩露資料（防守視角筆記）

調查日期：2026-11-26。工具限制：未能抓取 gfw.report 部落格索引與 net4people #689 內文；時間線偏薄，已在 Gaps 註明。

## 1. 最近 12 個月（及稍早）GFW 新增或加強的封鎖時間線

### Takeaway
有可驗證來源的事件主要是：QUIC SNI 封鎖（2024-04 起，2025 年被論文證實並部分調整）、2025-08-20 約 74 分鐘的 TCP 443 無條件 RST、省級防火牆（河南）研究，以及 2026-11-17 起的「QUIC SNI x.com 偽造封包注入」（僅見標題，內文未證實）。我沒有找到可靠來源證實 2025-2026 年「Shadowsocks 偵測升級」「Reality 指紋封鎖」「UDP 限速」或敏感日期專屬變化；不應當作已知事實。

### Cited Findings
- 2024-04-07 起 GFW 依 QUIC Initial 的 SNI 封鎖（僅 QUIC v1；v2 不受影響）；命中後丟棄 client→server UDP 約 180 秒，以 (源IP, 目的IP, 目的端口) 為鍵；僅檢查源端口 > 目的端口的封包；不重組分片的 Initial；封鎖強度隨時段變動（尖峰時段最弱）。2025-03-13 起源自境外的 QUIC 不再觸發封鎖；2024-09-30 起多數探測點入向封鎖停止。論文 USENIX Security 2025（2025-07-31）— [GFW Report 論文頁](https://gfw.report/publications/usenixsecurity25/en/)
- 同論文：封鎖清單覆蓋約 58,207 個 Tranco 網域，約為 DNS/HTTP/TLS 清單的 55%；Hysteria 網域 v2.hysteria.network 與 Cloudflare WARP MASQUE 子網域也曾被封 — [同上](https://gfw.report/publications/usenixsecurity25/en/)
- 規避端的因應：Firefox 137（2025-04-30）預設 SNI 切片；quic-go v0.52.0（2025-05-23）；2025-06 sing-box、V2Ray、Xray、Hysteria 更新支援 — [同上](https://gfw.report/publications/usenixsecurity25/en/)
- 2025-08-04 報導：研究者於 2025-01 向 CNCERT 通報可用偽造 QUIC Initial 造成的可用性攻擊，3 月行為變化被視為僅部分緩解 — [The Register](https://www.theregister.com/2025/08/04/china_great_firewall_quic_security_flaws/)
- 2025-08-20 約 00:34–01:48（北京時間，約 74 分鐘）：GFW 對 TCP 443 無條件注入偽造 RST+ACK，與域名內容無關，雙向中國與境外連線皆受影響；22/80/444/8443 未受影響；注入封包 TTL 與 window 遞增，與已知注入器指紋不符；作者推測為未記錄設備或已知設備異常/誤配置（推測，非定論）— [GFW Report 分析](https://gfw.report/blog/gfw_unconditional_rst_20250820/en/)
- 2025-05 發表（IEEE S&P 2025）：河南省級防火牆研究。2023-12-26 至 2025-03-31 河南封鎖約 420 萬網域，全國層級約 741,542；省級監控進出該省流量，偏重經濟/科技/商業類；河北、西藏、新疆據 RFA 當地消息來源有類似系統（研究本身未分析）；北京、廣東、上海、江蘇未發現區域審查 — [RFA 2025-05-30](https://www.rfa.org/english/china/2025/05/30/china-regional-censorship-firewall-local-province/)；論文頁 [gfw.report/publications/sp25](https://gfw.report/publications/sp25/en/)
- 約 2025-05/06 net4people 討論：GFW 對部分網域（如 mtalk.google.com，六四前後）只對境內發起注入、境外探測未見 RST，是否「不再雙向」未有定論，屬單一匿名回報與社群推測（未證實）— [net4people #476](https://github.com/net4people/bbs/issues/476)
- 2026-11-17 起：net4people issue 標題為「Forged packet injection against QUIC SNI x.com, China, since 2026-11-17」，本人無法取得內文，細節（地區、運營商、機制）未證實 — [net4people #689](https://github.com/net4people/bbs/issues/689)（僅搜尋結果標題）
- 敏感時期：僅 #476 中提及六四期間的 mtalk.google.com 封鎖；兩會/黨代會/國慶的專屬變化未找到有來源的資料。

### Inferences
- QUIC SNI 封鎖採「解密 Initial + 規則」的昂貴做法，因此分片、v2、ECH 等讓單一封包無法直接解析的手段曾有效；2026-11 新事件若屬實，說明該方向仍在演進（需等原文確認）。
- 2025-08-20 事件顯示 GFW 偶發「全域 443 失效」，對防守者而言意味單一 443 偽裝不能保證可用，應有備援節點/協議。

### Gaps
- 無法取得 gfw.report 完整索引、net4people #689 內文；未找到可靠來源的 Shadowsocks/VMess 新偵測、Reality/TLS 指紋封鎖、UDP 限速、各省/運營商 2025-26 新報告。搜尋到的 VPN 商家部落格與新聞稿（如 RaccoonLine、findcheapvpns）可信度低，未採用。

## 2. Geedge Networks / MESA 洩露：公開研究結論

### Takeaway
2025-09-11 洩露約 500–600GB（逾 10 萬份文件，含原始碼、工單、工作日誌、RPM 倉庫鏡像）。多方分析一致：Geedge 的 TSG 系統具 DPI、規則引擎、封鎖/限速/重定向/篡改能力，產品出口到緬甸、巴基斯坦、埃塞俄比亞、哈薩克；USENIX Security 2026 論文以指紋證明 GFW II/III 與洩露程式碼同源或高度相關。

### Cited Findings
- 洩露時間 2025-09-11，GFW Report 2025-09-12 發布；約 600GB，最大檔 mirror/repo.tar 約 500GB；客戶含新疆、江蘇、福建，另出口緬甸、巴基斯坦、埃塞俄比亞、哈薩克 — [GFW Report](https://gfw.report/blog/geedge_and_mesa_leak/en/)
- InterSecLab（2025-09-09 報告）：DPI、行動用戶即時定位、抗議期間流量分析、自動標記可疑流量、個別用戶（含 VPN 用戶）識別追蹤、回溯查看用戶封鎖前是否用過 VPN/規避工具、限速、信譽評分、惡意程式注入；客戶需求功能會進入所有客戶共用的版本；用戶資料似可被 Geedge 員工取得並與 MESA 學生共享；省級專案：新疆、福建、江蘇。該頁面未提實名登記 — [InterSecLab](https://interseclab.org/research/the-internet-coup/)
- Amnesty（巴基斯坦 WMS 2.0）：封鎖網站並可看誰訪問、封鎖 VPN 與部分規避工具、透過 NADRA 資料庫把網站訪問關聯到手機/SIM 卡、攔截未加密郵件、監控 3G/4G/5G、對未加密 HTTP 注入間諜程式；設備位於海纜登陸站（IETF 124 簡報引述 Amnesty「Shadows of Control」，2025-11）— [IETF 124 slides](https://datatracker.ietf.org/meeting/124/materials/slides-124-hrpc-great-firewall-00)；[Amnesty 2025-09](https://securitylab.amnesty.org/latest/2025/09/pakistan-mass-surveillance-and-censorship-machine-is-fueled-by-chinese-european-emirati-and-north-american-companies/)（僅見標題）。注意：實名/SIM 關聯是巴基斯坦部署，不能直接視為中國境內現況。
- USENIX Security 2026「Technical Analysis of the Geedge Networks Firewall Source Code Leak」（Ablove 等）：TSG 為模組化架構（SAPP 封包處理平台、DNS/TLS/QUIC 協議外掛、Maat 規則引擎、聚合多路屬性後決策的防火牆外掛）；動作含丟包、TCP RST、HTTP/DNS 重定向、限速、篡改、延遲封鎖；三套應用識別中兩套依賴外部程式碼（libprotoident、源自 nDPI 的 OpenVPN 偵測、商用 DPI 庫）；簽名針對 VPN、Psiphon、Tor 等，手法從 IP 封鎖到位元組模式比對；工單顯示由客戶驅動、迭代開發並顧慮附帶損害；作者未公開原始碼 — [論文](https://www.usenix.org/system/files/usenixsecurity26-ablove.pdf)；[Geedge Report 摘要 2026-08-05](https://geedge.report/posts/2026/08/geedge-firewall-source-code-analysis/)
- 同論文指紋對應：TSG 的 DNS 注入（17 次指標跳轉上限）與 GFW DNS Injector 2 吻合；RST 的 IP ID/window PRNG 種子 13 同時吻合 GFW II 與 III（偶然機率約 10^-44）；GFW II 與 TSG 的 IP 分片重組上限接近（102 vs 101）；但 GFW II/III 現將 TTL 固定為 255，與洩露版本已出現分歧（2023-12 仍吻合）— [Geedge Report](https://geedge.report/posts/2026/08/geedge-firewall-source-code-analysis/)
- DomainTools（2025-10-30，二手分析，其機構歸屬為作者推測）：洩露含三大電信的 IP 存取日誌、VPN IP 與 SSL 憑證指紋清單、Psiphon/V2Ray/Shadowsocks 應用分析、SNI 資料庫；稱外國 IP 有時長時間未被過濾，反映規則傳播延遲 — [DomainTools](https://dti.domaintools.com/inside-the-great-firewall-part-1-the-dump/)
- FOCI 2026「Geedge Cases」（Sheffey、Zohaib、Wu、Houmansadr）：自洩露抽出約 1400 萬網域樣字串，DNS 解析後約 700 萬；在緬甸、巴基斯坦、阿爾及利亞、中國測試，許多被封網域不在 Tranco 或 Citizen Lab 清單（中國最多約 21.2 萬、巴基斯坦約 9.9 萬）；洩露中無可直接部署的完整封鎖清單；含 VPN 伺服器清單檔 — [net4people #585](https://github.com/net4people/bbs/issues/585)，論文 [FOCI 2026-0006](https://www.petsymposium.org/foci/2026/foci-2026-0006.php)
- GPPi/ChinaFile（2026-05-27）：以洩露的新疆 2023 年 1–7 月流量報表估計，新疆 VPN 使用者每日至少約 10 萬人（約 0.4%），外國流量平均約 4%，認為 VPN 使用率「低個位數」；僅涵蓋該區跨省流量 — [GPPi](https://gppi.net/2026/05/27/chinas-vpn-crackdown)
- Lantern 的 geedge 整理站引用 MESA 月報任務：「設計方案，識別流量中偽造的 SNI」，僅為計畫項目，不證明已部署（站方自評公開可信度低）— [geedge.lantern.io](https://geedge.lantern.io/findings/2026-aj-sni-forgery-detect-task/)

### Inferences
- 「實名/用戶關聯」能力在巴基斯坦部署有直接證據（NADRA/SIM），中國境內以運營商層級（手機號、定位）為合理推測，但本次來源未證實。
- 規則/簽名多為迭代式人工維護，且 GFW 實際部署已與洩露版分歧，表示洩露只能說明能力上限與設計思路，不等於現行行為。

### Gaps
- 未讀到 Citizen Lab 針對洩露的獨立分析；Wired/Reuters 原文未取得（僅見搜尋標題）。省級設備細節、出口設備型號未取得。DomainTools 與其他新聞站多為二手。

## 3. 學術論文新發現（2024–2026）

### Takeaway
重點論文：QUIC SNI 審查（USENIX Sec 2025）、河南區域審查（S&P 2025）、洩露原始碼分析（USENIX Sec 2026）、Geedge Cases（FOCI 2026）、CircumVolve（CCS 2026）。

### Cited Findings
- 見上：USENIX Sec 2025 QUIC、S&P 2025 區域審查、USENIX Sec 2026 原始碼分析、FOCI 2026 Geedge Cases。
- FOCI 2026「On Russia's Early Introduction of QUIC SNI Censorship」：俄羅斯 TSPU 在 2022-05 至 2023-07 間轉為 QUIC SNI 審查，早於 GFW 至少 9 個月；QUICv2 不受影響 — [PDF](https://www.petsymposium.org/foci/2026/foci-2026-0010.pdf)（與中國無直接關係，作比較用）
- CircumVolve（CCS 2026，The Register 2026-11-23）：用 LLM 自動生成並迭代規避策略，對模擬的中國等審查設備，首個可行規避的中位成本不到 1 美元 token；測試流量小（約 80KB 出/150KB 入）— [The Register](https://www.theregister.com/security/2026/11/23/1-of-gpt-51-tokens-finds-new-ways-around-chinas-great-firewall/5311532)
- Journal of Cybersecurity 2026「reverse great firewall」（Brussee）：中國政府網站對境外 IP 地理封鎖，大陸成功率約 91%，港台約 65%，其他約 50% — [net4people #596](https://github.com/net4people/bbs/issues/596)（與規避工具關聯低）

### Inferences
- 未能查證 IMC、PETS 2024–2026 中對 GFW 的其他論文（如 GFWeb、全加密流量偵測後續）；USENIX Sec 2023 的全加密流量偵測論文雖出現在搜尋結果，但超出時間範圍。

### Gaps
- IMC 與 PETS 相關論文未系統搜尋。

## 4. 對規避工具設計與使用者行為的防守性啟示

### Takeaway
啟示多為推論：不要依賴單一 SNI/分片技巧；準備多協議、多端口、多 IP 備援；視 VPN 使用可被運營商回溯。

### Cited Findings（支撐依據）
- 洩露簽名涵蓋 IP 封鎖到位元組模式，並含 VPN 伺服器 IP 清單、SSL 指紋 — [論文](https://www.usenix.org/system/files/usenixsecurity26-ablove.pdf)；[DomainTools](https://dti.domaintools.com/inside-the-great-firewall-part-1-the-dump/)
- 可回溯用戶是否用過 VPN — [InterSecLab](https://interseclab.org/research/the-internet-coup/)
- 單一 QUIC Initial 即可觸發封鎖，分片/ECH/v2 曾有效 — [GFW Report](https://gfw.report/publications/usenixsecurity25/en/)

### Inferences
- 協議設計：避免與已知簽名（OpenVPN、Psiphon、Tor 指紋）相似；偽造/垃圾 SNI 可能在 MESA 研發方向內（僅一項計畫任務，未證實已部署），應優先使用真實可信、與目的 IP 相符的偽裝目標。
- 備援：2025-08-20 全域 443 RST 事件說明須有非 443 端口或不同傳輸的備援。
- 使用者行為：伺服器 IP 因 VPN 清單與長期流量特徵易被標記，宜定期更換、避免與大量用戶共用同一 IP；假設運營商可保存並回溯連線紀錄，勿以為「現在能連就沒有紀錄」；新疆等地區法律風險較高（GPPi 引述報導，未詳述）。
- 規則由人工迭代且有附帶損害顧慮，因此小眾、非常見組合比大眾協議風險低，但這是推論。

### Gaps
- 無來源證實特定協議（Reality、Shadowsocks 等）在洩露中被如何偵測；DomainTools 僅泛稱含 Shadowsocks/V2Ray 分析，細節未見。
