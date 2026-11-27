// 把 src/frag 與 src/proto 編成瀏覽器與 Node 都能載入的 site/assets/protos.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const common = fs.readFileSync(path.join(root, 'src/frag/common.sh'), 'utf8');
const protos = {}, order = [];
for (const f of fs.readdirSync(path.join(root, 'src/proto')).filter(x => x.endsWith('.txt')).sort()) {
  const text = fs.readFileSync(path.join(root, 'src/proto', f), 'utf8');
  const secs = {}; let cur = null, fw = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^#@(\w+)\s?(.*)$/);
    if (m) {
      cur = m[1];
      if (cur === 'meta') { secs.meta = JSON.parse(m[2]); cur = null; }
      else if (cur === 'fw') { fw.push(m[2].trim()); cur = null; }
      else secs[cur] = [];
      continue;
    }
    if (cur) secs[cur].push(line);
  }
  const g = k => (secs[k] || []).join('\n').replace(/\s+$/, '');
  const id = secs.meta.id;
  protos[id] = { meta: secs.meta, server: g('server'), uninstall: g('uninstall'), fw,
    clients: { v2rayng: g('v2rayng'), nekobox: g('nekobox'), mihomo: g('mihomo'), singbox: g('singbox') },
    tips: g('tips').split('\n').filter(Boolean) };
  order.push(id);
}
const out = '(function(r){r.DN_DATA=' + JSON.stringify({ common, protos, order }) + ';})(typeof window!=="undefined"?window:globalThis);\n';
fs.writeFileSync(path.join(root, 'site/assets/protos.js'), out);
console.log('built', order.length, 'protocols,', out.length, 'bytes');
