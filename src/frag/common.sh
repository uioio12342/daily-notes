#!/usr/bin/env bash
# ==========================================================
#  @@TITLE@@
#  由 daily-notes 一鍵部署產生器產生。只使用官方來源安裝。
#  系統：Debian 12 / Ubuntu 22.04+（root）　架構：amd64 / arm64
#  要解除安裝：執行 /root/@@DIR@@-clients/uninstall.sh
# ==========================================================
set -euo pipefail

R=$'\e[0m'; BD=$'\e[1m'; PK=$'\e[38;5;213m'; CY=$'\e[38;5;51m'; OR=$'\e[38;5;215m'; RD=$'\e[38;5;203m'
h1()   { printf '\n%s%s━━━━ %s ━━━━%s\n' "$BD" "$PK" "$*" "$R"; }
info() { printf '%s[*]%s %s\n' "$CY" "$R" "$*"; }
warn() { printf '%s[!]%s %s\n' "$OR" "$R" "$*"; }
die()  { printf '%s[x] %s%s\n' "$RD" "$*" "$R" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "請用 root 執行（sudo -i 之後再貼上）"
[ -r /etc/os-release ] || die "無法判斷作業系統"
. /etc/os-release
case "${ID:-}" in debian|ubuntu) ;; *) die "只支援 Debian 12 / Ubuntu 22.04+（目前：${ID:-?}）" ;; esac
command -v systemctl >/dev/null 2>&1 || die "需要 systemd"
case "$(uname -m)" in
  x86_64|amd64)  ARCH=amd64; ARCH_RE='(x86_64|amd64)' ;;
  aarch64|arm64) ARCH=arm64; ARCH_RE='(aarch64|arm64)' ;;
  *) die "不支援的 CPU 架構：$(uname -m)" ;;
esac
export DEBIAN_FRONTEND=noninteractive

apt_deps() {
  info "安裝基本依賴（curl jq openssl qrencode ...）"
  apt-get update -y >/dev/null
  apt-get install -y --no-install-recommends curl ca-certificates unzip jq openssl qrencode iproute2 python3 tar gzip >/dev/null
}
get_ip() { # 優先用本機資訊（不對外連線）；只有拿到私網位址（NAT 雲主機）才退而詢問外部服務
  local l; l=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}')
  case "$l" in
    ""|10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[0-1].*|100.6[4-9].*|100.[7-9][0-9].*|100.1[01][0-9].*|100.12[0-7].*)
      curl -4fsS -m 8 https://api.ipify.org 2>/dev/null || curl -4fsS -m 8 https://ifconfig.me 2>/dev/null || echo "$l" ;;
    *) echo "$l" ;;
  esac
}
uuid()     { cat /proc/sys/kernel/random/uuid; }
rand_hex() { openssl rand -hex "$1"; }
rand_b64() { openssl rand -base64 "$1"; }
rand_port(){ shuf -i 20000-60000 -n 1; }

port_in_use() { ss -H -ltnu "( sport = :$1 )" 2>/dev/null | grep -q .; }
check_port() { # $1 port
  if port_in_use "$1"; then die "端口 $1 已被占用（ss -ltnup | grep :$1 查看），請換一個端口"; fi
}

open_fw() { # $1=tcp|udp|both  $2=port 或範圍 a:b
  local pr=$1 pt=$2 p
  for p in tcp udp; do
    [ "$pr" = both ] || [ "$pr" = "$p" ] || continue
    if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
      ufw allow "$pt/$p" >/dev/null 2>&1 || true
    elif command -v iptables >/dev/null 2>&1; then
      iptables -C INPUT -p "$p" --dport "$pt" -j ACCEPT 2>/dev/null || iptables -I INPUT -p "$p" --dport "$pt" -j ACCEPT 2>/dev/null || true
      command -v netfilter-persistent >/dev/null 2>&1 && netfilter-persistent save >/dev/null 2>&1 || true
    fi
  done
  info "本機防火牆已放行 $pr/$pt"
  warn "別忘了：雲服務商（AWS/GCP/Azure/Vultr/騰訊/阿里等）的「安全組／防火牆」也要放行 $pr/$pt"
}

check_reality_target() { # $1 = 目標網站網域
  local v
  v=$(curl -sS -o /dev/null -m 10 --tlsv1.3 --http2 -w '%{http_version}' "https://$1" 2>/dev/null || true)
  if [ "$v" != "2" ]; then
    warn "目標網站 $1 不支援 TLS1.3 + HTTP/2（或連不上），Reality 偽裝效果會變差，建議換一個大型、未被封鎖、非 Cloudflare 的網站"
  else
    info "Reality 目標 $1 通過 TLS1.3 + HTTP/2 檢查"
  fi
}

# ---------- 官方安裝：Xray（XTLS/Xray-install，內含官方 sha256 校驗） ----------
install_xray() {
  if command -v xray >/dev/null 2>&1; then info "已安裝 xray：$(xray version | head -1)"; return; fi
  info "用官方安裝腳本 XTLS/Xray-install 安裝 Xray"
  bash -c "$(curl -fsSL https://github.com/XTLS/Xray-install/raw/main/install-release.sh)" @ install
  command -v xray >/dev/null 2>&1 || die "Xray 安裝失敗"
}
xray_keys() { # 產生 Reality x25519 金鑰（相容新舊輸出格式）
  local o; o=$(xray x25519)
  PRIV=$(printf '%s\n' "$o" | awk -F': *' '/[Pp]rivate/{print $2; exit}')
  PBK=$(printf '%s\n' "$o" | awk -F': *' '/[Pp]ublic|Password/{print $2; exit}')
  [ -n "$PRIV" ] && [ -n "$PBK" ] || die "無法解析 xray x25519 輸出：$o"
}
xray_apply() { # stdin = config.json
  mkdir -p /usr/local/etc/xray
  cat > /usr/local/etc/xray/config.json
  chmod 644 /usr/local/etc/xray/config.json
  xray run -test -config /usr/local/etc/xray/config.json >/dev/null || die "Xray 設定檢查失敗"
  systemctl enable xray >/dev/null 2>&1 || true
  systemctl restart xray; sleep 1
  systemctl is-active --quiet xray || { journalctl -u xray -n 25 --no-pager || true; die "xray 啟動失敗"; }
  info "xray 已啟動"
}

# ---------- 官方安裝：sing-box（官方 APT 倉庫 deb.sagernet.org，有 GPG 簽章） ----------
install_singbox() {
  if command -v sing-box >/dev/null 2>&1; then info "已安裝 sing-box：$(sing-box version | head -1)"; return; fi
  info "用官方 APT 倉庫安裝 sing-box"
  mkdir -p /etc/apt/keyrings
  curl -fsSL https://sing-box.app/gpg.key -o /etc/apt/keyrings/sagernet.asc
  chmod a+r /etc/apt/keyrings/sagernet.asc
  cat > /etc/apt/sources.list.d/sagernet.sources <<APT
Types: deb
URIs: https://deb.sagernet.org/
Suites: *
Components: *
Enabled: yes
Signed-By: /etc/apt/keyrings/sagernet.asc
APT
  apt-get update -y >/dev/null
  apt-get install -y sing-box >/dev/null
  command -v sing-box >/dev/null 2>&1 || die "sing-box 安裝失敗"
}
sb_apply() { # stdin = config.json
  mkdir -p /etc/sing-box
  cat > /etc/sing-box/config.json
  chmod 644 /etc/sing-box/config.json
  sing-box check -c /etc/sing-box/config.json || die "sing-box 設定檢查失敗（版本差異？sing-box version 查看）"
  systemctl enable sing-box >/dev/null 2>&1 || true
  systemctl restart sing-box; sleep 1
  systemctl is-active --quiet sing-box || { journalctl -u sing-box -n 25 --no-pager || true; die "sing-box 啟動失敗"; }
  info "sing-box 已啟動"
}

# ---------- 網域憑證（certbot standalone，需 80 端口與網域 A 記錄指向本機） ----------
get_cert() { # $1=網域 $2=憑證輸出資料夾 $3=續期後要重啟的 systemd 服務
  local d=$1 dest=$2 svc=$3 ip4 me
  me=$(get_ip)
  ip4=$(getent ahostsv4 "$d" 2>/dev/null | awk 'NR==1{print $1}')
  if [ "$ip4" != "$me" ]; then
    warn "網域 $d 目前解析到「${ip4:-無}」，本機 IP 是 $me；請先把 A 記錄指到本機（Cloudflare 請關閉小橘雲）"
  fi
  port_in_use 80 && die "80 端口被占用，certbot 無法驗證；請先停掉占用 80 的程式"
  open_fw tcp 80
  apt-get install -y --no-install-recommends certbot >/dev/null
  certbot certonly --standalone -d "$d" --agree-tos --register-unsafely-without-email --non-interactive -q \
    || die "憑證申請失敗：請確認網域已解析到本機且 80 端口對外開放"
  mkdir -p "$dest" /etc/letsencrypt/renewal-hooks/deploy
  cat > "/etc/letsencrypt/renewal-hooks/deploy/dn-$d.sh" <<HOOK
#!/bin/sh
cp /etc/letsencrypt/live/$d/fullchain.pem $dest/cert.pem
cp /etc/letsencrypt/live/$d/privkey.pem $dest/key.pem
chmod 644 $dest/cert.pem $dest/key.pem
systemctl restart $svc 2>/dev/null || true
HOOK
  chmod +x "/etc/letsencrypt/renewal-hooks/deploy/dn-$d.sh"
  "/etc/letsencrypt/renewal-hooks/deploy/dn-$d.sh" >/dev/null 2>&1 || true
  [ -s "$dest/cert.pem" ] || { cp "/etc/letsencrypt/live/$d/fullchain.pem" "$dest/cert.pem"; cp "/etc/letsencrypt/live/$d/privkey.pem" "$dest/key.pem"; chmod 644 "$dest/cert.pem" "$dest/key.pem"; }
  info "憑證已取得：$dest/cert.pem"
}

# ---------- 從官方 GitHub release 下載二進位（用 API 找對應架構資產） ----------
gh_asset_url() { # $1=owner/repo  $2=jq 正則（對資產檔名）
  curl -fsSL "https://api.github.com/repos/$1/releases/latest" \
    | jq -r --arg p "$2" '[.assets[] | select(.name|test($p;"i")) | .browser_download_url][0] // empty'
}
gh_install_bin() { # $1=repo $2=正則 $3=要裝的二進位檔名
  local url tmp f; url=$(gh_asset_url "$1" "$2"); [ -n "$url" ] || die "在 $1 的最新 release 找不到符合 $2 的資產"
  info "下載官方 release：$url"
  tmp=$(mktemp -d); f="$tmp/$(basename "$url")"
  curl -fsSL "$url" -o "$f"
  # 完整性檢查：GitHub 會替每個 release 資產算 SHA-256（digest 欄位）；下載後比對，防止傳輸被竄改
  local want got; want=$(curl -fsSL "https://api.github.com/repos/$1/releases/latest" \
    | jq -r --arg n "$(basename "$url")" '[.assets[] | select(.name==$n) | .digest][0] // empty' 2>/dev/null | sed 's/^sha256://')
  if [ -n "$want" ]; then
    got=$(sha256sum "$f" | cut -d' ' -f1)
    [ "$want" = "$got" ] || die "SHA-256 不符！預期 $want 實際 $got（檔案可能被竄改，已中止）"
    info "SHA-256 校驗通過：$got"
  else
    warn "GitHub 沒有提供此檔案的校驗值，無法自動驗證完整性；請自行到官方 release 頁核對"
  fi
  case "$f" in
    *.tar.gz|*.tgz) tar -xzf "$f" -C "$tmp" ;;
    *.zip) unzip -q -o "$f" -d "$tmp" ;;
    *.gz) gzip -dc "$f" > "$tmp/$3" ;;
    *) cp "$f" "$tmp/$3" ;;
  esac
  local bin; bin=$(find "$tmp" -type f -name "$3*" ! -name '*.zip' ! -name '*.tar.gz' ! -name '*.gz' | head -1)
  [ -n "$bin" ] || bin=$(find "$tmp" -type f -perm -u+x | head -1)
  [ -n "$bin" ] || die "解壓後找不到 $3"
  install -m 755 "$bin" "/usr/local/bin/$3"
  rm -rf "$tmp"
}
mk_service() { # $1=名稱 $2=ExecStart $3=說明
  cat > "/etc/systemd/system/$1.service" <<UNIT
[Unit]
Description=$3
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=$2
Restart=on-failure
RestartSec=3
LimitNOFILE=1048576

[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload
  systemctl enable "$1" >/dev/null 2>&1 || true
  systemctl restart "$1"; sleep 1
  systemctl is-active --quiet "$1" || { journalctl -u "$1" -n 25 --no-pager || true; die "$1 啟動失敗"; }
  info "$1 已啟動"
}

# ---------- 客戶端輸出 ----------
sect() { # $1=標題 $2=檔名 $3=qr(可選)
  h1 "$1"
  [ -f "$CD/$2" ] && cat "$CD/$2"
  if [ "${3:-}" = qr ] && [ -s "$CD/$2" ]; then
    echo; tr -d '\n' < "$CD/$2" | qrencode -t ANSIUTF8 || true
    tr -d '\n' < "$CD/$2" | qrencode -o "$CD/${2%.*}.png" -s 6 2>/dev/null || true
  fi
}
serve_sub() { # 臨時訂閱網址（純 HTTP、隨機路徑、10 分鐘後關閉）
  local ans="${SUB:-}" p t d
  if [ -z "$ans" ] && [ -t 0 ]; then read -r -t 20 -p "要開 10 分鐘臨時訂閱網址（Clash 系客戶端「從 URL 匯入」）嗎？[y/N] " ans || ans=n; fi
  case "${ans:-n}" in y|Y|1) ;; *) return 0 ;; esac
  t=$(rand_hex 12); p=$(rand_port); d=$(mktemp -d)
  mkdir -p "$d/$t"; : > "$d/index.html"; cp "$CD/mihomo.yaml" "$d/$t/mihomo.yaml"
  open_fw tcp "$p" >/dev/null
  ( cd "$d" && timeout 600 python3 -m http.server "$p" --bind 0.0.0.0 >/dev/null 2>&1; rm -rf "$d"; ) &
  h1 "臨時訂閱網址（10 分鐘後自動關閉，純 HTTP，請盡快匯入）"
  printf '%shttp://%s:%s/%s/mihomo.yaml%s\n' "$CY" "$HOST" "$p" "$t" "$R"
  warn "此網址是明文 HTTP 且含你的連線憑證：在中國大陸網路下開啟＝憑證可能被看到。建議只在境外網路匯入，或改用 QR／複製連結"
  wait || true
}
