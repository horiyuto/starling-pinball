(function (SP) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const KEY = 'starling-pinball-v2';
  const TABLE_IDS = Object.keys(SP.TABLES);
  const fmt = n => Math.floor(n).toLocaleString('ja-JP');

  // ---- 保存 ----
  const defaults = () => ({ seen: [], caught: [], hi: { akatsuki: [], yozora: [] }, settings: { sfx: true, bgm: true, vib: true, view: 'auto', speed: 'normal' }, table: 'akatsuki' });
  const SPEEDS = { slow: 0.6, normal: 0.75, fast: 1 };
  const speedOf = () => SPEEDS[data.settings.speed] || SPEEDS.normal;
  let data = defaults();
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && typeof d === 'object') {
      const def = defaults();
      data = {
        seen: Array.isArray(d.seen) ? d.seen : [], caught: Array.isArray(d.caught) ? d.caught : [],
        hi: Object.assign(def.hi, d.hi), settings: Object.assign(def.settings, d.settings),
        table: TABLE_IDS.includes(d.table) ? d.table : def.table
      };
    }
  } catch (e) { /* 壊れた保存データは無視 */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* プライベートモードなど */ } };
  const store = {
    seen(id) { if (!data.seen.includes(id)) { data.seen.push(id); persist(); } },
    caught(id) { store.seen(id); if (!data.caught.includes(id)) { data.caught.push(id); persist(); } }
  };

  // ---- 部品 ----
  const audio = new SP.Audio();
  audio.setSfx(data.settings.sfx); audio.setBgm(data.settings.bgm);
  const field = $('#playfield'), cv = $('#cv');
  const ren = new SP.Renderer(cv);
  ren.setView(data.settings.view);
  const ov = {}; for (const id of ['title', 'pause', 'tally', 'over', 'dex', 'help', 'settings']) ov[id] = $('#' + id);
  const show = (id, on = true) => ov[id].classList.toggle('show', on);
  const isOpen = id => ov[id].classList.contains('show');
  const modal = () => ['dex', 'help', 'settings'].find(isOpen);

  let g = null, scene = 'title', paused = false, dirty = true;

  function resize() {
    const r = field.getBoundingClientRect();
    ren.resize(Math.round(r.width), Math.round(r.height));
    dirty = true; viewLabel();
  }
  if (globalThis.ResizeObserver) new ResizeObserver(resize).observe(field);
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 200));

  // ---- ゲームの開始・終了 ----
  function newGame(tableId, live) {
    const game = new SP.Game(tableId, { store: live ? store : { seen() {}, caught() {} }, speed: speedOf() });
    if (live) game.on((e, d) => onEvent(game, e, d));
    return game;
  }
  function start(tableId) {
    audio.stop(); audio.unlock(); audio.sfx('start');
    data.table = tableId; persist();
    g = newGame(tableId, true);
    scene = 'play'; paused = false; releaseAll();
    for (const id of ['title', 'over', 'pause', 'tally']) show(id, false);
    document.body.dataset.scene = 'play';
    lastMsg = null; dirty = true;
  }
  function toTitle() {
    scene = 'title'; paused = false; releaseAll();
    g = newGame(data.table, false);
    for (const id of ['over', 'pause', 'tally']) show(id, false);
    buildTitle(); show('title');
    document.body.dataset.scene = 'title';
    audio.stop(); audio.resume(); dirty = true;
  }
  function pause() {
    if (scene !== 'play' || paused) return;
    paused = true; releaseAll(); buildToggles(); show('pause'); audio.suspend();
  }
  function resume() {
    if (!paused) return;
    paused = false; show('pause', false); audio.resume(); lastT = performance.now();
  }

  // ---- イベント → 音・振動 ----
  const VIB = { bumper: 12, sling: 10, mole: 15, kick: 40, launch: 20, nudge: 25, drain: 60, bossHit: 30, digHit: 12, tilt: [120, 60, 120], caught: [30, 40, 60], evolved: [30, 40, 60], extra: [40, 30, 40], stageClear: [30, 40, 60] };
  function onEvent(game, e, d) {
    if (game !== g) return;
    audio.sfx(e, d, game);
    const v = VIB[e];
    if (v && data.settings.vib && navigator.vibrate) { try { navigator.vibrate(v); } catch (x) { /* 未対応 */ } }
    if (e === 'over') setTimeout(() => { if (game === g) showOver(); }, 1400);
  }
  function bgmFor() {
    if (scene === 'title') return 'title';
    if (!g) return null;
    if (g.state === 'over') return 'over';
    if (g.state === 'tally') return null;
    if (g.where === 'stage') return 'stage';
    if (g.board && g.board.k === 'evolving') return null;
    if (g.mode) return 'mode';
    return g.tableId;
  }

  // ---- 入力：タッチ ----
  const touchEl = $('#touch'), btnMain = $('#btnMain'), hints = $$('#touch .hint');
  const held = new Map(); // pointerId / キー → 0:左 1:右
  const sideHeld = s => { for (const v of held.values()) if (v === s) return true; return false; };
  function press(id, side) {
    if (held.has(id)) return;
    held.set(id, side); hints[side].classList.add('on');
    if (g && scene === 'play' && !paused) g.flip(side, true);
  }
  function lift(id) {
    if (!held.has(id)) return;
    const s = held.get(id); held.delete(id);
    if (!sideHeld(s)) { hints[s].classList.remove('on'); if (g) g.flip(s, false); }
  }
  function releaseAll() {
    held.clear(); hints.forEach(h => h.classList.remove('on'));
    if (g) { g.flip(0, false); g.flip(1, false); }
    mainUp(true);
  }
  touchEl.addEventListener('pointerdown', e => {
    e.preventDefault();
    const r = touchEl.getBoundingClientRect();
    press(e.pointerId, e.clientX - r.left < r.width / 2 ? 0 : 1);
    try { touchEl.setPointerCapture(e.pointerId); } catch (x) { /* 古いブラウザ */ }
  });
  touchEl.addEventListener('pointermove', e => {
    const side = held.get(e.pointerId);
    if (side === undefined || e.pointerType !== 'touch') return;
    const r = touchEl.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2;
    if ((side === 0 && dx > 16) || (side === 1 && dx < -16)) {
      lift(e.pointerId); press(e.pointerId, 1 - side);
    }
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) touchEl.addEventListener(t, e => lift(e.pointerId));

  let btnHeld = false;
  function mainDown() {
    if (!g || scene !== 'play' || paused || btnHeld) return;
    btnHeld = true; btnMain.classList.add('down'); g.button(true);
  }
  function mainUp(cancel = false) {
    if (!btnHeld) return;
    btnHeld = false; btnMain.classList.remove('down');
    if (cancel && g && g.charging) {
      g.charging = false; g.plunge = 0; audio.chargeStop();
    } else if (g) g.button(false);
  }
  btnMain.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    try { btnMain.setPointerCapture(e.pointerId); } catch (x) { /* 古いブラウザ */ }
    mainDown();
  });
  btnMain.addEventListener('pointerup', () => mainUp());
  for (const t of ['pointercancel', 'lostpointercapture']) btnMain.addEventListener(t, () => mainUp(true));
  ov.tally.addEventListener('pointerdown', e => { e.preventDefault(); if (g && g.state === 'tally' && !paused) g.skipTally(); });

  // ---- 入力：キーボード ----
  const LEFT = ['ArrowLeft', 'KeyZ', 'KeyA'], RIGHT = ['ArrowRight', 'Slash', 'KeyM', 'KeyL'], MAIN = ['Space', 'ArrowDown', 'Enter'], NUDGE = ['ArrowUp', 'ShiftLeft', 'ShiftRight'];
  addEventListener('keydown', e => {
    if (!paused && !document.hidden) audio.unlock();
    const k = e.code, m = modal();
    if (m) { if (k === 'Escape') { e.preventDefault(); show(m, false); } return; }
    if (scene !== 'play') return;
    if (k === 'KeyP' || k === 'Escape') { e.preventDefault(); if (!e.repeat) paused ? resume() : pause(); return; }
    if (paused) return;
    const game = [...LEFT, ...RIGHT, ...MAIN, ...NUDGE].includes(k);
    if (!game) return;
    e.preventDefault();
    if (e.repeat) return;
    if (LEFT.includes(k)) press('k' + k, 0);
    else if (RIGHT.includes(k)) press('k' + k, 1);
    else if (MAIN.includes(k)) mainDown();
    else if (g.state === 'play') g.nudge();
  });
  addEventListener('keyup', e => {
    const k = e.code;
    if (LEFT.includes(k) || RIGHT.includes(k)) lift('k' + k);
    else if (MAIN.includes(k)) mainUp();
  });

  // ブラウザの拡大・スクロール・長押しメニューを止める
  document.addEventListener('touchmove', e => { if (!e.target.closest('.panel')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
  document.addEventListener('pointerdown', () => {
    if (!paused && !document.hidden) audio.unlock();
  }, { capture: true });

  function hidePage() {
    if (scene === 'play' && !paused) pause();
    else audio.suspend();
  }
  function showPage() { if (!paused && !document.hidden) audio.resume(); }
  document.addEventListener('visibilitychange', () => document.hidden ? hidePage() : showPage());
  addEventListener('pagehide', hidePage);
  addEventListener('pageshow', showPage);
  addEventListener('blur', () => { if (scene === 'play') pause(); });

  // ---- HUD ----
  const hud = { score: $('#score'), balls: $('#balls'), rank: $('#rank'), sub: $('#sub'), msg: $('#msg'), label: $('#btnMain span'),
    save: $('#save'), mission: $('#mission'), kick: $('#kick') };
  const shown = {};
  const set = (el, k, v, html) => { if (shown[k] !== v) { shown[k] = v; if (html) el.innerHTML = v; else el.textContent = v; } };
  let lastMsg = null, tallyKey = '';
  function updateHud() {
    if (!g || scene === 'title') return;
    set(hud.score, 'score', fmt(g.score));
    const left = Math.max(0, g.maxBalls - g.ballNo) + g.extra;
    set(hud.balls, 'balls', 'のこり<b>' + ('●'.repeat(Math.min(left, 5)) || '−') + '</b>', true);
    const R = SP.RANKS[g.rank];
    set(hud.rank, 'rank', '<i class="dot' + (R.c2 === 'rainbow' ? ' rainbow' : '') + '" style="--c:' + (R.c2 === 'rainbow' ? '#fff' : R.c2) + '"></i>' + R.name + ' ×' + R.mul, true);
    const m = g.mode;
    let sub;
    if (g.where === 'stage' && g.stage) sub = SP.STAGES[g.stage.kind].name;
    else if (m) sub = (m.kind === 'catch' ? 'ホカク' : 'シンカ') + ' のこり' + Math.max(0, Math.ceil(m.t)) + 'びょう';
    else sub = g.areaDef.name;
    if (g.bonusMul > 1) sub += '  ボーナス×' + g.bonusMul;
    set(hud.sub, 'sub', sub);
    const main = g.where === 'main' && !g.tilted;
    set(hud.save, 'save', main && g.save > 0 ? 'セーブ ' + Math.ceil(g.save) + '秒' : '');
    set(hud.kick, 'kick', main ? 'キック ' + (g.superKick ? '∞' : g.charge >= 1 ? 'OK' : Math.floor(g.charge * 100) + '%') : '');
    const progress = g.showerHits >= 5 ? '達成 +5万' : '星 ' + g.showerHits + '/5';
    const mission = !main ? '' : g.shower ? '流星 ×5  ' + progress + '  ' + Math.ceil(g.shower) + '秒'
      : '星をそろえよう  ' + '★'.repeat(g.stars.size) + '☆'.repeat(3 - g.stars.size);
    set(hud.mission, 'mission', g.tilted ? 'TILT' : g.where === 'stage' ? 'ボーナスステージ' : mission);
    hud.mission.classList.toggle('lit', main && g.shower > 0);
    // メッセージ
    const text = g.state === 'evoSelect' ? '左右でえらんで 中央ボタンで けってい' : g.message ? g.message.text : '';
    if (text !== lastMsg) {
      lastMsg = text;
      hud.msg.textContent = text; hud.msg.classList.toggle('show', !!text);
      if (text) { hud.msg.classList.remove('pop'); void hud.msg.offsetWidth; hud.msg.classList.add('pop'); }
    }
    // 中央ボタン
    const st = g.state;
    const lab = st === 'ready' ? (g.autoLaunch ? 'じどう' : 'はっしゃ') : st === 'evoSelect' ? 'けってい' : st === 'tally' ? 'スキップ' : st === 'over' ? '' : g.tilted ? 'TILT' : 'ゆらす';
    set(hud.label, 'label', lab);
    btnMain.classList.toggle('hot', (st === 'ready' && !g.autoLaunch) || st === 'evoSelect');
    btnMain.classList.toggle('off', st === 'over');
    btnMain.style.setProperty('--p', st === 'ready' ? g.plunge.toFixed(3) : '0');
    // 集計
    const y = g.tally, open = st === 'tally' && !!y;
    if (open !== isOpen('tally')) show('tally', open);
    if (open) {
      const key = y.i + '|' + y.tilted;
      if (key !== tallyKey) { tallyKey = key; drawTally(y); }
    } else tallyKey = '';
  }
  function drawTally(y) {
    const L = y.lines.length;
    $('#tallyTitle').textContent = y.tilted ? 'TILT…  ボーナスなし' : 'ボール' + g.ballNo + ' ボーナス';
    let h = '';
    y.lines.forEach((l, i) => { if (i < y.i) h += '<tr><th>' + l[0] + '</th><td>' + l[1] + '</td><td>' + fmt(l[2]) + '</td></tr>'; });
    if (y.i > L) h += '<tr class="sum"><th>ボーナス倍率</th><td></td><td>×' + y.mul + '</td></tr>';
    if (y.i > L + 1) h += '<tr class="total"><th>ごうけい</th><td></td><td>' + fmt(y.total) + '</td></tr>';
    $('#tallyRows').innerHTML = h;
  }

  // ---- タイトル ----
  function best(id) { const l = data.hi[id] || []; return l.length ? l[0].s : 0; }
  function buildTitle() {
    const box = $('#tables'); box.innerHTML = '';
    for (const id of TABLE_IDS) {
      const T = SP.TABLES[id], P = T.pal, b = document.createElement('button');
      b.className = 'table-card'; b.type = 'button';
      b.style.cssText = '--f1:' + P.floor1 + ';--f2:' + P.floor2 + ';--f3:' + P.floor3 + ';--w:' + P.wall2 + ';--l:' + P.lamp;
      b.innerHTML = '<b>' + T.name + '</b><small>' + T.sub + '</small><span class="best">ハイスコア ' + fmt(best(id)) + '</span><span class="go">あそぶ ▶</span>';
      b.addEventListener('click', () => start(id));
      b.addEventListener('pointerenter', () => { if (scene === 'title' && g.tableId !== id) { data.table = id; g = newGame(id, false); dirty = true; } });
      box.append(b);
    }
    const lg = $('#logoArt'), c = lg.getContext('2d');
    c.clearRect(0, 0, lg.width, lg.height);
    [[16, 40], [4, 92], [14, 148], [39, 200]].forEach(([id, x], i) => { if (data.caught.includes(id) || i < 3) SP.drawSprite(c, id, x, 30, 1.4, false, i % 2 === 1); });
  }

  // ---- ゲームオーバー ----
  function showOver() {
    if (!g || g.state !== 'over' || scene !== 'play') return;
    scene = 'over'; releaseAll();
    const list = data.hi[g.tableId] || (data.hi[g.tableId] = []);
    const entry = { s: g.score, c: g.total.catches, e: g.total.evos, d: Date.now() };
    list.push(entry); list.sort((a, b) => b.s - a.s); list.splice(5);
    const pos = list.indexOf(entry);
    persist();
    $('#overScore').textContent = fmt(g.score);
    $('#overNew').textContent = pos === 0 && g.score > 0 ? '★ ハイスコア! ★' : pos > 0 ? (pos + 1) + 'い に ランクイン!' : '';
    $('#overHi').innerHTML = list.map((h, i) => '<li' + (i === pos ? ' class="me"' : '') + '><span>' + fmt(h.s) + '</span><small>ホカク' + (h.c || 0) + ' シンカ' + (h.e || 0) + '</small></li>').join('');
    show('over');
  }

  // ---- ずかん ----
  function where(id) {
    const out = [];
    for (const T of Object.values(SP.TABLES)) for (const a of [...T.areas, T.special]) if (a.common.includes(id) || a.rare.includes(id)) out.push(a.name + (a.rare.includes(id) && !a.common.includes(id) ? '（めずらしい）' : ''));
    return [...new Set(out)];
  }
  function buildDex() {
    const grid = $('#dexGrid'); grid.innerHTML = '';
    let nc = 0, ns = 0;
    for (const cr of SP.CREATURES) {
      const caught = data.caught.includes(cr.id), seen = caught || data.seen.includes(cr.id);
      nc += caught; ns += seen;
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'dex-cell' + (caught ? ' caught' : seen ? ' seen' : '');
      const c = document.createElement('canvas'); c.width = c.height = 64;
      if (seen) SP.drawSprite(c.getContext('2d'), cr.id, 32, 32, 2, !caught);
      const n = document.createElement('span');
      n.textContent = String(cr.id).padStart(3, '0') + ' ' + (seen ? cr.name : '？？？');
      b.append(c, n);
      b.addEventListener('click', () => {
        $$('.dex-cell.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel');
        audio.sfx('ui');
        const info = $('#dexInfo');
        if (!seen) { info.textContent = 'No.' + cr.id + '  まだ 見つけていない。'; return; }
        let h = '<b>No.' + cr.id + ' ' + cr.name + '</b>';
        if (caught) {
          h += '<p>' + cr.text + '</p>';
          if (cr.next) h += '<p class="evo">シンカ → ' + (data.seen.includes(cr.next) ? SP.byId(cr.next).name : '？？？') + '</p>';
          const w = where(cr.id); if (w.length) h += '<p class="where">すむところ: ' + w.join('・') + '</p>';
          const p = SP.prevOf(cr.id); if (p && !w.length) h += '<p class="where">' + (data.caught.includes(p.id) ? p.name : '？？？') + ' から シンカする</p>';
        } else h += '<p>見かけたけれど まだ ホカクしていない。</p>';
        info.innerHTML = h;
      });
      grid.append(b);
    }
    $('#dexCount').textContent = 'ホカク ' + nc + ' ／ みつけた ' + ns + ' ／ ぜんぶで ' + SP.CREATURES.length;
    $('#dexInfo').textContent = '生き物をタップすると くわしく見られるよ';
  }

  // ---- せってい ----
  const TOGGLES = [['sfx', '効果音'], ['bgm', 'BGM'], ['vib', '振動']];
  function buildToggles() {
    for (const box of $$('[data-toggles]')) {
      box.innerHTML = '';
      for (const [k, label] of TOGGLES) {
        if (k === 'vib' && !navigator.vibrate) continue;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'toggle';
        b.setAttribute('aria-pressed', String(!!data.settings[k]));
        b.innerHTML = label + ' <em>' + (data.settings[k] ? 'ON' : 'OFF') + '</em>';
        b.addEventListener('click', () => {
          data.settings[k] = !data.settings[k]; persist();
          if (k === 'sfx') audio.setSfx(data.settings.sfx);
          if (k === 'bgm') audio.setBgm(data.settings.bgm);
          buildToggles(); audio.sfx('ui');
        });
        box.append(b);
      }
    }
    $('#viewSel').value = data.settings.view;
    $('#speedSel').value = data.settings.speed;
  }
  function setView(v) { data.settings.view = v; persist(); ren.setView(v); dirty = true; viewLabel(); $('#viewSel').value = v; }
  function viewLabel() { $('#btnView').textContent = ren.autoMode === 'full' ? '全体' : '拡大'; }

  // ---- ボタンの配線 ----
  for (const b of $$('[data-open]')) b.addEventListener('click', () => {
    const id = b.dataset.open; audio.sfx('ui');
    if (id === 'dex') buildDex(); if (id === 'settings') buildToggles();
    show(id); const p = ov[id].querySelector('.panel'); if (p) p.scrollTop = 0;
  });
  for (const b of $$('.ov .close')) b.addEventListener('click', () => { audio.sfx('ui'); show(b.closest('.ov').id, false); if (scene === 'title') buildTitle(); });
  $('#btnPause').addEventListener('click', () => { if (scene === 'play') paused ? resume() : pause(); });
  $('#btnResume').addEventListener('click', resume);
  $('#btnRestart').addEventListener('click', () => { if (confirm('さいしょから やりなおしますか？')) start(g.tableId); });
  $('#btnQuit').addEventListener('click', () => { if (confirm('タイトルにもどりますか？（スコアは記録されません）')) toTitle(); });
  $('#btnAgain').addEventListener('click', () => start(g.tableId));
  $('#btnTitle').addEventListener('click', toTitle);
  $('#btnView').addEventListener('click', () => { audio.sfx('ui'); setView(ren.autoMode === 'full' ? 'zoom' : 'full'); });
  $('#viewSel').addEventListener('change', e => setView(e.target.value));
  $('#speedSel').addEventListener('change', e => { data.settings.speed = e.target.value; persist(); if (g) g.speed = speedOf(); });
  $('#btnReset').addEventListener('click', () => {
    if (!confirm('ずかんとハイスコアを ぜんぶ けしますか？')) return;
    const s = data.settings; data = defaults(); data.settings = s; persist(); buildToggles(); buildTitle();
  });

  // ---- メインループ ----
  let lastT = performance.now();
  function frame(now) {
    let dt = (now - lastT) / 1000; lastT = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.05);
    if (g) {
      if (scene === 'play' && !paused) g.update(dt);
      if (!paused || dirty) { ren.draw(g, paused ? 0 : dt); dirty = false; }
    }
    updateHud();
    audio.meteor = scene === 'play' && g.state === 'play' && g.where === 'main' && !g.tilted && g.shower > 0;
    audio.music(bgmFor());
    requestAnimationFrame(frame);
  }

  resize();
  toTitle();
  requestAnimationFrame(frame);
  SP.app = { get game() { return g; }, get scene() { return scene; }, get paused() { return paused; }, start, toTitle, pause, resume, audio, ren, data: () => data };
})(globalThis.SP = globalThis.SP || {});
