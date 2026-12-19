(function (SP) {
  'use strict';
  // 通常プレイは台別のステレオ音源。場面曲・ジングル・効果音はWeb Audioで合成する。
  const RECORDS = {
    akatsuki: { bpm: 120, roots: 'F G E A D G C C F E A A D E F G A E F C D E F G F G E A D G C C F E D C Bb F D G F G E A D E F G'.split(' ') },
    yozora: { bpm: 112.5, roots: 'A D F E D G C E A G F E D E F E F G E A F C D E A D F E D G C E D E F C B E A E A G F E D E F E'.split(' ') }
  };
  // エンコーダーの端を避け、前周の残響が入った先頭拍の60ms前から48小節をループ。
  const LOOP_IN = 0.1, PICKUP = 0.06;
  const loopEnd = ({ roots, bpm }) => LOOP_IN + roots.length * 240 / bpm;
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10] };
  const chord = s => { const m = /^([A-G][#b]?)(m7|m|7)?$/.exec(s); return { root: midi(m[1] + '2'), iv: QUAL[m[2] || ''] }; };

  // 曲：lead は8分音符ごとのトークン（音名 / '-' 伸ばす / '.' 休符）。chords は1小節ごと。
  const SONGS = {
    title: { bpm: 132, wave: 'p25', bass: 'r . o . f . o .', drums: 'k . h . s . h h', arp: 1,
      chords: 'F Bb C F Dm Bb C C',
      lead: 'C5 . F5 . A5 - G5 F5 | D5 - F5 - Bb5 - A5 G5 | E5 - G5 - C6 - Bb5 A5 | A5 - - - F5 . . . | D5 E5 F5 - A5 - D6 - | D6 C6 Bb5 - F5 - D5 - | E5 F5 G5 - C6 - E5 - | G5 - - - . . C5 .' },
    akatsuki: { bpm: 150, wave: 'p125', bass: 'r . o r . r o .', drums: 'k . h k s . h .', arp: 0,
      chords: 'C G Am F C G F G Am F C G Am F Dm G',
      lead: 'E5 . G5 . C6 - B5 G5 | D5 - G5 - B5 - A5 G5 | C5 . E5 . A5 - G5 E5 | F5 - A5 - C6 - - . | E5 . G5 . C6 - D6 E6 | D6 - B5 - G5 - A5 B5 | C6 - A5 - F5 - G5 A5 | G5 - - - . . G5 . |' +
        'A5 - C6 - E6 - D6 C6 | A5 - C6 - F6 - E6 D6 | E6 - D6 C6 G5 - E5 G5 | B5 - - - D6 - - . | C6 B5 A5 - E5 - A5 B5 | C6 - A5 - F5 - A5 C6 | D6 - F6 - E6 - D6 - | B5 - - - G5 . . .' },
    yozora: { bpm: 140, wave: 'p25', bass: 'r . r o . r o r', drums: 'k . h . s h . h', arp: 1,
      chords: 'Am F C G Am F E E',
      lead: 'A4 - C5 - E5 - D5 C5 | C5 - A4 - F4 - - . | G4 - C5 - E5 - G5 - | F5 E5 D5 - B4 - - . | A4 - C5 - E5 - A5 - | G5 F5 E5 - C5 - A4 - | B4 - E5 - G#5 - B5 - | A5 G#5 E5 - - - . .' },
    mode: { bpm: 168, wave: 'p125', bass: 'r r o r r r o r', drums: 'k h s h k k s h', arp: 1,
      chords: 'Dm Bb C A Dm Bb Gm A',
      lead: 'D5 D5 . D5 F5 - A5 - | Bb5 - A5 - G5 - F5 - | E5 E5 . E5 G5 - C6 - | C#6 - - - A5 - - - | D6 - A5 - F5 - D5 - | F5 - Bb5 - D6 - F6 - | D6 - Bb5 - G5 - Bb5 - | A5 - E5 - C#5 - A4 -' },
    stage: { bpm: 156, wave: 'p25', bass: 'r . f . o . f .', drums: 'k . h . s . h .', arp: 0,
      chords: 'G C D G Em C D D',
      lead: 'G5 . B5 . D6 . B5 . | C6 . E6 . G5 - - . | F#5 . A5 . D6 - C6 B5 | B5 - G5 - - - . . | E5 F#5 G5 - B5 - E6 - | D6 C6 B5 - G5 - E5 - | F#5 G5 A5 - D6 - F#6 - | F#6 - E6 - D6 - . .' },
    over: { bpm: 100, wave: 'p25', bass: 'r - - - f - - -', drums: '', arp: 0, once: 1,
      chords: 'F Bb C F',
      lead: 'A5 - G5 - F5 - C5 - | D5 - F5 - Bb5 - A5 - | G5 - E5 - C5 - E5 - | F5 - - - - - . .' },
    // ジングル（効果音側で鳴らし、終わったら元の曲に戻る）
    caught: { bpm: 220, wave: 'p50', bass: 'r . o . r . o .', drums: 'k . s . k k s .', arp: 0, once: 1, sfx: 1,
      chords: 'C F G C', lead: 'C5 E5 G5 C6 - . G5 C6 | A5 - F5 A5 C6 - - . | B5 - G5 B5 D6 - F6 - | E6 - - - C6 - - .' },
    evolved: { bpm: 200, wave: 'p50', bass: 'r o r o r o r o', drums: 'k h s h k h s h', arp: 1, once: 1, sfx: 1,
      chords: 'F G Em Am F G C C', lead: 'A5 - C6 - F6 - E6 - | D6 - B5 - G5 - B5 - | E6 - - - B5 - G5 - | A5 - C6 - E6 - - - | F6 - E6 - C6 - A5 - | B5 - D6 - G6 - - - | E6 - - - - - - - | C7 - - - . . . .' },
    fail: { bpm: 150, wave: 'p25', bass: 'r - - - r - - -', drums: '', arp: 0, once: 1, sfx: 1,
      chords: 'Am E', lead: 'E5 - D#5 - D5 - C#5 - | B4 - - - . . . .' },
    clear: { bpm: 200, wave: 'p50', bass: 'r . o . r . o .', drums: 'k . s . k s s s', arp: 0, once: 1, sfx: 1,
      chords: 'G C D G', lead: 'G5 G5 G5 . B5 - - . | C6 - E6 - G6 - - . | F#6 - E6 - D6 - A5 - | G6 - - - - - . .' }
  };

  function parse(song) {
    const toks = song.lead.replace(/\|/g, ' ').trim().split(/\s+/);
    const lead = [];
    toks.forEach((t, i) => {
      if (t === '-') { const l = lead[lead.length - 1]; if (l && l.end === i) { l.len++; l.end++; } return; }
      if (t === '.') return;
      lead.push({ step: i, n: midi(t), len: 1, end: i + 1 });
    });
    const steps = toks.length, bars = Math.ceil(steps / 8);
    const chords = song.chords.split(/\s+/).map(chord);
    const bp = song.bass.split(/\s+/), dp = song.drums ? song.drums.split(/\s+/) : [];
    const bass = [], arp = [], drums = [];
    for (let b = 0; b < bars; b++) {
      const c = chords[b % chords.length];
      for (let i = 0; i < 8; i++) {
        const s = b * 8 + i, t = bp[i];
        if (t && t !== '.' && t !== '-') {
          let len = 1; while (bp[i + len] === '-') len++;
          const n = c.root + (t === 'o' ? 12 : t === 'f' ? 7 : t === 't' ? c.iv[1] : 0) + (c.root < 43 ? 12 : 0);
          bass.push({ step: s, n, len });
        }
        if (song.arp) arp.push({ step: s, n: c.root + 36 + c.iv[i % c.iv.length] + (i % 6 >= 3 ? 12 : 0), len: 1 });
        if (dp[i] && dp[i] !== '.') drums.push({ step: s, d: dp[i] });
      }
    }
    const at = a => { const m = new Map(); for (const e of a) { if (!m.has(e.step)) m.set(e.step, []); m.get(e.step).push(e); } return m; };
    return { steps, lead: at(lead), bass: at(bass), arp: at(arp), drums: at(drums) };
  }

  class Audio {
    constructor() {
      this.ctx = null; this.sfxOn = true; this.bgmOn = true;
      this.want = null; this.cur = null; this.jingle = null; this.parsed = {};
      this.record = null;
      this.last = {}; this.chargeOsc = null;
      this.sources = new Set(); this.meteor = false;
    }
    get ready() { return !!this.ctx; }
    unlock() {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 未対応 */ }
        const c = this.ctx = new AC();
        this.out = c.createDynamicsCompressor(); this.out.threshold.value = -12; this.out.ratio.value = 4; this.out.connect(c.destination);
        this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(this.out);
        this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.sfxOn ? 0.8 : 0; this.sfxBus.connect(this.master);
        this.bgmBus = c.createGain(); this.bgmBus.gain.value = this.bgmOn ? 0.42 : 0; this.bgmBus.connect(this.master);
        this.waves = {};
        for (const [k, d] of [['p125', 0.125], ['p25', 0.25], ['p50', 0.5]]) {
          const N = 32, re = new Float32Array(N), im = new Float32Array(N);
          for (let n = 1; n < N; n++) re[n] = 2 / (n * Math.PI) * Math.sin(n * Math.PI * d);
          this.waves[k] = c.createPeriodicWave(re, im);
        }
        const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        this.timer = setInterval(() => this.tick(), 25);
        if (this.want) this.start(this.want);
      }
      this.resume();
    }
    suspend() { if (this.ctx && this.ctx.state !== 'closed') this.ctx.suspend(); }
    resume() {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) this.ctx.resume();
    }
    setSfx(on) {
      this.sfxOn = on;
      if (!this.ctx) return;
      this.sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.02);
      if (!on) {
        this.chargeStop();
        if (this.jingle) { this.jingle = null; this.start(this.want); }
      }
    }
    setBgm(on) {
      this.bgmOn = on;
      if (!this.ctx) return;
      const gain = this.bgmBus.gain, t = this.ctx.currentTime, level = on ? 0.42 : 0;
      gain.cancelScheduledValues(t);
      if (this.ctx.state === 'running') gain.setTargetAtTime(level, t, 0.02);
      else gain.setValueAtTime(level, t);
      if (on && !this.cur && !this.jingle && RECORDS[this.want]) this.start(this.want);
    }

    // ---- 発音の部品 ----
    track(source) {
      this.sources.add(source);
      source.onended = () => this.sources.delete(source);
    }
    osc(wave, f0, f1, t0, dur, vol, bus, curve) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      this.track(o);
      if (this.waves[wave]) o.setPeriodicWave(this.waves[wave]); else o.type = wave;
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.004);
      if (curve === 'hold') { g.gain.setValueAtTime(vol, t0 + dur * 0.8); g.gain.linearRampToValueAtTime(0, t0 + dur); }
      else g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      o.connect(g); g.connect(bus || this.sfxBus); o.start(t0); o.stop(t0 + dur + 0.02);
      return o;
    }
    noise(t0, dur, vol, freq, q, bus, type) {
      const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      this.track(s);
      s.buffer = this.noiseBuf; s.loop = true;
      f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      s.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
      s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
    }
    seq(wave, notes, step, vol, t0, dur) {
      notes.forEach((n, i) => { if (n != null) this.osc(wave, hz(typeof n === 'string' ? midi(n) : n), 0, t0 + i * step, dur || step * 0.95, vol, null, 'hold'); });
    }
    gate(k, s) { const t = this.ctx.currentTime; if (t - (this.last[k] || 0) < s) return false; this.last[k] = t; return true; }

    // ---- イベント → 効果音 ----
    sfx(e, d = {}, g) {
      if (!this.sfxOn || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + 0.005;
      switch (e) {
        case 'constellation':
          this.seq('triangle', d.count === 3 ? ['G5', 'C6', 'E6', 'G6', 'C7'] : [d.count === 1 ? 'C5' : 'E5'], 0.065, 0.19, t + 0.04, 0.2);
          break;
        case 'flip': this.noise(t, 0.05, 0.18, 2400, 0.8); this.osc('p50', 160, 70, t, 0.05, 0.08); break;
        case 'bumper': {
          const f = [620, 740, 860][d.i ?? 0] || 700;
          this.osc('triangle', f / 2, f / 4, t, 0.12, 0.25);
          if (d.hits === 5) this.seq('triangle', ['C6', 'E6', 'G6', 'D7', 'C7'], 0.075, 0.22, t, 0.15);
          else if (d.hits) this.osc('sine', hz([72, 76, 79, 83, 84][Math.min(4, d.hits - 1)]), 0, t, 0.32, 0.32);
          else this.osc('p25', f * 1.6, f, t, 0.09, 0.16);
          break;
        }
        case 'sling': this.osc('p50', 260, 520, t, 0.06, 0.12); this.noise(t, 0.04, 0.12, 1500, 1); break;
        case 'wall': if (this.gate('wall', 0.06)) this.noise(t, 0.035, Math.min(0.22, d.v / 4000), d.kind === 'flipper' ? 900 : 500, 1.2); break;
        case 'star': this.seq('p125', ['C6', 'E6', 'G6', 'C7'], 0.035, 0.12, t); break;
        case 'bonusMul': this.seq('p25', [72 + Math.min(d.n || 1, 24), 79 + Math.min(d.n || 1, 24)], 0.05, 0.12, t); break;
        case 'bm': this.osc('p25', 880, 880, t, 0.05, 0.1); break;
        case 'mole': this.osc('triangle', 180, 520, t, 0.12, 0.3); this.osc('p25', 360, 1040, t, 0.08, 0.08); break;
        case 'lane': this.seq('p125', ['G6', 'D7'], 0.04, 0.1, t); break;
        case 'inlane': this.osc('p25', 520, 520, t, 0.04, 0.07); break;
        case 'loop': this.osc('p25', 300, 1600, t, 0.28, 0.12); this.osc('p125', 600, 3200, t + 0.04, 0.24, 0.06); break;
        case 'spin': { const n = Math.min(d.n || 1, 10); for (let i = 0; i < n; i++) this.osc('p50', 1500 - i * 40, 1500 - i * 40, t + i * (0.03 + i * 0.006), 0.018, 0.08); break; }
        case 'charged': case 'arrow': this.seq('p25', e === 'charged' ? ['C5', 'G5', 'C6', 'G6'] : ['E6', 'A6'], 0.05, 0.12, t); break;
        case 'evoOpen': case 'mapArrow': case 'mapReady': case 'slotOpen': case 'evoReady': case 'save':
          this.seq('p125', { evoOpen: ['A5', 'C#6', 'E6', 'A6'], mapArrow: ['D6', 'F#6', 'D6', 'F#6'], mapReady: ['G5', 'D6', 'G6'], slotOpen: ['C6', 'E6', 'G6', 'E6', 'C7'], evoReady: ['E6', 'G#6', 'B6', 'E7'], save: ['G6', 'E6', 'G6', 'C7'] }[e], 0.06, 0.11, t); break;
        case 'outlane': this.seq('p25', ['G4', 'D4', 'G3'], 0.09, 0.14, t); break;
        case 'kickPrep': this.osc('p50', 120, 900, t, 0.42, 0.1); break;
        case 'kick': this.noise(t, 0.22, 0.4, 300, 0.7, null, 'lowpass'); this.osc('triangle', 150, 40, t, 0.2, 0.4); break;
        case 'suck': this.osc('p25', 900, 90, t, 0.35, 0.12); this.osc('triangle', 400, 60, t, 0.3, 0.2); break;
        case 'spit': this.noise(t, 0.16, 0.25, 700, 0.6); this.osc('p50', 140, 600, t, 0.12, 0.1); break;
        case 'charge': this.chargeStart(); break;
        case 'launch':
          this.chargeStop();
          this.noise(t, 0.32, 0.3 + 0.2 * (d.power || 0.5), 1200, 0.5); this.osc('triangle', 90, 45, t, 0.18, 0.4); break;
        case 'panel': { const n = g && g.mode ? g.mode.panels : 1; this.seq('p25', [72 + n * 2, 79 + n * 2], 0.045, 0.12, t); break; }
        case 'appear': this.seq('p25', ['C6', 'G5', 'C6', 'G6', null, 'C7'], 0.07, 0.12, t); break;
        case 'creatureHit': { const n = d.n || 1; this.osc('p50', 300 + n * 120, 1200 + n * 200, t, 0.1, 0.13); this.noise(t, 0.08, 0.2, 2000, 1); break; }
        case 'evoSelect': this.seq('p125', ['E6', 'B6', 'E7'], 0.06, 0.1, t); break;
        case 'select': this.osc('p25', 1046, 1046, t, 0.04, 0.09); break;
        case 'item': { const n = d.n || 1; this.seq('p125', [84 + n * 2, 88 + n * 2, 91 + n * 2, 96 + n * 2], 0.04, 0.1, t); break; }
        case 'evolve': for (let i = 0; i < 24; i++) this.osc('p125', hz(72 + (i % 8) * 2 + Math.floor(i / 8) * 5), 0, t + i * 0.13, 0.1, 0.07, null, 'hold'); break;
        case 'move': this.osc('p25', 200, 2400, t, 1.2, 0.08); this.osc('p25', 2400, 300, t + 1.3, 1.2, 0.06); this.noise(t, 2.4, 0.08, 900, 0.4); break;
        case 'slotSpin': for (let i = 0; i < 26; i++) this.osc('p50', i % 2 ? 990 : 1320, 0, t + i * 0.085, 0.03, 0.08); break;
        case 'slotResult': this.seq('p25', ['C6', 'E6', 'G6', 'C7'], 0.06, 0.13, t); break;
        case 'rankUp': this.seq('p25', ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'], 0.045, 0.13, t); break;
        case 'rankDown': this.seq('p25', ['G5', 'C5'], 0.12, 0.11, t); break;
        case 'nudge': this.noise(t, 0.12, 0.35, 160, 0.7, null, 'lowpass'); break;
        case 'tilt': for (let i = 0; i < 3; i++) this.osc('p50', 110, 104, t + i * 0.22, 0.18, 0.18, null, 'hold'); break;
        case 'drain': this.osc('p25', 700, 60, t, 0.9, 0.14); this.osc('triangle', 300, 40, t, 0.9, 0.25); break;
        case 'tallyLine': this.osc('p125', 1320 + (d.i || 0) * 60, 0, t, 0.05, 0.1); break;
        case 'tick': this.osc('p50', 2000, 0, t, 0.02, 0.06); break;
        case 'pop': this.osc('triangle', 220, 660, t, 0.08, 0.2); break;
        case 'digHit': this.osc('p25', 1000, 300, t, 0.1, 0.13); this.noise(t, 0.08, 0.2, 1800, 1); break;
        case 'boss': for (let i = 0; i < 4; i++) this.osc('p50', i % 2 ? 330 : 440, 0, t + i * 0.16, 0.14, 0.13, null, 'hold'); break;
        case 'bossHit': this.noise(t, 0.25, 0.4, 400, 0.6, null, 'lowpass'); this.osc('p50', 900, 120, t, 0.25, 0.15); break;
        case 'extra': this.jingleOnce('caught'); break;
        case 'caught': this.jingleOnce('caught'); break;
        case 'evolved': this.jingleOnce('evolved'); break;
        case 'modeFail': this.jingleOnce('fail'); break;
        case 'stageClear': this.jingleOnce('clear'); break;
        case 'start': this.seq('p25', ['C5', 'G5', 'C6'], 0.06, 0.12, t); break;
        case 'ui': this.osc('p25', 880, 0, t, 0.04, 0.08); break;
      }
    }
    chargeStart() {
      if (!this.ctx) return; this.chargeStop();
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.setPeriodicWave(this.waves.p25); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(660, t + 1.1);
      g.gain.setValueAtTime(0.05, t); o.connect(g); g.connect(this.sfxBus); o.start(t);
      this.chargeOsc = { o, g };
    }
    chargeStop() {
      if (!this.chargeOsc) return;
      const { o, g } = this.chargeOsc, t = this.ctx.currentTime; this.chargeOsc = null;
      g.gain.setTargetAtTime(0, t, 0.01); o.stop(t + 0.05);
    }

    // ---- BGMシーケンサ ----
    music(name) {
      if (this.want === name) return;
      this.want = name;
      if (!this.ctx) return;
      if (this.jingle) return; // ジングル後に want を流す
      this.start(name);
    }
    start(name) {
      this.leaveRecord();
      this.cur = null;
      if (!name) return;
      if (RECORDS[name] && /^https?:$/.test(globalThis.location?.protocol)) {
        if (!this.bgmOn) return;
        if (this.record?.name !== name) {
          this.record = { name, offset: 0, ready: this.loadRecord(name) };
        }
        const slot = this.cur = { name, record: this.record };
        slot.record.ready.then(buffer => {
          if (this.cur !== slot) return; // 読み込み中に別の場面へ移った
          if (buffer) this.playRecord(slot, buffer);
          else { this.record.failed = true; this.sequence(name); }
        });
        return;
      }
      this.sequence(name);
    }
    sequence(name) {
      const p = this.parsed[name] || (this.parsed[name] = parse(SONGS[name]));
      this.cur = { name, song: SONGS[name], p, step: 0, t: this.ctx.currentTime + 0.06 };
    }
    async loadRecord(name) {
      try {
        const response = await fetch(`audio/${name}.mp3`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
        if (buffer.duration < loopEnd(RECORDS[name])) throw new Error('Incomplete audio');
        return buffer;
      } catch (error) {
        console.warn(`BGM ${name}: switching to synthesized music`, error);
        return null;
      }
    }
    playRecord(slot, buffer) {
      const c = this.ctx, t = c.currentTime + 0.02;
      const source = slot.source = c.createBufferSource(), gain = slot.gain = c.createGain();
      this.track(source);
      source.buffer = buffer; source.loop = true;
      source.loopStart = LOOP_IN; source.loopEnd = loopEnd(RECORDS[slot.name]);
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + 0.04);
      source.connect(gain); gain.connect(this.bgmBus);
      slot.origin = t - slot.record.offset;
      source.start(t, LOOP_IN + slot.record.offset);
    }
    leaveRecord() {
      const s = this.cur;
      if (!s?.source) return;
      const t = this.ctx.currentTime, gain = s.gain.gain;
      s.record.offset = Math.max(0, t - s.origin) % (s.source.loopEnd - LOOP_IN);
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(0, t, 0.008);
      s.source.stop(t + 0.04);
    }
    meteorPart(s, ahead) {
      const { bpm, roots } = RECORDS[s.name], dt = 30 / bpm;
      // 再生位置から毎回拍を求め、タイマーの遅延や場面復帰で伴奏がずれないようにする。
      const step = Math.floor((ahead - s.origin - PICKUP) / dt);
      const t = s.origin + PICKUP + step * dt;
      if (step < 0 || step === s.lastStep || t < this.ctx.currentTime) return;
      s.lastStep = step;
      const root = roots[Math.floor(step / 8) % roots.length];
      const n = midi(root + '4') + [0, 12, 0, root === 'B' ? 6 : 7][step % 4];
      this.osc('sine', hz(n), 0, t, dt * 1.2, 0.12, this.bgmBus);
    }
    stop() {
      if (this.record?.failed) this.record = null;
      if (this.record) this.record.offset = 0;
      this.want = null; this.cur = null; this.jingle = null; this.meteor = false;
      this.chargeStop();
      for (const source of this.sources) source.stop();
      this.sources.clear();
    }
    jingleOnce(name) {
      if (!this.ctx) return;
      this.leaveRecord();
      const p = this.parsed[name] || (this.parsed[name] = parse(SONGS[name]));
      this.jingle = { name, song: SONGS[name], p, step: 0, t: this.ctx.currentTime + 0.03 };
      this.cur = null;
    }
    tick() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const ahead = this.ctx.currentTime + 0.12;
      if (this.jingle) {
        if (this.play(this.jingle, ahead, this.sfxBus)) { this.jingle = null; if (this.want) this.start(this.want); }
        return;
      }
      if (this.cur?.record) {
        if (this.cur.source && this.meteor && this.bgmOn) this.meteorPart(this.cur, ahead);
      } else if (this.cur && this.play(this.cur, ahead, this.bgmBus)) this.cur = null;
    }
    play(s, ahead, bus) {
      const dt = 60 / s.song.bpm / 2;
      if (s.t < this.ctx.currentTime - 0.25) s.t = this.ctx.currentTime + 0.02; // 中断後の追いつき防止
      while (s.t < ahead) {
        if (s.step >= s.p.steps) { if (s.song.once) return true; s.step = 0; }
        const i = s.step, t = s.t;
        for (const e of s.p.lead.get(i) || []) this.osc(s.song.wave, hz(e.n), 0, t, e.len * dt * 0.92, 0.11, bus, 'hold');
        for (const e of s.p.bass.get(i) || []) {
          this.osc('triangle', hz(e.n), 0, t, e.len * dt * 0.85, 0.3, bus, 'hold');
          if (this.meteor && bus === this.bgmBus) this.osc('sine', hz(e.n + 24), 0, t + dt / 2, dt, 0.12, bus);
        }
        for (const e of s.p.arp.get(i) || []) this.osc('p50', hz(e.n), 0, t, dt * 0.5, 0.035, bus);
        for (const e of s.p.drums.get(i) || []) {
          if (e.d === 'k') { this.osc('triangle', 160, 45, t, 0.1, 0.45, bus); }
          else if (e.d === 's') this.noise(t, 0.09, 0.16, 1800, 0.8, bus);
          else this.noise(t, 0.03, 0.07, 7000, 1, bus, 'highpass');
        }
        s.step++; s.t += dt;
      }
      return false;
    }
  }
  SP.SONGS = SONGS;
  SP.parseSong = parse;
  SP.Audio = Audio;
})(globalThis.SP = globalThis.SP || {});
