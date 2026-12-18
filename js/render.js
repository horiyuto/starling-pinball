(function (SP) {
  'use strict';
  const W = 320, H = 640, TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic UI",system-ui,sans-serif';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  function star(c, x, y, R, r, rot = -Math.PI / 2, n = 5) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, d = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); }
  function chevron(c, x, y, s, dir) { c.beginPath(); c.moveTo(x - s, y - dir * s * 0.5); c.lineTo(x, y + dir * s * 0.5); c.lineTo(x + s, y - dir * s * 0.5); }
  function text(c, s, x, y, size, color, o = {}) {
    c.font = (o.weight || 'bold') + ' ' + size + 'px ' + FONT; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
    if (o.outline) { c.lineJoin = 'round'; c.lineWidth = o.outlineW || size * 0.28; c.strokeStyle = o.outline; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y);
  }
  function capsule(c, x0, y0, r0, x1, y1, r1) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.beginPath(); c.arc(x0, y0, r0, a + Math.PI / 2, a + Math.PI * 1.5); c.arc(x1, y1, r1, a - Math.PI / 2, a + Math.PI / 2); c.closePath();
  }
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // 盤面の見どころ（シンカの目標表示に使う）
  const TPOS = { loopL: [22, 252], loopR: [277, 252], catcher: [234, 215], star: [76, 220], moleL: [16, 420], moleR: [284, 420], bumper: [151, 160] };
  const SCREEN = { x: 100, y: 296, w: 100, h: 68 };
  const REVEAL = [4, 1, 3, 0, 5, 2];
  const STAGE_PAL = {
    hori: { floor1: '#22381a', floor2: '#3f6a24', floor3: '#7d9a3a', wall: '#f1e2b0', wall2: '#c99a5a', lamp: '#ffd23a', glow: '#fff3b0', accent: '#ff7a4a', ink: '#141f0c' },
    wisp: { floor1: '#0c0620', floor2: '#24124a', floor3: '#4a2a7a', wall: '#e0d4ff', wall2: '#9a7aff', lamp: '#9ad0ff', glow: '#e6f2ff', accent: '#ff7ad0', ink: '#07031a' }
  };

  class Renderer {
    constructor(cv) {
      this.cv = cv; this.ctx = cv.getContext('2d');
      this.view = 'auto'; this.cam = 0; this.key = ''; this.layer = null; this.t = 0; this.snap = true;
      this.cssW = 320; this.cssH = 640; this.dpr = 1;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    }
    resize(w, h) {
      this.cssW = Math.max(1, w); this.cssH = Math.max(1, h);
      this.fit();
    }
    setView(v) { this.view = v; this.fit(); }
    fit() {
      const sFull = Math.min(this.cssW / W, this.cssH / H), sZoom = Math.min(this.cssW / W, this.cssH / 360);
      const s = this.view === 'full' ? sFull : this.view === 'zoom' ? sZoom : (sFull >= 0.9 || sFull >= sZoom * 0.8 ? sFull : sZoom);
      this.scale = s;
      this.dpr = Math.min(globalThis.devicePixelRatio || 1, 2, 4 / s);
      this.k = s * this.dpr;
      this.cv.width = Math.round(this.cssW * this.dpr); this.cv.height = Math.round(this.cssH * this.dpr);
      this.cv.style.width = this.cssW + 'px'; this.cv.style.height = this.cssH + 'px';
      this.viewH = this.cssH / s; this.ox = (this.cssW - W * s) / 2;
      this.key = ''; this.snap = true;
    }
    get scrolls() { return this.viewH < H - 0.5; }
    get autoMode() { return this.view === 'auto' ? (this.scrolls ? 'zoom' : 'full') : this.view; }

    // ---- 静的レイヤー（台の床・壁・装飾） ----
    buildLayer(g) {
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(W * this.k); cv.height = Math.ceil(H * this.k);
      const c = cv.getContext('2d'); c.setTransform(this.k, 0, 0, this.k, 0, 0);
      const stage = g.where === 'stage', P = stage ? STAGE_PAL[g.stage.kind] : g.tbl.pal, T = g.T;
      c.fillStyle = P.ink; c.fillRect(0, 0, W, H);
      c.save(); c.beginPath();
      if (stage) { c.moveTo(8, 660); c.lineTo(8, 180); c.arc(150, 180, 142, Math.PI, TAU); c.lineTo(292, 660); }
      else { c.moveTo(8, 660); c.lineTo(8, 170); c.arc(161, 170, 153, Math.PI, TAU); c.lineTo(314, 660); }
      c.closePath(); c.clip();
      const gr = c.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, P.floor1); gr.addColorStop(0.55, P.floor2); gr.addColorStop(1, P.floor3);
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.035)';
      for (let y = 0; y < H; y += 16) for (let x = (y / 16 % 2) * 8; x < W; x += 16) { c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + 3, y); c.lineTo(x, y + 3); c.lineTo(x - 3, y); c.fill(); }
      seed = stage ? 7 : g.tableId === 'yozora' ? 3 : 5;
      for (let i = 0; i < 110; i++) {
        const x = rnd() * W, y = Math.pow(rnd(), 1.4) * H * 0.8, a = 0.15 + rnd() * 0.5 * (1 - y / H);
        c.globalAlpha = a; c.fillStyle = P.glow;
        if (rnd() < 0.12) { star(c, x, y, 2.6, 1.1); c.fill(); } else c.fillRect(x, y, 1.2, 1.2);
      }
      c.globalAlpha = 1;
      if (stage) this.stageFloor(c, g, P); else this.mainFloor(c, g, P);
      c.restore();
      // 下のエプロン
      c.fillStyle = mix(P.wall2, P.ink, 0.55);
      c.beginPath(); c.moveTo(0, 560); c.lineTo(8, 575); c.lineTo(70, 648); c.lineTo(0, 648); c.fill();
      c.beginPath();
      if (stage) { c.moveTo(292, 575); c.lineTo(230, 648); c.lineTo(320, 648); c.lineTo(320, 575); }
      else { c.moveTo(292, 575); c.lineTo(230, 648); c.lineTo(320, 648); c.lineTo(320, 622); c.lineTo(292, 622); }
      c.fill();
      // スリングの本体
      for (const p of [T.sl, T.sr]) { c.beginPath(); c.moveTo(...p[0]); c.lineTo(...p[1]); c.lineTo(...p[2]); c.closePath(); c.fillStyle = P.wall2; c.fill(); }
      // 壁
      const segs = T.w.segs.filter(s => !s.id && s !== T.gate);
      c.lineCap = 'round';
      for (const [col, add] of [[P.ink, 3.2], [P.wall, 0]]) {
        c.strokeStyle = col;
        for (const s of segs) { c.lineWidth = s.r * 2 + add; c.beginPath(); c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); c.stroke(); }
      }
      c.strokeStyle = mix(P.wall, '#ffffff', 0.6);
      for (const s of segs) { c.lineWidth = Math.max(0.8, s.r * 0.6); c.beginPath(); c.moveTo(s.ax - 0.6, s.ay - 0.6); c.lineTo(s.bx - 0.6, s.by - 0.6); c.stroke(); }
      text(c, stage ? SP.STAGES[g.stage.kind].name : g.tbl.name, 32, 628, 7, mix(P.wall, P.ink, 0.25), { weight: 'bold' });
      return cv;
    }
    mainFloor(c, g, P) {
      const T = g.T;
      // 島の稜線と水面
      c.save();
      for (const [base, offset, color] of [[430, 0, P.wall], [453, 48, P.floor1]]) {
        c.globalAlpha = 0.18; c.fillStyle = color;
        c.beginPath(); c.moveTo(8, 470);
        for (let x = 8; x <= 292; x += 4) c.lineTo(x, base + 15 * Math.sin((x + offset) / 29) + 6 * Math.sin(x / 10));
        c.lineTo(292, 470); c.fill();
      }
      c.fillStyle = P.glow;
      for (let i = 0; i < 60; i++) {
        c.globalAlpha = rnd() * 0.35;
        c.fillRect(62 + rnd() * 165, 471 + rnd() * 55, 2 + rnd() * 17, 1);
      }
      c.restore();
      c.fillStyle = 'rgba(0,0,0,.22)';
      c.fillRect(8, 170, 28, 184); c.fillRect(262, 175, 30, 179); c.fillRect(292, 190, 22, 432);
      // バンパーの下の星座の輪
      c.strokeStyle = P.glow; c.globalAlpha = 0.16; c.lineWidth = 1.5;
      circle(c, 151, 160, 64); c.stroke(); c.setLineDash([3, 5]); circle(c, 151, 160, 74); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.moveTo(118, 140); c.lineTo(184, 140); c.lineTo(151, 186); c.closePath(); c.stroke();
      c.globalAlpha = 1;
      // 矢印（消灯状態）とラベル
      c.lineWidth = 2.5; c.lineJoin = 'miter'; c.strokeStyle = 'rgba(255,255,255,.18)';
      for (const y of [300, 314, 328]) { chevron(c, 22, y, 7, -1); c.stroke(); }
      for (const y of [312, 326, 340]) { chevron(c, 277, y, 8, -1); c.stroke(); }
      for (const y of [600, 560, 520, 480, 440]) { chevron(c, 303, y, 6, -1); c.stroke(); }
      text(c, 'シンカ', 22, 286, 6.5, 'rgba(255,255,255,.55)');
      text(c, 'ホカク', 277, 298, 6.5, 'rgba(255,255,255,.55)');
      // 穴の飾り
      c.lineWidth = 2; c.strokeStyle = mix(P.wall2, P.floor1, 0.3);
      for (const [x, y, r] of [[234, 215, 17], [151, 240, 14], [22, 165, 14]]) { c.setLineDash([2.5, 2.5]); circle(c, x, y, r); c.stroke(); }
      c.setLineDash([]);
      // ビルボードの枠
      rrect(c, 95, 291, 110, 78, 7); c.fillStyle = P.ink; c.fill(); c.lineWidth = 2.5; c.strokeStyle = P.wall2; c.stroke();
      c.fillStyle = P.wall; for (const [x, y] of [[99, 295], [201, 295], [99, 365], [201, 365]]) { circle(c, x, y, 1.3); c.fill(); }
      // キックバックとセーブのくぼみ
      for (const x of [20, 280]) { circle(c, x, 562, 6); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill(); }
      star(c, 150, 604, 10, 4.2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
      text(c, 'セーブ', 150, 620, 6, 'rgba(255,255,255,.35)');
      // モグラの巣穴
      for (const [x, d] of [[8, 1], [292, -1]]) { c.beginPath(); c.ellipse(x, 420, 18, 20, 0, d > 0 ? -Math.PI / 2 : Math.PI / 2, d > 0 ? Math.PI / 2 : Math.PI * 1.5); c.fillStyle = 'rgba(40,20,10,.45)'; c.fill(); }
      void T;
    }
    stageFloor(c, g, P) {
      const S = g.stage;
      if (S.kind === 'hori') {
        c.fillStyle = 'rgba(255,255,200,.06)';
        seed = 11; for (let i = 0; i < 60; i++) { const x = 20 + rnd() * 260, y = 120 + rnd() * 420; c.fillRect(x, y, 1, 3); c.fillRect(x + 2, y + 1, 1, 2); }
        for (const it of S.items) { c.beginPath(); c.ellipse(it.c.x, it.c.y + 4, 13, 7, 0, 0, TAU); c.fillStyle = '#2a1a0e'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#8a5a2a'; c.stroke(); }
      } else {
        c.strokeStyle = 'rgba(200,180,255,.12)'; c.lineWidth = 1;
        for (let r = 30; r < 160; r += 26) { circle(c, 150, 230, r); c.stroke(); }
        for (const [x, y] of [[40, 200], [260, 200], [60, 380], [240, 380]]) { c.fillStyle = 'rgba(255,240,200,.25)'; c.fillRect(x - 2, y, 4, 10); c.fillStyle = 'rgba(160,200,255,.5)'; circle(c, x, y - 3, 3); c.fill(); }
      }
    }

    // ---- 毎フレーム ----
    draw(g, dt) {
      this.t += dt;
      const c = this.ctx, T = g.T;
      const P = g.where === 'stage' && g.stage ? STAGE_PAL[g.stage.kind] : g.tbl.pal;
      const key = [g.tableId, g.where, g.stage ? g.stage.kind : '', this.k].join('|');
      if (key !== this.key) { this.layer = this.buildLayer(g); this.key = key; this.snap = true; }
      const b = g.ball;
      let target = (H - this.viewH) / 2;
      if (this.scrolls) {
        const by = b ? b.y : H;
        target = clamp(by - this.viewH * 0.55, 0, H - this.viewH);
        if (g.state === 'ready' && g.where === 'main') target = H - this.viewH;
      }
      if (this.snap) { this.cam = target; this.snap = false; } else this.cam += (target - this.cam) * Math.min(1, dt * 8);
      let sx = 0, sy = 0;
      if (g.shake > 0 && !this.reduced.matches) { sx = (Math.random() - 0.5) * 5; sy = (Math.random() - 0.5) * 5; }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.cv.width, this.cv.height);
      const tx = Math.round((this.ox + sx * this.scale) * this.dpr), ty = Math.round((-this.cam + sy) * this.k);
      c.drawImage(this.layer, tx, ty);
      c.setTransform(this.k, 0, 0, this.k, tx, ty);
      if (g.where === 'stage') this.drawStage(c, g, P); else this.drawMain(c, g, P);
      this.drawLower(c, g, P, T);
      if (b) this.drawBall(c, g, b);
      this.drawFx(c, g, P);
    }

    drawLower(c, g, P, T) {
      for (const s of T.slings) {
        c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = s.flash > 0 ? '#ffffff' : P.lamp;
        c.beginPath(); c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); c.stroke();
      }
      for (const f of [T.fl, T.fr]) {
        const [x1, y1] = f.tip();
        capsule(c, f.px, f.py, f.r0 + 0.6, x1, y1, f.r1 + 0.6);
        c.fillStyle = f.dead ? '#8a8a96' : f.pressed ? '#fff' : P.wall; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke();
        c.lineWidth = 2.2; c.strokeStyle = f.dead ? '#666' : P.accent; c.lineCap = 'round';
        c.beginPath(); c.moveTo(f.px + (x1 - f.px) * 0.15, f.py + (y1 - f.py) * 0.15); c.lineTo(f.px + (x1 - f.px) * 0.72, f.py + (y1 - f.py) * 0.72); c.stroke();
        circle(c, f.px, f.py, 2.4); c.fillStyle = P.ink; c.fill();
      }
    }

    drawMain(c, g, P) {
      const T = g.main, t = this.t, blink = Math.sin(t * 10) > 0, m = g.mode;
      // ビルボード
      this.billboard(c, g, P);
      // 上のレーン
      const rc = SP.RANKS[g.rank], lc = rc.c2 === 'rainbow' ? 'hsl(' + (t * 200 % 360) + ',90%,60%)' : rc.c2;
      g.lanes.forEach((on, i) => {
        const x = [125, 155, 185][i];
        rrect(c, x - 4, 66, 8, 14, 3); c.fillStyle = on ? lc : 'rgba(0,0,0,.45)'; c.fill();
        c.lineWidth = 1; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.25)'; c.stroke();
      });
      // バンパー
      c.save();
      if (g.shower && !g.tilted && !this.reduced.matches) {
        c.strokeStyle = P.glow; c.lineWidth = 1.5;
        for (let i = 0; i < 9; i++) {
          const phase = (t * 0.68 + i / 9) % 1;
          const x = 60 + (i * 71 % 212) - phase * 46, y = 52 + phase * 204;
          c.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
          c.beginPath(); c.moveTo(x + 4, y - 18); c.lineTo(x, y); c.stroke();
          star(c, x, y, 3, 1); c.fillStyle = '#fff'; c.fill();
        }
        c.globalAlpha = 1;
      }
      const lit = T.bumpers.filter(bp => g.stars.has(bp.data));
      if (lit.length > 1) {
        c.beginPath(); for (const bp of lit) c.lineTo(bp.x, bp.y);
        c.closePath(); c.strokeStyle = P.glow; c.lineWidth = 2; c.stroke();
      }
      for (const bp of T.bumpers) {
        const fl = bp.flash > 0, r = bp.r + (fl ? 1.5 : 0);
        const on = g.stars.has(bp.data);
        const glow = c.createRadialGradient(bp.x, bp.y, r, bp.x, bp.y, 31);
        glow.addColorStop(0, (on ? P.glow : P.accent) + (on ? 'df' : '66'));
        glow.addColorStop(1, 'transparent');
        c.fillStyle = glow; c.fillRect(bp.x - 31, bp.y - 31, 62, 62);
        if (on || fl) {
          circle(c, bp.x, bp.y, 19 + (fl && !this.reduced.matches ? (0.16 - bp.flash) * 64 : 0));
          c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
        }
        circle(c, bp.x + 1.5, bp.y + 2.5, r); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
        circle(c, bp.x, bp.y, r + 1.5); c.fillStyle = P.ink; c.fill();
        circle(c, bp.x, bp.y, r); c.fillStyle = fl ? '#ffffff' : P.accent; c.fill();
        circle(c, bp.x, bp.y, r * 0.66); c.fillStyle = fl ? P.glow : P.lamp; c.fill();
        star(c, bp.x, bp.y, r * 0.52, r * 0.24, -Math.PI / 2 + (fl ? 0.3 : 0)); c.fillStyle = on ? '#fff' : P.ink; c.fill();
        c.strokeStyle = P.ink; c.lineWidth = 1; c.stroke();
      }
      c.restore();
      // ほしターゲット
      { const s = T.star, fl = s.flash > 0;
        star(c, s.x, s.y, 12, 5.5); c.fillStyle = P.ink; c.fill();
        star(c, s.x, s.y, 10, 4.5); c.fillStyle = fl ? '#fff' : P.lamp; c.fill();
        for (let i = 0; i < 2; i++) { circle(c, s.x - 4 + i * 8, s.y + 17, 2); c.fillStyle = (g.starHits > i || g.slotLit) ? P.lamp : 'rgba(0,0,0,.4)'; c.fill(); } }
      // ボーナス倍率の柱
      for (const [p, side] of [[T.bmL, 'L'], [T.bmR, 'R']]) {
        const next = g.lastBm !== side;
        circle(c, p.x, p.y, p.r + 2); c.fillStyle = P.ink; c.fill();
        circle(c, p.x, p.y, p.r); c.fillStyle = p.flash > 0 ? '#fff' : next && blink ? P.lamp : P.wall2; c.fill();
      }
      // モグラ
      for (const [p, side] of [[T.moleL, 'L'], [T.moleR, 'R']]) {
        const d = side === 'L' ? 1 : -1, bob = !p.on ? -d * 14 : p.flash > 0 ? -3 : Math.sin(t * 3 + d) * 1.2;
        c.save(); c.beginPath(); c.rect(side === 'L' ? 8 : 266, 395, 26, 50); c.clip();
        SP.drawSprite(c, 26, p.x + d * 9 + (p.on ? 0 : bob), p.y + (p.on ? bob : 0), 0.9, false, side === 'R');
        c.restore();
        const n = g.moles[side].n;
        for (let i = 0; i < 3; i++) { circle(c, p.x + d * (8 + i * 7), 448, 2.2); c.fillStyle = i < n ? P.lamp : 'rgba(0,0,0,.4)'; c.fill(); }
      }
      // 穴
      const catchReady = !m || g.mapArrow === 'R';
      this.hole(c, T.catcher.x, T.catcher.y, 12, catchReady, g.mapArrow === 'R' ? '#7affff' : P.lamp);
      this.hole(c, T.slot.x, T.slot.y, 9, T.slot.on, g.mapReady ? '#7affff' : P.accent);
      this.hole(c, T.evo.x, T.evo.y, 11, T.evo.on, '#c08aff');
      if (g.stageLit) text(c, 'ステージ', 151, 270, 7, blink ? P.accent : 'rgba(255,255,255,.4)', { outline: P.ink });
      // ループの矢印
      c.lineWidth = 2.6; c.lineJoin = 'miter';
      [300, 314, 328].forEach((y, i) => { if (i >= 3 - g.evoArrows) { c.strokeStyle = '#c08aff'; chevron(c, 22, y, 7, -1); c.stroke(); } });
      [312, 326, 340].forEach((y, i) => { if (i >= 3 - g.getArrows) { c.strokeStyle = P.lamp; chevron(c, 277, y, 8, -1); c.stroke(); } });
      if (g.mapArrow && blink) {
        const x = g.mapArrow === 'L' ? 22 : 277;
        c.strokeStyle = '#7affff'; c.lineWidth = 3; for (const y of [262, 272]) { chevron(c, x, y, 9, -1); c.stroke(); }
      }
      // シンカの目標
      if (m && m.kind === 'evo' && m.target && blink) {
        const [x, y] = TPOS[m.target];
        c.strokeStyle = '#c08aff'; c.lineWidth = 2; circle(c, x, y, 20); c.stroke();
        star(c, x, y - 26, 5, 2.2); c.fillStyle = '#e6d4ff'; c.fill();
      }
      // スピナー
      { const h = 6 * Math.cos(g.spinA * 4);
        c.fillStyle = P.ink; c.fillRect(262, 289, 30, 2);
        c.fillStyle = h > 0 ? P.lamp : P.wall2; c.fillRect(266, 290 - Math.abs(h) / 2, 22, Math.max(1.2, Math.abs(h))); }
      // キックバック（チャージ中は左右どちらも守る）
      const kickOn = g.superKick || g.charge >= 1;
      for (const x of [20, 280]) {
        circle(c, x, 562, 5); c.fillStyle = kickOn ? (blink || g.superKick ? '#7aff9a' : '#3a8a4a') : 'rgba(0,0,0,.4)'; c.fill();
        if (!kickOn) { c.beginPath(); c.arc(x, 562, 7.5, -Math.PI / 2, -Math.PI / 2 + TAU * g.charge); c.strokeStyle = '#7aff9a'; c.lineWidth = 2; c.stroke(); }
      }
      // セーブ
      if (g.save > 0 && (g.save > 3 || blink)) { star(c, 150, 604, 10, 4.2); c.fillStyle = P.lamp; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); }
      // 生き物（ホカクの的）
      if (T.creature.on && m) {
        // モニターの前に飛び出して 的になる
        const cr = T.creature, bob = Math.sin(t * 4) * 2;
        c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 6); circle(c, cr.x, cr.y, cr.r + 5); c.strokeStyle = P.lamp; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
        c.beginPath(); c.ellipse(cr.x, cr.y + 20, 16, 5, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
        SP.drawSprite(c, m.id, cr.x, cr.y + bob - 2, 1.35, cr.flash > 0);
      }
      // ゲートとプランジャー
      c.strokeStyle = P.wall2; c.lineWidth = 2; c.beginPath(); c.moveTo(292, 215); c.lineTo(314, 190); c.stroke();
      const top = 621 + (g.state === 'ready' ? g.plunge * 13 : 0);
      c.strokeStyle = '#c9c9d6'; c.lineWidth = 1.5; c.beginPath();
      for (let i = 0, n = 7; i <= n; i++) c.lineTo(303 + (i % 2 ? 4 : -4), top + 5 + (640 - top - 5) * i / n);
      c.stroke();
      rrect(c, 296, top, 14, 5, 1.5); c.fillStyle = P.accent; c.fill(); c.strokeStyle = P.ink; c.lineWidth = 1; c.stroke();
    }
    hole(c, x, y, r, lit, col) {
      if (lit) { c.globalAlpha = 0.3 + 0.3 * Math.sin(this.t * 8); circle(c, x, y, r + 6); c.fillStyle = col; c.fill(); c.globalAlpha = 1; }
      const gr = c.createRadialGradient(x, y - r * 0.3, 1, x, y, r);
      gr.addColorStop(0, '#000'); gr.addColorStop(1, '#2a2a3a');
      circle(c, x, y, r); c.fillStyle = gr; c.fill();
      c.lineWidth = 2; c.strokeStyle = lit ? col : 'rgba(255,255,255,.35)'; circle(c, x, y, r + 1); c.stroke();
    }

    // ---- ビルボード（盤面中央の小さな画面） ----
    billboard(c, g, P) {
      const S = SCREEN, t = this.t, m = g.mode, bd = g.board, cx = S.x + S.w / 2, cy = S.y + (S.h - 11) / 2;
      c.save(); c.beginPath(); c.rect(S.x, S.y, S.w, S.h); c.clip();
      let bar = null;
      if (g.state === 'evoSelect' && g.sel) {
        this.scene(c, g.areaDef, t, 0.55);
        const id = g.sel.list[g.sel.i];
        SP.drawSprite(c, id, cx, cy + Math.sin(t * 5) * 1.5, 1.6);
        text(c, '◀', S.x + 10, cy, 10, P.lamp, { outline: P.ink }); text(c, '▶', S.x + S.w - 10, cy, 10, P.lamp, { outline: P.ink });
        bar = SP.byId(id).name + '  ' + Math.ceil(g.sel.t);
      } else if (bd && bd.k === 'slot') {
        c.fillStyle = '#1a0f2a'; c.fillRect(S.x, S.y, S.w, S.h);
        const p = 1 - bd.t / bd.d, stop = p > 0.72;
        const lab = stop ? SP.SLOT.find(s => s.id === bd.res).label : SP.SLOT[Math.floor(t * (22 - p * 18)) % SP.SLOT.length].label;
        rrect(c, S.x + 6, cy - 13, S.w - 12, 26, 4); c.fillStyle = '#fff8e0'; c.fill(); c.lineWidth = 2; c.strokeStyle = P.lamp; c.stroke();
        if (!stop || Math.sin(t * 16) > -0.5) text(c, lab, cx, cy, lab.length > 6 ? 9 : 11, '#3a1a4a');
        for (let i = 0; i < 6; i++) { circle(c, S.x + 8 + i * 17, S.y + 5, 2); c.fillStyle = (Math.floor(t * 12) + i) % 2 ? P.lamp : P.accent; c.fill(); }
        bar = 'スロット';
      } else if (bd && bd.k === 'move') {
        const p = 1 - bd.t / bd.d;
        c.fillStyle = '#10142a'; c.fillRect(S.x, S.y, S.w, S.h);
        c.save(); c.translate((1 - Math.min(1, p * 1.6)) * S.w, 0); this.scene(c, g.areaDef, t, 1); c.restore();
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1;
        for (let i = 0; i < 8; i++) { const y = S.y + 6 + i * 7, x = S.x + ((t * 260 + i * 37) % (S.w + 40)) - 20; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y); c.stroke(); }
        bar = p < 0.6 ? 'いどう中…' : g.areaDef.name;
      } else if (bd && bd.k === 'evolving') {
        const p = 1 - bd.t / bd.d, per = 0.45 * (1 - p) + 0.04, show = Math.floor(t / per) % 2 ? bd.to : bd.from;
        c.fillStyle = p > 0.9 ? '#ffffff' : '#2a1a4a'; c.fillRect(S.x, S.y, S.w, S.h);
        for (let i = 0; i < 10; i++) { const a = t * 2 + i * TAU / 10; c.fillStyle = 'rgba(255,240,180,.5)'; c.fillRect(cx + Math.cos(a) * 34, cy + Math.sin(a) * 20, 2, 2); }
        SP.drawSprite(c, show, cx, cy, 1.6, true);
        bar = 'シンカ中…';
      } else if (bd && bd.k === 'caught') {
        this.scene(c, g.areaDef, t, 1);
        for (let i = 0; i < 8; i++) { const a = t * 3 + i * TAU / 8; star(c, cx + Math.cos(a) * 38, cy + Math.sin(a) * 22, 3, 1.3); c.fillStyle = P.lamp; c.fill(); }
        SP.drawSprite(c, bd.id, cx, cy - Math.abs(Math.sin(t * 6)) * 4, 1.7);
        bar = (bd.evo ? 'シンカ! ' : 'ホカク! ') + SP.byId(bd.id).name;
      } else if (m && m.kind === 'catch') {
        this.scene(c, g.areaDef, t, 1);
        if (m.phase === 'reveal') {
          SP.drawSprite(c, m.id, cx, cy, 1.7, true);
          const pw = S.w / 3, ph = (S.h - 11) / 2;
          for (let i = 0; i < 6; i++) {
            if (REVEAL.indexOf(i) < m.panels) continue;
            const x = S.x + (i % 3) * pw, y = S.y + Math.floor(i / 3) * ph;
            c.fillStyle = P.floor2; c.fillRect(x, y, pw, ph); c.strokeStyle = P.ink; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
            text(c, '?', x + pw / 2, y + ph / 2, 12, P.lamp);
          }
          bar = 'パネル ' + m.panels + '/6  ' + Math.ceil(m.t);
        } else bar = 'あてろ! ' + '●'.repeat(m.hits) + '○'.repeat(3 - m.hits) + ' ' + Math.ceil(m.t);
      } else if (m && m.kind === 'evo') {
        this.scene(c, g.areaDef, t, 0.6);
        SP.drawSprite(c, m.from, S.x + 26, cy, 1.25);
        text(c, '▶', cx, cy, 10, P.lamp, { outline: P.ink });
        SP.drawSprite(c, m.to, S.x + S.w - 26, cy, 1.25, true);
        for (let i = 0; i < 3; i++) { star(c, cx - 14 + i * 14, S.y + 9, 5, 2.2); c.fillStyle = i < m.items ? '#ffe45a' : 'rgba(0,0,0,.45)'; c.fill(); }
        bar = m.ready ? (Math.sin(t * 8) > 0 ? 'まんなかの穴へ!' : '') : SP.TNAME[m.target] + '  ' + Math.ceil(m.t);
      } else {
        this.scene(c, g.areaDef, t, 1);
        if (g.mapReady) bar = Math.sin(t * 8) > 0 ? 'いどうできる!' : '';
        else if (g.state === 'ready') bar = 'ボール ' + g.ballNo + '  はっしゃ!';
        else bar = g.areaDef.name;
      }
      if (bar !== null) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(S.x, S.y + S.h - 11, S.w, 11); text(c, bar, cx, S.y + S.h - 5.2, 7, '#ffffff'); }
      c.restore();
    }
    scene(c, a, t, dim) {
      const S = SCREEN, dark = lum(a.sky) < 0.35;
      const gr = c.createLinearGradient(0, S.y, 0, S.y + S.h); gr.addColorStop(0, a.sky); gr.addColorStop(1, mix(a.sky, '#ffffff', 0.35));
      c.fillStyle = gr; c.fillRect(S.x, S.y, S.w, S.h);
      if (dark) {
        seed = 3; c.fillStyle = '#fff';
        for (let i = 0; i < 18; i++) { const x = S.x + rnd() * S.w, y = S.y + rnd() * 34; c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)); c.fillRect(x, y, 1, 1); }
        c.globalAlpha = 1; circle(c, S.x + 78, S.y + 15, 7); c.fillStyle = '#fff6c8'; c.fill(); circle(c, S.x + 81, S.y + 13, 6); c.fillStyle = a.sky; c.fill();
      } else {
        circle(c, S.x + 76, S.y + 16, 8); c.fillStyle = '#fff3a0'; c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)';
        for (let i = 0; i < 2; i++) { const x = S.x + ((t * 6 + i * 60) % (S.w + 40)) - 20; c.beginPath(); c.ellipse(x, S.y + 10 + i * 9, 10, 3.5, 0, 0, TAU); c.fill(); }
      }
      for (const [k, off, amp] of [[0.25, 0.62, 5], [0, 0.74, 3]]) {
        c.beginPath(); c.moveTo(S.x, S.y + S.h);
        for (let x = 0; x <= S.w; x += 4) c.lineTo(S.x + x, S.y + S.h * off + Math.sin(x * 0.07 + off * 9) * amp + Math.sin(x * 0.19) * 1.5);
        c.lineTo(S.x + S.w, S.y + S.h); c.closePath(); c.fillStyle = mix(a.land, '#000000', k); c.fill();
      }
      if (dim < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - dim) + ')'; c.fillRect(S.x, S.y, S.w, S.h); }
    }

    // ---- ボーナスステージ ----
    drawStage(c, g, P) {
      const S = g.stage; if (!S) return;
      const t = this.t;
      if (S.kind === 'hori') {
        for (const it of S.items) {
          if (!it.c.on) continue;
          const rise = Math.min(1, (2.6 - it.timer) * 6);
          c.save(); c.beginPath(); c.rect(it.c.x - 20, it.c.y - 40, 40, 44); c.clip();
          SP.drawSprite(c, 26, it.c.x, it.c.y - 6 + (1 - rise) * 22, 0.85, it.c.flash > 0);
          c.restore();
        }
      } else {
        for (const it of S.items) {
          if (!it.c.on) continue;
          const glow = c.createRadialGradient(it.c.x, it.c.y, 2, it.c.x, it.c.y, 20);
          glow.addColorStop(0, 'rgba(150,190,255,.5)'); glow.addColorStop(1, 'rgba(150,190,255,0)');
          c.fillStyle = glow; circle(c, it.c.x, it.c.y, 20); c.fill();
          SP.drawSprite(c, 28, it.c.x, it.c.y + Math.sin(t * 4 + it.ph) * 1.5, 0.8, it.c.flash > 0);
        }
      }
      if (S.boss && S.boss.on) {
        const bs = S.boss, need = S.kind === 'hori' ? 3 : 5;
        c.beginPath(); c.ellipse(bs.x, bs.y + 28, 22, 6, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
        SP.drawSprite(c, S.kind === 'hori' ? 27 : 29, bs.x + (bs.flash > 0 ? (Math.random() - 0.5) * 4 : 0), bs.y + Math.sin(t * 3) * 2, 2, bs.flash > 0);
        for (let i = 0; i < need; i++) { circle(c, bs.x - (need - 1) * 5 + i * 10, bs.y - 40, 3); c.fillStyle = i < need - S.bossHits ? P.accent : 'rgba(0,0,0,.4)'; c.fill(); }
      }
      const tm = Math.max(0, Math.ceil(S.t));
      text(c, String(tm), 150, 76, 22, tm <= 10 && Math.sin(t * 10) > 0 ? '#ff6a6a' : P.wall, { outline: P.ink, outlineW: 5 });
      const sub = S.clear ? 'クリア!' : S.phase === 2 ? SP.STAGES[S.kind].boss + 'を たおせ!' : 'のこり ' + ((S.kind === 'hori' ? 8 : 10) - S.hits);
      text(c, sub, 150, 100, 9, P.glow, { outline: P.ink });
    }

    drawBall(c, g, b) {
      const T = g.main, R = SP.RANKS[g.rank];
      const inHole = b.held && g.where === 'main' && [T.catcher, T.slot, T.evo].some(h => Math.abs(h.x - b.x) < 1 && Math.abs(h.y - b.y) < 1);
      const r = inHole ? 5.5 : 8;
      if (!b.held && !this.reduced.matches && Math.hypot(b.vx, b.vy) > 240) {
        const streak = c.createLinearGradient(b.x, b.y, b.x - b.vx * 0.044, b.y - b.vy * 0.044);
        streak.addColorStop(0, '#ffffffcf'); streak.addColorStop(1, 'transparent');
        c.strokeStyle = streak; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.044, b.y - b.vy * 0.044); c.stroke();
      }
      if (!inHole) { c.beginPath(); c.ellipse(b.x + 2.5, b.y + 3.5, r, r * 0.85, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill(); }
      const gr = c.createRadialGradient(b.x - 3, b.y - 3, 0.5, b.x, b.y, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, R.c1); gr.addColorStop(1, mix(R.c1, '#4a4a66', 0.5));
      circle(c, b.x, b.y, r); c.fillStyle = gr; c.fill();
      star(c, b.x, b.y, r * 0.62, r * 0.27, b.spin * 0.5);
      c.fillStyle = R.c2 === 'rainbow' ? 'hsl(' + (this.t * 300 % 360) + ',90%,58%)' : R.c2; c.fill();
      circle(c, b.x, b.y, r); c.lineWidth = 1.2; c.strokeStyle = '#1d1428'; c.stroke();
      circle(c, b.x - r * 0.38, b.y - r * 0.42, r * 0.2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
    }
    drawFx(c, g, P) {
      for (const f of g.fx) {
        if (f.k === 'meteor' && !this.reduced.matches && g.where === 'main') {
          const p = 1 - f.t / 0.8;
          c.globalAlpha = 1 - p; c.fillStyle = P.glow;
          for (let i = 0; i < 12; i++) {
            const a = TAU * i / 12, r = 20 + p * (i % 2 ? 50 : 80);
            star(c, f.x + r * Math.cos(a), f.y + r * Math.sin(a), 5, 2, a + p * 3); c.fill();
          }
        }
        if (f.k !== 'pts') continue;
        c.globalAlpha = Math.min(1, f.t / 0.4);
        text(c, f.v.toLocaleString('ja-JP'), f.x, f.y - (0.9 - f.t) * 26, f.v >= 100000 ? 10 : 8, f.v >= 100000 ? P.lamp : '#ffffff', { outline: P.ink });
      }
      c.globalAlpha = 1;
    }
  }
  SP.Renderer = Renderer;
  SP.mix = mix;
})(globalThis.SP = globalThis.SP || {});
