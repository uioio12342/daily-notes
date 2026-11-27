/* 一鍵部署腳本與客戶端設定產生器（瀏覽器與 Node 共用）
 * 資料來源：protos.js（由 tools/build.js 從 src/ 編出）
 */
(function (root) {
  const D = () => root.DN_DATA;
  const KNOWN = ['PORT', 'DOMAIN', 'SNI', 'HOST', 'NAME', 'HOP', 'HOPC'];
  const safe = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9._\-:]/g, '');

  function defaults(id) {
    const m = D().protos[id].meta;
    return { port: m.port, domain: '', sni: m.sni || '', host: '', hop: '20000-30000', name: 'daily-' + m.dir };
  }
  function normalize(id, p) {
    const d = defaults(id), o = Object.assign({}, d, p || {});
    o.port = parseInt(o.port, 10);
    o.domain = safe(o.domain); o.sni = safe(o.sni); o.host = safe(o.host); o.name = safe(o.name) || d.name;
    o.hop = /^\d{1,5}-\d{1,5}$/.test(o.hop) ? o.hop : d.hop;
    return o;
  }
  function validate(id, p) {
    const m = D().protos[id].meta, w = [];
    if (!(p.port >= 1 && p.port <= 65535)) w.push({ lv: 'err', t: '端口必須是 1–65535 的整數' });
    else {
      if (p.port === 80 || p.port === 443) w.push({ lv: 'warn', t: '端口 ' + p.port + ' 容易與網站/憑證驗證（80、443）衝突；若 VPS 上已有網站請換端口' });
      if (p.port < 1024 && p.port !== 443 && p.port !== 80) w.push({ lv: 'warn', t: '低於 1024 的端口需 root，且不少 ISP 對常見低端口更敏感' });
    }
    if (m.udp) w.push({ lv: 'info', t: 'UDP 協議：雲服務商「安全組／防火牆」也要放行 UDP ' + p.port + (m.hop ? '，以及跳躍範圍 ' + p.hop : '') });
    if (m.domain && !p.domain) w.push({ lv: 'err', t: '此協議需要網域：請先把網域 A 記錄解析到 VPS（Cloudflare 請關閉小橘雲），再填入網域' });
    if (m.domain && p.domain && !/^[A-Za-z0-9]([A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/.test(p.domain)) w.push({ lv: 'err', t: '網域格式不正確' });
    if (m.sni !== undefined && m.sni && !m.domain) {
      if (!p.sni) w.push({ lv: 'err', t: '請填目標網站（Reality 目標／偽裝 SNI）' });
      else {
        w.push({ lv: 'info', t: '目標網站建議：支援 TLS1.3 + HTTP/2、大型且在中國可直連、不是 Cloudflare 前置、最好與 VPS 同機房/ASN；腳本會自動做 TLS1.3+H2 檢查' });
        if (/(google|youtube|facebook|twitter|telegram|cloudflare)\./i.test(p.sni)) w.push({ lv: 'warn', t: '該網站在中國被封或屬 Cloudflare，不適合當偽裝目標' });
      }
    }
    if (m.hostIsDomain && p.port && ![443, 2053, 2083, 2087, 2096, 8443].includes(p.port)) w.push({ lv: 'warn', t: 'Cloudflare 只代理 443/2053/2083/2087/2096/8443' });
    if (m.conf === 'unverified') w.push({ lv: 'warn', t: '此腳本的設定欄位未能對照官方文件完全驗證，請先在測試機試跑' });
    if (m.conf === 'manual') w.push({ lv: 'warn', t: '半自動：需要在伺服器上互動完成官方設定精靈' });
    return w;
  }

  function preamble(id, p) {
    const m = D().protos[id].meta;
    const hopc = p.hop.replace('-', ':');
    return [
      'PORT=' + p.port,
      "DOMAIN='" + p.domain + "'",
      "SNI='" + p.sni + "'",
      "NAME='" + p.name + "'",
      'HOP=' + p.hop,
      'HOPC=' + hopc,
      m.domain ? '[ -n "$DOMAIN" ] || die "此協議需要網域：DOMAIN=你的網域 bash 本腳本"' : ':',
      p.host ? "HOST='" + p.host + "'" : 'HOST=$(get_ip)',
      '[ -n "$HOST" ] || die "無法取得本機公網 IP"'
    ].join('\n');
  }

  function usedVars(id) {
    const c = D().protos[id].clients, set = [];
    Object.values(c).forEach(t => (t.match(/\{\{(\w+)\}\}/g) || []).forEach(x => {
      const v = x.slice(2, -2); if (!set.includes(v) && !KNOWN.includes(v)) set.push(v);
    }));
    return set;
  }
  const isUnsupported = t => /^不支援/m.test(t);

  // mode: 'bash'（{{X}} → ${X}）或 'web'（已知值直接填入；未知 → 使用者貼的值或 <X>）
  function fill(tpl, mode, p, given) {
    return tpl.replace(/\{\{(\w+)\}\}/g, (_, v) => {
      if (mode === 'bash') return '${' + v + '}';
      const known = { PORT: p.port, DOMAIN: p.domain || '<網域>', SNI: p.sni || '<SNI>', NAME: p.name, HOP: p.hop, HOPC: p.hop.replace('-', ':'), HOST: p.host || '<伺服器IP>' };
      if (v in known) return String(known[v]);
      return (given && given[v]) ? given[v] : '<' + v + '>';
    });
  }
  const indent = (t, n) => t.split('\n').map(l => ' '.repeat(n) + l).join('\n');

  const MIHOMO_HEAD = `# 由 daily-notes 產生的 mihomo 設定（FlClash / Clash Party / Clash Verge Rev 可直接匯入）
mixed-port: 7890
allow-lan: false
mode: rule
log-level: warning
ipv6: false
unified-delay: true
geodata-mode: true
geox-url:
  geoip: https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geoip.dat
  geosite: https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geosite.dat
  mmdb: https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/country.mmdb
# DNS 防洩漏：fake-ip；國內網域走國內 DoH，其餘網域由遠端解析（不在本機發出明文查詢）
dns:
  enable: true
  ipv6: false
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    - "*.lan"
    - "+.local"
    - localhost.ptlogin2.qq.com
  default-nameserver:
    - 223.5.5.5
    - 119.29.29.29
  nameserver:
    - https://1.1.1.1/dns-query
    - https://dns.google/dns-query
  proxy-server-nameserver:
    - https://223.5.5.5/dns-query
    - https://doh.pub/dns-query
  nameserver-policy:
    "geosite:cn,private":
      - https://223.5.5.5/dns-query
      - https://doh.pub/dns-query
sniffer:
  enable: true
  sniff:
    HTTP:
      ports: [80, 8080-8880]
    TLS:
      ports: [443, 8443]
    QUIC:
      ports: [443, 8443]
`;
  const MIHOMO_TAIL = `proxy-groups:
  - name: PROXY
    type: select
    proxies:
      - __NAME__
      - DIRECT
rules:
  - GEOSITE,private,DIRECT
  - GEOIP,private,DIRECT,no-resolve
  - GEOSITE,cn,DIRECT
  - GEOIP,CN,DIRECT,no-resolve
  - MATCH,PROXY
`;
  function mihomoFull(proxy, name) {
    return MIHOMO_HEAD + 'proxies:\n' + indent(proxy, 2) + '\n' + MIHOMO_TAIL.replace('__NAME__', name);
  }
  const SB_WRAP = `{
  "log": {"level": "warn"},
  "dns": {
    "servers": [
      {"type": "https", "tag": "remote", "server": "1.1.1.1", "detour": "proxy"},
      {"type": "https", "tag": "cn", "server": "223.5.5.5"}
    ],
    "rules": [{"rule_set": ["geosite-cn"], "server": "cn"}],
    "final": "remote",
    "strategy": "ipv4_only"
  },
  "inbounds": [{"type": "mixed", "tag": "mixed-in", "listen": "127.0.0.1", "listen_port": 2080}],
  "outbounds": [
    __OUT__,
    {"type": "direct", "tag": "direct"}
  ],
  "route": {
    "rules": [
      {"action": "sniff"},
      {"protocol": "dns", "action": "hijack-dns"},
      {"ip_is_private": true, "outbound": "direct"},
      {"rule_set": ["geosite-cn", "geoip-cn"], "outbound": "direct"}
    ],
    "rule_set": [
      {"type": "remote", "tag": "geosite-cn", "format": "binary", "url": "https://raw.githubusercontent.com/SagerNet/sing-geosite/rule-set/geosite-cn.srs", "download_detour": "proxy"},
      {"type": "remote", "tag": "geoip-cn", "format": "binary", "url": "https://raw.githubusercontent.com/SagerNet/sing-geoip/rule-set/geoip-cn.srs", "download_detour": "proxy"}
    ],
    "final": "proxy",
    "auto_detect_interface": true,
    "default_domain_resolver": "cn"
  }
}
`;
  function singboxFull(outArray) {
    const inner = outArray.trim().replace(/^\[/, '').replace(/\]$/, '').trim();
    return SB_WRAP.replace('__OUT__', () => inner);
  }

  function clientFiles(id, p, mode, given) {
    const P = D().protos[id], c = P.clients, out = {};
    const f = t => fill(t, mode, p, given);
    out.v2rayng = f(c.v2rayng);
    out.nekobox = f(c.nekobox);
    out.mihomo = isUnsupported(c.mihomo) ? f(c.mihomo) : mihomoFull(f(c.mihomo), mode === 'bash' ? '${NAME}' : p.name);
    out.singbox = isUnsupported(c.singbox) ? f(c.singbox) : singboxFull(f(c.singbox));
    return out;
  }

  function uninstallScript(id, p) {
    const P = D().protos[id];
    const fwLines = P.fw.map(s => s.replace(/@@PORT@@/g, p.port)).map(s => {
      const [pr, pt] = s.split(/\s+/);
      return 'ufw delete allow ' + pt + '/' + pr + ' >/dev/null 2>&1 || iptables -D INPUT -p ' + pr + ' --dport ' + pt + ' -j ACCEPT 2>/dev/null || true';
    });
    return ['#!/usr/bin/env bash',
      '# 解除安裝：' + P.meta.name,
      'set -uo pipefail',
      '[ "$(id -u)" -eq 0 ] || { echo "請用 root 執行"; exit 1; }',
      'echo "即將解除安裝 ' + P.meta.name + '（按 Ctrl+C 取消，5 秒後繼續）"; sleep 5',
      P.uninstall,
      fwLines.join('\n'),
      'rm -rf /root/' + P.meta.dir + '-clients',
      'echo "已解除安裝。"', ''].join('\n');
  }

  function serverScript(id, params) {
    const P = D().protos[id], p = normalize(id, params);
    const head = D().common.replace('@@TITLE@@', () => P.meta.name + ' 一鍵部署').replace('@@DIR@@', () => P.meta.dir);
    const files = clientFiles(id, p, 'bash');
    const q = P.meta.qr || {};
    const hd = (name, body) => 'cat > "$CD/' + name + '" <<EOF_DN\n' + body.replace(/\s+$/, '') + '\nEOF_DN\n';
    const parts = [
      head, '', '# ---------- 參數（網頁面板填入） ----------', preamble(id, p), '',
      '# ---------- 安裝與設定 ----------', P.server, '',
      '# ---------- 產生客戶端內容 ----------',
      'CD=/root/' + P.meta.dir + '-clients; mkdir -p "$CD"; chmod 700 "$CD"',
      hd('v2rayng.txt', files.v2rayng), hd('nekobox.txt', files.nekobox),
      hd('mihomo.yaml', files.mihomo), hd('singbox.json', files.singbox),
      'cat > "$CD/uninstall.sh" <<\'EOF_UNINSTALL\'\n' + uninstallScript(id, p) + 'EOF_UNINSTALL\nchmod +x "$CD/uninstall.sh"',
      '',
      'h1 "部署完成：' + P.meta.name + '"',
      'echo "伺服器 IP：$HOST    端口：$PORT    客戶端檔案資料夾：$CD"',
      'sect "v2rayNG（Android）' + (q.v2rayng ? '：分享連結 + QR 碼' : '') + '" v2rayng.txt ' + (q.v2rayng ? 'qr' : ''),
      'sect "NekoBox（sing-box 核心）' + (q.nekobox ? '：分享連結 + QR 碼' : '') + '" nekobox.txt ' + (q.nekobox ? 'qr' : ''),
      'sect "FlClash / Clash Party / Clash Verge Rev（mihomo 核心）：mihomo.yaml" mihomo.yaml',
      'sect "sing-box 通用客戶端設定：singbox.json" singbox.json',
      'serve_sub || true',
      ...P.tips.map(t => 'warn ' + "'" + t.replace(/'/g, "'\\''") + "'"),
      'info "解除安裝：bash $CD/uninstall.sh"', ''];
    return parts.join('\n');
  }

  function render(id, params, given) {
    const p = normalize(id, params);
    return {
      params: p, warnings: validate(id, p), vars: usedVars(id),
      server: serverScript(id, p), uninstall: uninstallScript(id, p),
      files: clientFiles(id, p, 'web', given), tips: D().protos[id].tips
    };
  }
  function randomPort() { return 20000 + Math.floor(Math.random() * 40000); }

  const API = { render, serverScript, clientFiles, normalize, validate, defaults, usedVars, randomPort, isUnsupported, order: () => D().order, meta: id => D().protos[id].meta };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.DNGEN = API;
})(typeof window !== 'undefined' ? window : globalThis);
