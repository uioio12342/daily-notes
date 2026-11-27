# 各協議伺服器端官方安裝方式與設定檔 schema（供 Debian 12 / Ubuntu 22.04 一鍵部署腳本）

調查日期：2026-11-26。環境限制：本次 Bash 對 GitHub API 無權限（api.github.com 被擋），release 資產名稱改由 WebFetch 讀 github.com release 頁/expanded_assets 取得；無法實際下載驗證 checksum。需要 GitHub 存取權的 repo：XTLS/Xray-core、SagerNet/sing-box、apernet/hysteria、MetaCubeX/mihomo、enfein/mieru、ihciah/shadow-tls、amnezia-vpn/amneziawg-tools、txthinking/brook、juicity/juicity、TrustTunnel/TrustTunnel、klzgrad/forwardproxy（排程任務未被授權，若要用 API 驗證需在新對話加入這些 repo）。

## Q1. release 檔名模式、checksum 檔名、安裝方式（含 amd64/arm64）

### Takeaway
Xray 每個 zip 附 `.dgst`；sing-box 官方有 APT 倉庫與 install.sh，release 無獨立 checksum 檔（GitHub 頁面內顯示 sha256 digest）；hysteria 官方 get.hy2.sh 不驗 hash。Mieru 提供 deb/rpm；TrustTunnel 有官方 install.sh；其餘（Juicity、Brook、ShadowTLS、AmneziaWG）資產命名本次未能證實。

### Cited Findings

#### Xray-core
- 最新 release tag 讀到為 `v26.10.21`（頁面顯示 Assets 66）— [release](https://github.com/XTLS/Xray-core/releases/latest)
- 資產命名：`Xray-linux-64.zip`（amd64）、`Xray-linux-arm64-v8a.zip`（arm64），每個 zip 皆有對應 `Xray-linux-64.zip.dgst`、`Xray-linux-arm64-v8a.zip.dgst`（另有 linux-32、arm32-v5/v6/v7a、loong64、mips*、ppc64*、riscv64、s390x）— [expanded_assets v26.10.21](https://github.com/XTLS/Xray-core/releases/expanded_assets/v26.10.21)
- 官方安裝腳本（XTLS/Xray-install）：`bash -c "$(curl -L https://github.com/XTLS/Xray-install/raw/main/install-release.sh)" @ install`；`install --beta`、`install -u root`（預設 `User=nobody`）、`install --without-geodata`、`install-geodata`、`remove`、`remove --purge`。頁面未列 `--version` 選項（未證實是否存在）— [Xray-install](https://github.com/XTLS/Xray-install)
- 路徑：binary `/usr/local/bin/xray`；設定 `/usr/local/etc/xray/*.json`；geodata `/usr/local/share/xray/`；日誌 `/var/log/xray/`；systemd 單元 `xray.service`、`xray@.service` — [Xray-install](https://github.com/XTLS/Xray-install)

#### sing-box
- 官方 APT（Debian/Ubuntu）：
  ```
  sudo mkdir -p /etc/apt/keyrings && sudo curl -fsSL https://sing-box.app/gpg.key -o /etc/apt/keyrings/sagernet.asc && sudo chmod a+r /etc/apt/keyrings/sagernet.asc
  # /etc/apt/sources.list.d/sagernet.sources 內容：
  Types: deb
  URIs: https://deb.sagernet.org/
  Suites: *
  Components: *
  Enabled: yes
  Signed-By: /etc/apt/keyrings/sagernet.asc
  sudo apt-get update && sudo apt-get install sing-box   # 或 sing-box-beta
  ```
  — [package-manager](https://sing-box.sagernet.org/installation/package-manager/)
- 安裝腳本：`curl -fsSL https://sing-box.app/install.sh | sh`；beta：`| sh -s -- --beta`；指定版本：`| sh -s -- --version <version>`（從 GitHub releases 下載套件）— 同上
- 最新 release 讀到 `v1.14.4`。tarball 命名：`sing-box-1.14.4-linux-amd64.tar.gz`、`sing-box-1.14.4-linux-arm64.tar.gz`（另有 `-glibc`、`-musl`、`-armv7`、`-386` 等變體）；deb：`sing-box_1.14.4_linux_amd64.deb`、`sing-box_1.14.4_linux_arm64.deb`（也有 rpm、apk、pkg.tar.zst）。清單中沒有獨立 checksum/sha 檔，sha256 僅顯示在 GitHub 資產列 — [expanded_assets v1.14.4](https://github.com/SagerNet/sing-box/releases/expanded_assets/v1.14.4)
- Linux 無後綴 amd64/arm64 為 pure-Go 並附 `libcronet.so`（Naive outbound 需要，需放在 binary 旁或系統 library path）；`-glibc` 為 CGO 動態連結，要求 glibc 2.31+；`-musl` 靜態 — [outbound/naive](https://sing-box.sagernet.org/configuration/outbound/naive/)

#### Hysteria 2
- 官方腳本 `bash <(curl -fsSL https://get.hy2.sh/)`；選項 `--version vX.Y.Z`（需 v 開頭）、`--remove`、`-c/--check`、`-f/--force`、`-l/--local <file>`；架構自動偵測，或用環境變數 `ARCHITECTURE`（386/amd64/arm/arm64/mipsle/s390x/loong64）— [get.hy2.sh](https://get.hy2.sh/)
- 下載 URL 模式 `https://github.com/apernet/hysteria/releases/download/app/$VERSION/hysteria-$OS-$ARCH`（tag 為 `app/vX.Y.Z`；最新讀到 `app/v2.13.0`）；版本查詢經 `https://api.hy2.io/v1/update`；**腳本不驗證 hash**（不下載 hashes.txt）— [get.hy2.sh](https://get.hy2.sh/)、[release](https://github.com/apernet/hysteria/releases/latest)
- 安裝位置：`/usr/local/bin/hysteria`；`/etc/systemd/system/hysteria-server.service` 與 `hysteria-server@.service`；設定 `/etc/hysteria/config.yaml`；使用者 `hysteria`（home `/var/lib/hysteria`，可由 `HYSTERIA_USER`/`HYSTERIA_HOME_DIR` 覆寫）。單元賦予 `CAP_NET_ADMIN`、`CAP_NET_BIND_SERVICE`、`CAP_NET_RAW`、`NoNewPrivileges=true`、`HYSTERIA_LOG_LEVEL=info`；`hysteria-server.service` 執行 `/usr/local/bin/hysteria server --config /etc/hysteria/config.yaml` — [get.hy2.sh](https://get.hy2.sh/)
- 手動下載文件範例以 `hysteria-linux-amd64-avx` 為例；`sudo setcap cap_net_bind_service=+ep ./hysteria-linux-amd64-avx` — [Server docs](https://v2.hysteria.network/docs/getting-started/Server/)

#### Mieru (enfein/mieru)
- 官方 server 安裝：`mita_3.39.0_amd64.deb`、`mita_3.39.0_arm64.deb`、`mita-3.39.0-1.x86_64.rpm`、`mita-3.39.0-1.aarch64.rpm`；`sudo dpkg -i mita_<ver>_amd64.deb`（同指令可升級）；把使用者加入 `mita` 群組；`systemctl status mita` — [server-install.md](https://github.com/enfein/mieru/blob/main/docs/server-install.md)（版本 3.39.0 為該文件舉例；是否為當前最新未證實）
- checksum 檔：未證實。

#### NaiveProxy
- 官方 server = Caddy + klzgrad/forwardproxy@naive：`go install github.com/caddyserver/xcaddy/cmd/xcaddy@latest` 然後 `~/go/bin/xcaddy build --with github.com/caddyserver/forwardproxy=github.com/klzgrad/forwardproxy@naive`；README 稱也可從 forwardproxy releases 頁下載預建 binary；`sudo setcap cap_net_bind_service=+ep ./caddy` — [naiveproxy README](https://github.com/klzgrad/naiveproxy/blob/master/README.md)
- client release 命名：README 未說明，未證實 — 同上

#### TrustTunnel
- 官方 endpoint 安裝：`curl -fsSL https://raw.githubusercontent.com/TrustTunnel/TrustTunnel/refs/heads/master/scripts/install.sh | sh -s -`（`-V <version>`、`-o DIR`，預設 `/opt/trusttunnel`）；預建平台 `linux-x86_64`、`linux-aarch64`、`macos-universal`；授權 Apache 2.0 — [TrustTunnel](https://github.com/TrustTunnel/TrustTunnel)
- 資產精確檔名與 checksum：未證實。

#### Sudoku / Brook / Juicity / ShadowTLS / AmneziaWG
- Sudoku 官方倉庫：`SUDOKU-ASCII/sudoku`（Go，TCP，UDP over TCP）；README 只給 source build `go build -o sudoku cmd/sudoku-tunnel/main.go` 與 Docker，releases 命名未列；mihomo 需 > v1.19.21 才支援 — [repo](https://github.com/SUDOKU-ASCII/sudoku)
- Brook：官方 `bash <(curl https://bash.ooo/nami.sh)` 後 `nami install brook`；GitHub README 未列 `brook_linux_amd64` 資產名（未證實檔名）；GPL-3.0 — [txthinking/brook](https://github.com/txthinking/brook)
- Juicity：預建 binary 在 releases 頁（命名未證實）；原始碼 `make CGO_ENABLED=0 juicity-server`；Docker `ghcr.io/juicity/juicity:main` — [juicity](https://github.com/juicity/juicity)、[server README](https://github.com/juicity/juicity/blob/main/cmd/server/README.md)
- ShadowTLS：README 僅指向 Releases，資產命名未證實；docker-compose 可用；不支援 Windows；`MONOIO_FORCE_LEGACY_DRIVER=1` 可在 io_uring 失敗時改用 epoll — [shadow-tls README](https://github.com/ihciah/shadow-tls/blob/master/README.md)
- AmneziaWG tools：僅官方原始碼安裝：`cd src && make`，`make install`（root），提供 `awg`、`awg-quick`；無預建 deb 說明（核心模組 amneziawg-linux-kernel-module 本次未查，未證實）— [amneziawg-tools](https://github.com/amnezia-vpn/amneziawg-tools/blob/master/README.md)

### Inferences
- 腳本可用 `uname -m` 對應：Xray `x86_64->64`、`aarch64->arm64-v8a`；sing-box `amd64/arm64`；hysteria 交給 get.hy2.sh。Xray 的 `.dgst` 檔內含多種雜湊（格式我未實際下載驗證，腳本解析前應實測）。
- sing-box 若用 tarball 需自行決定 glibc/musl 變體；Debian 12/Ubuntu 22.04 glibc 皆 >= 2.35，可用 `-glibc` 或預設 pure-Go；最簡單是 APT。
- hysteria 官方腳本不驗 hash，若需完整性可自行比對 release 的 hashes.txt（檔案是否存在本次未證實）。

### Gaps
- Hysteria release 資產精確列表與 `hashes.txt` 是否存在（頁面載入不到）；mihomo、Juicity、ShadowTLS、Brook、Sudoku 的 release 檔名與 checksum 未取得。
- Xray-install 的 `--version` 旗標未在頁面看到。
- AmneziaWG 核心模組/apt PPA 安裝方式未查。

## Q2. 伺服器設定檔 schema、金鑰產生、版本差異、systemd

### Takeaway
Xray 近期文件已改 `target`（`dest` 為別名）、Reality client 用 `password`（對應 server privateKey 推導的 public key）、client outbound 有扁平 `address/port/id/encryption/flow`。sing-box 1.11 起 inbound `sniff`/`sniff_timeout`/`domain_strategy` 已棄用，改用 route rule action。

### Cited Findings

#### Xray-core
- Reality server 欄位：`target`(必填，`dest` 為舊名別名)、`serverNames`（不支援萬用字元）、`privateKey`（`xray x25519` 產生）、`shortIds`（空字串代表允許無 shortId）、`mldsa65Seed`(選用，`xray mldsa65`，target 憑證需 >3500 bytes，可用 `xray tls ping example.com` 檢查)；其他選用：`show`、`xver`、`minClientVer`、`maxClientVer`、`maxTimeDiff`、`limitFallbackUpload/Download`。client：`serverName`、`password`(公鑰，可用 `./xray x25519 -i "<私鑰>"` 推導)、`shortId`(偶數個 hex，最長 16)、`mldsa65Verify`、`fingerprint`、`spiderX`；以是否有 `target` 區分 server/client — [reality 文件](https://xtls.github.io/config/transports/reality.html)
- Reality 僅能搭配 RAW、XHTTP、gRPC 傳輸 — [transport](https://xtls.github.io/config/transport.html)
- 官方範例 VLESS-TCP-XTLS-Vision-REALITY server：port 443、`decryption: "none"`、client `flow: "xtls-rprx-vision"`、sniffing http/tls/quic 且 `routeOnly`、`freedom` outbound tag `direct`；用 `xray uuid` 產 id、`xray x25519` 產金鑰，註解建議 dest `1.1.1.1:443`（欄位值為空白佔位）— [Xray-examples](https://github.com/XTLS/Xray-examples/blob/main/VLESS-TCP-XTLS-Vision-REALITY/config_server.jsonc)（該文件舊版用 `dest`；欄位逐字內容我未取得）
- VLESS client outbound 新式扁平寫法：`settings: {address, port, id, encryption, flow}`；`encryption` 必填，`none` 關閉；`flow` 可為 `xtls-rprx-vision` 或 `xtls-rprx-vision-udp443` — [outbound vless](https://xtls.github.io/config/outbounds/vless.html)（舊 `vnext` 結構是否仍相容：未證實）
- VLESS Encryption：server `decryption` 格式 `mlkem768x25519plus.<native|xorpub|random>.<ticket 秒數如 600s 或 100-500s>.<padding 區塊…>.<auth>`，auth 為 `xray x25519` 的 PrivateKey 或 `xray mlkem768` 的 Seed；建議用 `xray vlessenc` 自動產生；範例 `mlkem768x25519plus.native.600s.100-111-1111.75-0-111.50-0-3333.<key>` — [inbound vless](https://xtls.github.io/config/inbounds/vless.html)
- client `encryption` 格式 `mlkem768x25519plus.<native|xorpub|random>.<0rtt|1rtt>.<padding…>.<auth>`，auth 為 `xray x25519` 的 Password 或 `xray mlkem768` 的 Client — [outbound vless](https://xtls.github.io/config/outbounds/vless.html)
- XTLS（flow）可用於 TCP+TLS/REALITY，或 VLESS Encryption（無傳輸限制）— [inbound vless](https://xtls.github.io/config/inbounds/vless.html)
- XHTTP：`xhttpSettings` 含 `host`、`path`(上下行須一致)、`mode`、`extra`（`headers`、`xPaddingBytes` 預設 100-1000、`scMaxEachPostBytes`、`xmux`、`downloadSettings` 等）。模式：`auto`（client 在 REALITY 下用 stream-one，TLS+H2 用 stream-up，否則 packet-up）、`packet-up`、`stream-up`、`stream-one`；TLS 或 REALITY 通常只需設 `path` — [XHTTP 討論 #4113](https://github.com/XTLS/Xray-core/discussions/4113)（該頁只讀到前 100000 字元；未取得官方 REALITY+XHTTP 完整 JSON 範例與所需最低版本）
- `xray vlessenc` 實際輸出格式（Authentication: X25519 / ML-KEM-768 兩組）：未取得官方頁面證實（討論 #5067 取不到）。

#### sing-box
- 版本：目前 stable 讀到 1.14.4。
- VLESS inbound 欄位：`type`、`tag`、`users[{name,uuid,flow}]`（flow 僅 `xtls-rprx-vision`）、`tls`、`multiplex`、`transport` — [vless inbound](https://sing-box.sagernet.org/configuration/inbound/vless/)
- TLS inbound Reality：`reality.enabled`、`reality.handshake{server,server_port,+Dial}`（必填）、`reality.private_key`（`sing-box generate reality-keypair`）、`reality.short_id`（0–8 hex 位數，頁面寫 "zero to eight digits"；注意 short_id 在新版是否也支援陣列：未證實）、`max_time_difference`；inbound TLS 內 `acme` 已棄用並將於 1.16.0 移除，改用 `certificate_provider`（1.14.0 新增）；`reality` 區塊在頁面被標為 deprecated 區塊之列（頁面摘要語意含糊，嚴謹性未證實，請在寫腳本前再讀原頁）— [shared/tls](https://sing-box.sagernet.org/configuration/shared/tls/)
- Hysteria2 inbound：`up_mbps`、`down_mbps`、`obfs{type: salamander|gecko, password}`、`users[{name,password}]`、`ignore_client_bandwidth`、`tls`(必填)、`masquerade`(1.11.0 新增；字串 `file://`/`http(s)://` 或物件 type file/proxy/string)、`bbr_profile`(1.14.0)、`realm`(1.14.0) — [hysteria2 inbound](https://sing-box.sagernet.org/configuration/inbound/hysteria2/)
- TUIC inbound：`users[{name,uuid,password}]`、`congestion_control`(cubic|new_reno|bbr，預設 cubic)、`auth_timeout` 3s、`zero_rtt_handshake`(建議 false)、`heartbeat` 10s、`tls` 必填 — [tuic inbound](https://sing-box.sagernet.org/configuration/inbound/tuic/)
- AnyTLS inbound（自 1.12.0）：`users[{name,password}]`、`padding_scheme`(陣列，預設 `["stop=8","0=30-30","1=100-400","2=400-500,c,500-1000,c,500-1000,c,500-1000,c,500-1000","3=9-9,500-1000","4=500-1000","5=500-1000","6=500-1000","7=500-1000"]`)、`tls` — [anytls inbound](https://sing-box.sagernet.org/configuration/inbound/anytls/)
- ShadowTLS inbound：`version`(預設 1，用 3)、`users[{name,password}]`(僅 v3)、`handshake{server,server_port}`、`handshake_for_server_name`、`strict_mode`、`wildcard_sni`(off|authed|all，1.12.0 新增) — [shadowtls inbound](https://sing-box.sagernet.org/configuration/inbound/shadowtls/)
- Shadowsocks inbound：`method`、`password`、`users`、`managed`、`multiplex`；2022 方法金鑰：`2022-blake3-aes-128-gcm` 16 bytes、`2022-blake3-aes-256-gcm` 32、`2022-blake3-chacha20-poly1305` 32；產生 `sing-box generate rand --base64 <長度>` — [shadowsocks inbound](https://sing-box.sagernet.org/configuration/inbound/shadowsocks/)
- Naive inbound：`type: naive`、`network`(tcp|udp)、`users[{username,password}]`(必填)、`quic_congestion_control`(bbr 預設|cubic|reno，1.13.0 新增)、`tls`；Naive outbound 自 1.13.0，僅 Apple/Android/Windows/特定 Linux build，需 `libcronet`；outbound 欄位 `server`、`server_port`、`username`、`password`、`quic`、`quic_congestion_control`、`tls`(僅支援 server_name/certificate/certificate_path/ech)— [naive inbound](https://sing-box.sagernet.org/configuration/inbound/naive/)、[naive outbound](https://sing-box.sagernet.org/configuration/outbound/naive/)（Naive inbound 在官方 build 是否可用無需 cronet：頁面未說明）
- 版本遷移：1.11.0 起 inbound `sniff`、`sniff_timeout`、`domain_strategy` 棄用 → route rule action `sniff`/`resolve`；`block` outbound → `"action":"reject"`；`dns` outbound → `sniff` + `hijack-dns`。1.12.0 起 Dial 欄位 `domain_strategy` 棄用 → `domain_resolver`/`route.default_domain_resolver`；DNS server 舊 `address` 字串改為 `type`+`server`。頁面未給移除版本 — [migration](https://sing-box.sagernet.org/migration/)
- sing-box client outbound JSON（reality/hy2/tuic/anytls/shadowtls）：本次未逐頁抓取，未證實；可依各 `configuration/outbound/<name>/` 官方頁取得。
- sing-box 官方 systemd 單元：deb 套件隨附（`sing-box.service`、設定 `/etc/sing-box/config.json`），本次未讀到原文，未證實。

#### Hysteria 2
- 最小 server（ACME）：
  ```yaml
  acme:
    domains: [your.domain.net]
    email: your@email.com
  auth:
    type: password
    password: Se7RAuFZ8Lzg
  masquerade:
    type: proxy
    proxy:
      url: https://news.ycombinator.com/
      rewriteHost: true
  ```
  自備憑證改為 `tls: {cert: ..., key: ...}`；預設 `listen: :443` — [Server docs](https://v2.hysteria.network/docs/getting-started/Server/)
- salamander：`obfs: {type: salamander, salamander: {password: cry_me_a_r1ver}}`；另有 `quic`、`bandwidth{up,down}`、`ignoreClientBandwidth`、`sniff`、`masquerade` type file|proxy|string、`listenHTTP`/`listenHTTPS`/`forceHTTPS` — [Full-Server-Config](https://v2.hysteria.network/docs/advanced/Full-Server-Config/)
- 端口跳躍（server 端）：
  ```
  iptables -t nat -A PREROUTING -i eth0 -p udp --dport 20000:50000 -j REDIRECT --to-ports 443
  ip6tables -t nat -A PREROUTING -i eth0 -p udp --dport 20000:50000 -j REDIRECT --to-ports 443
  ```
  nftables 版：table `inet hysteria_porthopping`，規則 `iifname $INGRESS_INTERFACE udp dport $PORT_RANGE counter redirect to :$HYSTERIA_SERVER_PORT`；client `transport.udp.hopInterval: 30s` 或 `minHopInterval/maxHopInterval` — [Port-Hopping](https://v2.hysteria.network/docs/advanced/Port-Hopping/)
- 金鑰：Hysteria2 為密碼認證，無金鑰對；憑證 pin 用 `pinSHA256`。

#### Mieru
- server JSON 最小：`{"portBindings":[{"portRange":"<START>-<END>","protocol":"TCP"}],"users":[{"name":"<USERNAME>","password":"<PASSWORD>"}],"loggingLevel":"INFO"}`；portBindings 也可用 `port`；選用 `mtu`(預設 1400，最小 1280)、`dns.dualStack` — [server-install.md](https://github.com/enfein/mieru/blob/main/docs/server-install.md)
- 指令：`mita status`（IDLE/RUNNING）、`mita apply config <FILE>`（合併）、`mita replace config <FILE>`、`mita describe config`、`mita start`、`mita stop`、`mita reload`（僅 users/loggingLevel）；systemd 服務名 `mita` — 同上
- client 設定：`profiles[{profileName,user{name,password},servers[{ipAddress,domainName,portBindings[{protocol,port|portRange}]}],mtu,multiplexing{level: MULTIPLEXING_OFF|LOW|MIDDLE|HIGH},handshakeMode: HANDSHAKE_STANDARD|HANDSHAKE_NO_WAIT}]`、`activeProfile`、`rpcPort`、`socks5Port`、`httpProxyPort`、`loggingLevel` — [client-install.md](https://github.com/enfein/mieru/blob/main/docs/client-install.md)

#### NaiveProxy（Caddy）
- Caddyfile：
  ```
  {
    order forward_proxy before file_server
  }
  :443, example.com {
    tls me@example.com
    forward_proxy {
      basic_auth user pass
      hide_ip
      hide_via
      probe_resistance
    }
    file_server { root /var/www/html }
  }
  ```
  `:443` 必須寫在最前；`probe_resistance` 需搭配 `basic_auth` — [naiveproxy README](https://github.com/klzgrad/naiveproxy/blob/master/README.md)
- client `config.json`：`{"listen":"socks://127.0.0.1:1080","proxy":"https://user:pass@example.com"}`，可改 `quic://` — 同上
- 警告：caddyserver/forwardproxy README 註明模組為實驗性，不建議在受監控/審查地區使用（此為上游 caddy 版 README，非 naive fork）— [caddyserver/forwardproxy README](https://github.com/klzgrad/forwardproxy/blob/naive/README.md)（頁面實際內容與上游描述相符，來源歸屬需留意）

#### ShadowTLS
- server：`shadow-tls --threads 1 server --listen 0.0.0.0:4430 --server 127.0.0.1:8888 --tls captive.apple.com --password 1`；`--v3` 為全域旗標，需在 client/server 兩端都開；client：`shadow-tls client --listen <LISTEN> --server <SERVER_ADDR> --sni <names> --password <PASSWORD>`（頁面推導式範例，非原文）；`--strict`、wildcard-sni 頁面未提 — [How-to-Run](https://github.com/ihciah/shadow-tls/wiki/How-to-Run)
- systemd 單元範例：官方頁面未提供，未證實。

#### AmneziaWG
- 參數（AWG 2.0 文件）：`Jc`(uint16，0 停用)、`Jmin/Jmax`、`S1–S4`(Init=148+S1、Response=92+S2、Cookie=64+S3、Data=payload+S4；啟用 Header Protection 時需 >=12)、`H1–H4`(uint32 範圍 `a-b`，彼此不可重疊；`1-4` 等於停用)、`I1–I5`(CPS 標籤 `<b hex>`、`<t>`、`<r N>`、`<rc N>`、`<rd N>`)；AWG 1.5/2.0/3.1 版本差異；3.1 加 Header Protection 與 `HeaderProtectionKey` — [docs.amnezia.org](https://docs.amnezia.org/documentation/amnezia-wg)
- 範例 `[Interface]` 區塊含 `Jc = 4, Jmin = 40, Jmax = 70, S1..S4, H1..H4 範圍`（文件稱為示意、非實測值）— 同上
- 工具 `awg`、`awg-quick` — [amneziawg-tools](https://github.com/amnezia-vpn/amneziawg-tools/blob/master/README.md)
- 與 1.0 版（H1-H4 單值、僅 Jc/Jmin/Jmax/S1/S2/H1-H4）的相容性：本次文件未說明，未證實。

#### Juicity
- server `config.json`（Mini）：`{"listen":":23182","users":{"<uuid>":"<password>"},"certificate":"/path/fullchain.cer","private_key":"/path/private.key","congestion_control":"bbr","disable_outbound_udp443":true,"log_level":"info"}`；Full 另有 `fwmark`、`send_through`、`dialer_link`；執行 `./juicity-server run -c config.json` — [server README](https://github.com/juicity/juicity/blob/main/cmd/server/README.md)

#### Brook
- `brook server -l :9999 -p hello`；`brook wsserver`、`wssserver` 有 `--address`、`--insecure`、`--withoutBrookProtocol`、`--ca`、`--name` 等 link 側旗標；詳細請 `--help` — [brook](https://github.com/txthinking/brook)、[brook link 文章](https://www.txthinking.com/talks/articles/brook-link-en.article)

#### TrustTunnel
- 設定檔 `vpn.toml`（主設定）、`hosts.toml`（TLS host）、`rules.toml`、credentials 檔（檔名頁面未明示）；`./setup_wizard`（互動式，建議 sudo）；systemd：複製安裝目錄內 `trusttunnel.service.template` 至 `/etc/systemd/system/trusttunnel.service`，`systemctl enable --now trusttunnel` — [TrustTunnel](https://github.com/TrustTunnel/TrustTunnel)
- vpn.toml/hosts.toml 的欄位 schema：本次未取得原文（僅見 OBS 打包副本，非官方），未證實。

#### Sudoku
- server 欄位（README 提及）：`key`(server 放 Master Public Key)、`aead`(AES-128-GCM 或 ChaCha20-Poly1305)、`suspicious_action: "fallback"`、`fallback_address`、`enable_pure_downlink`；完整 schema 在 repo `configs/README.md`、`configs/server.config.json`（未讀）；金鑰 `./sudoku -keygen`（產生 Master Private/Public Key 與 Available Private Key；client 用 Available Private Key）— [SUDOKU-ASCII/sudoku](https://github.com/SUDOKU-ASCII/sudoku)

### Inferences
- 腳本寫 Xray 設定時應採 `target` 與 Reality client `password`；但舊版（< 約 25.x，確切版本未證實）可能只認 `dest`/`publicKey`，腳本應固定安裝版本並寫對應欄位，或兩者都測。
- sing-box 1.11+ 的 inbound 設定不應再寫 `sniff: true`，改在 `route.rules` 加 `{"action":"sniff"}`；腳本如要相容 1.10 以下需分支（但 APT 通常裝最新）。
- Hysteria2 的 HTTP/3 masquerade 與 Reality 都需對外可連 SNI 網站；憑證自簽時 client 用 `pinSHA256`。

### Gaps
- sing-box 1.14 下 Reality inbound 的精確 JSON（shared/tls 頁摘要含糊）、client outbound JSON 全部未逐頁取得；sing-box deb 的 systemd 單元原文；TrustTunnel `vpn.toml` schema；Sudoku 完整 server JSON；Xray `vlessenc` 輸出格式與 Xray 官方 systemd 範例原文；Xray `fallbacks`/REALITY+XHTTP 完整範例。

## Q3. 官方 share URI 規範與 client 欄位

### Takeaway
VLESS 分享連結規範在 Xray-core discussion #716（標示為提案，可能變動），已含 `pbk`、`sid`、`pqv`、`spx`、`encryption=mlkem768x25519plus…`、`type=xhttp`、`extra`、`fm` 等。Hysteria2 URI、Juicity、Mieru(`mierus://`/`mieru://`)、TrustTunnel(`tt://?`) 有官方連結格式；TUIC、SS-2022、Naive 等本次未證實有官方規範。

### Cited Findings
- VLESS 連結：`vless://$(uuid)@remote-host:remote-port?<params>#$(descriptive-text)`；參數大小寫敏感、不得重複、值需 `encodeURIComponent`。`encryption`（`none` 或 `mlkem768x25519…`，預設 none，不可空）、`flow`、`type`（tcp/kcp/ws/http/grpc/httpupgrade/xhttp）、`security`（none/tls/reality）、`path`、`host`、`mode`、`extra`（XHTTP）、`fm`（Finalmask JSON）、`fp`（預設 chrome，REALITY 必填）、`sni`、`alpn`、`ech`、`pcs`/`vcn`、`pbk`（REALITY 必填）、`sid`、`pqv`（ML-DSA-65 公鑰）、`spx`；規範自稱為提案可能變動 — [Xray-core discussion #716](https://github.com/XTLS/Xray-core/discussions/716)
- Hysteria2 URI：`hysteria2://[auth@]hostname[:port]/?[key=value]…[#name]`，scheme 也可用 `hy2`；port 預設 443，可用端口跳躍多端口格式；參數 `obfs`(salamander|gecko)、`obfs-password`、`sni`、`insecure`(1/0)、`pinSHA256`、`ech`；userpass 驗證為 `username:password`；不應含 client mode/頻寬 — [URI-Scheme](https://v2.hysteria.network/docs/developers/URI-Scheme/)
- mihomo VLESS 欄位：`type: vless`、`flow: xtls-rprx-vision`、`client-fingerprint: chrome`、`encryption: ""`、`reality-opts: {public-key, short-id}`；`network` 支援 `xhttp`；ML-KEM 的 `encryption` 格式 `mlkem768x25519plus.native/xorpub/random.1rtt/0rtt.(padding len).(padding gap).(X25519 Password).(ML-KEM-768 Client)`，產鑰 `mihomo generate vless-x25519`、`mihomo generate vless-mlkem768`；預設 padding `100-111-1111.75-0-111.50-0-3333` — [mihomo vless](https://wiki.metacubex.one/en/config/proxies/vless/)
- mihomo hysteria2 欄位：`ports: 443-8443`、`hop-interval: 30`、`up`、`down`、`obfs: salamander`、`obfs-password`、`sni`、`skip-cert-verify`、`fingerprint` — [mihomo hysteria2](https://wiki.metacubex.one/en/config/proxies/hysteria2/)
- mihomo 支援 sudoku：[wiki sudoku](https://wiki.metacubex.one/en/config/proxies/sudoku/)（僅見搜尋結果，內容未讀）
- Juicity 連結：最小 `juicity://uuid:password@example.com:port?congestion_control=bbr`，完整還有 `sni`、`allow_insecure`、`pinned_certchain_sha256` — [juicity](https://github.com/juicity/juicity)
- Mieru：`mierus://username:password@server_address?profile=&mtu=&multiplexing=&handshake-mode=&traffic-pattern=&port=&protocol=`（port/protocol 可重複且次數需相同）；`mieru://` 為含完整 client 設定的 base64 標準連結 — [client-install.md](https://github.com/enfein/mieru/blob/main/docs/client-install.md)
- TrustTunnel：`./trusttunnel_endpoint vpn.toml hosts.toml -c <client_name> -a <address>`，預設 `--format deeplink`（`tt://?` URI），`--format toml` 給 CLI client — [TrustTunnel](https://github.com/TrustTunnel/TrustTunnel)
- Naive client：`{"listen":"socks://127.0.0.1:1080","proxy":"https://user:pass@host"}` — [naiveproxy](https://github.com/klzgrad/naiveproxy/blob/master/README.md)
- Brook：`brook link -s <ip:port> -p <pw> --name X`（ws/wss/socks5 變體）產生 `brook://` 連結，格式本身另見官方 link 協議文件，未取得 — [brook link](https://www.txthinking.com/talks/articles/brook-link-en.article)

### Inferences
- VLESS Reality 分享連結範本：`vless://UUID@host:443?encryption=none&flow=xtls-rprx-vision&security=reality&sni=SNI&fp=chrome&pbk=PUBLIC&sid=SHORTID&type=tcp#name`，由 #716 參數表組合而成（非文件原文範例；文件範例是舊版 xtls splice）。注意 `pbk` 對應 Xray client `password`、mihomo `public-key`。
- 分享連結要輸出 sing-box 用，建議腳本同時輸出 sing-box client JSON 片段。

### Gaps
- TUIC、SS-2022（SIP002 URI 為 shadowsocks 社群規範，非本次查證範圍）、AnyTLS、ShadowTLS、Naive 的官方 URI 規範未查；AmneziaWG 無分享 URI（以 `.conf`）；Sudoku 短連結 README 未涵蓋；`brook://` 格式未取得。
