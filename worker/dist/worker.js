// daily-notes-api 單檔版（可直接貼進 Cloudflare 後台 Workers 的編輯器）
// 模型清單（以各家官方文件 2026-11-26 查證的 ID 為準；日後有變只需改這裡）
// free：Gemini 免費額度 / Workers AI / OpenRouter :free；pro：Claude（需另付 API 費用）
const MODELS = [
  // Gemini（pricing 頁標示 Free Tier 的：3.5 Flash、3.1 Flash-Lite、3 Flash Preview；2.5 系列仍可用但限舊用戶，免費額度未逐字核對）
  { id: 'gemini:gemini-3.5-flash', label: 'Gemini 3.5 Flash（免費額度）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite（免費額度）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-3-flash-preview', label: 'Gemini 3 Flash Preview（免費額度）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-2.5-pro', label: 'Gemini 2.5 Pro（舊版，限額）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-2.5-flash', label: 'Gemini 2.5 Flash', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', group: 'free', provider: 'gemini' },
  // Workers AI（官方目錄為 slug；@cf/ 前綴為慣例，未逐一證實，失敗時改這裡）
  { id: 'cf:@cf/openai/gpt-oss-120b', label: 'Workers AI · gpt-oss-120b', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/openai/gpt-oss-20b', label: 'Workers AI · gpt-oss-20b', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'Workers AI · Llama 3.3 70B', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/meta/llama-4-scout-17b-16e-instruct', label: 'Workers AI · Llama 4 Scout', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/mistralai/mistral-small-3.1-24b-instruct', label: 'Workers AI · Mistral Small 3.1', group: 'free', provider: 'cf' },
  // OpenRouter 免費/進階模型：執行時從 /api/v1/models 動態抓取（只收西方廠商，已排除中國廠商）
  // Claude（官方 models overview 的 API ID）
  { id: 'claude:claude-fable-5-2', label: 'Claude Fable 5.2（付費 API）', group: 'pro', provider: 'claude' },
  { id: 'claude:claude-opus-5-5', label: 'Claude Opus 5.5（付費 API）', group: 'pro', provider: 'claude' },
  { id: 'claude:claude-sonnet-5-5', label: 'Claude Sonnet 5.5（付費 API）', group: 'pro', provider: 'claude' },
  { id: 'claude:claude-haiku-5-5', label: 'Claude Haiku 5.5（付費 API）', group: 'pro', provider: 'claude' }
];
const GEMINI_FALLBACK = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
// 供模型建議「跳到一鍵部署面板」用
const PROTO_IDS = ['reality-vision','xhttp-reality','vless-encryption','hysteria2-salamander','ss2022-shadowtls','anytls','naiveproxy','mieru','sudoku','trusttunnel','tuic-v5','juicity','brook','amneziawg','shadowquic','reality-grpc','trojan-reality','httpupgrade-tls','xhttp-cdn','ss2022'];
// daily-notes-api：AI 搜尋（GitHub Search + Jina Reader 爬蟲 + 模型綜合）

const ALLOW = [/^https:\/\/uioio12342\.github\.io$/, /^https:\/\/([a-z0-9-]+\.)?daily-notes(-[a-z0-9]+)?\.pages\.dev$/];  // 含 Cloudflare 自動加尾巴的專案名（例如 daily-notes-atx）與預覽子網域
const cors = origin => {
  const ok = origin && ALLOW.some(r => r.test(origin));
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Access', 'Access-Control-Max-Age': '86400' } : { 'Vary': 'Origin' };
};
const json = (o, status, origin) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(origin) } });
const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const safeEq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function authed(req, env) {
  if (!env.ACCESS_TOKEN) return false;           // 沒設定 ACCESS_TOKEN 一律拒絕，避免被陌生人用掉額度
  const pw = req.headers.get('X-Access') || '';
  if (!pw || pw.length > 200) return false;
  return safeEq(await sha256(pw), env.ACCESS_TOKEN.trim().toLowerCase());
}
const has = (m, env) => m.provider === 'gemini' ? !!env.GEMINI_API_KEY : m.provider === 'claude' ? !!env.ANTHROPIC_API_KEY : m.provider === 'or' ? !!env.OPENROUTER_API_KEY : m.provider === 'cf' ? !!env.AI : false;

let orCache = { t: 0, list: [] };
const OR_BAD = /(qwen|alibaba|baidu|ernie|deepseek|moonshot|kimi|zhipu|z-ai|glm|minimax|inclusionai|ling-|tencent|hunyuan|bytedance|doubao|stepfun|yi-|01-ai|xiaomi|meituan|longcat|thudm|internlm)/i;
const OR_PRO_VENDORS = ['openai', 'google', 'anthropic', 'x-ai', 'meta-llama', 'mistralai'];
async function orFreeModels(env) {
  if (!env.OPENROUTER_API_KEY) return [];
  if (Date.now() - orCache.t < 3600e3) return orCache.list;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/models', { cf: { cacheTtl: 3600 } }); const j = await r.json();
    const data = (j.data || []).filter(m => m && m.id && !OR_BAD.test(m.id + ' ' + (m.name || '')));
    const mk = (m, group) => ({ id: 'or:' + m.id, label: 'OpenRouter · ' + (m.name || m.id) + (group === 'pro' ? '（付費）' : ''), group, provider: 'or' });
    const free = data.filter(m => /:free$/.test(m.id)).sort((a, b) => (b.context_length || 0) - (a.context_length || 0)).slice(0, 12).map(m => mk(m, 'free'));
    const pro = [];
    for (const v of OR_PRO_VENDORS) {
      data.filter(m => m.id.startsWith(v + '/') && !/:free$/.test(m.id) && !/(image|audio|embed|vision-only|search|moderation)/i.test(m.id))
        .sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 2).forEach(m => pro.push(mk(m, 'pro')));
    }
    orCache = { t: Date.now(), list: free.concat(pro) };
  } catch (e) { /* 忽略 */ }
  return orCache.list;
}

/* ---------- 爬蟲：GitHub Search → Jina Reader ---------- */
async function ghSearch(q, env) {
  const h = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'daily-notes-api' }; if (env.GITHUB_TOKEN) h.Authorization = 'Bearer ' + env.GITHUB_TOKEN;
  const kw = encodeURIComponent(q.replace(/[^\p{L}\p{N}\s._-]/gu, ' ').slice(0, 120));
  const get = async u => { try { const r = await fetch(u, { headers: h }); return r.ok ? await r.json() : {}; } catch (e) { return {}; } };
  const [repos, issues, disc] = await Promise.all([
    get('https://api.github.com/search/repositories?q=' + kw + '+censorship+OR+proxy+OR+circumvention&sort=updated&per_page=4'),
    get('https://api.github.com/search/issues?q=' + kw + '+repo:net4people/bbs&sort=updated&per_page=4'),
    get('https://api.github.com/search/issues?q=' + kw + '+repo:XTLS/Xray-core+OR+repo:SagerNet/sing-box+OR+repo:MetaCubeX/mihomo&sort=updated&per_page=3')
  ]);
  const out = [];
  (repos.items || []).forEach(r => out.push({ title: r.full_name + '（★' + r.stargazers_count + '）', url: r.html_url, note: r.description || '' }));
  (issues.items || []).forEach(i => out.push({ title: 'net4people：' + i.title, url: i.html_url, note: '' }));
  (disc.items || []).forEach(i => out.push({ title: i.title, url: i.html_url, note: '' }));
  return out;
}
async function jina(url, max) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch('https://r.jina.ai/' + url, { headers: { 'Accept': 'text/plain', 'X-Return-Format': 'markdown' }, signal: ctl.signal }); clearTimeout(t);
    return r.ok ? (await r.text()).slice(0, max) : '';
  } catch (e) { return ''; }
}
async function crawl(q, env) {
  const hits = await ghSearch(q, env); const top = hits.slice(0, 4);
  const pages = await Promise.all(top.map(h => jina(h.url, 2500)));
  return { sources: hits.map(h => ({ title: h.title, url: h.url })), ctx: top.map((h, i) => '### [' + (i + 1) + '] ' + h.title + '\n' + h.url + '\n' + (pages[i] || h.note)).join('\n\n') };
}

/* ---------- 模型呼叫 ---------- */
const SYSTEM = '你是「夜間航班情報」的研究助理，專門幫在中國大陸工作、需要保護隱私的使用者研究翻牆／審查規避（防守、規避、保護自己）。規則：1) 一律用繁體中文；2) 只根據下方「爬蟲資料」與你確定的公開知識回答，沒有來源的事不要編，不確定就寫「未證實」；3) 引用爬蟲資料時用 [編號]；4) 不提供攻擊或入侵第三方系統的做法；5) 不是法律意見；6) 回答最後另起一行寫 SUGGEST: 後接 0–3 個相關協議 id（逗號分隔，只能從這份清單選：' + PROTO_IDS.join(',') + '），沒有就寫 SUGGEST: none。';
async function callGemini(model, key, sys, user) {
  const body = { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: 2048, temperature: 0.4 } };
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
  const go = async withTools => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(withTools ? { ...body, tools: [{ google_search: {} }] } : body) });
  let r = await go(true); if (r.status === 400) r = await go(false);       // 部分模型/額度不支援 grounding → 退回純文字
  if (!r.ok) { const e = new Error('Gemini ' + r.status + ' ' + (await r.text()).slice(0, 200)); e.status = r.status; throw e; }
  const j = await r.json(); const c = j.candidates && j.candidates[0];
  const text = ((c && c.content && c.content.parts) || []).map(p => p.text || '').join('');
  const extra = ((c && c.groundingMetadata && c.groundingMetadata.groundingChunks) || []).filter(x => x.web).map(x => ({ title: x.web.title || x.web.uri, url: x.web.uri }));
  return { text, extra };
}
async function callCF(model, env, sys, user) {
  const r = await env.AI.run(model, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: 1800 });
  const text = (r && (r.response || (r.choices && r.choices[0] && (r.choices[0].message || {}).content) || r.result)) || (r && r.output && JSON.stringify(r.output)) || '';
  return { text: typeof text === 'string' ? text : JSON.stringify(text), extra: [] };
}
async function callOR(model, key, sys, user) {
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key, 'HTTP-Referer': 'https://daily-notes.pages.dev', 'X-Title': 'daily-notes' }, body: JSON.stringify({ model, max_tokens: 1800, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] }) });
  if (!r.ok) throw new Error('OpenRouter ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json(); return { text: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '', extra: [] };
}
async function callClaude(model, key, sys, user) {
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: 2000, system: sys, messages: [{ role: 'user', content: user }] }) });
  if (!r.ok) throw new Error('Claude ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json(); return { text: (j.content || []).map(b => b.text || '').join(''), extra: [] };
}

async function handleSearch(req, env, origin) {
  let body; try { body = await req.json(); } catch (e) { return json({ error: '請求格式錯誤' }, 400, origin); }
  const q = String(body.q || '').trim().slice(0, 500); if (!q) return json({ error: '請輸入問題' }, 400, origin);
  const all = MODELS.concat(await orFreeModels(env)); const m = all.find(x => x.id === body.model);
  if (!m) return json({ error: '未知的模型' }, 400, origin);
  if (!has(m, env)) return json({ error: '此模型未設定金鑰（' + m.provider + '）' }, 400, origin);
  const { sources, ctx } = await crawl(q, env);
  const user = '問題：' + q + '\n\n爬蟲資料（GitHub 搜尋 + Jina Reader 轉成 Markdown）：\n' + (String(ctx || '（沒有抓到資料）').slice(0, 9000));
  const name = m.id.slice(m.id.indexOf(':') + 1); let res, used = name;
  try {
    if (m.provider === 'gemini') {
      const chain = [name, ...GEMINI_FALLBACK.filter(x => x !== name)]; let lastErr;
      for (const mn of chain) { try { res = await callGemini(mn, env.GEMINI_API_KEY, SYSTEM, user); used = mn; break; } catch (e) { lastErr = e; if (e.status !== 404 && e.status !== 400) break; } }
      if (!res) throw lastErr;
    } else if (m.provider === 'cf') {
      try { res = await callCF(name, env, SYSTEM, user); }
      catch (e) { if (!/context length|exceeds|too long|maximum/i.test(String(e.message || e))) throw e; res = await callCF(name, env, SYSTEM, '問題：' + q + '\n\n（爬蟲資料過長，已略過；請依你確定的公開知識回答，並註明資料不足。）'); }
    }
    else if (m.provider === 'or') res = await callOR(name, env.OPENROUTER_API_KEY, SYSTEM, user);
    else res = await callClaude(name, env.ANTHROPIC_API_KEY, SYSTEM, user);
  } catch (e) { return json({ error: String(e.message || e) }, 502, origin); }
  let text = (res.text || '').trim(), suggest = [];
  const mm = text.match(/\n?\s*SUGGEST:\s*([^\n]*)\s*$/i);
  if (mm) { text = text.slice(0, mm.index).trim(); suggest = mm[1].split(/[,，\s]+/).filter(x => PROTO_IDS.includes(x)).slice(0, 3); }
  const seen = new Set(), srcs = [...sources, ...res.extra].filter(s => s.url && !seen.has(s.url) && seen.add(s.url)).slice(0, 12);
  return json({ answer: text || '（模型沒有回傳內容）', sources: srcs, suggest, model: used }, 200, origin);
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || ''; const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, name: 'daily-notes-api' }, 200, origin);
    if (origin && !ALLOW.some(r => r.test(origin))) return json({ error: 'forbidden origin' }, 403, origin);
    if (!(await authed(req, env))) return json({ error: 'unauthorized' }, 401, origin);
    if (url.pathname === '/api/models' && req.method === 'GET') {
      const all = MODELS.concat(await orFreeModels(env));
      return json({ models: all.map(m => ({ id: m.id, label: m.label, group: m.group, provider: m.provider, available: has(m, env) })) }, 200, origin);
    }
    if (url.pathname === '/api/search' && req.method === 'POST') return handleSearch(req, env, origin);
    return json({ error: 'not found' }, 404, origin);
  }
};
