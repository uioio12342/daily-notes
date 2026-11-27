/* 小橘日記 / 夜間航班情報 — 前端 */
(function () {
  'use strict';
  const CFG = window.DN_CONFIG || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '#');
  const store = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } }, del(k) { try { sessionStorage.removeItem(k); } catch (e) { } } };
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ============ 偽裝：點 Logo 5 下 → 密碼框 ============ */
  async function sha256(s) {
    if (!(window.crypto && crypto.subtle)) throw new Error('no subtle');
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let clicks = 0, clickTimer = null;
  $('#logo').addEventListener('click', () => {
    clicks++; clearTimeout(clickTimer); clickTimer = setTimeout(() => { clicks = 0; }, 2500);
    if (clicks >= 5) { clicks = 0; if (store.get('dn_ok') === '1') enterHub(); else openGate(); }
  });
  function openGate() { const g = $('#gate'); g.classList.remove('out'); g.hidden = false; const i = $('#gatePw'); i.value = ''; setTimeout(() => i.focus(), 60); }
  function closeGate() { const g = $('#gate'); g.classList.add('out'); setTimeout(() => { g.hidden = true; g.classList.remove('out'); $('#gatePw').value = ''; }, 340); }
  $('#gateForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('#gatePw').value; let ok = false;
    try { ok = (await sha256(pw)) === CFG.ACCESS_HASH; } catch (err) { ok = false; }
    if (ok) { store.set('dn_ok', '1'); store.set('dn_pw', pw); closeGate(); setTimeout(enterHub, 300); }
    else closeGate(); // 密碼錯誤：安靜地關掉，不露餡
  });
  $('#gate').addEventListener('click', e => { if (e.target.id === 'gate') closeGate(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#panel').hidden) closePanel(); else if (!$('#gate').hidden) closeGate(); } });

  let hubReady = false;
  function enterHub() {
    $('#blog').hidden = true; const hub = $('#hub'); hub.hidden = false; hub.classList.add('enter'); document.title = '夜間航班情報';
    window.scrollTo(0, 0);
    if (!hubReady) { hubReady = true; initHub(); } else { startFX(); }
    if (window.DN_MUSIC) DN_MUSIC.start();
  }
  $('#leave').addEventListener('click', () => { $('#hub').hidden = true; $('#blog').hidden = false; document.title = '小橘日記 · 陽台與生活筆記'; stopFX(); if (window.DN_MUSIC) DN_MUSIC.pause(); window.scrollTo(0, 0); });

  /* ============ 資料 ============ */
  let PD = null, LD = null, view = { sort: 'composite', chip: 'all', client: '' }, cliList = [];
  async function loadData() {
    const g = u => fetch(u + '?v=' + Date.now(), { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
    [PD, LD] = await Promise.all([g('data/protocols.json'), g('data/latest.json')]);
    cliList = PD.clients;
  }
  // 信任等級：依專案成熟度、維護與社群審視程度的主觀判斷（不是安全認證）；小專案請先在測試機試跑
  const TRUST = { 'reality-vision': 3, 'xhttp-reality': 3, 'vless-encryption': 3, 'hysteria2-salamander': 3, 'ss2022-shadowtls': 3, 'ss2022': 3, 'vless-vision-tls': 3, 'trojan-tls': 3, 'vless-ws-tls': 3, 'hysteria2-tls': 3, 'naiveproxy': 3, 'trojan-reality': 3, 'reality-grpc': 3, 'httpupgrade-tls': 3, 'xhttp-cdn': 3,
    'anytls': 2, 'tuic-v5': 2, 'mieru': 2, 'juicity': 2, 'brook': 2, 'amneziawg': 2, 'sudoku': 1, 'shadowquic': 1, 'trusttunnel': 1 };
  const TRUST_TXT = { 3: ['信任：高（主流、長期維護）', 'cold'], 2: ['信任：中（較小眾但活躍）', 'nova'], 1: ['⛔ 暫不推薦：新／小專案，尚未經充分審視；除非先在測試機試跑並自行審過來源，否則不要用在正式環境', 'bomb'] };
  const byId = id => PD.protocols.find(p => p.id === id);
  const CLI_ABBR = { v2rayng: 'V', nekobox: 'N', flclash: 'F', clashparty: 'P', clashverge: 'R' };
  const CLI_NAME = { v2rayng: 'v2rayNG', nekobox: 'NekoBox', flclash: 'FlClash', clashparty: 'Clash Party', clashverge: 'Clash Verge Rev' };
  const supOK = s => s && (s.s === 'y' || s.s === 'p');

  async function initHub() {
    try { await loadData(); } catch (e) { $('#board').innerHTML = '<p style="padding:20px">資料載入失敗：' + esc(e.message) + '</p>'; return; }
    $('#hDate').textContent = PD.updated; $('#hNote').textContent = (LD.generated_by || '').indexOf('seed') >= 0 ? '種子資料（等每日 AI 更新）' : '每日 AI 更新';
    $('#method').textContent = PD.method;
    buildChips(); buildBoard(true); initFX(); initCat(); buildTables(); initAsk();
  }

  /* ============ 夜空與機場場景 ============ */
  let fx = { on: false, raf: 0, stars: [], t0: 0 };
  function initFX() {
    const sky = $('#sky'), bg = $('#bgfx');
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = sky.parentElement.clientWidth, h = sky.parentElement.clientHeight;
      sky.width = w * dpr; sky.height = h * dpr; sky.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); sky._w = w; sky._h = h;
      bg.width = innerWidth; bg.height = innerHeight;
    };
    size(); window.addEventListener('resize', size);
    fx.stars = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random() * .7, r: Math.random() * 1.4 + .3, p: Math.random() * 6.28, s: .6 + Math.random() * 2 }));
    fx.bg = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + .3, p: Math.random() * 6.28, v: .02 + Math.random() * .05 }));
    startFX();
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopFX(); else if (!$('#hub').hidden) startFX(); });
    $('#replay').addEventListener('click', () => takeoff());
    setTimeout(takeoff, 350);
  }
  function startFX() { if (fx.on || reduce) { if (reduce) drawSky(0); return; } fx.on = true; const loop = t => { if (!fx.on) return; drawSky(t); drawBg(t); fx.raf = requestAnimationFrame(loop); }; fx.raf = requestAnimationFrame(loop); }
  function stopFX() { fx.on = false; cancelAnimationFrame(fx.raf); }
  function drawBg(t) {
    const c = $('#bgfx'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    fx.bg.forEach(s => { s.y -= s.v * .004; if (s.y < 0) s.y = 1; const a = .35 + .35 * Math.sin(t / 700 + s.p); x.fillStyle = 'rgba(255,200,240,' + a + ')'; x.beginPath(); x.arc(s.x * c.width, s.y * c.height, s.r, 0, 6.283); x.fill(); });
  }
  function runwayGeom(w, h) { return { y: h * .8, x0: w * .05, x1: w * .66 }; }
  function drawSky(t) {
    const c = $('#sky'), x = c.getContext('2d'), w = c._w, h = c._h; if (!w) return;
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#080225'); g.addColorStop(.55, '#2b0e5c'); g.addColorStop(.85, '#8a2a82'); g.addColorStop(1, '#ff6fa8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    fx.stars.forEach(s => { const a = .4 + .6 * Math.abs(Math.sin(t / 900 * s.s + s.p)); x.fillStyle = 'rgba(255,255,255,' + a + ')'; x.beginPath(); x.arc(s.x * w, s.y * h, s.r, 0, 6.283); x.fill(); });
    // 月亮
    const mg = x.createRadialGradient(w * .14, h * .2, 2, w * .14, h * .2, 60); mg.addColorStop(0, 'rgba(255,240,250,1)'); mg.addColorStop(.25, 'rgba(255,200,240,.9)'); mg.addColorStop(1, 'rgba(255,120,200,0)'); x.fillStyle = mg; x.beginPath(); x.arc(w * .14, h * .2, 60, 0, 6.283); x.fill();
    // 城市剪影
    x.fillStyle = '#1a0a3d'; for (let i = 0; i < 26; i++) { const bw = w / 26, bh = 14 + ((i * 37) % 38); x.fillRect(i * bw, h * .8 - bh, bw - 2, bh + 20); }
    x.fillStyle = 'rgba(255,230,140,.8)'; for (let i = 0; i < 40; i++) { if (Math.sin(t / 1500 + i * 7) > .2) { x.fillRect(((i * 53) % 100) / 100 * w, h * .8 - 4 - ((i * 29) % 40), 2, 2); } }
    // 塔台
    const tx = w * .84; x.fillStyle = '#241056'; x.fillRect(tx - 5, h * .38, 10, h * .42); x.fillStyle = '#2f1a6e'; x.beginPath(); x.moveTo(tx - 22, h * .38); x.lineTo(tx + 22, h * .38); x.lineTo(tx + 15, h * .3); x.lineTo(tx - 15, h * .3); x.fill();
    x.fillStyle = 'rgba(40,240,255,.65)'; x.fillRect(tx - 14, h * .32, 28, 5);
    const ang = t / 700, bx = Math.cos(ang) * 120, bg = x.createLinearGradient(tx, h * .29, tx + bx, h * .29); bg.addColorStop(0, 'rgba(40,240,255,.6)'); bg.addColorStop(1, 'rgba(40,240,255,0)'); x.fillStyle = bg; x.beginPath(); x.moveTo(tx, h * .29); x.lineTo(tx + bx, h * .29 - 22); x.lineTo(tx + bx, h * .29 + 22); x.fill();
    x.fillStyle = (Math.floor(t / 500) % 2) ? '#ff4fa3' : '#ffd6f0'; x.beginPath(); x.arc(tx, h * .29, 3, 0, 6.283); x.fill();
    // 跑道
    const R = runwayGeom(w, h), rh = h * .1; x.fillStyle = '#0c0526'; x.fillRect(0, R.y, w, rh + 6); x.fillStyle = '#1a0d44'; x.fillRect(0, R.y + 2, w, rh);
    x.strokeStyle = 'rgba(255,79,163,.85)'; x.lineWidth = 2; x.setLineDash([16, 14]); x.lineDashOffset = -t / 40; x.beginPath(); x.moveTo(0, R.y + rh / 2 + 2); x.lineTo(w, R.y + rh / 2 + 2); x.stroke(); x.setLineDash([]);
    const n = Math.floor(w / 22), ph = Math.floor(t / 90) % n;
    for (let i = 0; i < n; i++) { const lx = i * 22 + 8, on = ((i - ph + n) % n) < 4; const col = on ? '#ffe9a8' : (i % 2 ? '#ff9a3d' : '#ff4fa3'); x.fillStyle = col; x.globalAlpha = on ? 1 : .55; x.beginPath(); x.arc(lx, R.y + 3, on ? 3.2 : 2, 0, 6.283); x.arc(lx, R.y + rh + 1, on ? 3.2 : 2, 0, 6.283); x.fill(); if (on) { x.globalAlpha = .25; x.beginPath(); x.arc(lx, R.y + 3, 9, 0, 6.283); x.arc(lx, R.y + rh + 1, 9, 0, 6.283); x.fill(); } x.globalAlpha = 1; }
    // 地面反光
    const rg = x.createLinearGradient(0, R.y + rh + 6, 0, h); rg.addColorStop(0, 'rgba(255,79,163,.3)'); rg.addColorStop(1, 'rgba(255,79,163,0)'); x.fillStyle = rg; x.fillRect(0, R.y + rh + 6, w, h);
  }
  const PLANE_SVG = '<svg viewBox="0 0 64 40"><path fill="currentColor" d="M2 20 L22 15 L34 3 L40 3 L35 15 L56 12 L62 16 L56 21 L35 23 L40 37 L34 37 L22 25 Z"/><circle cx="46" cy="17" r="1.6" fill="#fff"/></svg>';
  let takeoffRun = 0;
  function takeoff() {
    const layer = $('#planes'), sky = $('#sky'), w = sky._w, h = sky._h, list = currentList(); const run = ++takeoffRun;
    layer.innerHTML = '';
    const rows = Array.from(document.querySelectorAll('#board .b-row:not(.hd)'));
    if (reduce || !layer.animate) { rows.forEach(r => r.style.opacity = 1); return; }
    const R = runwayGeom(w, h), colors = ['#ff4fa3', '#28f0ff', '#ff9a3d', '#b48cff', '#4dffb0'];
    rows.forEach(r => { r.style.opacity = 0; });
    list.forEach((p, i) => {
      const el = document.createElement('div'); el.className = 'plane'; el.style.color = colors[i % 5]; el.style.setProperty('--c', colors[i % 5]);
      el.innerHTML = PLANE_SVG + '<b>#' + (i + 1) + '</b>'; layer.appendChild(el);
      const y0 = R.y - 22 + (i % 2) * 6, delay = i * 420;
      const a = el.animate([
        { transform: 'translate(' + R.x0 + 'px,' + y0 + 'px) rotate(0deg)', opacity: 0, offset: 0 },
        { transform: 'translate(' + R.x0 + 'px,' + y0 + 'px) rotate(0deg)', opacity: 1, offset: .04 },
        { transform: 'translate(' + R.x1 + 'px,' + y0 + 'px) rotate(0deg)', opacity: 1, offset: .38, easing: 'ease-in' },
        { transform: 'translate(' + (R.x1 + w * .12) + 'px,' + (y0 - 34) + 'px) rotate(-18deg)', opacity: 1, offset: .55 },
        { transform: 'translate(' + (w + 70) + 'px,' + (-50 - (i % 4) * 14) + 'px) rotate(-28deg) scale(.7)', opacity: .2, offset: 1 }
      ], { duration: 2400, delay, fill: 'both', easing: 'ease-out' });
      a.onfinish = () => el.remove();
      setTimeout(() => {
        if (run !== takeoffRun) return; const row = rows[i]; if (!row) return; row.style.opacity = 1;
        row.animate([{ transform: 'rotateX(-90deg)', opacity: 0 }, { transform: 'rotateX(20deg)', opacity: 1, offset: .6 }, { transform: 'rotateX(0)', opacity: 1 }], { duration: 480, easing: 'ease-out' });
      }, delay + 1200);
    });
    setTimeout(() => { if (run === takeoffRun) rows.forEach(r => r.style.opacity = 1); }, list.length * 420 + 2800);
  }

  /* ============ 航班看板 ============ */
  const CHIPS = [['all', '全部'], ['王炸', '王炸'], ['冷門', '冷門'], ['新星', '新星'], ['TCP', 'TCP'], ['UDP', 'UDP']];
  function buildChips() {
    const c = $('#chips'); c.innerHTML = CHIPS.map(([k, l]) => '<button data-k="' + k + '" class="' + (k === 'all' ? 'on' : '') + '">' + l + '</button>').join('');
    c.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; view.chip = b.dataset.k; c.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); buildBoard(false); });
    $('#sortKey').addEventListener('change', e => { view.sort = e.target.value; buildBoard(false); });
    $('#clientFilter').addEventListener('change', e => { view.client = e.target.value; buildBoard(false); });
  }
  function scoreOf(p, k) { return k === 'composite' ? p.composite : p.scores[k] * 10; }
  function currentList() {
    let l = PD.protocols.slice();
    if (view.chip !== 'all') l = l.filter(p => p.tags.includes(view.chip) || (p.transport || '').split('/').includes(view.chip));
    if (view.client === 'clash') l = l.filter(p => ['flclash', 'clashparty', 'clashverge'].some(k => p.clients[k] && p.clients[k].s === 'y'));
    else if (view.client) l = l.filter(p => supOK(p.clients[view.client]));
    l.sort((a, b) => scoreOf(b, view.sort) - scoreOf(a, view.sort));
    return l;
  }
  function tagHtml(p) {
    return p.tags.map(t => '<span class="tag ' + ({ '王炸': 'bomb', '冷門': 'cold', '新星': 'nova' }[t] || '') + '">' + esc(t) + '</span>').join('') + '<span class="tag ' + (p.transport.indexOf('UDP') >= 0 && p.transport.indexOf('TCP') < 0 ? 'udp' : 'tcp') + '">' + esc(p.transport) + '</span>';
  }
  function cliIcons(p) {
    return '<div class="cli">' + Object.keys(CLI_ABBR).map(k => { const s = p.clients[k] || { s: 'u' }; return '<i class="' + (s.s === 'y' ? (s.c === 'l' ? 'l' : 'y') : s.s) + '" title="' + esc(CLI_NAME[k] + '：' + ({ y: '支援', n: '不支援', p: '需插件', u: '未證實' }[s.s]) + (s.v ? '（' + s.v + '）' : '')) + '">' + CLI_ABBR[k] + '</i>'; }).join('') + '</div>';
  }
  function buildBoard(first) {
    const l = currentList(), b = $('#board');
    b.innerHTML = '<div class="b-row hd"><span>名次</span><span>航班／協議</span><span>分數</span><span>類型</span><span>趨勢</span><span>V N F P R</span><span></span></div>' +
      l.map((p, i) => {
        const tr = p.trend || { dir: 'flat' }, arrow = { up: '▲', down: '▼', flat: '—' }[tr.dir] || '—';
        return '<div class="b-row" data-id="' + esc(p.id) + '" role="row"><span class="rk"><span class="flip">' + (i + 1) + '</span></span>' +
          '<span class="nm"><span class="flip">' + esc(p.name) + '</span><small>DN' + String(i + 1).padStart(3, '0') + ' · 信任' + ({ 3: '高', 2: '中', 1: '暫不推薦' }[TRUST[p.id]] || '?') + ' · ' + esc(p.deploy.conf === 'verified' ? '欄位依官方文件' : p.deploy.conf === 'best-effort' ? '部分欄位未驗證' : p.deploy.conf === 'manual' ? '半自動' : '未驗證，先測試') + '</small></span>' +
          '<span class="sc"><span class="flip">' + scoreOf(p, view.sort).toFixed(1).replace(/\.0$/, '') + '</span></span><span>' + tagHtml(p) + '</span>' +
          '<span class="trend ' + (tr.dir || 'flat') + '" title="' + esc(tr.delta ? '較前次 ' + tr.delta : '無變化／首批資料') + '">' + arrow + '</span>' + cliIcons(p) + '<span><button class="go" data-id="' + esc(p.id) + '">部署 ✈</button></span></div>';
      }).join('') || '<p style="padding:18px;color:var(--dim)">沒有符合條件的協議</p>';
    if (!first) {
      Array.from(b.querySelectorAll('.b-row:not(.hd)')).forEach((r, i) => { if (r.animate && !reduce) r.animate([{ transform: 'rotateX(-80deg)', opacity: 0 }, { transform: 'rotateX(0)', opacity: 1 }], { duration: 420, delay: i * 28, easing: 'ease-out', fill: 'backwards' }); });
    }
  }
  $('#board').addEventListener('click', e => { const row = e.target.closest('.b-row[data-id]'); if (row) openPanel(row.dataset.id); });

  /* ============ 原創橘貓 ============ */
  const CAT_SVG = '<svg viewBox="0 0 200 200" role="img" aria-label="橘貓吉祥物">' +
    '<g class="cat-body"><path class="cat-tail" d="M128 160 C170 158 186 120 168 100 C162 94 154 100 160 108 C168 122 156 140 126 144 Z" fill="#f08a24"/>' +
    '<ellipse cx="100" cy="150" rx="56" ry="44" fill="#ffa63f"/><ellipse cx="100" cy="160" rx="32" ry="28" fill="#ffe7c6"/>' +
    '<ellipse cx="74" cy="188" rx="17" ry="9" fill="#ffd0a0"/><ellipse cx="126" cy="188" rx="17" ry="9" fill="#ffd0a0"/>' +
    '<path d="M60 135 C70 128 76 132 80 140" stroke="#f08a24" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>' +
    '<path d="M86 118 q14 12 28 0 l-3 14 q-11 6 -22 0z" fill="#ff4fa3"/>' +
    '<g class="cat-ear"><path d="M52 62 L58 22 L88 48 Z" fill="#ffa63f"/><path d="M60 54 L62 34 L78 48 Z" fill="#ff9bb8"/><path d="M148 62 L142 22 L112 48 Z" fill="#ffa63f"/><path d="M140 54 L138 34 L122 48 Z" fill="#ff9bb8"/></g>' +
    '<ellipse cx="100" cy="86" rx="58" ry="50" fill="#ffa63f"/><path d="M60 62 q10 -14 24 -16" stroke="#f08a24" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<ellipse cx="100" cy="104" rx="30" ry="22" fill="#ffe7c6"/>' +
    '<g class="cat-eyes"><ellipse cx="76" cy="82" rx="10" ry="13" fill="#2a1235"/><ellipse cx="124" cy="82" rx="10" ry="13" fill="#2a1235"/><circle cx="79" cy="77" r="4" fill="#fff"/><circle cx="127" cy="77" r="4" fill="#fff"/><circle cx="73" cy="87" r="2" fill="#fff" opacity=".8"/><circle cx="121" cy="87" r="2" fill="#fff" opacity=".8"/></g>' +
    '<ellipse cx="58" cy="102" rx="10" ry="6" fill="#ff7aa8" opacity=".55"/><ellipse cx="142" cy="102" rx="10" ry="6" fill="#ff7aa8" opacity=".55"/>' +
    '<path d="M95 98 h10 l-5 6z" fill="#ff7aa8"/><path d="M100 104 q-3 8 -11 6 M100 104 q3 8 11 6" stroke="#8a3d2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<g stroke="#fff4e0" stroke-width="1.6" stroke-linecap="round" opacity=".9"><path d="M66 104 L40 98"/><path d="M66 108 L40 110"/><path d="M134 104 L160 98"/><path d="M134 108 L160 110"/></g>' +
    '<path d="M70 40 q30 -14 60 0" stroke="#28f0ff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/><circle cx="80" cy="36" r="6" fill="none" stroke="#28f0ff" stroke-width="3"/><circle cx="120" cy="36" r="6" fill="none" stroke="#28f0ff" stroke-width="3"/></g></svg>';
  let cat = { i: 0, timer: 0, typing: 0, paused: false };
  function initCat() {
    $('#catWrap').innerHTML = CAT_SVG;
    if (!reduce) $('#catWrap').animate([{ transform: 'translateY(60px) scale(.2)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.08)', opacity: 1, offset: .65 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    const n = LD.cat.length; $('#bDots').innerHTML = LD.cat.map((_, i) => '<i data-i="' + i + '"></i>').join('');
    $('#bDots').addEventListener('click', e => { const t = e.target.closest('i'); if (t) show(+t.dataset.i, true); });
    $('#bPrev').onclick = () => show((cat.i - 1 + n) % n, true); $('#bNext').onclick = () => show((cat.i + 1) % n, true);
    $('#bGo').onclick = () => { const m = LD.cat[cat.i]; if (m.go) openPanel(m.go); };
    $('#bubble').addEventListener('mouseenter', () => cat.paused = true); $('#bubble').addEventListener('mouseleave', () => cat.paused = false);
    $('#catWrap').addEventListener('click', () => { const a = $('#catWrap svg'); if (a && a.animate && !reduce) a.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-26px) rotate(-6deg)' }, { transform: 'translateY(0)' }], { duration: 480, easing: 'ease-out' }); show((cat.i + 1) % n, true); });
    show(0, false);
  }
  function show(i, manual) {
    const m = LD.cat[i]; cat.i = i; clearTimeout(cat.timer); const run = ++cat.typing;
    $('#bTopic').textContent = m.topic; $('#bDots').querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
    $('#bSrc').innerHTML = (m.src || []).map(s => '<a href="' + esc(safeUrl(s.u)) + '" target="_blank" rel="noopener noreferrer">' + esc(s.t) + '</a>').join('');
    const go = $('#bGo'); go.hidden = !(m.go && byId(m.go)); if (!go.hidden) go.textContent = '帶我去「' + byId(m.go).name.slice(0, 14) + '」部署 ✈';
    const el = $('#bText'); el.textContent = '';
    if (reduce) { el.textContent = m.say; } else {
      let k = 0; const tick = () => { if (run !== cat.typing) return; k += 1; el.textContent = m.say.slice(0, k); if (k < m.say.length) setTimeout(tick, 26); }; tick();
    }
    const wait = (reduce ? 0 : m.say.length * 26) + 9000;
    cat.timer = setTimeout(function auto() { if (cat.paused || $('#hub').hidden || !$('#panel').hidden) { cat.timer = setTimeout(auto, 2000); return; } show((cat.i + 1) % LD.cat.length, false); }, wait);
  }

  /* ============ 表格／矩陣／時間線／洩露／隱私 ============ */
  function buildTables() {
    let key = 'composite', dir = -1;
    const cols = [['rank', '#'], ['name', '協議'], ['stability', '穩定'], ['evasion', '抗偵測'], ['speed', '速度'], ['heat', '熱度'], ['novelty', '新穎'], ['composite', '綜合'], ['risk', '主要風險（有來源者見詳情）']];
    const draw = () => {
      const val = p => key === 'rank' ? p.rank : key === 'composite' ? p.composite : p.scores[key]; const l = PD.protocols.slice().sort((a, b) => dir * (val(a) - val(b)));
      $('#stabWrap').innerHTML = '<table><thead><tr>' + cols.map(c => '<th data-k="' + c[0] + '" class="' + (c[0] === key ? 'sorted' : '') + '">' + c[1] + '</th>').join('') + '</tr></thead><tbody>' + l.map(p =>
        '<tr data-id="' + esc(p.id) + '" style="cursor:pointer"><td>' + p.rank + '</td><td><b>' + esc(p.name) + '</b> ' + tagHtml(p) + '</td>' +
        ['stability', 'evasion', 'speed', 'heat', 'novelty'].map(k => '<td><span class="bar" style="width:' + p.scores[k] * 6 + 'px"></span>' + p.scores[k] + '</td>').join('') + '<td><b style="color:var(--warn)">' + p.composite + '</b></td><td class="wrap">' + esc(p.risk) + '</td></tr>').join('') + '</tbody></table>';
    };
    draw();
    $('#stabWrap').addEventListener('click', e => {
      const th = e.target.closest('th'); if (th) { const k = th.dataset.k; if (k === 'name' || k === 'risk') return; if (k === key) dir *= -1; else { key = k; dir = k === 'rank' ? 1 : -1; } draw(); return; }
      const tr = e.target.closest('tr[data-id]'); if (tr) openPanel(tr.dataset.id);
    });
    // 矩陣
    const mk = s => { s = s || { s: 'u' }; const t = { y: '✓' + (s.c === 'l' ? '〜' : ''), n: '✗', p: '插件', u: '？' }[s.s]; return '<td class="m"><span class="mk ' + s.s + '" title="' + esc(s.v || '') + '">' + t + '</span></td>'; };
    $('#matrixWrap').innerHTML = '<table><thead><tr><th>協議</th>' + Object.keys(CLI_NAME).map(k => '<th>' + CLI_NAME[k] + '</th>').join('') + '</tr></thead><tbody>' + PD.protocols.map(p => '<tr data-id="' + esc(p.id) + '" style="cursor:pointer"><td><b>' + esc(p.name) + '</b></td>' + Object.keys(CLI_NAME).map(k => mk(p.clients[k])).join('') + '</tr>').join('') + '</tbody></table>';
    $('#matrixWrap').addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr) openPanel(tr.dataset.id); });
    $('#cliVers').textContent = cliList.map(c => c.name + ' ' + c.ver + '（' + c.core + '）').join('；');
    // 時間線
    const src = (u, t) => u ? ' <a href="' + esc(safeUrl(u)) + '" target="_blank" rel="noopener noreferrer">' + esc(t || '來源') + '</a>' : '';
    $('#tlWrap').innerHTML = '<h3 style="margin:0 0 8px;color:var(--pink)">GFW 動態（只列有來源者）</h3>' + LD.gfw_updates.map(u => '<div class="ti"><time>' + esc(u.d) + '</time><p>' + esc(u.t) + '</p><div class="meta">地區：' + esc(u.region || '—') + (u.affects && u.affects.length ? '　可能影響：' + u.affects.map(id => esc((byId(id) || { name: id }).name)).join('、') : '') + src(u.src) + '</div></div>').join('') +
      '<p class="fine">' + esc(LD.no_source_notice || '') + '</p><h3 style="margin:16px 0 8px;color:var(--cyan)">客戶端與核心</h3>' + LD.timeline.map(u => '<div class="ti"><time>' + esc(u.d) + '</time><p>' + esc(u.t) + '</p><div class="meta">' + src(u.src) + '</div></div>').join('') +
      '<h3 style="margin:16px 0 8px;color:var(--warn)">GitHub 新項目</h3>' + (LD.new_repos || []).map(r => '<div class="ti"><p><b>' + esc(r.name) + '</b>：' + esc(r.why) + '</p><div class="meta"><a href="' + esc(safeUrl(r.url)) + '" target="_blank" rel="noopener noreferrer">GitHub</a>' + (r.go && byId(r.go) ? ' · <a href="#" data-go="' + esc(r.go) + '">一鍵部署面板</a>' : '') + '</div></div>').join('');
    $('#tlWrap').addEventListener('click', e => { const a = e.target.closest('a[data-go]'); if (a) { e.preventDefault(); openPanel(a.dataset.go); } });
    // 洩露 / 隱私
    const L = LD.leak, Pv = LD.privacy;
    $('#leakCard').innerHTML = '<h2>洩露資料告訴我們什麼</h2><p style="font-size:14px">' + esc(L.summary) + '</p><b>對規避方的啟示</b><ul>' + L.lessons.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><div class="b-src">' + L.src.map(s => '<a href="' + esc(safeUrl(s.u)) + '" target="_blank" rel="noopener noreferrer">' + esc(s.t) + '</a>').join('') + '</div>';
    $('#privCard').innerHTML = '<h2>實名網絡：會被看到什麼、怎麼保護自己</h2><b>可能被看到</b><ul>' + Pv.visible.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><b>法規與案例（有來源者）</b><ul>' + Pv.law.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><b>自保</b><ul>' + Pv.defence.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p class="fine">' + esc(Pv.note) + '</p>';
  }

  /* ============ AI 搜尋 ============ */
  const FALLBACK_MODELS = [
    { id: 'gemini:gemini-3.5-flash', label: 'Gemini 3.5 Flash（免費額度）', group: 'free' }, { id: 'gemini:gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite（免費額度）', group: 'free' },
    { id: 'gemini:gemini-3-flash-preview', label: 'Gemini 3 Flash Preview（免費額度）', group: 'free' }, { id: 'gemini:gemini-2.5-pro', label: 'Gemini 2.5 Pro（舊版，限額）', group: 'free' },
    { id: 'gemini:gemini-2.5-flash', label: 'Gemini 2.5 Flash', group: 'free' }, { id: 'gemini:gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', group: 'free' },
    { id: 'cf:@cf/openai/gpt-oss-120b', label: 'Workers AI · gpt-oss-120b', group: 'free' }, { id: 'cf:@cf/qwen/qwen3-30b-a3b-fp8', label: 'Workers AI · Qwen3 30B', group: 'free' },
    { id: 'or:inclusionai/ling-3.2-flash:free', label: 'OpenRouter · Ling 3.2 Flash :free', group: 'free' },
    { id: 'claude:claude-opus-5-5', label: 'Claude Opus 5.5（付費 API）', group: 'pro' }, { id: 'claude:claude-sonnet-5-5', label: 'Claude Sonnet 5.5（付費 API）', group: 'pro' }, { id: 'claude:claude-haiku-5-5', label: 'Claude Haiku 5.5（付費 API）', group: 'pro' }
  ];
  const API = () => (CFG.API_BASE || '').replace(/\/$/, '');
  const authHdr = () => ({ 'Content-Type': 'application/json', 'X-Access': store.get('dn_pw') || '' });
  async function initAsk() {
    const sel = $('#askModel'); let models = FALLBACK_MODELS.map(m => Object.assign({ available: null }, m));
    if (/CHANGE-ME/.test(API())) $('#askNote').textContent = '⚠ 尚未設定 Worker 網址：請把 site/config.js 的 API_BASE 改成你的 Worker 網址（部署後 Cloudflare 會給你）。';
    else try { const r = await fetch(API() + '/api/models', { headers: authHdr() }); if (r.ok) { const j = await r.json(); if (j.models && j.models.length) models = j.models; } } catch (e) { $('#askNote').textContent = '連不到 Worker（' + API() + '），顯示預設清單。'; }
    const opt = m => '<option value="' + esc(m.id) + '"' + (m.available === false ? ' disabled' : '') + '>' + esc(m.label + (m.available === false ? '（未設定金鑰）' : '')) + '</option>';
    sel.innerHTML = '<optgroup label="免費">' + models.filter(m => m.group === 'free').map(opt).join('') + '</optgroup><optgroup label="進階（需另付 API 費用）">' + models.filter(m => m.group === 'pro').map(opt).join('') + '</optgroup>';
    const first = models.find(m => m.group === 'free' && m.available !== false); if (first) sel.value = first.id;
    $('#askForm').addEventListener('submit', async e => {
      e.preventDefault(); const q = $('#askQ').value.trim(); if (!q) return;
      const box = $('#answer'), tx = $('#ansText'); box.hidden = false; tx.textContent = '爬蟲出動中…（GitHub 搜尋 → Jina Reader 轉 Markdown → 模型整理）'; $('#ansSrc').innerHTML = ''; $('#ansGo').innerHTML = ''; $('#askBtn').disabled = true;
      try {
        const r = await fetch(API() + '/api/search', { method: 'POST', headers: authHdr(), body: JSON.stringify({ q, model: sel.value }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
        await typeOut(tx, j.answer || '（沒有回答）');
        $('#ansSrc').innerHTML = (j.sources || []).map(s => '<a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title || s.url) + '</a>').join('');
        $('#ansGo').innerHTML = (j.suggest || []).filter(byId).map(id => '<button class="btn pink mini" data-go="' + esc(id) + '">去部署：' + esc(byId(id).name) + ' ✈</button>').join('');
      } catch (err) { tx.textContent = '出錯了：' + err.message + '\n請確認 Worker 已部署、config.js 的 API_BASE 正確、所選模型的金鑰已設定。'; }
      $('#askBtn').disabled = false;
    });
    $('#ansGo').addEventListener('click', e => { const b = e.target.closest('button[data-go]'); if (b) openPanel(b.dataset.go); });
  }
  async function typeOut(el, text) {
    el.textContent = ''; if (reduce) { el.textContent = text; return; } el.classList.add('typing');
    const step = Math.max(2, Math.ceil(text.length / 400)); for (let i = 0; i < text.length; i += step) { el.textContent = text.slice(0, i + step); await sleep(14); }
    el.classList.remove('typing');
  }

  /* ============ 一鍵部署面板 ============ */
  let S = null;
  const TABS = [['server', '伺服器一鍵部署腳本'], ['v2rayng', 'v2rayNG'], ['nekobox', 'NekoBox'], ['flclash', 'FlClash'], ['clashparty', 'Clash Party'], ['clashverge', 'Clash Verge Rev'], ['singbox', 'sing-box'], ['uninstall', '解除安裝']];
  const IMPORT_HINT = {
    v2rayng: '開啟 v2rayNG → 右上「＋」→「掃描 QR 碼」或「從剪貼簿匯入」。',
    nekobox: '開啟 NekoBox → 右上「＋」→「掃描二維碼」或「從剪貼簿導入」。',
    flclash: 'FlClash → 設定檔 →「＋」→「URL／檔案」匯入；或貼上伺服器腳本印出的臨時訂閱網址（10 分鐘內）。',
    clashparty: 'Clash Party → 訂閱 → 導入 →「本地檔案」或貼上臨時訂閱網址。',
    clashverge: 'Clash Verge Rev → 訂閱 → 新建 →「Local」貼上 YAML 或選檔；或貼臨時訂閱網址。',
    singbox: '給 sing-box 系客戶端（官方 sing-box、Throne 等）匯入設定；需 sing-box ≥ 1.12。'
  };
  function openPanel(id) {
    const P = window.DN_DATA.protos[id], d = byId(id); if (!P || !d) return;
    const g = DNGEN.defaults(id); S = { id, p: Object.assign({}, g), given: {}, tab: 'server' };
    $('#pTitle').textContent = d.name; $('#pRepo').href = safeUrl(d.repo);
    const conf = { verified: ['欄位依官方文件整理（未經實機）', 'cold'], 'best-effort': ['部分欄位未驗證', 'nova'], unverified: ['⚠ 欄位未驗證：請先在測試機試跑', 'bomb'], manual: ['半自動：需互動精靈', 'bomb'] }[d.deploy.conf];
    $('#pBadges').innerHTML = tagHtml(d) + '<span class="tag ' + conf[1] + '">' + esc(conf[0]) + '</span>' + (TRUST_TXT[TRUST[id]] ? '<span class="tag ' + TRUST_TXT[TRUST[id]][1] + '">' + esc(TRUST_TXT[TRUST[id]][0]) + '</span>' : '');
    $('#pSupport').innerHTML = Object.keys(CLI_NAME).map(k => { const s = d.clients[k] || { s: 'u' }; return '<div class="sup"><b>' + CLI_NAME[k] + '</b><span class="mk ' + s.s + '">' + ({ y: '✓', n: '✗', p: '需插件', u: '？' }[s.s]) + (s.c === 'l' && s.s === 'y' ? '〜' : '') + '</span> <span style="color:var(--dim)">' + esc(s.v || '') + '</span></div>'; }).join('');
    const m = P.meta, f = [];
    f.push('<div class="fld"><label>端口（必填，1–65535）</label><div class="row"><input id="fPort" type="number" min="1" max="65535" value="' + S.p.port + '"><button class="btn mini" id="fRnd" type="button">🎲 隨機高位</button></div></div>');
    if (m.domain) f.push('<div class="fld"><label>網域（必填，已解析到 VPS）</label><input id="fDomain" type="text" placeholder="example.com"></div>');
    if (m.sni && !m.domain) f.push('<div class="fld"><label>目標網站 / SNI（Reality 偽裝）</label><input id="fSni" type="text" value="' + esc(S.p.sni) + '" list="sniList"><datalist id="sniList"><option value="www.microsoft.com"><option value="www.apple.com"><option value="www.samsung.com"><option value="addons.mozilla.org"><option value="www.amd.com"></datalist></div>');
    if (m.hop) f.push('<div class="fld"><label>跳躍端口範圍（UDP）</label><input id="fHop" type="text" value="' + esc(S.p.hop) + '"></div>');
    f.push('<div class="fld"><label>伺服器 IP（選填；留空由腳本自動偵測）</label><input id="fHost" type="text" placeholder="1.2.3.4"></div>');
    $('#pForm').innerHTML = f.join('');
    const vars = DNGEN.usedVars(id);
    $('#pVars').innerHTML = vars.length ? '<details><summary>跑完伺服器腳本後，可把它印出的值貼在這裡，讓下方客戶端內容與 QR 碼變成可直接用（選填）</summary><div class="vg">' + vars.map(v => '<div class="fld"><label>' + esc(v) + '</label><input type="text" data-v="' + esc(v) + '" placeholder="' + esc(v) + '"></div>').join('') + '</div></details>' : '';
    $('#pForm').oninput = e => { const t = e.target; if (t.id === 'fPort') S.p.port = t.value; if (t.id === 'fDomain') S.p.domain = t.value.trim(); if (t.id === 'fSni') S.p.sni = t.value.trim(); if (t.id === 'fHop') S.p.hop = t.value.trim(); if (t.id === 'fHost') S.p.host = t.value.trim(); renderPanel(); };
    $('#fRnd').onclick = () => { const cf = [2053, 2083, 2087, 2096, 8443]; S.p.port = m.hostIsDomain ? cf[Math.floor(Math.random() * cf.length)] : (m.hop ? 30001 + Math.floor(Math.random() * 30000) : DNGEN.randomPort()); $('#fPort').value = S.p.port; renderPanel(); };
    $('#pVars').oninput = e => { const v = e.target.dataset && e.target.dataset.v; if (v) { S.given[v] = e.target.value.trim(); renderPane(); } };
    $('#pTabs').innerHTML = TABS.map(t => '<button data-t="' + t[0] + '" class="' + (t[0] === 'server' ? 'on' : '') + '">' + t[1] + '</button>').join('');
    $('#pTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.tab = b.dataset.t; $('#pTabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderPane(); };
    const pn = $('#panel'); pn.hidden = false; pn.scrollTop = 0; document.body.style.overflow = 'hidden';
    renderPanel();
  }
  function closePanel() { $('#panel').hidden = true; document.body.style.overflow = ''; }
  $('#pClose').onclick = closePanel; $('#panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
  document.addEventListener('click', e => { const b = e.target.closest('button.go'); if (b) { e.stopPropagation(); openPanel(b.dataset.id); } });
  function renderPanel() {
    S.r = DNGEN.render(S.id, S.p, S.given);
    $('#pWarn').innerHTML = S.r.warnings.map(w => '<div class="w ' + (w.lv === 'err' ? 'err' : w.lv === 'warn' ? 'warn' : '') + '">' + esc(w.t) + '</div>').join('') + S.r.tips.map(t => '<div class="w">' + esc(t) + '</div>').join('');
    renderPane();
  }
  function miniHL(text) {
    const e = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return e.replace(/(^|\s)(#.*$)|("(?:[^"\\\n]|\\.)*")|(\$\{?\w+\}?)/gm, (m, pre, c, str, v) => c ? pre + '<span class="hl-c">' + c + '</span>' : str ? '<span class="hl-s">' + str + '</span>' : '<span class="hl-v">' + v + '</span>');
  }
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1500); }
  async function copyText(t) { try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e2) { } a.remove(); } toast('已複製 ✓'); }
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function renderPane() {
    const r = S.r, P = window.DN_DATA.protos[S.id], dir = P.meta.dir, t = S.tab; let text, lang, fname, hint = '', qr = false;
    if (t === 'server') { text = r.server; lang = 'bash'; fname = 'deploy-' + dir + '.sh'; hint = '在全新 Debian 12／Ubuntu 22.04+ 的 VPS 以 root 執行：貼上整段，或存成檔案後 bash ' + fname + '。腳本結束會自動印出各客戶端的連結、QR 碼與 YAML，並寫入 /root/' + dir + '-clients/。'; }
    else if (t === 'uninstall') { text = r.uninstall; lang = 'bash'; fname = 'uninstall-' + dir + '.sh'; hint = '部署時也會自動存一份在 /root/' + dir + '-clients/uninstall.sh。'; }
    else if (t === 'v2rayng') { text = r.files.v2rayng; lang = 'plaintext'; fname = 'v2rayng.txt'; hint = IMPORT_HINT.v2rayng; qr = !!(P.meta.qr && P.meta.qr.v2rayng); }
    else if (t === 'nekobox') { text = r.files.nekobox; lang = 'plaintext'; fname = 'nekobox.txt'; hint = IMPORT_HINT.nekobox; qr = !!(P.meta.qr && P.meta.qr.nekobox); }
    else if (t === 'singbox') { text = r.files.singbox; lang = DNGEN.isUnsupported(text) ? 'plaintext' : 'json'; fname = 'singbox.json'; hint = IMPORT_HINT.singbox; }
    else { text = r.files.mihomo; lang = DNGEN.isUnsupported(text) ? 'plaintext' : 'yaml'; fname = 'mihomo-' + t + '.yaml'; hint = IMPORT_HINT[t] + '（三個 Clash 系客戶端使用同一份 mihomo 設定；含 fake-ip DNS 防洩漏與基本分流）'; }
    const unsup = DNGEN.isUnsupported(text) && t !== 'server' && t !== 'uninstall';
    const firstLine = (text || '').split('\n')[0];
    const placeholder = /<[^>]+>/.test(firstLine) && !/^不支援/.test(text);
    $('#pPane').innerHTML = '<div class="pane-bar"><button class="big" id="cpy">一鍵複製</button><button class="btn" id="dl">下載 ' + esc(fname) + '</button></div>' +
      '<p class="hint">' + esc(unsup ? '此客戶端不支援這個協議，見下方說明。' : hint) + '</p>' + (t !== 'server' && t !== 'uninstall' && /<[A-Z0-9_]+>/.test(text) ? '<p class="hint" style="color:var(--warn)">含 &lt;…&gt; 的欄位要以伺服器腳本最後輸出的為準（例如 Reality 公鑰）；可貼到上方「伺服器輸出值」自動填入。</p>' : '') +
      '<pre class="code"><code id="codeEl"></code></pre><div id="qrWrap"></div>';
    const el = $('#codeEl');
    if (window.hljs && lang !== 'plaintext') { try { el.innerHTML = hljs.highlight(text, { language: lang }).value; el.classList.add('hljs'); } catch (e) { el.innerHTML = miniHL(text); } }
    else if (lang === 'plaintext') el.textContent = text; else el.innerHTML = miniHL(text);
    $('#cpy').onclick = function () { copyText(text); this.classList.add('done'); this.textContent = '已複製 ✓'; setTimeout(() => { this.classList.remove('done'); this.textContent = '一鍵複製'; }, 1500); };
    $('#dl').onclick = () => download(fname, text);
    if (qr && !unsup) {
      const link = firstLine.trim(), w = $('#qrWrap');
      if (/^[a-z0-9+]+:\/\//i.test(link)) {
        w.innerHTML = '<div class="qrbox"><div class="q" id="qrEl"></div><div class="hint">' + (placeholder ? 'QR 碼目前是「模板」，尚未含伺服器產生的金鑰；請貼上伺服器輸出值，或直接掃伺服器終端機印出的 QR 碼。' : '用客戶端掃描匯入。') + '</div></div>';
        if (window.QRCode) { try { new QRCode($('#qrEl'), { text: link, width: 200, height: 200, correctLevel: QRCode.CorrectLevel.L }); } catch (e) { $('#qrEl').innerHTML = '<span style="color:#000;line-height:1.4;font-size:12px;display:block;width:200px">連結太長，無法產生 QR；請複製連結匯入。</span>'; } }
        else $('#qrEl').innerHTML = '<span style="color:#000;line-height:1.4;font-size:12px;display:block;width:200px">QR 函式庫載入失敗（網路不通 cdnjs）。請複製連結，或掃伺服器終端機的 QR 碼。</span>';
      }
    }
  }

  /* ============ 啟動 ============ */
  if (store.get('dn_ok') !== '1') { /* 一般訪客只看到博客 */ }
})();
