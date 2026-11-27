// 驗證：每個協議的一鍵腳本 bash -n、客戶端輸出實際產生、JSON/YAML 可解析、無金鑰/明文密碼
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
require('../site/assets/protos.js');
const G = require('../site/assets/gen.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dn-verify-'));
let fails = 0;
const bad = (id, m) => { fails++; console.log('  ✗', id, m); };
const sample = { domain: 'example.com', sni: 'www.microsoft.com', host: '203.0.113.7', port: 443, hop: '20000-30000' };
for (const id of G.order()) {
  const m = G.meta(id), p = Object.assign({}, sample, { port: m.port, sni: m.sni || 'www.microsoft.com' });
  const script = G.serverScript(id, p);
  const f = path.join(tmp, id + '.sh'); fs.writeFileSync(f, script);
  let r = cp.spawnSync('bash', ['-n', f], { encoding: 'utf8' });
  if (r.status !== 0) { bad(id, 'bash -n 失敗：' + r.stderr); continue; }
  // 實際跑「產生客戶端」那一段（把安裝段換成範例變數）
  const marker = '# ---------- 產生客戶端內容 ----------';
  const tail = script.slice(script.indexOf(marker)).split('/root/').join(tmp + '/' + id + '-root/');
  const pre = script.slice(script.indexOf('PORT='), script.indexOf('# ---------- 安裝與設定'))
    .replace('HOST=$(get_ip)', 'HOST=203.0.113.7').replace(/\[ -n "\$DOMAIN" \].*\n/, '');
  const vars = G.usedVars(id).map(v => v + "='SAMPLE_" + v + "'").join('\n');
  const stub = 'set -euo pipefail\nh1(){ :; }; sect(){ :; }; serve_sub(){ :; }; warn(){ :; }; info(){ :; }; die(){ echo "$*"; exit 1; }\n';
  const t = path.join(tmp, id + '-tail.sh');
  fs.writeFileSync(t, stub + pre + '\n' + vars + '\n' + tail);
  r = cp.spawnSync('bash', [t], { encoding: 'utf8' });
  if (r.status !== 0) { bad(id, '客戶端產生段執行失敗：' + r.stderr + r.stdout); continue; }
  const cd = path.join(tmp, id + '-root', m.dir + '-clients');
  for (const n of ['v2rayng.txt', 'nekobox.txt', 'mihomo.yaml', 'singbox.json', 'uninstall.sh']) {
    if (!fs.existsSync(path.join(cd, n))) bad(id, '缺少 ' + n);
  }
  const sb = fs.readFileSync(path.join(cd, 'singbox.json'), 'utf8');
  if (!G.isUnsupported(sb)) { try { JSON.parse(sb); } catch (e) { bad(id, 'singbox.json 不是合法 JSON：' + e.message); } }
  const my = path.join(cd, 'mihomo.yaml'), myt = fs.readFileSync(my, 'utf8');
  if (!G.isUnsupported(myt) && !/^不支援/m.test(myt)) {
    r = cp.spawnSync('python3', ['-I', '-c', 'import sys,yaml;d=yaml.safe_load(open(sys.argv[1]));assert d["proxies"] and d["proxies"][0]["name"] and d["proxy-groups"][0]["proxies"][0]==d["proxies"][0]["name"];print("ok")', my], { encoding: 'utf8' });
    if (r.status !== 0) bad(id, 'mihomo.yaml 解析失敗：' + r.stderr.split('\n').slice(-3).join(' '));
  }
  r = cp.spawnSync('bash', ['-n', path.join(cd, 'uninstall.sh')], { encoding: 'utf8' });
  if (r.status !== 0) bad(id, 'uninstall.sh 語法錯誤：' + r.stderr);
  // web 模式也要能渲染
  const w = G.render(id, p, {});
  if (!w.server || !w.files.mihomo) bad(id, 'web 渲染失敗');
  // 沒有任何真實金鑰/密碼
  if (/(AIza[0-9A-Za-z_-]{30,}|sk-ant-)/.test(script)) bad(id, '疑似金鑰/明文密碼');
  console.log('  ✓', id.padEnd(22), m.conf.padEnd(12), '腳本', script.split('\n').length, '行');
}
// common.sh 本身
const common = path.join(tmp, 'common.sh'); fs.writeFileSync(common, require('fs').readFileSync(path.join(__dirname, '../src/frag/common.sh'), 'utf8'));
const rc = cp.spawnSync('bash', ['-n', common], { encoding: 'utf8' });
if (rc.status !== 0) bad('common', rc.stderr);
console.log(fails ? '\n失敗 ' + fails + ' 項' : '\n全部通過');
process.exit(fails ? 1 : 0);
