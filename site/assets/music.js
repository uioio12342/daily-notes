/* 背景音樂：用 Web Audio 即時合成鋼琴音色，不載入任何音樂檔。
   曲目：①薩替 Gymnopédie 風格即興（原創）②貝多芬〈給愛麗絲〉（公版，簡化改編）③夜航隨機鋼琴（原創生成）。
   另可用「我的音樂」播放你自己電腦上的檔案（只在瀏覽器本機播放，不會上傳）。
   瀏覽器規定音樂不能自動播放，所以在進入機場頁（使用者操作）之後才開始。 */
(function () {
  'use strict';
  let ctx, master, wet, timer = null, playing = false, vol = 0.5, idx = -1, order = [], myAudio = null, myList = [], myIdx = 0, mode = 'synth';
  const $ = s => document.querySelector(s);
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const n = (name) => { const m = name.match(/^([A-G])(#|b)?(\d)$/); return 12 * (+m[3] + 1) + N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = vol; master.connect(ctx.destination);
    // 簡易殘響：以衰減雜訊當脈衝響應
    const len = ctx.sampleRate * 2.6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = buf; wet = ctx.createGain(); wet.gain.value = 0.38; conv.connect(wet); wet.connect(master);
    master.__conv = conv;
  }
  function note(midi, t, dur, v) {
    const f = mtof(midi), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, 1200 + f * 3);
    const peak = (v || 0.5) * 0.22 * (midi < 50 ? 1.15 : 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.6, dur * 1.7));
    [[1, 'sine', 1], [2, 'triangle', 0.32], [3, 'sine', 0.14], [4, 'sine', 0.06]].forEach(p => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = p[1]; o.frequency.value = f * p[0] * (1 + (Math.random() - 0.5) * 0.002);
      og.gain.value = p[2]; o.connect(og); og.connect(lp); o.start(t); o.stop(t + Math.max(0.7, dur * 1.7) + 0.1);
    });
    lp.connect(g); g.connect(master); g.connect(master.__conv);
  }

  /* ---- 曲目：每首回傳「下一段要排程的事件」，由排程器逐段呼叫 ---- */
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const TRACKS = [
    { name: 'Gymnopédie 風格（原創即興）', make() {
        const bpm = 62, b = 60 / bpm, scale = ['F#4', 'A4', 'B4', 'C#5', 'D5', 'E5', 'F#5', 'A5'].map(n); let bar = 0, pos = 3;
        return t => {
          const g = bar % 2 === 0, bass = n(g ? 'G2' : 'D2'), ch = g ? ['B3', 'D4', 'F#4'] : ['A3', 'D4', 'F#4'];
          note(bass, t, b * 1.2, 0.55); ch.forEach(c => note(n(c), t + b, b * 1.8, 0.3)); ch.forEach(c => note(n(c), t + 2 * b, b * 1.6, 0.26));
          if (bar >= 2 && bar % 2 === 0) { pos = Math.max(0, Math.min(scale.length - 1, pos + pick([-2, -1, 1, 2]))); note(scale[pos], t, b * 2.8, 0.55); }
          else if (bar >= 2 && Math.random() < 0.45) { pos = Math.max(0, Math.min(scale.length - 1, pos + pick([-1, 1]))); note(scale[pos], t + b * 1.5, b * 1.6, 0.45); }
          bar++; return b * 3;
        };
      } },
    { name: '貝多芬〈給愛麗絲〉（簡化改編）', make() {
        const u = 0.17, A = (name, at, d, v) => ({ m: n(name), at, d, v });
        const th = [A('E5', 0, 1), A('D#5', 1, 1), A('E5', 2, 1), A('D#5', 3, 1), A('E5', 4, 1), A('B4', 5, 1), A('D5', 6, 1), A('C5', 7, 1), A('A4', 8, 2.4), A('C4', 10, 1), A('E4', 11, 1), A('A4', 12, 1), A('B4', 13, 2.4),
          A('E4', 15, 1), A('G#4', 16, 1), A('B4', 17, 1), A('C5', 18, 2.4), A('E4', 20, 1), A('E5', 21, 1), A('D#5', 22, 1), A('E5', 23, 1), A('D#5', 24, 1), A('E5', 25, 1), A('B4', 26, 1), A('D5', 27, 1), A('C5', 28, 1),
          A('A4', 29, 2.4), A('C4', 31, 1), A('E4', 32, 1), A('A4', 33, 1), A('B4', 34, 2.4), A('E4', 36, 1), A('C5', 37, 1), A('B4', 38, 1), A('A4', 39, 4)];
        const bass = [A('A2', 8, 3), A('E2', 15, 3), A('A2', 18, 3), A('A2', 29, 3), A('E2', 34, 3), A('A2', 39, 6)];
        return t => { th.forEach(e => note(e.m, t + e.at * u, e.d * u, 0.55)); bass.forEach(e => note(e.m, t + e.at * u, e.d * u, 0.4)); return 50 * u + 2.5; };
      } },
    { name: '夜航隨機鋼琴（原創生成）', make() {
        const roots = [n('C4'), n('D4'), n('A3'), n('F4'), n('G3')], modes = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 5, 7, 9]];
        const root = pick(roots), sc = pick(modes), b = 0.62 + Math.random() * 0.25; let last = 5;
        return t => {
          const k = 4 + Math.floor(Math.random() * 4);
          for (let i = 0; i < k; i++) { last = Math.max(0, Math.min(14, last + pick([-2, -1, -1, 1, 1, 2]))); const oct = Math.floor(last / 5), deg = last % 5; if (Math.random() < 0.82) note(root + 12 * (oct - 1) + sc[deg] + 12, t + i * b * pick([1, 1, 1.5]), b * 2.2, 0.35 + Math.random() * 0.3); }
          note(root - 24 + sc[pick([0, 2, 3])], t, b * 3, 0.45); if (Math.random() < 0.5) note(root - 12 + sc[pick([0, 1, 2])], t + b * 2, b * 2.4, 0.32);
          return k * b * 1.15 + 1.2;
        };
      } }
  ];

  let nextT = 0, gen = null, until = 0;
  function pump() {
    if (!ctx || !playing) return;
    while (nextT < ctx.currentTime + 0.35) {
      if (!gen) { nextTrackSetup(); }
      const dur = gen(Math.max(nextT, ctx.currentTime + 0.05)); nextT = Math.max(nextT, ctx.currentTime + 0.05) + dur;
      if (ctx.currentTime > until) { gen = null; nextT += 1.8; }
    }
  }
  function nextTrackSetup() {
    if (!order.length) order = TRACKS.map((_, i) => i).sort(() => Math.random() - 0.5);
    idx = order.shift(); gen = TRACKS[idx].make(); until = ctx.currentTime + (idx === 1 ? 5 : 75) + Math.random() * 20; label();
  }
  function label() { const el = $('#mpName'); if (!el) return; el.textContent = mode === 'my' ? (myList[myIdx] ? myList[myIdx].name : '我的音樂') : (playing && idx >= 0 ? TRACKS[idx].name : '背景音樂（已暫停）'); }

  function setPlaying(on) {
    playing = on; const btn = $('#mpPlay'); if (btn) btn.textContent = on ? '❚❚' : '▶';
    $('#mp') && $('#mp').classList.toggle('on', on);
    if (mode === 'my') { if (myAudio) { on ? myAudio.play().catch(() => { }) : myAudio.pause(); } label(); return; }
    if (!ctx) init(); if (!ctx) return;
    if (on) { ctx.resume(); if (!timer) { nextT = ctx.currentTime + 0.1; timer = setInterval(pump, 120); } pump(); }
    else { if (timer) { clearInterval(timer); timer = null; } ctx.suspend(); }
    label();
  }
  function skip() { if (mode === 'my') { if (myList.length) playMy((myIdx + 1) % myList.length); return; } gen = null; if (ctx) { nextT = ctx.currentTime + 0.1; } if (!playing) setPlaying(true); else pump(); }
  function playMy(i) {
    myIdx = i; if (!myAudio) { myAudio = new Audio(); myAudio.addEventListener('ended', () => playMy((myIdx + 1) % myList.length)); }
    myAudio.src = myList[i].url; myAudio.volume = vol; mode = 'my'; if (ctx) ctx.suspend(); if (timer) { clearInterval(timer); timer = null; }
    playing = true; myAudio.play().catch(() => { }); $('#mpPlay').textContent = '❚❚'; $('#mp').classList.add('on'); label();
  }
  function setVol(v) { vol = v; store.set('dn_vol', String(v)); if (master) master.gain.value = v; if (myAudio) myAudio.volume = v; }

  function build() {
    if ($('#mp')) return;
    const d = document.createElement('div'); d.id = 'mp'; d.className = 'mp'; d.hidden = true;
    d.innerHTML = '<button id="mpPlay" class="mp-b" title="播放／暫停">▶</button><button id="mpNext" class="mp-b" title="下一首">⏭</button>' +
      '<span id="mpName" class="mp-name">背景音樂</span><input id="mpVol" type="range" min="0" max="1" step="0.02" title="音量">' +
      '<label class="mp-b mp-my" title="播放你電腦上的音樂檔（只在本機播放，不會上傳）">我的音樂<input id="mpFile" type="file" accept="audio/*" multiple hidden></label>' +
      '<button id="mpSyn" class="mp-b" title="回到內建鋼琴" hidden>內建</button>';
    (document.getElementById('hub') || document.body).appendChild(d);
    const v = parseFloat(store.get('dn_vol')); if (!isNaN(v)) vol = Math.max(0, Math.min(1, v)); $('#mpVol').value = vol;
    $('#mpPlay').onclick = () => setPlaying(!playing); $('#mpNext').onclick = skip; $('#mpVol').oninput = e => setVol(parseFloat(e.target.value));
    $('#mpFile').onchange = e => { const fs = Array.from(e.target.files || []); if (!fs.length) return; myList.forEach(x => URL.revokeObjectURL(x.url)); myList = fs.map(f => ({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) })); $('#mpSyn').hidden = false; playMy(0); };
    $('#mpSyn').onclick = () => { if (myAudio) myAudio.pause(); mode = 'synth'; $('#mpSyn').hidden = true; setPlaying(true); };
  }
  window.DN_MUSIC = {
    start() { build(); $('#mp').hidden = false; if (!playing && store.get('dn_music') !== 'off') setPlaying(true); },
    pause() { if (playing) setPlaying(false); const m = $('#mp'); if (m) m.hidden = true; }
  };
  document.addEventListener('click', e => { if (e.target && e.target.id === 'mpPlay') store.set('dn_music', playing ? 'on' : 'off'); }, true);
})();
