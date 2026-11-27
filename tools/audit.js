// 安全審計：檢查「產生出來的部署腳本」有沒有寫死的 UUID／金鑰，以及下載來源是否都在白名單內。
// 目的：確保任何人（含作者）都無法透過腳本預埋共用憑證，把你的節點變成公共節點。
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = [path.join(root, 'src/frag/common.sh')].concat(fs.readdirSync(path.join(root, 'src/proto')).map(f => path.join(root, 'src/proto', f)));
const ALLOW = ['github.com', 'api.github.com', 'raw.githubusercontent.com', 'get.hy2.sh', 'sing-box.app', 'deb.sagernet.org',
  'wiki.metacubex.one', 'www.bing.com', 'ifconfig.me', 'api.ipify.org', 'www.apple.com', 'www.microsoft.com'];
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const LONGKEY = /\b[A-Za-z0-9+\/_-]{43}=?\b/;       // x25519 / base64 32 byte 金鑰長度
let bad = 0;
for (const f of src) {
  const t = fs.readFileSync(f, 'utf8');
  t.split('\n').forEach((line, i) => {
    if (/^\s*#/.test(line)) return;
    if (UUID.test(line) && !/\{\{|\$\(|\$\{|uuidgen|xray uuid|cat \/proc/.test(line)) { console.log('✗ 疑似寫死 UUID', path.basename(f) + ':' + (i + 1)); bad++; }
    if (LONGKEY.test(line) && !/(https?:\/\/|\$\{|\$\(|\{\{)/.test(line)) { console.log('✗ 疑似寫死金鑰', path.basename(f) + ':' + (i + 1)); bad++; }
    for (const m of line.matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) {
      if (!ALLOW.includes(m[1])) { console.log('✗ 白名單外的網址', m[1], path.basename(f) + ':' + (i + 1)); bad++; }
    }
  });
}

// ---- 第二層：節點不能變公共節點、腳本不能外洩你的身分 ----
const CRED = /(uuid|rand_hex|rand_b64|rand_pass|xray_keys|openssl rand|sing-box generate|awg genkey)/;
// 例外：TrustTunnel 的帳密由官方互動精靈讓你自己輸入（半自動、已標「暫不推薦」）
const CRED_EXEMPT = ['trusttunnel.txt'];
const FORBID = [
  [/"type"\s*:\s*"(socks|http|mixed)"/, '伺服器不得開沒有帳密的 socks/http/mixed 入站（會變公共代理）'],
  [/"auth"\s*:\s*"none"|auth:\s*none|"users"\s*:\s*\[\s*\]/i, '不得關閉驗證'],
  [/skip-cert-verify:\s*true|"insecure"\s*:\s*true|allow_insecure"?\s*[:=]\s*(true|1)|insecure:\s*true/i, '客戶端設定不得跳過憑證驗證'],
  [/allow-lan:\s*true/, 'allow-lan 不得開啟（會讓同網段的人使用你的代理）'],
  [/curl[^\n]*(\s-d\s|--data|\s-F\s|--form|\s-T\s|--upload|-X\s*POST)/, '腳本不得向外上傳任何資料'],
  [/\b(whoami|machine-id|hostname\s+-f|dmidecode|\/etc\/passwd)\b/, '腳本不得讀取可識別你的系統資訊']
];
for (const f of src.filter(x => !x.endsWith('common.sh'))) {
  const t = fs.readFileSync(f, 'utf8'), name = path.basename(f);
  const sv = (t.match(/#@server\n([\s\S]*?)(?=\n#@)/) || [, ''])[1];
  if (!CRED.test(sv) && !CRED_EXEMPT.includes(name)) { console.log('✗ 伺服器段沒有「執行時隨機產生憑證」的動作', name); bad++; }
  t.split('\n').forEach((line, i) => { if (/^\s*#/.test(line)) return; for (const [re, why] of FORBID) if (re.test(line)) { console.log('✗', why, name + ':' + (i + 1)); bad++; } });
}
{ const t = fs.readFileSync(path.join(root, 'src/frag/common.sh'), 'utf8');
  t.split('\n').forEach((line, i) => { if (/^\s*#/.test(line)) return; for (const [re, why] of FORBID.slice(1)) if (re.test(line)) { console.log('✗', why, 'common.sh:' + (i + 1)); bad++; } }); }
const gen = fs.readFileSync(path.join(root, 'site/assets/gen.js'), 'utf8');
if (/allow-lan:\s*true|"listen"\s*:\s*"0\.0\.0\.0"/.test(gen)) { console.log('✗ gen.js 的客戶端設定會對區網開放'); bad++; }
if (bad) { console.log('審計失敗：' + bad + ' 項'); process.exit(1); }
console.log('審計通過：腳本沒有寫死的 UUID／金鑰，下載來源全在白名單內');
