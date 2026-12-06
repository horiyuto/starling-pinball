(function (SP) {
  'use strict';
  const MAXV = 1500;

  class Flipper {
    constructor(px, py, side, o = {}) {
      Object.assign(this, { px, py, side, len: o.len || 50, rest: o.rest ?? 0.5, up: o.up ?? -0.45, r0: 7, r1: 4.5, pressed: false, w: 0, dead: false });
      this.a = this.rest;
    }
    update(dt) {
      const target = this.pressed && !this.dead ? this.up : this.rest, sp = this.pressed && !this.dead ? 26 : 15, prev = this.a;
      this.a = this.a > target ? Math.max(target, this.a - sp * dt) : Math.min(target, this.a + sp * dt);
      this.w = (this.a - prev) / dt;
    }
    tip() { return [this.px + this.side * this.len * Math.cos(this.a), this.py + this.len * Math.sin(this.a)]; }
  }

  class World {
    constructor() {
      this.segs = []; this.circles = []; this.flippers = []; this.sensors = []; this.holes = [];
      this.g = 900; this.t = 0; this.ball = null;
      this.onHit = this.onSensor = this.onHole = this.onWall = null;
    }
    seg(ax, ay, bx, by, o = {}) {
      const s = { ax, ay, bx, by, r: o.r ?? 2, e: o.e ?? 0.42, kick: o.kick || 0, kn: o.kn || null, id: o.id || null, oneWay: o.oneWay || null, on: true, last: -1 };
      this.segs.push(s); return s;
    }
    path(pts, o) { const out = []; for (let i = 0; i < pts.length - 1; i++) out.push(this.seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o)); return out; }
    arcPts(cx, cy, r, a0, a1, n) { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }
    circle(x, y, r, o = {}) {
      const c = { x, y, r, e: o.e ?? 0.5, kick: o.kick || 0, id: o.id || null, on: o.on ?? true, last: -1, data: o.data ?? null, face: o.face || null };
      this.circles.push(c); return c;
    }
    hole(x, y, r, id, cond) { const h = { x, y, r, id, cond: cond || null, on: true }; this.holes.push(h); return h; }
    line(x1, x2, y, id, dir) { const s = { type: 'line', x1, x2, y, id, dir: dir || 0, on: true, last: -1 }; this.sensors.push(s); return s; }
    zone(x, y, r, id) { const s = { type: 'zone', x, y, r, id, inside: false, on: true }; this.sensors.push(s); return s; }
    flipper(px, py, side, o) { const f = new Flipper(px, py, side, o); this.flippers.push(f); return f; }
    setBall(x, y, vx = 0, vy = 0) { this.ball = { x, y, vx, vy, r: 8, px: x, py: y, held: false, spin: 0 }; return this.ball; }

    step(dt) {
      this.t += dt;
      for (const f of this.flippers) f.update(dt);
      const b = this.ball;
      if (!b || b.held) return;
      b.px = b.x; b.py = b.y;
      b.vy += this.g * dt;
      const drag = 1 - 0.06 * dt; b.vx *= drag; b.vy *= drag;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.spin += Math.hypot(b.vx, b.vy) * dt / b.r;
      for (const s of this.segs) if (s.on) this.hitSeg(b, s);
      for (const c of this.circles) if (c.on) this.hitCircle(b, c);
      for (const f of this.flippers) this.hitFlipper(b, f);
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy)) { b.x = b.px; b.y = b.py; b.vx = 0; b.vy = 0; }
      for (const s of this.sensors) if (s.on) this.sense(b, s);
      for (const h of this.holes) {
        if (h.cool > 0) { h.cool -= dt; continue; }
        if (!h.on || b.held) continue;
        const dx = b.x - h.x, dy = b.y - h.y;
        if (dx * dx + dy * dy < h.r * h.r && (!h.cond || h.cond(b))) {
          const vin = Math.hypot(b.vx, b.vy);
          b.held = true; b.x = h.x; b.y = h.y; b.vx = b.vy = 0;
          this.onHole && this.onHole(h.id, h, vin);
        }
      }
    }
    sense(b, s) {
      if (s.type === 'line') {
        if ((b.py - s.y) * (b.y - s.y) > 0 || b.py === b.y) return;
        const x = (b.x + b.px) / 2;
        if (x < s.x1 || x > s.x2) return;
        const dir = b.y < b.py ? -1 : 1;
        if (s.dir && dir !== s.dir) return;
        this.onSensor && this.onSensor(s.id, s, b, dir);
      } else {
        const dx = b.x - s.x, dy = b.y - s.y, inside = dx * dx + dy * dy < s.r * s.r;
        if (inside && !s.inside) this.onSensor && this.onSensor(s.id, s, b, 0);
        s.inside = inside;
      }
    }
    hitSeg(b, s) {
      const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy;
      let t = ((b.x - s.ax) * dx + (b.y - s.ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = s.ax + dx * t, cy = s.ay + dy * t;
      let nx = b.x - cx, ny = b.y - cy;
      const d2 = nx * nx + ny * ny, R = b.r + s.r;
      if (d2 >= R * R) return;
      if (s.oneWay && (b.x - s.ax) * s.oneWay[0] + (b.y - s.ay) * s.oneWay[1] < 0) return;
      const d = Math.sqrt(d2) || 1e-6; nx /= d; ny /= d;
      b.x += nx * (R - d); b.y += ny * (R - d);
      const kick = s.kick && (!s.kn || nx * s.kn[0] + ny * s.kn[1] > 0.6) ? s.kick : 0;
      this.bounce(b, nx, ny, s.e, kick, 0, 0, s);
    }
    hitCircle(b, c) {
      let nx = b.x - c.x, ny = b.y - c.y;
      const d2 = nx * nx + ny * ny, R = b.r + c.r;
      if (d2 >= R * R || (c.face && nx * c.face[0] + ny * c.face[1] < 0)) return;
      const d = Math.sqrt(d2) || 1e-6; nx /= d; ny /= d;
      b.x += nx * (R - d); b.y += ny * (R - d);
      this.bounce(b, nx, ny, c.e, c.kick, 0, 0, c);
    }
    hitFlipper(b, f) {
      const [tx, ty] = f.tip(), dx = tx - f.px, dy = ty - f.py, l2 = dx * dx + dy * dy;
      let t = ((b.x - f.px) * dx + (b.y - f.py) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = f.px + dx * t, cy = f.py + dy * t, rr = f.r0 + (f.r1 - f.r0) * t;
      let nx = b.x - cx, ny = b.y - cy;
      const d2 = nx * nx + ny * ny, R = b.r + rr;
      if (d2 >= R * R) return;
      const d = Math.sqrt(d2) || 1e-6; nx /= d; ny /= d;
      b.x += nx * (R - d); b.y += ny * (R - d);
      const ws = f.side * f.w, svx = -ws * (cy - f.py), svy = ws * (cx - f.px);
      const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
      this.bounce(b, nx, ny, 0.3, 0, svx, svy, null);
      if (vn < -250 && this.onWall) this.onWall(-vn, f.w !== 0 ? 'flipper' : 'wall');
    }
    bounce(b, nx, ny, e, kick, svx, svy, obj) {
      const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
      if (vn >= 0) return;
      const tx = -ny, ty = nx;
      let vt = rvx * tx + rvy * ty;
      const f = Math.min(Math.abs(vt), 0.06 * -vn); vt -= Math.sign(vt) * f;
      let nvn = -vn * e;
      if (kick) nvn = Math.max(nvn, kick);
      b.vx = svx + nx * nvn + tx * vt; b.vy = svy + ny * nvn + ty * vt;
      if (obj && obj.id) {
        if (this.t - obj.last > 0.09 && (kick || -vn > 60)) { obj.last = this.t; this.onHit && this.onHit(obj.id, obj, -vn); }
      } else if (-vn > 140 && this.onWall) this.onWall(-vn, 'wall');
    }
  }
  SP.World = World;

  // 台の下半分（フリッパー、スリング、レーン）は本台とボーナスステージで共通
  function lower(w) {
    const o = { r: 3, e: 0.35 };
    w.path([[8, 575], [70, 648]], o); w.path([[292, 575], [230, 648]], o);
    w.path([[32, 455], [32, 512], [88, 548]], o);
    w.path([[268, 455], [268, 512], [212, 548]], o);
    const sl = [[62, 452], [62, 500], [92, 520]], sr = sl.map(([x, y]) => [300 - x, y]);
    const slings = [];
    for (const [p, side] of [[sl, 1], [sr, -1]]) {
      w.seg(p[0][0], p[0][1], p[1][0], p[1][1], { r: 3, e: 0.35 });
      w.seg(p[1][0], p[1][1], p[2][0], p[2][1], { r: 3, e: 0.35 });
      const dx = p[2][0] - p[0][0], dy = p[2][1] - p[0][1], l = Math.hypot(dx, dy);
      const kn = side > 0 ? [dy / l, -dx / l] : [-dy / l, dx / l];
      slings.push(w.seg(p[0][0], p[0][1], p[2][0], p[2][1], { r: 3, e: 0.5, kick: 470, kn, id: side > 0 ? 'slingL' : 'slingR' }));
    }
    const fl = w.flipper(92, 556, 1), fr = w.flipper(208, 556, -1);
    return { slings, fl, fr, outL: w.zone(20, 540, 10, 'outL'), outR: w.zone(280, 540, 10, 'outR'), inL: w.zone(47, 478, 9, 'inL'), inR: w.zone(253, 478, 9, 'inR'), sl, sr };
  }

  SP.buildMain = function () {
    const w = new World(), wall = { r: 3, e: 0.42 };
    const arch = w.arcPts(161, 170, 153, Math.PI, Math.PI * 2, 56);
    w.path(arch, wall);
    w.path([[8, 170], [8, 575]], wall);
    w.path([[314, 170], [314, 622], [292, 622]], { r: 2, e: 0.42 });
    w.path([[292, 215], [292, 622]], { r: 2, e: 0.42 });
    const gl = Math.hypot(25, 22);
    const gate = w.seg(292, 215, 314, 190, { r: 2, e: 0.3, oneWay: [-25 / gl, -22 / gl] });
    const innerL = [[36, 352], [36, 170], ...w.arcPts(161, 170, 125, Math.PI, Math.PI + 0.695, 10).slice(1)];
    const innerR = [[262, 352], [262, 175], ...w.arcPts(161, 175, 101, 0, -0.69, 8).slice(1)];
    w.path(innerL, { r: 3, e: 0.4 }); w.path(innerR, { r: 3, e: 0.4 });
    for (const x of [110, 140, 170, 200]) w.seg(x, 58, x, 88, { r: 3, e: 0.4 });
    const lanes = [125, 155, 185].map((x, i) => w.zone(x, 73, 9, 'lane' + i));
    const bumpers = [[118, 140], [184, 140], [151, 186]].map(([x, y], i) => w.circle(x, y, 15, { kick: 600, e: 0.5, id: 'bumper', data: i }));
    const star = w.circle(76, 220, 9, { kick: 260, e: 0.5, id: 'star' });
    const bmL = w.circle(36, 352, 5, { kick: 160, id: 'bmL' }), bmR = w.circle(262, 352, 5, { kick: 160, id: 'bmR' });
    const moleL = w.circle(8, 420, 13, { kick: 360, id: 'moleL', face: [1, 0] }), moleR = w.circle(292, 420, 13, { kick: 360, id: 'moleR', face: [-1, 0] });
    const catcher = w.hole(234, 215, 12, 'catcher');
    const slot = w.hole(151, 240, 9, 'slot'); slot.on = false;
    const evo = w.hole(22, 165, 11, 'evo', b => b.vy < 0); evo.on = false;
    // ホカクの的はモニター（ビルボード）の前に出る
    const creature = w.circle(150, 324, 18, { kick: 330, id: 'creature', on: false });
    const loopL = w.line(8, 36, 240, 'loopL', -1), loopR = w.line(262, 292, 240, 'loopR', -1);
    const spinner = w.line(262, 292, 290, 'spinner', 0);
    const low = lower(w);
    return { kind: 'main', w, gate, innerL, innerR, arch, lanes, bumpers, star, bmL, bmR, moleL, moleR, catcher, slot, evo, creature, loopL, loopR, spinner, ...low, plunger: [303, 613] };
  };

  SP.buildStage = function (kind) {
    const w = new World(), wall = { r: 3, e: 0.42 };
    const arch = w.arcPts(150, 180, 142, Math.PI, Math.PI * 2, 48);
    w.path(arch, wall);
    w.path([[8, 180], [8, 575]], wall); w.path([[292, 180], [292, 575]], wall);
    const low = lower(w);
    return { kind, w, arch, ...low, targets: [] };
  };
})(globalThis.SP = globalThis.SP || {});
