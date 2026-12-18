(function (SP) {
  'use strict';
  const SUB = 1 / 480;
  const BUMPS_PER_ARROW = 5, CATCH_SAVE = 10, APPEAR_SAVE = 10;
  const TARGETS = ['loopL', 'loopR', 'catcher', 'star', 'moleL', 'moleR', 'bumper'];
  const TNAME = { loopL: '左ループ', loopR: '右ループ', catcher: 'キャッチャー', star: 'ほしターゲット', moleL: '左モグラ', moleR: '右モグラ', bumper: 'バンパー' };
  SP.TNAME = TNAME;
  const HORI = [[70, 175], [150, 140], [230, 175], [58, 255], [122, 245], [178, 245], [242, 255], [150, 320]];

  class Game {
    constructor(tableId, o = {}) {
      this.rng = o.rng || Math.random;
      this.store = o.store || { seen() {}, caught() {} };
      this.speed = o.speed || 1; this.kickAt = -99;
      this.ls = []; this.fx = []; this.stepTime = 0;
      this.tableId = tableId; this.tbl = SP.TABLES[tableId];
      this.main = SP.buildMain(); this.T = this.main; this.where = 'main'; this.wire(this.main);
      this.score = 0; this.ballNo = 1; this.maxBalls = 3; this.extra = 0; this.time = 0;
      this.area = this.r(3); this.visited = new Set([this.area]); this.special = false;
      this.caught = []; this.stageLit = false; this.stageCount = 0; this.stageToggle = this.r(2);
      this.message = null; this.board = null; this.hold = null; this.mode = null; this.charge = 1;
      this.spinA = 0; this.spinV = 0; this.shake = 0; this.total = { catches: 0, evos: 0, moves: 0 };
      this.newBall();
    }
    on(f) { this.ls.push(f); }
    emit(e, d = {}) { for (const f of this.ls) f(e, d); }
    r(n) { return Math.floor(this.rng() * n); }
    pick(a) { return a[this.r(a.length)]; }
    msg(text, t = 2.5) { this.message = { text, t }; this.emit('msg', { text }); }
    get areaDef() { return this.special ? this.tbl.special : this.tbl.areas[this.area]; }
    get mul() { return SP.RANKS[this.rank].mul; }
    get ball() { return this.T.w.ball; }
    add(p, x, y, raw) {
      const v = raw ? p : p * this.mul; this.score += v;
      if (x !== undefined) this.fx.push({ k: 'pts', v, x, y, t: 0.9 });
      return v;
    }
    wire(T) {
      T.w.onHit = (id, obj, v) => this.hit(id, obj, v);
      T.w.onSensor = (id, s, b, dir) => this.sense(id, s, b, dir);
      T.w.onHole = (id, h) => this.holeIn(id, h);
      T.w.onWall = (v, kind) => this.emit('wall', { v, kind });
    }

    newBall() {
      Object.assign(this, { rank: 0, rankT: 60, lanes: [0, 0, 0], bonusMul: 1, lastBm: null, superKick: false, tilt: 0, tilted: false,
        getArrows: 1, bumpN: 0, evoArrows: 0, mapArrow: null, mapReady: false, slotLit: false, starHits: 0, save: 0, saveStarted: false,
        moles: { L: { n: 0, t: -99 }, R: { n: 0, t: -99 } }, st: { bumpers: 0, loops: 0, spins: 0, catches: 0, evos: 0, moves: 0 }, stuckT: 0 });
      this.mode = null; this.main.creature.on = false; this.charge = 1;
      this.stars = new Set(); this.shower = 0; this.showerHits = 0;
      for (const f of this.main.w.flippers) f.dead = false;
      this.serve(false);
      this.msg('ボール' + this.ballNo + '  はっしゃ!', 3);
    }
    serve(auto) {
      const b = this.main.w.setBall(...this.main.plunger); b.held = true;
      this.state = 'ready'; this.charging = false; this.plunge = 0; this.autoLaunch = auto ? 0.8 : 0;
    }
    launch(power) {
      const b = this.ball; b.held = false; b.x = this.main.plunger[0]; b.y = this.main.plunger[1];
      b.vx = 0; b.vy = -(820 + 430 * power);
      this.state = 'play'; this.charging = false; this.plunge = 0;
      if (!this.saveStarted) { this.save = 15; this.saveStarted = true; }
      this.emit('launch', { power });
    }

    // ---- 入力 ----
    flip(side, down) {
      const f = side ? this.T.fr : this.T.fl;
      if (f.pressed === down) return;
      f.pressed = down;
      if (!down) return;
      if (!this.tilted) this.emit('flip', { side });
      if (this.state === 'evoSelect') { const s = this.sel; s.i = (s.i + (side ? 1 : s.list.length - 1)) % s.list.length; this.emit('select'); return; }
      if (this.where === 'main' && this.state !== 'over' && this.state !== 'tally') {
        const l = this.lanes; this.lanes = side ? [l[2], l[0], l[1]] : [l[1], l[2], l[0]];
      }
    }
    button(down) {
      if (down) {
        if (this.state === 'ready' && !this.autoLaunch) { this.charging = true; this.plunge = 0; this.emit('charge'); }
        else if (this.state === 'play') this.nudge();
        else if (this.state === 'evoSelect') this.confirmEvo();
        else if (this.state === 'tally') this.skipTally();
      } else if (this.charging) {
        this.launch(this.plunge < 0.12 ? 0.62 + this.rng() * 0.08 : this.plunge);
      }
    }
    nudge() {
      const b = this.ball;
      if (!b || b.held || this.tilted) return;
      // 台をゆらすと ボールを上へ押し戻す。アウトレーンからは中央へ、中央の穴からは近いフリッパー側へ
      const main = this.where === 'main', low = b.y > 430;
      const out = main && low && (b.x < 36 || b.x > 264), mid = low && !out && Math.abs(b.x - 150) < 45;
      const dir = mid ? (Math.sign(b.x - 150) || (this.rng() < 0.5 ? -1 : 1)) : (Math.sign(150 - b.x) || 1);
      if (out) { b.vx = dir * 160; b.vy = Math.min(b.vy, 0) - 560; this.kickAt = this.time; }
      else if (low) { b.vx = b.vx * 0.5 + dir * 140; b.vy = Math.min(b.vy * 0.2, 0) - 320; }
      else { b.vx += dir * 100; b.vy -= 200; }
      this.shake = 0.22; this.tilt += out ? 1.4 : 1; this.emit('nudge');
      if (main && !this.tilted && this.tilt > 2.2 && this.tilt <= 3.2) this.msg('ゆらしすぎ注意!', 1.2);
      if (this.tilt > 3.2 && main) {
        this.tilted = true; this.save = 0;
        for (const f of this.main.w.flippers) f.dead = true;
        this.msg('TILT!', 6); this.emit('tilt');
      }
    }

    // ---- 毎フレーム ----
    update(dt) {
      if (this.state === 'over') return;
      this.time += dt;
      // speed<1 はボールの動き（物理）だけをゆっくりにする。タイマー類は実時間のまま
      if (this.state !== 'tally') {
        this.stepTime += dt * this.speed;
        while (this.stepTime >= SUB) {
          this.stepTime -= SUB;
          this.T.w.step(SUB);
          const b = this.ball;
          if (b && !b.held && b.y > 660) { this.stepTime = 0; this.drain(); break; }
        }
      }
      if (this.message && (this.message.t -= dt) <= 0) this.message = null;
      if (this.board && this.board.t !== undefined && (this.board.t -= dt) <= 0) this.board = null;
      this.fx = this.fx.filter(f => (f.t -= dt) > 0);
      for (const c of this.T.w.circles) if (c.flash > 0) c.flash -= dt;
      for (const s of this.T.w.segs) if (s.flash > 0) s.flash -= dt;
      this.spinA += this.spinV * dt; this.spinV *= Math.pow(0.15, dt);
      if (this.shake > 0) this.shake -= dt;
      this.tilt = Math.max(0, this.tilt - dt * 0.7);
      if (this.hold) { this.hold.t -= dt; if (this.hold.t <= 0) { const h = this.hold; this.hold = null; h.fn(); } }
      if (this.state === 'ready') {
        if (this.charging) { this.plunge = Math.min(1, this.plunge + dt * 0.9); }
        if (this.autoLaunch && (this.autoLaunch -= dt) <= 0) { this.autoLaunch = 0; this.launch(0.66); }
      }
      if (this.state === 'evoSelect' && (this.sel.t -= dt) <= 0) this.confirmEvo();
      if (this.state === 'tally') this.tallyStep(dt);
      if (this.where === 'stage') return this.stageUpdate(dt);
      if (this.state !== 'play' || this.hold) return;
      const b = this.ball;
      if (this.save > 0) this.save -= dt;
      if (this.shower > 0) {
        this.shower = Math.max(0, this.shower - dt);
        if (!this.shower) { this.stars.clear(); this.showerHits = 0; }
      }
      if (this.rank > 0 && (this.rankT -= dt) <= 0) { this.rank--; this.rankT = 60; this.msg('ランクダウン… ' + SP.RANKS[this.rank].name); this.emit('rankDown'); }
      const m = this.mode;
      if (m) {
        const before = Math.ceil(m.t); m.t -= dt;
        if (Math.ceil(m.t) !== before && m.t < 10 && m.t > 0) this.emit('tick');
        if (m.t <= 0) this.failMode();
      }
      this.main.evo.on = this.evoArrows >= 3 && !this.mode;
      // キックバック直後はモグラが引っこんで 打ち返したボールを通す
      this.main.moleL.on = this.main.moleR.on = this.time - this.kickAt > 0.7;
      this.main.slot.on = this.mapReady || this.slotLit || !!(m && m.kind === 'evo' && m.ready);
      // 弱い発射でレーンに戻ったら再発射
      const sp = Math.hypot(b.vx, b.vy);
      if (b.x > 292 && b.y > 590 && sp < 20) { this.serve(false); return; }
      if (sp < 8 && !(b.x > 292 && b.y > 560)) { if ((this.stuckT += dt) > (b.y < 500 ? 3 : 6)) { b.vy = -260; b.vx = (this.rng() - 0.5) * 220; this.stuckT = 0; } } else this.stuckT = 0;
    }

    // ---- 衝突・センサー ----
    hit(id, obj) {
      if (this.where === 'stage') return this.stageHit(id, obj);
      const x = obj.x ?? (obj.ax + obj.bx) / 2, y = obj.y ?? (obj.ay + obj.by) / 2;
      obj.flash = 0.16;
      switch (id) {
        case 'bumper':
          this.st.bumpers++;
          if (this.shower && !this.tilted) {
            this.showerHits++;
            if (this.showerHits === 5) {
              this.add(50000, 151, 121, true);
              this.fx.push({ k: 'meteor', x, y, t: 0.8 });
            }
          } else if (!this.tilted && !this.stars.has(obj.data)) {
            this.stars.add(obj.data);
            if (this.stars.size === this.main.bumpers.length) this.shower = 15;
            this.emit('constellation', { count: this.stars.size });
          }
          this.add(this.shower && !this.tilted ? 2500 : 500, x, y - 18);
          this.emit('bumper', { i: obj.data, hits: this.tilted ? 0 : this.showerHits }); this.addCharge(0.02);
          if (this.mode && this.mode.kind === 'catch' && this.mode.phase === 'reveal') this.revealPanel();
          else if (!this.mode && ++this.bumpN >= BUMPS_PER_ARROW) { this.bumpN = 0; this.addArrow(); }
          this.evoHit('bumper'); break;
        case 'slingL': case 'slingR':
          this.add(100); this.emit('sling');
          if (this.mode && this.mode.kind === 'catch' && this.mode.phase === 'reveal') this.revealPanel();
          break;
        case 'star':
          this.add(3000, x, y - 14); this.emit('star');
          if (!this.slotLit && ++this.starHits >= 2) { this.slotLit = true; this.starHits = 0; this.msg('スロットが ひらいた!'); this.emit('slotOpen'); }
          this.evoHit('star'); break;
        case 'bmL': case 'bmR': {
          const s = id === 'bmL' ? 'L' : 'R'; this.add(1000);
          if (this.lastBm !== s && this.bonusMul < 99) {
            this.lastBm = s; this.bonusMul++; this.emit('bonusMul', { n: this.bonusMul }); this.msg('ボーナス ×' + this.bonusMul, 1.4);
            if ([25, 50, 75].includes(this.bonusMul)) this.extraBall();
          } else this.emit('bm');
          break;
        }
        case 'moleL': case 'moleR': this.mole(id === 'moleL' ? 'L' : 'R', x, y); this.evoHit(id); break;
        case 'creature': this.creatureHit(); break;
      }
    }
    mole(side, x, y) {
      this.add(2000, x + (side === 'L' ? 20 : -20), y); this.emit('mole');
      if (this.mode || this.mapArrow || this.mapReady) return;
      const m = this.moles[side];
      if (this.time - m.t > 10) m.n = 0;
      m.n++; m.t = this.time;
      if (m.n >= 3) {
        m.n = 0; this.mapArrow = side; this.emit('mapArrow');
        this.msg(side === 'L' ? 'ひだりループで いどう!' : 'みぎループか キャッチャーで いどう!', 3.5);
      } else this.msg('モグラ ' + m.n + '/3', 1.2);
    }
    sense(id, s, b, dir) {
      if (this.where === 'stage') { if (id === 'inL' || id === 'inR') this.emit('inlane'); return; }
      if (id.startsWith('lane')) {
        const i = +id[4];
        if (!this.lanes[i]) { this.lanes[i] = 1; this.add(1000, s.x, s.y + 14); this.emit('lane'); }
        if (this.lanes.every(Boolean)) { this.lanes = [0, 0, 0]; this.rankUp(); }
        return;
      }
      switch (id) {
        case 'loopL':
          this.st.loops++; this.add(5000, 22, 250); this.emit('loop', { side: 'L' });
          if (this.mapArrow === 'L') this.mapGo();
          if (!this.mode && this.evoArrows < 3) {
            this.evoArrows++;
            if (this.evoArrows === 3) { this.msg('シンカの穴が ひらいた!'); this.emit('evoOpen'); } else this.msg('シンカ矢印 ' + this.evoArrows + '/3', 1.5);
          }
          this.evoHit('loopL'); break;
        case 'loopR':
          this.st.loops++; this.add(5000, 277, 250); this.emit('loop', { side: 'R' });
          if (this.mapArrow === 'R') this.mapGo();
          this.addArrow();
          this.evoHit('loopR'); break;
        case 'spinner': {
          const n = Math.max(1, Math.min(18, Math.round(Math.abs(b.vy) / 70)));
          this.st.spins += n; this.add(100 * n); this.spinV = n * 6;
          this.addCharge(n / 24);
          this.emit('spin', { n }); break;
        }
        case 'outL': case 'outR': {
          if (b.vy <= 0) return;
          const side = id === 'outL' ? 'L' : 'R';
          if (!this.tilted && (this.superKick || this.charge >= 1)) this.kickback(side);
          else this.emit('outlane');
          break;
        }
        case 'inL': case 'inR': this.add(500); this.emit('inlane'); break;
      }
    }
    kickback(side) {
      const b = this.ball; b.held = true;
      if (!this.superKick) this.charge = 0;
      this.add(10000); this.emit('kickPrep');
      // まっすぐ上へ打ち返してサイドの通路を登らせる（斜めだとモグラやガイドに当たって戻ってくる）
      this.hold = { t: 0.45, fn: () => { b.held = false; b.x = side === 'L' ? 20 : 280; b.y = 538; b.vx = 0; b.vy = -900; this.kickAt = this.time; this.emit('kick'); } };
    }
    addCharge(v) {
      if (this.charge >= 1) return;
      this.charge = Math.min(1, this.charge + v);
      if (this.charge >= 1) { this.msg('キックバック じゅんびOK!'); this.emit('charged'); }
    }
    holeIn(id) {
      if (this.where === 'stage') return;
      const b = this.ball; this.emit('suck', { id });
      if (id === 'catcher') {
        this.add(5000, 234, 196); this.evoHit('catcher');
        let t = 1.2;
        const toMap = this.mapArrow === 'R';
        if (toMap) this.mapGo();
        if (!this.mode && !toMap) { this.startCatch('hole'); t = 2.2; }
        this.hold = { t, fn: () => this.release('catcher') };
      } else if (id === 'evo') {
        this.evoArrows = 0; this.main.evo.on = false;
        const list = [...new Set(this.caught)].filter(i => SP.byId(i).next);
        if (this.mode || !list.length) {
          this.add(100000, 40, 150, true); if (!this.mode) this.msg('シンカできる なかまが いない…');
          this.hold = { t: 1.2, fn: () => this.release('evo') };
        } else {
          this.state = 'evoSelect'; this.sel = { list, i: list.length - 1, t: 12 };
          this.msg('フリッパーで えらんで 中央ボタン', 4); this.emit('evoSelect');
        }
      } else if (id === 'slot') {
        const m = this.mode;
        if (m && m.kind === 'evo' && m.ready) this.evolveNow();
        else if (this.mapReady) this.moveArea();
        else if (this.slotLit) this.slotSpin();
        else this.hold = { t: 0.5, fn: () => this.release('slot') };
      }
    }
    release(where) {
      const b = this.ball; b.held = false;
      // 吐き出しはインレーン経由でフリッパーの付け根に届く速度（tests/spitsearch.cjsで探索）
      const j = () => (this.rng() - 0.5) * 16;
      if (where === 'catcher') { b.x = 216; b.y = 225; b.vx = -240 + j(); b.vy = 200 + j(); this.main.catcher.cool = 0.4; }
      else if (where === 'slot') { b.x = 151; b.y = 254; b.vx = 100 + j(); b.vy = -20 + j(); this.main.slot.cool = 0.6; }
      else { b.x = 22; b.y = 182; b.vx = -280 + j(); b.vy = 40 + j(); this.main.evo.cool = 0.6; }
      this.state = 'play';
      this.emit('spit', { where });
    }

    // ---- モード ----
    rankUp() {
      if (this.rank < 3) { this.rank++; this.rankT = 60; this.msg(SP.RANKS[this.rank].name + ' ×' + this.mul + ' に ランクアップ!'); this.emit('rankUp', { rank: this.rank }); }
      else { this.add(100000, 155, 100, true); this.emit('lane'); }
    }
    // ホカク矢印: 右ループ / バンパー5回で +1。3つそろうと そのまま ホカクモード
    addArrow() {
      if (this.mode) return;
      this.getArrows = Math.min(3, this.getArrows + 1); this.emit('arrow');
      if (this.getArrows >= 3) this.startCatch('arrows');
      else this.msg('ホカク矢印 ' + this.getArrows + '/3', 1.5);
    }
    // src: 'hole'（キャッチャー）/ 'arrows'（矢印3つ）/ 'slot'。矢印を多くためてキャッチャーに入れるほどレアが出やすい
    startCatch(src) {
      const a = this.areaDef, p = src === 'hole' ? [0.05, 0.3, 0.5][this.getArrows - 1] : src === 'slot' ? 0.12 : 0.2;
      const id = this.pick(this.rng() < p ? a.rare : a.common);
      this.mode = { kind: 'catch', id, phase: 'reveal', panels: 0, hits: 0, t: 120 };
      this.getArrows = 1; this.bumpN = 0; this.board = null;
      this.save = Math.max(this.save, CATCH_SAVE);
      this.msg('ホカクモード!  バンパーで パネルをめくれ', 3.5); this.emit('modeStart', { kind: 'catch' });
    }
    revealPanel() {
      const m = this.mode; m.panels++; this.add(10000); this.emit('panel');
      if (m.panels >= 6) {
        m.phase = 'hit'; this.main.creature.on = true; this.store.seen(m.id);
        this.save = Math.max(this.save, APPEAR_SAVE);
        this.msg(SP.byId(m.id).name + ' が あらわれた!  3回 あてろ', 3); this.emit('appear', { id: m.id });
      }
    }
    creatureHit() {
      const m = this.mode; if (!m || m.kind !== 'catch' || m.phase !== 'hit') return;
      m.hits++; this.add(50000, this.main.creature.x, this.main.creature.y - 26); this.emit('creatureHit', { id: m.id, n: m.hits });
      if (m.hits < 3) return;
      this.main.creature.on = false; this.mode = null;
      this.caught.push(m.id); this.store.caught(m.id); this.st.catches++; this.total.catches++;
      this.add(1000000, 151, 90, true); this.slotLit = true;
      this.board = { k: 'caught', id: m.id, t: 3.5 };
      this.msg(SP.byId(m.id).name + ' を ホカクした!', 3.5); this.emit('caught', { id: m.id });
      this.bumpStage();
      if (this.total.catches % 5 === 0) this.extraBall();
    }
    failMode() {
      const m = this.mode; this.mode = null; this.main.creature.on = false;
      this.msg(m.kind === 'catch' ? 'にげられた…' : 'じかんぎれ…', 3); this.emit('modeFail');
    }
    confirmEvo() {
      const id = this.sel.list[this.sel.i];
      this.mode = { kind: 'evo', from: id, to: SP.byId(id).next, items: 0, target: this.pick(TARGETS), t: 120, ready: false };
      this.msg('シンカモード!  ' + TNAME[this.mode.target] + 'を ねらえ', 3.5); this.emit('modeStart', { kind: 'evo' });
      this.release('evo');
    }
    evoHit(id) {
      const m = this.mode;
      if (!m || m.kind !== 'evo' || m.ready || m.target !== id) return;
      m.items++; this.add(100000); this.emit('item', { n: m.items });
      if (m.items >= 3) { m.ready = true; m.target = null; this.msg('ほしのかけら 3こ!  まんなかの穴へ', 3.5); this.emit('evoReady'); }
      else { m.target = this.pick(TARGETS.filter(t => t !== id)); this.msg('かけら ' + m.items + '/3  つぎは ' + TNAME[m.target], 2.5); }
    }
    evolveNow() {
      const m = this.mode;
      this.board = { k: 'evolving', from: m.from, to: m.to, t: 3.3, d: 3.3 }; this.emit('evolve');
      this.hold = { t: 3.4, fn: () => {
        this.store.caught(m.to); const i = this.caught.indexOf(m.from); if (i >= 0) this.caught[i] = m.to; else this.caught.push(m.to);
        this.st.evos++; this.total.evos++; this.add(2000000, 151, 230, true); this.mode = null; this.slotLit = true;
        this.board = { k: 'caught', id: m.to, t: 3, evo: true };
        this.msg(SP.byId(m.to).name + ' に シンカした!', 3.5); this.emit('evolved', { id: m.to });
        this.bumpStage(); this.release('slot');
      } };
    }
    bumpStage() { if (++this.stageCount % 3 === 0 && !this.stageLit) { this.stageLit = true; this.msg('ボーナスステージ点灯!  スロットへ'); } }
    mapGo() { this.mapArrow = null; this.mapReady = true; this.msg('まんなかの穴で エリアいどう!', 3); this.emit('mapReady'); }
    moveArea() {
      this.mapReady = false;
      if (this.visited.size >= 4 && !this.special) { this.special = true; this.visited = new Set(); }
      else {
        this.special = false;
        let opts = this.tbl.areas.map((_, i) => i).filter(i => i !== this.area && !this.visited.has(i));
        if (!opts.length) { this.visited = new Set([this.area]); opts = this.tbl.areas.map((_, i) => i).filter(i => i !== this.area); }
        this.area = this.pick(opts); this.visited.add(this.area);
      }
      this.st.moves++; this.total.moves++; this.add(300000, 151, 230, true);
      this.board = { k: 'move', t: 3, d: 3 }; this.emit('move');
      this.hold = { t: 3, fn: () => { this.msg(this.areaDef.name + ' に ついた!', 3); this.release('slot'); } };
    }
    slotSpin() {
      this.slotLit = false;
      const cands = this.mode ? [] : [this.caught.some(i => SP.byId(i).next) ? 'evo' : 'catch', 'catch'];
      const w = { pts: 3, pts2: 2, save: 2, bonus: 1.5, kick: this.superKick ? 0 : 1.2, rank: this.rank < 3 ? 2 : 0, stage: this.stageLit ? 4 : 0.6, extra: 0.35 };
      for (const c of cands) w[c] = (w[c] || 0) + 1.5;
      let tot = 0; for (const k in w) tot += w[k];
      let r = this.rng() * tot, res = 'pts';
      for (const k in w) { if ((r -= w[k]) < 0) { res = k; break; } }
      this.board = { k: 'slot', res, t: 2.4, d: 2.4 }; this.emit('slotSpin');
      this.hold = { t: 2.5, fn: () => this.slotReward(res) };
    }
    slotReward(res) {
      const lab = SP.SLOT.find(s => s.id === res).label;
      this.msg('スロット: ' + lab, 2.5); this.emit('slotResult', { id: res });
      switch (res) {
        case 'pts': this.add(100000, 151, 230, true); break;
        case 'pts2': this.add(300000, 151, 230, true); break;
        case 'rank': this.rankUp(); break;
        case 'catch': this.release('slot'); return this.startCatch('slot');
        case 'evo': this.evoArrows = 3; this.msg('シンカの穴が ひらいた!'); break;
        case 'kick': this.superKick = true; break;
        case 'save': this.save = 60; break;
        case 'bonus': this.bonusMul = Math.min(99, this.bonusMul * 2); break;
        case 'extra': this.extraBall(); break;
        case 'stage': return this.enterStage();
      }
      this.release('slot');
    }
    extraBall() { this.extra++; this.msg('エクストラボール!', 3); this.emit('extra'); }

    // ---- ボール落下・集計 ----
    drain() {
      const b = this.ball; b.held = true;
      if (this.where === 'stage') return this.endStage();
      if (this.save > 0 && !this.tilted) { this.msg('ボールセーブ!', 2); this.emit('save'); this.serve(true); return; }
      if (this.mode) { this.failMode(); }
      this.hold = null; this.state = 'tally'; this.emit('drain');
      const s = this.st, t = this.tilted;
      const lines = [['ホカク', s.catches, 100000], ['シンカ', s.evos, 200000], ['エリアいどう', s.moves, 50000], ['バンパー', s.bumpers, 100], ['ループ', s.loops, 1000], ['スピナー', s.spins, 50]]
        .map(([l, n, p]) => [l, n, t ? 0 : n * p]);
      const sub = lines.reduce((a, l) => a + l[2], 0);
      this.tally = { lines, sub, mul: this.bonusMul, total: t ? 0 : sub * this.bonusMul, i: 0, t: 0.6, done: false, tilted: t };
    }
    tallyStep(dt) {
      const y = this.tally;
      if ((y.t -= dt) > 0) return;
      if (y.i < y.lines.length + 2) { y.i++; y.t = 0.5; this.emit('tallyLine', { i: y.i }); if (y.i === y.lines.length + 2) { this.score += y.total; y.t = 1.8; } return; }
      this.endTally();
    }
    skipTally() { const y = this.tally; if (!y) return; if (y.i < y.lines.length + 2) { y.i = y.lines.length + 2; this.score += y.total; y.t = 0.6; this.emit('tallyLine', { i: y.i }); } else this.endTally(); }
    endTally() {
      if (this.state !== 'tally') return;
      this.tally = null;
      if (this.extra > 0) { this.extra--; this.newBall(); this.msg('もういちど!  ボール' + this.ballNo, 3); }
      else if (this.ballNo < this.maxBalls) { this.ballNo++; this.newBall(); }
      else { this.state = 'over'; this.emit('over', { score: this.score }); }
    }

    // ---- ボーナスステージ ----
    enterStage() {
      this.stageLit = false;
      const kind = ['hori', 'wisp'][this.stageToggle++ % 2];
      const S = SP.buildStage(kind); this.wire(S);
      S.fl.pressed = this.main.fl.pressed; S.fr.pressed = this.main.fr.pressed;
      this.where = 'stage'; this.T = S; this.state = 'play';
      const g = this.stage = { kind, t: SP.STAGES[kind].time, phase: 1, hits: 0, bossHits: 0, clear: false, end: 0, items: [] };
      if (kind === 'hori') g.items = HORI.map(([x, y], i) => ({ c: S.w.circle(x, y, 11, { kick: 300, id: 'dig', on: false, data: i }), up: false, timer: 0.4 + this.rng() * 1.5, done: false }));
      else for (let i = 0; i < 3; i++) g.items.push(this.spawnWisp(S, i));
      g.boss = S.w.circle(150, 215, 22, { kick: 420, id: 'boss', on: false });
      const b = S.w.setBall(47, 400, 0, 0); b.held = true;
      this.hold = { t: 1.4, fn: () => { b.held = false; } };
      this.msg(SP.STAGES[kind].name + '!', 3); this.emit('stageStart', { kind });
    }
    spawnWisp(S, i) {
      const c = S.w.circle(150, 200, 10, { kick: 300, id: 'wisp', data: i });
      return { c, ph: this.rng() * 6.28, cx: 70 + this.rng() * 160, cy: 150 + this.rng() * 170, ax: 30 + this.rng() * 40, ay: 20 + this.rng() * 30, sp: 0.8 + this.rng() * 0.8, hide: 0 };
    }
    stageUpdate(dt) {
      const g = this.stage;
      if (!g || this.state !== 'play') return;
      if (g.end) { if ((g.end -= dt) <= 0) this.endStage(); return; }
      if (!this.hold) g.t -= dt;
      if (g.t <= 0) { this.msg('タイムアップ!'); return this.endStage(); }
      const tm = this.time;
      if (g.kind === 'hori' && g.phase === 1) {
        for (const it of g.items) {
          if (it.done) continue;
          if ((it.timer -= dt) <= 0) {
            it.up = !it.up; it.c.on = it.up; it.timer = it.up ? 2.6 : 0.8 + this.rng() * 1.6;
            if (it.up) this.emit('pop');
          }
        }
      }
      if (g.kind === 'wisp' && g.phase === 1) {
        for (const it of g.items) {
          if (it.hide > 0) { it.hide -= dt; it.c.on = it.hide <= 0; }
          it.c.x = it.cx + Math.cos(tm * it.sp + it.ph) * it.ax; it.c.y = it.cy + Math.sin(tm * it.sp * 1.3 + it.ph) * it.ay;
        }
      }
      if (g.phase === 2) {
        const c = g.boss;
        if (g.kind === 'wisp') { c.x = 150 + Math.sin(tm * 0.9) * 80; c.y = 200 + Math.sin(tm * 1.7) * 40; }
        else c.x = 150 + Math.sin(tm * 1.2) * 50;
      }
    }
    stageHit(id, obj) {
      obj.flash = 0.18;
      const g = this.stage;
      if (id === 'slingL' || id === 'slingR') { this.add(100); return this.emit('sling'); }
      if (g.end) return;
      if (id === 'dig') {
        const it = g.items[obj.data]; it.done = true; obj.on = false; g.hits++;
        this.add(50000, obj.x, obj.y - 16); this.emit('digHit');
        if (g.hits >= 8) this.bossAppear(); else this.msg('のこり ' + (8 - g.hits), 1);
      } else if (id === 'wisp') {
        const it = g.items[obj.data]; g.hits++; this.add(30000, obj.x, obj.y - 16); this.emit('digHit');
        const c = it.c; Object.assign(it, this.spawnWisp({ w: { circle: () => c } }, obj.data)); it.hide = 0.8; c.on = false;
        if (g.hits >= 10) { for (const i of g.items) i.c.on = false; this.bossAppear(); } else this.msg('のこり ' + (10 - g.hits), 1);
      } else if (id === 'boss') {
        g.bossHits++; this.add(200000, obj.x, obj.y - 30); this.emit('bossHit', { n: g.bossHits });
        const need = g.kind === 'hori' ? 3 : 5;
        if (g.bossHits >= need) {
          obj.on = false; g.clear = true; g.end = 2.5;
          this.add(g.kind === 'hori' ? 1000000 : 1500000, 150, 220, true);
          this.msg('ステージクリア!', 3); this.emit('stageClear');
        }
      }
    }
    bossAppear() {
      const g = this.stage; g.phase = 2; g.boss.on = true;
      this.msg(SP.STAGES[g.kind].boss + ' が でてきた!', 3); this.emit('boss');
    }
    endStage() {
      const g = this.stage; this.stage = null;
      this.where = 'main'; this.T = this.main;
      this.main.fl.pressed = false; this.main.fr.pressed = false;
      const b = this.main.w.setBall(234, 215, 0, 0); b.held = true;
      this.state = 'play'; this.save = Math.max(this.save, 6);
      this.emit('stageEnd', { clear: g && g.clear });
      this.hold = { t: 1.2, fn: () => this.release('catcher') };
    }
  }
  SP.Game = Game;
})(globalThis.SP = globalThis.SP || {});
