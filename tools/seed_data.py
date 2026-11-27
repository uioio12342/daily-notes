#!/usr/bin/env python3
"""產生第一批種子資料 site/data/protocols.json 與 latest.json（來源：2026-11-26 的研究筆記）。
所有分數是「依已查證事實做的主觀推論」，不是實測；每日 AI 分析會更新。"""
import json, datetime, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
TODAY = "2026-11-26"

S = lambda s, v="", c="l": {"s": s, "v": v, "c": c}   # s: y 支援 / n 不支援 / p 需插件 / u 未證實
Y, N, P, U = "y", "n", "p", "u"
MIH = lambda v="mihomo ≥1.19.x", c="l", s="y": {k: S(s, v, c) for k in ("flclash", "clashparty", "clashverge")}

U_QUIC = "https://www.usenix.org/conference/usenixsecurity25/presentation/zohaib"
N4P_468 = "https://github.com/net4people/bbs/issues/468"
N4P_505 = "https://github.com/net4people/bbs/issues/505"
X_4113 = "https://github.com/XTLS/Xray-core/discussions/4113"
X_5332 = "https://github.com/XTLS/Xray-core/issues/5332"
UPB = "https://upb-syssec.github.io/blog/2025/quic-china"
GENEVA = "https://geneva.cs.umd.edu/posts/fully-encrypted-traffic/en/"
W_VLESS = "https://wiki.metacubex.one/en/config/proxies/vless/"

P_ = []
def add(id, name, tags, tcp_udp, scores, target, scene, risk, repo, rel, sources, clients, conf, domain=False, note=""):
    P_.append(dict(id=id, name=name, tags=tags, transport=tcp_udp, scores=dict(zip(("stability","evasion","speed","heat","novelty"), scores)),
        gfw_target=target, scenario=scene, risk=risk, repo=repo, release=rel, sources=sources, clients=clients,
        deploy=dict(conf=conf, needs_domain=domain), note=note))

add("reality-vision","VLESS + Reality + Vision",["王炸"],"TCP",(7,7,7,9,5),
    "借用真實網站的 TLS1.3 握手，避開主動探測與 TLS-in-TLS 外觀；Vision 流控處理內外層 TLS 的長度特徵。TCP 443 也避開已證實的 QUIC SNI 封鎖。",
    "大多數情況的首選主力；VPS 與目標站同區域時效果最好。","本研究沒有找到「GFW 專門封鎖 Reality」的一手報告；Reality 被封的實例僅見俄羅斯（#5332）。風險在 IP 層封鎖與目標站選擇。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":"緊急更新：預設停用 MPTCP"},
    [{"t":"Xray-core releases","u":"https://github.com/XTLS/Xray-core/releases"},{"t":"Xray-core #5332（俄羅斯案例）","u":X_5332},{"t":"二手整理：Reality 目標站原則（botmonster）","u":"https://botmonster.com/self-hosting/vless-reality-vs-hysteria-2/"}],
    dict(v2rayng=S(Y,"2.x","v"),nekobox=S(Y,"1.4.x（sing-box 核心）","l"),**MIH("reality-opts + flow","v")),"verified")
add("xhttp-reality","VLESS + XHTTP + Reality",["王炸"],"TCP",(6,7,6,7,7),
    "XHTTP 把上行拆包、下行串流，上下行可走不同路徑，對抗單一長連線的 TLS-in-TLS／固定標頭特徵；可再搭 Reality 或走 CDN。",
    "想要比 Vision 更靈活、日後可無痛轉 CDN 的人。","沒有中國實測；預設 maxConcurrency=1 會開大量連線，對連線數敏感的網路有風險（俄羅斯案例）。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":""},
    [{"t":"XHTTP 設計討論 #4113","u":X_4113},{"t":"net4people #440","u":"https://github.com/net4people/bbs/issues/440"}],
    dict(v2rayng=S(Y,"需含新版 Xray（版本未證實）","l"),nekobox=S(N,"sing-box 無 XHTTP","l"),**MIH("network: xhttp（早於 1.19.28 已支援）","l")),"verified")
add("vless-encryption","VLESS Encryption（ML-KEM-768 抗量子）",["王炸","新星"],"TCP",(5,6,7,5,9),
    "在 VLESS 層加上後量子 1-RTT／0-RTT 加密，防止未來解密與重放；屬加密層而非偽裝層。",
    "與 XHTTP／CDN 搭配做長期備援；防範「先收集、後解密」。","單用沒有 TLS 外觀，可能落入 2021 年起的全加密流量啟發式；找不到中國實測；xray vlessenc 輸出格式未實機驗證。",
    "https://github.com/XTLS/Xray-core",{"v":"v25.9.5 起","date":"2025-09（tag 推測）","note":"新增 xray vlessenc"},
    [{"t":"Xray v25.9.5 release（newreleases）","u":"https://newreleases.io/project/github/XTLS/Xray-core/release/v25.9.5"},{"t":"mihomo VLESS 文件（encryption 欄位）","u":W_VLESS}],
    dict(v2rayng=S(Y,"需 Xray ≥ v25.9.5","l"),nekobox=S(N,"sing-box 無","l"),**MIH("encryption: mlkem768x25519plus…","v")),"best-effort")
add("hysteria2-salamander","Hysteria2 + Salamander（端口跳躍）",["王炸"],"UDP",(4,5,9,7,6),
    "Salamander 混淆去除 QUIC 特徵、端口跳躍分散 UDP QoS／單端口封鎖；Brutal/BBR 提速。",
    "網路品質差、需要高吞吐（影片）的場景；作為 TCP 方案的並行備援。","GFW 自 2024-04 起對 QUIC SNI 封鎖，論文指出該機制可能被濫用封鎖任意 UDP；中國實測缺。官方持續更新，已加入 SNI 分片等對策。",
    "https://github.com/apernet/hysteria",{"v":"app/v2.13.0","date":"2026-10-05","note":"年份由資產時間戳推定"},
    [{"t":"USENIX Security 2025：QUIC SNI 審查","u":U_QUIC},{"t":"net4people #468","u":N4P_468},{"t":"net4people #505（SNI 分片對策）","u":N4P_505}],
    dict(v2rayng=S(Y,"hy2://，含 obfs/mport","v"),nekobox=S(Y,"sing-box hy2","l"),**MIH("ports / hop-interval / obfs","v")),"verified",True)
add("vless-vision-tls","VLESS + Vision + TLS（真實憑證）",["冷門"],"TCP",(6,6,8,7,4),
    "用自己網域與正規憑證做標準 TLS，Vision 流控處理內外層 TLS 的長度特徵（TLS-in-TLS）；不依賴借用別人網站的 Reality。",
    "已有網域、不想挑 Reality 目標站、想要比純 Trojan/WS 更難被特徵識別的人。","沒有 Reality 的借殼保護：IP 被封就沒救；憑證與網域會留下申請紀錄；本研究沒有中國實測。Xray 官方 VLESS 頁面本次未能讀取，欄位依既有 Vision 範例整理。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":""},
    [{"t":"Xray-core releases","u":"https://github.com/XTLS/Xray-core/releases"}],
    dict(v2rayng=S(Y,"flow=xtls-rprx-vision","l"),nekobox=S(Y,"sing-box vless flow","l"),**MIH("flow: xtls-rprx-vision","l")),"best-effort",True)
add("trojan-tls","Trojan + TLS（sing-box）",["冷門"],"TCP",(5,4,7,6,2),
    "最經典的偽裝 HTTPS 方案：自己網域與正規憑證，客戶端支援最廣，適合當相容性最好的備用。",
    "客戶端比較舊、或其他方案都連不上時的保底。","有 TLS-in-TLS 外觀、抗偵測不如 Reality / Vision；沒有借殼保護，IP 被封就沒救；無中國實測。",
    "https://github.com/SagerNet/sing-box",{"v":"1.14.4","date":"2026-10-24（年份推測）","note":""},
    [{"t":"sing-box Trojan 入站文件","u":"https://sing-box.sagernet.org/configuration/inbound/trojan/"},{"t":"sing-box TLS 欄位文件","u":"https://sing-box.sagernet.org/configuration/shared/tls/"}],
    dict(v2rayng=S(Y,"","l"),nekobox=S(Y,"","l"),**MIH("type: trojan","l")),"verified",True)
add("vless-ws-tls","VLESS + WebSocket + TLS（可走 CDN）",["冷門"],"TCP",(4,4,6,6,2),
    "能套 Cloudflare CDN：VPS IP 被封時只要 CDN 的 IP 還通就能用；老牌傳輸、客戶端支援廣。",
    "IP 被封的救命備援、需要走 CDN 的人。","Xray 官方文件自己建議改用 XHTTP：WebSocket 的「ALPN 是 http/1.1」特徵很明顯；CDN 路線的速度依 CF 到中國的線路；需遵守 CF 條款。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":""},
    [{"t":"Xray WebSocket 傳輸文件（建議改用 XHTTP）","u":"https://xtls.github.io/en/config/transports/websocket.html"}],
    dict(v2rayng=S(Y,"","l"),nekobox=S(Y,"sing-box ws","l"),**MIH("ws-opts","l")),"verified",True)
add("hysteria2-tls","Hysteria2（標準 TLS、不加混淆）",["冷門"],"UDP",(3,3,9,6,3),
    "最基本版的 Hysteria2：保持標準 QUIC/HTTP3 外觀（官方說開混淆會和標準 QUIC 不相容），速度快。",
    "不需要混淆、只想要高速的場景；或客戶端不支援 Salamander 時。","GFW 自 2024-04 起對 QUIC SNI 封鎖，UDP 結構性有風險；沒有混淆與端口跳躍，比 Salamander 版更容易被單端口封鎖；無中國實測。",
    "https://github.com/apernet/hysteria",{"v":"app/v2.13.0","date":"2026-10-05","note":"年份由資產時間戳推定"},
    [{"t":"Hysteria 2 完整伺服器設定","u":"https://v2.hysteria.network/docs/advanced/Full-Server-Config/"},{"t":"USENIX Security 2025：QUIC SNI 審查","u":U_QUIC}],
    dict(v2rayng=S(Y,"hy2://","v"),nekobox=S(Y,"sing-box hy2","l"),**MIH("type: hysteria2","v")),"verified",True)
add("ss2022-shadowtls","Shadowsocks-2022 + ShadowTLS v3",["王炸"],"TCP",(6,6,7,6,4),
    "ShadowTLS 與真實網站完成有效憑證的 TLS 握手後才轉發，抵抗主動探測與 SNI/證書檢查；內層 SS-2022 提供加密。",
    "不想要網域與憑證、又要 TLS 外觀；Reality 之外的第二套 TCP 備援。","ShadowTLS 本身不加密；v3 協議細節本研究未讀到；無中國實測。",
    "https://github.com/ihciah/shadow-tls",{"v":"v0.2.25","date":"（年份未證實）","note":""},
    [{"t":"ShadowTLS README","u":"https://github.com/ihciah/shadow-tls"},{"t":"mihomo AnyTLS 頁（shadow-tls-opts 範例）","u":"https://wiki.metacubex.one/en/config/proxies/anytls/"}],
    dict(v2rayng=S(N,"Xray 無 ShadowTLS","v"),nekobox=S(Y,"sing-box shadowtls（App 內匯入方式未證實）","l"),**MIH("shadow-tls-opts v3，多協議自 v1.19.29","v")),"verified")

add("anytls","AnyTLS",["冷門","新星"],"TCP",(5,6,7,6,7),
    "針對 TLS-in-TLS 握手指紋：彈性封包切分與 padding 策略、連線多工，降低內層握手的可辨識度。",
    "已有網域與憑證、想要輕量新協議；sing-box / mihomo 系用戶。","官方 README 稱 anytls-go 是參考實作；中國實測缺；mihomo 不支援 AnyTLS+Reality。",
    "https://github.com/anytls/anytls-go",{"v":"v0.0.13","date":"6/27（年份未證實）","note":""},
    [{"t":"AnyTLS README","u":"https://github.com/anytls/anytls-go"},{"t":"mihomo AnyTLS","u":"https://wiki.metacubex.one/en/config/proxies/anytls/"}],
    dict(v2rayng=S(N,"源碼未見","l"),nekobox=S(Y,"sing-box ≥1.12（App 內未證實）","l"),**MIH("type: anytls","v")),"verified",True)
add("naiveproxy","NaiveProxy",["冷門"],"TCP",(7,7,6,7,4),
    "用 Chromium 網路堆疊，TLS 指紋與 Chrome 相同；HTTP/2 CONNECT + padding 對抗流量分類、TLS 指紋、長度分析；前端 server 對探測回應正常網站。",
    "想要『看起來就是 Chrome』的人；有網域、能自編 Caddy 或用 sing-box naive 入站。","客戶端支援少；mihomo 不支援；官方服務端需 xcaddy 自編。",
    "https://github.com/klzgrad/naiveproxy",{"v":"v154.0.8037.49-2","date":"9/25（資產時間戳顯示 2026）","note":""},
    [{"t":"NaiveProxy README","u":"https://github.com/klzgrad/naiveproxy"},{"t":"releases","u":"https://github.com/klzgrad/naiveproxy/releases"}],
    dict(v2rayng=S(N,"","l"),nekobox=S(P,"需 naive 插件","l"),flclash=S(N,"wiki 索引未列","l"),clashparty=S(N,"同左","l"),clashverge=S(N,"同左","l")),"best-effort",True)
add("mieru","Mieru（謎）",["冷門"],"TCP/UDP",(5,5,7,5,6),
    "不使用 TLS，XChaCha20-Poly1305 + 隨機 padding + 重放偵測，目標是讓流量沒有可辨識的固定特徵。",
    "沒有網域、想要無 TLS 外觀的備援。","屬「全加密」路線，面對 2021 年起 GFW 的全加密流量啟發式（可列印字元比例<70%）需自行實測；無中國實測回報。",
    "https://github.com/enfein/mieru",{"v":"v3.2.1","date":"（頁面無日期）","note":""},
    [{"t":"Mieru README","u":"https://github.com/enfein/mieru"},{"t":"GFW 全加密流量封鎖研究","u":GENEVA}],
    dict(v2rayng=S(N,"","l"),nekobox=S(P,"需 mieru 插件","l"),**MIH("type: mieru","v")),"best-effort")
add("sudoku","Sudoku（數獨）",["冷門","新星"],"TCP",(4,5,5,4,9),
    "明確針對 GFW 的熵／可列印字元比例規則：用 4x4 數獨映射資料、可選 ASCII 偏好表，並對主動探測 fallback 到誘餌服務。",
    "想試最新、專為全加密流量規則設計的實驗性方案。","2025-10 才開始的新專案，README 無任何中國測試結果；本工具的伺服器設定欄位未實機驗證。",
    "https://github.com/SUDOKU-ASCII/sudoku",{"v":"v0.5.2.0","date":"（約一個月前，日期未證實）","note":""},
    [{"t":"Sudoku README","u":"https://github.com/SUDOKU-ASCII/sudoku"},{"t":"mihomo Sudoku 頁","u":"https://wiki.metacubex.one/en/config/proxies/sudoku/"}],
    dict(v2rayng=S(N,"","l"),nekobox=S(N,"未證實","u"),**MIH("需 Mihomo > v1.19.21","v")),"unverified")
add("trusttunnel","TrustTunnel",["冷門","新星"],"TCP/UDP",(4,5,7,4,8),
    "HTTP/1.1、HTTP/2、QUIC 的 VPN，目標是看起來像一般 HTTPS 以對抗節流與 DPI。",
    "想試官方 VPN 型方案、接受互動設定的人。","「無法被偵測」是廠商宣稱，無獨立驗證；無中國實測；本工具只能半自動。",
    "https://github.com/TrustTunnel/TrustTunnel",{"v":"（未查）","date":"","note":""},
    [{"t":"TrustTunnel README","u":"https://github.com/TrustTunnel/TrustTunnel"},{"t":"Throne releases（含 TrustTunnel）","u":"https://github.com/throneproj/Throne/releases"}],
    dict(v2rayng=S(N,"","l"),nekobox=S(N,"Throne 1.3.x 有支援","u"),**MIH("wiki 有 trusttunnel 頁（欄位未驗證）","u","u")),"manual",True)
add("tuic-v5","TUIC v5",["冷門"],"UDP",(3,4,8,4,5),
    "QUIC 多路復用、0-RTT、原生 UDP relay，延遲低。",
    "低延遲遊戲／語音，作為 Hysteria2 的替補。","同為 QUIC，風險同 Hysteria2；本研究找不到任何 TUIC v5 在中國的可靠來源，分數信心最低。",
    "https://github.com/tuic-protocol/tuic",{"v":"（未查）","date":"","note":""},
    [{"t":"USENIX Security 2025：QUIC SNI 審查","u":U_QUIC},{"t":"mihomo TUIC 頁","u":"https://wiki.metacubex.one/en/config/proxies/tuic/"}],
    dict(v2rayng=S(N,"源碼未見（未證實完整）","l"),nekobox=S(Y,"sing-box tuic","l"),**MIH("uuid + password（V5）","v")),"verified",True)
add("juicity","Juicity",["冷門"],"UDP",(3,4,7,3,4),
    "受 TUIC 啟發的 QUIC 代理：更穩定的 UDP、較好的 Go 客戶端相容。",
    "已熟悉 TUIC 家族的實驗用途。","活躍度未證實；QUIC SNI 封鎖風險；客戶端幾乎只有官方。",
    "https://github.com/juicity/juicity",{"v":"（未查）","date":"","note":""},
    [{"t":"Juicity README","u":"https://github.com/juicity/juicity"}],
    dict(v2rayng=S(N,"","l"),nekobox=S(U,"未證實","u"),flclash=S(N,"wiki 索引未列","l"),clashparty=S(N,"","l"),clashverge=S(N,"","l")),"best-effort",True)
add("brook","Brook",["冷門"],"TCP/UDP",(3,3,6,4,2),
    "簡單的全加密代理（官方自有客戶端）。",
    "只當對照組；幾乎沒有偽裝。","全加密、無偽裝，抗偵測弱；第三方客戶端幾乎不支援。",
    "https://github.com/txthinking/brook",{"v":"（未查）","date":"","note":""},
    [{"t":"Brook GitHub","u":"https://github.com/txthinking/brook"}],
    dict(v2rayng=S(N,"","l"),nekobox=S(N,"","l"),flclash=S(N,"","l"),clashparty=S(N,"","l"),clashverge=S(N,"","l")),"best-effort")
add("amneziawg","AmneziaWG",["冷門"],"UDP",(4,4,8,5,6),
    "針對 WireGuard 固定握手簽名：垃圾封包 Jc/Jmin/Jmax、padding S1/S2、替換訊息類型 H1–H4（新版另有 I1–I5 簽名封包）。",
    "已經在用 WireGuard、想要整機 VPN 的場景。","UDP；無中國實測，有效性未證實；需要 dkms 內核模組，本腳本僅支援 Ubuntu。",
    "https://github.com/amnezia-vpn/amneziawg-go",{"v":"（未查）","date":"","note":""},
    [{"t":"amneziawg-go README","u":"https://github.com/amnezia-vpn/amneziawg-go"},{"t":"mihomo releases（AmneziaWG v3.0/3.1）","u":"https://github.com/MetaCubeX/mihomo/releases"}],
    dict(v2rayng=S(N,"只支援標準 WireGuard","v"),nekobox=S(U,"未證實","u"),flclash=S(Y,"核心≥1.19.30（GUI 內建核心未證實）","l"),clashparty=S(Y,"同左","l"),clashverge=S(Y,"同左","l")),"unverified")
add("shadowquic","ShadowQUIC",["冷門","新星"],"UDP",(4,4,7,3,7),
    "最小標頭、0-RTT，以 JLS 偽裝任意 SNI 且不需憑證，宣稱抗劫持與主動探測。",
    "實驗；想繞開憑證與網域的 QUIC 方案。","QUIC SNI 審查背景下偽造 SNI 需謹慎（推論）；README 沒有版本資訊與中國實測；本工具設定欄位未驗證。",
    "https://github.com/spongebob888/shadowquic",{"v":"（未查）","date":"","note":""},
    [{"t":"ShadowQUIC README","u":"https://github.com/spongebob888/shadowquic"},{"t":"UPB：中國 QUIC 審查量測","u":UPB}],
    dict(v2rayng=S(N,"","l"),nekobox=S(N,"未證實","u"),**MIH("v1.19.29 起加入（欄位未驗證）","u","u")),"unverified")
add("reality-grpc","VLESS + gRPC + Reality",["冷門"],"TCP",(5,6,6,4,3),
    "gRPC 把流量切成 HTTP/2 流，改變長度與時序分佈；仍由 Reality 提供真實握手外觀。",
    "Vision 被某些網路處理不佳時的替代傳輸。","Xray 維護者表示 gRPC 標頭只是偽裝；不能搭配 Vision；無中國實測。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":""},
    [{"t":"net4people #440（維護者澄清）","u":"https://github.com/net4people/bbs/issues/440"}],
    dict(v2rayng=S(Y,"","l"),nekobox=S(Y,"sing-box grpc","l"),**MIH("grpc-opts","v")),"verified")
add("trojan-reality","Trojan + Reality（sing-box）",["冷門"],"TCP",(5,6,7,4,5),
    "用 sing-box 核心跑 Trojan over Reality：指紋與 Xray 系 VLESS 不同，作為第二套 Reality 備援。",
    "Xray 被特定偵測盯上時換核心。","mihomo 的 trojan + reality-opts 依近年版本；v2rayNG 匯入未證實。",
    "https://github.com/SagerNet/sing-box",{"v":"1.14.4","date":"2026-10-24（年份推測）","note":""},
    [{"t":"sing-box releases","u":"https://github.com/SagerNet/sing-box/releases"}],
    dict(v2rayng=S(U,"未證實","u"),nekobox=S(Y,"","l"),**MIH("trojan + reality-opts","l")),"verified")
add("httpupgrade-tls","VLESS + HTTPUpgrade + TLS",["冷門"],"TCP",(5,5,7,4,4),
    "WebSocket 的輕量替代（沒有 WS 幀開銷），搭正規網域與憑證。",
    "已有網站/網域、想用最簡單 TLS 傳輸的人。","沒有 Reality 的借殼保護，IP 被封就沒救；需要網域。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":""},
    [{"t":"Xray-core releases","u":"https://github.com/XTLS/Xray-core/releases"}],
    dict(v2rayng=S(Y,"","l"),nekobox=S(Y,"sing-box httpupgrade","l"),**MIH("ws-opts v2ray-http-upgrade","l")),"verified",True)
add("xhttp-cdn","XHTTP + TLS（Cloudflare CDN）",["冷門"],"TCP",(5,6,4,5,6),
    "走 CDN：VPS IP 被封時只要 CDN 的 IP 還通就能用；XHTTP 針對 CDN/中間盒緩衝與 TLS-in-TLS 特徵設計。",
    "IP 封鎖時的救命備援。","CDN 緩衝使速度較慢、線路依 CF 到中國的路徑；需遵守 CF 條款；設定較複雜（本腳本欄位部分未驗證）。",
    "https://github.com/XTLS/Xray-core",{"v":"v26.10.31","date":"2026-10-31","note":""},
    [{"t":"XHTTP 設計討論 #4113","u":X_4113}],
    dict(v2rayng=S(Y,"","l"),nekobox=S(N,"sing-box 無 XHTTP","l"),**MIH("network: xhttp","l")),"best-effort",True)
add("ss2022","Shadowsocks-2022（對照組）",["冷門"],"TCP",(4,4,7,6,3),
    "新一代 SS：AEAD-2022 防重放與長度洩漏；但仍是全加密、無偽裝。",
    "只當對照組或老設備相容。","全加密流量落在 2021 年起 GFW 的啟發式偵測範圍；本研究找不到針對 2022 版的可靠中國實測，分數信心低。",
    "https://github.com/shadowsocks/shadowsocks-rust",{"v":"（未查）","date":"","note":""},
    [{"t":"GFW 全加密流量封鎖研究","u":GENEVA}],
    dict(v2rayng=S(Y,"Xray 支援 SS-2022（未證實 App 版本）","l"),nekobox=S(Y,"","l"),**MIH("type: ss, 2022 cipher","l")),"verified")

W = (.35,.30,.15,.10,.10)
for p in P_:
    sc = p["scores"]; p["composite"] = round(sum(sc[k]*w for k,w in zip(("stability","evasion","speed","heat","novelty"),W))*10,1)
P_.sort(key=lambda p: -p["composite"])
for i,p in enumerate(P_,1):
    p["rank"]=i; p["trend"]={"dir":"flat","delta":0}
protos = {"updated":TODAY,
 "method":"分數 1–10 為依已查證事實做的主觀推論，不是實測；權重：穩定 35%、抗偵測 30%、速度 15%、熱度 10%、新穎 10%。中國大陸一手實測證據整體稀少。",
 "clients":[{"id":"v2rayng","name":"v2rayNG","core":"Xray v26.10.31","ver":"2.3.15","date":"2026-11-01","url":"https://github.com/2dust/v2rayNG/releases"},
   {"id":"nekobox","name":"NekoBox","core":"sing-box 1.12.19-neko-1","ver":"1.4.2","date":"2026-02-09","url":"https://github.com/MatsuriDayo/NekoBoxForAndroid/releases","note":"官方稱輕度維護、不接受功能請求"},
   {"id":"flclash","name":"FlClash","core":"mihomo（內建版本未證實）","ver":"0.8.99","date":"約 2026-10-03","url":"https://github.com/chen08209/FlClash/releases"},
   {"id":"clashparty","name":"Clash Party","core":"mihomo（內建版本未證實）","ver":"2.0.3","date":"約 2026-09-20","url":"https://github.com/mihomo-party-org/clash-party/releases"},
   {"id":"clashverge","name":"Clash Verge Rev","core":"mihomo（內建版本未證實）","ver":"2.5.10","date":"2026-11-03","url":"https://github.com/clash-verge-rev/clash-verge-rev/releases"}],
 "cores":[{"name":"Xray-core","ver":"v26.10.31","date":"2026-10-31"},{"name":"sing-box","ver":"1.14.4","date":"2026-10-24（年份推測）"},{"name":"hysteria","ver":"app/v2.13.0","date":"2026-10-05（年份推測）"},{"name":"mihomo","ver":"v1.19.30","date":"2026-08-16"}],
 "protocols":P_}
(ROOT/"site/data").mkdir(parents=True, exist_ok=True)
(ROOT/"site/data/protocols.json").write_text(json.dumps(protos,ensure_ascii=False,indent=1),encoding="utf-8")

SRC = lambda t,u: {"t":t,"u":u}
latest = {
 "updated":TODAY,
 "generated_by":"seed（2026-11-26 研究）；之後由每日 AI 爬蟲更新",
 "cat":[
  {"id":"gfw_quic","topic":"GFW 動態","say":"主人，今天我研究了以後發現：GFW 對 QUIC 的 SNI 封鎖已經是現在進行式。論文說它大規模解密 QUIC Initial 封包、用獨立黑名單，連 UDP 也可能被順手封掉，所以 Hysteria2、TUIC 這類 UDP 方案要當備胎，不要當主力喔。","go":None,"src":[SRC("USENIX Security 2025：QUIC SNI 審查",U_QUIC),SRC("net4people #468",N4P_468)]},
  {"id":"gfw_aug","topic":"GFW 動態","say":"2025 年 8 月 20 日凌晨，GFW 在大約 74 分鐘內，對 TCP 443 無差別注入 RST+ACK，22、80、8443 卻沒事。這提醒我們：一定要準備 443 以外的備用端口和第二套協議。","go":None,"src":[SRC("gfw.report：443 RST 事件","https://gfw.report/")]},
  {"id":"gfw_henan","topic":"省份","say":"只有『有來源』的省份消息：河南自 2023 年 8 月起有自己的省級 SNI／HTTP Host 防火牆，封鎖約 420 萬個網域（全國約 74 萬）；研究沒在北京、上海、廣東、浙江、江蘇、四川發現同類區域審查。其他省份我沒找到可靠報告，所以不亂說。","go":None,"src":[SRC("China Digital Times：河南防火牆","https://chinadigitaltimes.net/2025/05/henan-develops-its-own-regional-great-firewall-adding-layers-to-chinas-censorship/")]},
  {"id":"proto_fe","topic":"協議加強","say":"全加密流量（Shadowsocks、VMess、obfs4）從 2021 年起被被動偵測：看前 6 個位元組的可列印字元比例、豁免 TLS/HTTP/SSH 開頭。想用 Mieru、Sudoku、SS-2022 這類『看起來全隨機』的協議，要記得它們正是這條規則的目標。","go":"mieru","src":[SRC("全加密流量封鎖研究",GENEVA)]},
  {"id":"new_sudoku","topic":"GitHub 新項目","say":"GitHub 上有個新孩子叫 Sudoku（SUDOKU-ASCII/sudoku）：專門針對『可列印字元比例／熵』規則，還會把可疑連線導向誘餌服務。它很新、沒有中國實測，想試的話點我，我幫你帶到一鍵部署面板！","go":"sudoku","src":[SRC("Sudoku README","https://github.com/SUDOKU-ASCII/sudoku")]},
  {"id":"new_tt","topic":"GitHub 新項目","say":"TrustTunnel（TrustTunnel/TrustTunnel）是新的 HTTP/2/QUIC 型 VPN，Throne 1.3 已加入支援。它說自己『看起來就是 HTTPS』，不過那是廠商說法，還沒有獨立驗證喔。","go":"trusttunnel","src":[SRC("TrustTunnel README","https://github.com/TrustTunnel/TrustTunnel"),SRC("Throne releases","https://github.com/throneproj/Throne/releases")]},
  {"id":"cli_ver","topic":"客戶端","say":"客戶端新版本：v2rayNG 2.3.15（11/1，Xray v26.10.31，介面改 Compose）；Clash Verge Rev 2.5.10（11/3）；FlClash 0.8.99；Clash Party 2.0.3。注意！v2rayNG 這版移除了 allowInsecure 參數，舊的 insecure=1 分享連結不再可靠，自簽證書的節點要換成憑證固定或正規證書。","go":None,"src":[SRC("v2rayNG releases","https://github.com/2dust/v2rayNG/releases"),SRC("clash-verge-rev releases","https://github.com/clash-verge-rev/clash-verge-rev/releases")]},
  {"id":"cli_neko","topic":"客戶端","say":"NekoBox for Android 最後版本是 1.4.2（2026-02），官方說只做輕度維護、不收功能請求；PC 版 NekoRay 停在 2024 年，後繼是 Throne。想用新協議的話，Throne、sing-box 官方客戶端或 mihomo 系會比較安心。","go":None,"src":[SRC("NekoBoxForAndroid releases","https://github.com/MatsuriDayo/NekoBoxForAndroid/releases"),SRC("Throne releases","https://github.com/throneproj/Throne/releases")]},
  {"id":"cli_core","topic":"客戶端","say":"核心更新：mihomo v1.19.30（8/16）新增 AmneziaWG 3.0/3.1；v1.19.29 加入 ShadowQUIC、shadowtls 於多協議。Xray v26.10.31 是緊急更新，預設關掉 MPTCP。","go":"amneziawg","src":[SRC("mihomo releases","https://github.com/MetaCubeX/mihomo/releases"),SRC("Xray-core releases","https://github.com/XTLS/Xray-core/releases")]},
  {"id":"leak","topic":"洩露資料","say":"2025 年 9 月 Geedge Networks（吉迪網絡）約 500GB+ 文件外洩。公開分析指出：能做 DPI 與逐用戶追蹤（含 VPN 使用者）、回溯檢查某人是否用過 VPN、手機定位與限速。USENIX 2026 對原始碼的分析說，規則從 IP 封鎖到位元組特徵都有，連線可被 drop/RST/導向/限速/竄改。另外：洩露資料不含可直接部署的完整黑名單。","go":None,"src":[SRC("InterSecLab 報告","https://interseclab.org/"),SRC("gfw.report","https://gfw.report/"),SRC("FOCI 2026：Geedge Cases","https://petsymposium.org/foci/2026/foci-2026-0006.php")]},
  {"id":"leak_lesson","topic":"洩露啟示","say":"給我們的啟示（我的推論）：別只靠一招；準備多協議＋多端口＋可輪換的 IP；假設營運商能回溯你的連線歷史；偽造 SNI 的把戲可能被盯上（MESA 任務清單有『識別偽造 SNI』的研發項目，部署與否未證實）。","go":None,"src":[SRC("Lantern 整理：MESA 洩露","https://corpus.lantern.io/papers/2025-geedge-mesa-leak/")]},
  {"id":"privacy1","topic":"實名網絡","say":"實名網絡下可被看到的資料：連線時間、來源/目的 IP、流量大小、DNS 查詢、TLS 握手裡的 SNI（ECH 在中國難以成立，因為 ESNI 自 2020 年被直接丟包，加密 DNS 也被針對）。法規上，網絡日誌至少保存 60 天（公安部82號令）、《網絡安全法》要求日誌不少於六個月與實名。這不是法律意見。","go":None,"src":[SRC("gfw.report（ESNI 封鎖與 GFW 研究）","https://gfw.report/")]},
  {"id":"privacy2","topic":"保護自己","say":"自保清單：① DNS 一定走 fake-ip＋遠端解析（我給的 mihomo.yaml 已設好）；② 關閉 IPv6、檢查 WebRTC 洩漏；③ 避免異常大流量長時間單連線；④ 工作機與私人機分開、手機與電腦都做全盤加密；⑤ 入境前備份後登出雲端、必要時用旅行專用機；⑥ 漫遊 SIM 會經家鄉營運商出口（網友報告，證據等級低）。","go":None,"src":[SRC("EFF：邊境設備指引","https://www.eff.org/issues/border-searches")]},
  {"id":"stab","topic":"今日穩定性","say":"今天的穩定性變化：資料還是第一批種子，所以沒有升降箭頭；有一手來源的只有『QUIC 以網域為單位被封』。我沒找到 Reality 在中國被專門針對的可靠報告，所以 Reality 暫時排第一，但請記得：這是推論，不是實測。","go":"reality-vision","src":[SRC("Xray-core #5332",X_5332)]}
 ],
 "gfw_updates":[
  {"d":"2024-04-07","t":"GFW 開始對 QUIC 做 SNI 封鎖（論文）；net4people #468 作者說 2025-01 才注意到，兩者起算時間不同","affects":["hysteria2-salamander","hysteria2-tls","tuic-v5","juicity","shadowquic"],"region":"全國","src":U_QUIC},
  {"d":"2025-03","t":"UPB 量測：QUIC SNI 殘留封鎖約 3 分鐘、只影響上行、無 SNI 連線不受影響","affects":["shadowquic","juicity","tuic-v5","hysteria2-salamander"],"region":"全國（自一台中國伺服器量測）","src":UPB},
  {"d":"2025-04-04","t":"Tor 論壇回報：obfs4 全封、meek-azure 與 Snowflake 無法使用、webtunnel 數分鐘至數小時被封（未註明省份/營運商）","affects":[],"region":"未註明","src":"https://forum.torproject.org/t/feedback-from-china-april-2025-increased-gfw-censorship-obfs4-meek-snowflake-unusable-webtunnel-connects-but-is-quickly-blocked/18233"},
  {"d":"2025-05-30","t":"S&P 2025 研究（RFA 報導）：河南省有獨立 SNI/HTTP Host 防火牆，自 2023-08 起，封鎖約 420 萬網域","affects":[],"region":"河南","src":"https://chinadigitaltimes.net/2025/05/henan-develops-its-own-regional-great-firewall-adding-layers-to-chinas-censorship/"},
  {"d":"2025-08-20","t":"約 74 分鐘（北京時間 00:34–01:48）對 TCP 443 無條件注入 RST+ACK，22/80/444/8443 不受影響；注入器指紋與已知 GFW 不符","affects":["reality-vision","xhttp-reality","reality-grpc","trojan-reality","anytls","naiveproxy","httpupgrade-tls","xhttp-cdn"],"region":"全國","src":"https://gfw.report/"},
  {"d":"2025-09-11","t":"Geedge Networks／MESA 約 500–600GB、10 萬+ 文件外洩","affects":[],"region":"含新疆、福建、江蘇的省級部署（InterSecLab）","src":"https://interseclab.org/"},
  {"d":"2026-11-17（標題）","t":"net4people #689：「Forged packet injection against QUIC SNI x.com, China」——只取得標題，細節未證實","affects":["hysteria2-salamander","tuic-v5"],"region":"未證實","src":"https://github.com/net4people/bbs/issues/689"}
 ],
 "no_source_notice":"本研究沒有找到可引用來源的項目（不編造）：2025–26 Shadowsocks 偵測升級、Reality/TLS 指紋封鎖、UDP 限速、各營運商/省份差異、國慶/兩會等敏感時期的變化。",
 "leak":{"summary":"Geedge Networks（吉迪網絡）洩露揭示：DPI＋逐用戶追蹤（含 VPN 用戶）、回溯 VPN 使用、手機定位與限速、省級部署（新疆、福建、江蘇）；巴基斯坦部署把網站訪問與 SIM（NADRA 資料庫）關聯（注意：這是巴基斯坦系統，不等於中國能力）；USENIX 2026 原始碼分析：規則引擎＋動作含 drop/RST/導向/限速/竄改，簽名針對 VPN/Psiphon/Tor；FOCI 2026：被審查網域不少不在 Tranco/Citizen Lab 清單，洩露內容沒有可直接部署的完整黑名單。",
  "lessons":["不要只靠一種協議或一種端口","準備可輪換的 IP 與多個備援","假設營運商能回溯連線歷史","偽造 SNI 可能是被盯上的特徵（推論）"],
  "src":[SRC("InterSecLab","https://interseclab.org/"),SRC("gfw.report","https://gfw.report/"),SRC("FOCI 2026","https://petsymposium.org/foci/2026/foci-2026-0006.php")]},
 "privacy":{"visible":["連線時間、來源與目的 IP、流量大小與時長","DNS 查詢（明文 DNS 全可見；中國針對 Cloudflare 等加密 DNS）","TLS 握手的 SNI（ESNI 自 2020 起被丟包，ECH 難成立）","手機實名與 SIM 關聯、設備端 App 權限（反詐 App 被報導會標記訪問境外網站，環球時報否認，未完全證實）"],
  "law":["公安部82號令第13條：記錄備份至少 60 天","網絡安全法第21條：日誌不少於六個月；第24條實名；第28條配合公安國安","反詐法第9–11條：電話實名與辦卡數量限制","個人案例多引用《國際聯網管理暫行規定》：警告、最高 15000 元罰款、沒收違法所得（例：安康楊某 500 元，2020；韶關朱某 1000 元，2018）"],
  "defence":["DNS：fake-ip＋遠端解析，避免明文查詢（本站 mihomo.yaml 已設定）","關閉 IPv6；檢查 WebRTC 洩漏","避免異常大流量、長時間單一連線","多協議多端口備援，IP 輪換","工作機/私人機分開；全盤加密；強密碼；入境前登出雲端、必要時旅行專用機","遇設備檢查：這是法律與人身風險，請先評估，必要時不攜帶敏感資料"],
  "note":"這不是法律意見。未找到針對外國人單純使用 VPN 被處罰的案例（不代表沒有風險）。"},
 "timeline":[
  {"d":"2026-11-03","t":"Clash Verge Rev v2.5.10：僅修 bug（GLOBAL 組缺失、DNS 覆寫開關等）","src":"https://github.com/clash-verge-rev/clash-verge-rev/releases"},
  {"d":"2026-11-01","t":"v2rayNG 2.3.15：Compose 介面、v2rayn:// 匯入、Xray v26.10.31、移除 allowInsecure","src":"https://github.com/2dust/v2rayNG/releases"},
  {"d":"2026-10-31","t":"Xray v26.10.31 緊急更新：預設停用 MPTCP（Linux 核心 IPv4 MPTCP 漏洞）","src":"https://github.com/XTLS/Xray-core/releases"},
  {"d":"2026-10-24","t":"sing-box 1.14.4 Latest（年份依資產推測）","src":"https://github.com/SagerNet/sing-box/releases"},
  {"d":"2026-10-05","t":"Hysteria app/v2.13.0（年份依資產時間戳推定）","src":"https://github.com/apernet/hysteria/releases"},
  {"d":"2026-09-29","t":"Throne 1.3.2（年份依資產推定）：1.3.0 起新增 Masque、Snell、TrustTunnel 改進；1.2.2 起新增 AmneziaWG","src":"https://github.com/throneproj/Throne/releases"},
  {"d":"2026-08-16","t":"mihomo v1.19.30：AmneziaWG v3.0/3.1、MASQUE 等","src":"https://github.com/MetaCubeX/mihomo/releases"},
  {"d":"2026-02-09","t":"NekoBox for Android 1.4.2（sing-box 1.12.19-neko-1），官方稱輕度維護","src":"https://github.com/MatsuriDayo/NekoBoxForAndroid/releases"}
 ],
 "new_repos":[
  {"name":"SUDOKU-ASCII/sudoku","why":"2025-10 起的新專案；針對全加密流量啟發式與主動探測","go":"sudoku","url":"https://github.com/SUDOKU-ASCII/sudoku"},
  {"name":"TrustTunnel/TrustTunnel","why":"HTTP/2/QUIC VPN；Throne 已支援","go":"trusttunnel","url":"https://github.com/TrustTunnel/TrustTunnel"},
  {"name":"spongebob888/shadowquic","why":"JLS 偽裝任意 SNI 的 QUIC 代理；mihomo 1.19.29 已加入","go":"shadowquic","url":"https://github.com/spongebob888/shadowquic"},
  {"name":"anytls/anytls-go","why":"針對 TLS-in-TLS 的新協議，sing-box ≥1.12 與 mihomo 支援","go":"anytls","url":"https://github.com/anytls/anytls-go"}
 ],
 "limits":"第一批種子資料受工具限制（GitHub API 在研究階段不可用，只能讀網頁），各 repo 的 release 日期年份有些由資產時間戳推定，已在資料中標注。"
}
(ROOT/"site/data/latest.json").write_text(json.dumps(latest,ensure_ascii=False,indent=1),encoding="utf-8")
print("protocols:",len(P_),[p["id"] for p in P_][:5],"...")
print("tags 王炸:",sum('王炸' in p['tags'] for p in P_),"冷門:",sum('冷門' in p['tags'] for p in P_))
