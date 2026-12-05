(function (SP) {
  'use strict';
  // 生き物のドット絵を look パラメーターから手続き的に描く（32×32、すべてオリジナル）
  const N = 32, INK = '#1d1428';
  const cache = new Map();

  function mk() { const c = document.createElement('canvas'); c.width = c.height = N; return c; }

  function painter(g) {
    const P = {
      ell(x, y, rx, ry, col, rot = 0) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, Math.PI * 2); g.fill(); },
      poly(pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); },
      line(pts, col, w) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); },
      rect(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); },
      star(x, y, r, col) { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; p.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } P.poly(p, col); }
    };
    return P;
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; gg *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; gg += (255 - gg) * f; b += (255 - b) * f; }
    return '#' + [r, gg, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }

  function draw(g, L) {
    const P = painter(g), k = 0.62 + 0.38 * (L.s || 1), c1 = L.c1, c2 = L.c2, c3 = L.c3, dk = shade(c1, -0.28);
    const x = new Set(L.x || []);
    let head = { x: 16, y: 13, r: 6 * k, eyes: 2.6 * k };
    // ---- 後ろのパーツ ----
    
    if (x.has('cloud')) { for (const [a, b, r] of [[7, 21, 6], [25, 21, 6], [11, 16, 6], [21, 15, 7]]) P.ell(a, b, r, r * .8, c2); }
    if (x.has('cape')) P.poly([[10, 12], [22, 12], [28, 29], [4, 29]], c3);
    if (x.has('trail')) for (let i = 0; i < 3; i++) P.poly([[14, 14 + i * 3], [0, 6 + i * 7], [2, 9 + i * 7]], [c3, c1, c2][i]);
    if (x.has('stars')) for (const [a, b] of [[4, 6], [27, 5], [28, 26], [3, 25]]) P.star(a, b, 2.6, c3);
    const wing = L.wing;
    if (wing === 'dragon') { P.poly([[13, 15], [1, 4], [4, 13], [1, 18], [11, 20]], c2); P.poly([[19, 15], [31, 4], [28, 13], [31, 18], [21, 20]], c2); }
    if (wing === 'bug') { P.ell(9, 12, 6, 4, c2 + 'cc', -.5); P.ell(23, 12, 6, 4, c2 + 'cc', .5); }
    if (wing === 'petal') { P.ell(8, 11, 7, 5, c1, -.5); P.ell(24, 11, 7, 5, c1, .5); P.ell(9, 22, 5, 4, c2, .4); P.ell(23, 22, 5, 4, c2, -.4); P.ell(8, 11, 3, 2, c3, -.5); P.ell(24, 11, 3, 2, c3, .5); }
    const tail = L.tail;
    if (tail === 'flame') { P.line([[22, 24], [27, 21], [28, 15]], c1, 2.4); P.poly([[28, 16], [24, 11], [28, 5], [31, 11]], c3); P.ell(28, 12, 1.6, 2.4, '#fff7c0'); }
    if (tail === 'star') { P.line([[22, 24], [28, 22], [28, 15]], c1, 2); P.star(28, 12, 4.5, c3); }
    if (tail === 'fluffy') { P.ell(25, 18, 5, 8, c1, .5); P.ell(27, 12, 3, 3.6, c3, .5); }
    if (tail === 'bolt') P.poly([[21, 24], [27, 19], [24, 17], [30, 10], [31, 12], [27, 18], [30, 20], [22, 26]], c3);
    if (tail === 'puff') P.ell(24, 25, 3, 3, c2);

    // ---- 体 ----
    switch (L.b) {
      case 'beast': {
        P.ell(16, 23, 7.5 * k, 6 * k, c1); P.ell(16, 24.5, 4.5 * k, 3.8 * k, c2);
        P.ell(16 - 4.5 * k, 28, 2.4, 1.6, dk); P.ell(16 + 4.5 * k, 28, 2.4, 1.6, dk);
        head = { x: 16, y: 23 - 6 * k - 3 * k, r: 6.4 * k, eyes: 2.6 * k };
        break;
      }
      case 'round': P.ell(16, 19, 10 * k, 9.5 * k, c1); P.ell(13, 15, 3.5 * k, 2.5 * k, c2); head = { x: 16, y: 19, r: 9 * k, eyes: 3.4 * k, low: 1 }; break;
      case 'bug': {
        P.ell(16, 22, 5.5 * k, 7 * k, c1); P.ell(16, 27, 4 * k, 3 * k, c2);
        P.line([[14, 9], [11, 3]], dk, 1.2); P.line([[18, 9], [21, 3]], dk, 1.2); P.ell(11, 3, 1.4, 1.4, c3); P.ell(21, 3, 1.4, 1.4, c3);
        head = { x: 16, y: 12, r: 5.2 * k, eyes: 2.2 * k }; break;
      }
      case 'rock': {
        P.poly([[16 - 10 * k, 28], [16 - 11 * k, 18], [16 - 6 * k, 10], [16 + 4 * k, 9], [16 + 11 * k, 16], [16 + 10 * k, 28]], c1);
        P.poly([[16 - 6 * k, 12], [16 + 2 * k, 10.5], [16 - 2 * k, 15]], c2);
        P.line([[16 + 5 * k, 22], [16 + 7 * k, 25], [16 + 5 * k, 27]], c3, 1);
        head = { x: 16, y: 18, r: 8 * k, eyes: 3 * k, low: 1, flat: 1 }; break;
      }
      case 'bird': {
        P.ell(16, 21, 7 * k, 7.5 * k, c1); P.ell(16, 23, 4.5 * k, 5 * k, c2);
        P.line([[14, 28], [13, 31]], c3, 1.2); P.line([[18, 28], [19, 31]], c3, 1.2);
        head = { x: 16, y: 11.5, r: 5.8 * k, eyes: 2.4 * k, beak: 1 }; break;
      }
      case 'jelly': {
        g.fillStyle = c1; g.beginPath(); g.ellipse(16, 15, 10 * k, 9 * k, 0, Math.PI, 0); g.lineTo(16 + 10 * k, 18); g.lineTo(16 - 10 * k, 18); g.fill();
        P.ell(13, 10, 3 * k, 2 * k, c2);
        for (let i = -2; i <= 2; i++) P.line([[16 + i * 3.4 * k, 18], [16 + i * 3.4 * k + 1.5, 24], [16 + i * 3.4 * k - 1, 30]], c3, 1.4);
        head = { x: 16, y: 13, r: 8 * k, eyes: 3 * k, low: 1 }; break;
      }
      case 'shell': {
        const R = 12 * k; g.fillStyle = c1; g.beginPath(); g.moveTo(16, 27); for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; g.lineTo(16 + Math.cos(a) * R, 20 + Math.sin(a) * R); } g.closePath(); g.fill();
        for (let i = 1; i < 8; i++) { const a = Math.PI + i * Math.PI / 8; P.line([[16, 26], [16 + Math.cos(a) * R * .95, 20 + Math.sin(a) * R * .95]], dk, .8); }
        P.ell(16, 23, 4.6 * k, 4.2 * k, c2);
        head = { x: 16, y: 23, r: 4.6 * k, eyes: 1.7 * k, low: 1 }; break;
      }
      case 'worm': {
        for (let i = 3; i >= 0; i--) P.ell(9 + i * 4.5, 24 - (i === 0 ? 4 : 0), 4.5 * k, 4.3 * k, i % 2 ? c1 : shade(c1, .12));
        for (let i = 1; i < 4; i++) P.ell(9 + i * 4.5, 27, 2, 1, c2);
        P.line([[7, 14], [5, 9]], c3, 1.4); P.line([[11, 14], [13, 9]], c3, 1.4);
        head = { x: 9, y: 19, r: 5.4 * k, eyes: 2 * k }; break;
      }
      case 'wisp': {
        P.poly([[16 - 8 * k, 20], [16, 2], [16 + 8 * k, 20]], c1);
        P.ell(16, 20, 8 * k, 8 * k, c1); P.poly([[16 - 6 * k, 23], [9, 31], [16, 26], [23, 31], [16 + 6 * k, 23]], c3);
        P.ell(16, 17, 4 * k, 5 * k, c2 + 'aa');
        head = { x: 16, y: 19, r: 7 * k, eyes: 2.6 * k, low: 1 }; break;
      }
      case 'snow': {
        P.ell(16, 24, 8 * k, 6.5 * k, c1); P.ell(16, 13, 6.5 * k, 6 * k, c1); P.ell(14, 11, 2, 1.5, c2); P.ell(16, 22, 1, 1, '#6a7a9a'); P.ell(16, 26, 1, 1, '#6a7a9a');
        P.line([[16 - 6 * k, 22], [3, 17]], '#7a5a3a', 1.2); P.line([[16 + 6 * k, 22], [29, 17]], '#7a5a3a', 1.2);
        head = { x: 16, y: 13, r: 6 * k, eyes: 2.4 * k, carrot: 1 }; break;
      }
      case 'drop': {
        P.poly([[16 - 8 * k, 20], [16, 2 + (1 - k) * 8], [16 + 8 * k, 20]], c1); P.ell(16, 21, 8.4 * k, 8 * k, c1);
        P.ell(12.5, 15, 2 * k, 3.5 * k, c2, .3);
        head = { x: 16, y: 21, r: 7 * k, eyes: 2.6 * k, low: 1 }; break;
      }
      case 'shroom': {
        P.ell(16, 24, 5.5 * k, 6 * k, c2);
        g.fillStyle = c1; g.beginPath(); g.ellipse(16, 16, 12 * k, 10 * k, 0, Math.PI, 0); g.closePath(); g.fill();
        for (const [a, b, r] of [[-5, -5, 2.2], [3, -7, 1.8], [6, -2, 1.6], [-8, -1, 1.4]]) P.ell(16 + a * k, 16 + b * k, r * k, r * k, c3);
        head = { x: 16, y: 24, r: 5 * k, eyes: 2 * k, low: 1 }; break;
      }
      case 'sheep': {
        for (const [a, b, r] of [[-7, 2, 5], [7, 2, 5], [-4, -4, 5], [4, -4, 5], [0, 4, 6], [0, -1, 6]]) P.ell(16 + a * k, 19 + b * k, r * k, r * k, c1);
        P.line([[12, 26], [12, 30]], c2, 1.6); P.line([[20, 26], [20, 30]], c2, 1.6);
        P.ell(16, 18, 4.2 * k, 4.6 * k, c2);
        P.line([[11.5, 14], [9, 13], [9.5, 16.5]], c3, 1.6); P.line([[20.5, 14], [23, 13], [22.5, 16.5]], c3, 1.6);
        head = { x: 16, y: 18, r: 4 * k, eyes: 1.8 * k, low: 1, light: 1 }; break;
      }
      case 'serp': {
        const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([3 + t * 22, 26 - t * 12 + Math.sin(t * 9) * 4]); }
        P.line(pts, c1, 6); P.line(pts.map(([a, b]) => [a, b + 1.6]), c2, 1.6);
        P.line([[25, 9], [21, 3]], c3, 1.2); P.line([[28, 9], [30, 3]], c3, 1.2);
        head = { x: 26, y: 12, r: 5 * k, eyes: 2 * k }; break;
      }
    }
    if (wing === 'bird') { P.ell(16 - 7 * k, 21, 3 * k, 6 * k, dk, .35); P.ell(16 + 7 * k, 21, 3 * k, 6 * k, dk, -.35); }
    if (wing === 'flipper') { P.ell(16 - 7.5 * k, 22, 2.4, 5, dk, .6); P.ell(16 + 7.5 * k, 22, 2.4, 5, dk, -.6); }
    if (x.has('arms')) { P.ell(4, 22, 3.6, 3.2, dk); P.ell(28, 22, 3.6, 3.2, dk); }
    if (x.has('peak')) { P.poly([[9, 13], [13, 4], [17, 11], [21, 5], [25, 14]], dk); P.poly([[11.5, 7], [13, 4], [14.5, 7]], '#ffffff'); P.poly([[19.8, 7.5], [21, 5], [22.2, 7.5]], '#ffffff'); }
    if (x.has('fluff')) for (const [a, b] of [[5, 12], [27, 13], [8, 28], [25, 28]]) P.ell(a, b, 2.4, 2.4, c2);
    if (x.has('spots')) for (const [a, b] of [[12, 24], [20, 22], [17, 27]]) P.star(a, b, 1.8, c3);
    if (x.has('claws')) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.line([[16 + s * (6 + i), 28], [16 + s * (6 + i), 30.5]], '#ffffff', .9); }
    if (x.has('bubbles')) for (const [a, b, r] of [[6, 8, 2], [26, 10, 1.6], [27, 4, 1.1]]) { P.ell(a, b, r, r, c2); P.ell(a - r * .3, b - r * .3, r * .35, r * .35, '#ffffff'); }
    if (x.has('glow')) for (const [a, b] of [[3, 10], [29, 9], [4, 27], [28, 26], [16, 1]]) { P.rect(a - 1, b, 3, 1, c2); P.rect(a, b - 1, 1, 3, c2); }
    if (x.has('spores')) for (const [a, b] of [[4, 8], [28, 6], [6, 3], [26, 13]]) P.ell(a, b, 1, 1, c3);

    // ---- 頭（必要な体型だけ） ----
    const h = head;
    const ears = L.ears;
    if (!h.low) {
      if (ears === 'long') { P.ell(h.x - 3 * k, h.y - h.r - 4 * k, 1.9 * k, 6 * k, c1, -.15); P.ell(h.x + 3 * k, h.y - h.r - 4 * k, 1.9 * k, 6 * k, c1, .15); P.ell(h.x - 3 * k, h.y - h.r - 4 * k, .9 * k, 4 * k, c3, -.15); P.ell(h.x + 3 * k, h.y - h.r - 4 * k, .9 * k, 4 * k, c3, .15); }
      if (ears === 'cat') { P.poly([[h.x - h.r, h.y - 1], [h.x - h.r + 1, h.y - h.r - 4], [h.x - 1, h.y - h.r + 1]], c1); P.poly([[h.x + h.r, h.y - 1], [h.x + h.r - 1, h.y - h.r - 4], [h.x + 1, h.y - h.r + 1]], c1); }
      if (ears === 'fox') { P.poly([[h.x - h.r - 1, h.y], [h.x - h.r, h.y - h.r - 6], [h.x - 1, h.y - h.r + 1]], c1); P.poly([[h.x + h.r + 1, h.y], [h.x + h.r, h.y - h.r - 6], [h.x + 1, h.y - h.r + 1]], c1); P.poly([[h.x - h.r + .5, h.y - 2], [h.x - h.r + .5, h.y - h.r - 3], [h.x - 2.5, h.y - h.r + 1]], c3); P.poly([[h.x + h.r - .5, h.y - 2], [h.x + h.r - .5, h.y - h.r - 3], [h.x + 2.5, h.y - h.r + 1]], c3); }
      if (ears === 'round') { P.ell(h.x - h.r * .8, h.y - h.r * .8, 2.6 * k, 2.6 * k, c1); P.ell(h.x + h.r * .8, h.y - h.r * .8, 2.6 * k, 2.6 * k, c1); P.ell(h.x - h.r * .8, h.y - h.r * .8, 1.2, 1.2, c3); P.ell(h.x + h.r * .8, h.y - h.r * .8, 1.2, 1.2, c3); }
      if (ears === 'horn') { P.poly([[h.x - 3, h.y - h.r + 1], [h.x - 5, h.y - h.r - 5], [h.x - 1, h.y - h.r + 1]], c3); P.poly([[h.x + 3, h.y - h.r + 1], [h.x + 5, h.y - h.r - 5], [h.x + 1, h.y - h.r + 1]], c3); }
      P.ell(h.x, h.y, h.r, h.r * .92, c1);
      if (L.b === 'beast') P.ell(h.x, h.y + h.r * .45, h.r * .55, h.r * .38, c2);
    }
    if (x.has('crest')) P.poly([[h.x - 1, h.y - h.r + 1], [h.x - 4, h.y - h.r - 6], [h.x + 1, h.y - h.r - 2], [h.x + 4, h.y - h.r - 7], [h.x + 2, h.y - h.r + 1]], c3);
    if (x.has('horns')) { P.poly([[h.x - 5, h.y - h.r + 3], [h.x - 7, h.y - h.r - 3], [h.x - 3, h.y - h.r + 2]], c3); P.poly([[h.x + 5, h.y - h.r + 3], [h.x + 7, h.y - h.r - 3], [h.x + 3, h.y - h.r + 2]], c3); }
    if (x.has('crown')) { const y0 = h.y - h.r - (h.low ? 0 : 1); P.poly([[h.x - 5, y0 + 1], [h.x - 5, y0 - 4], [h.x - 2.5, y0 - 1.5], [h.x, y0 - 5], [h.x + 2.5, y0 - 1.5], [h.x + 5, y0 - 4], [h.x + 5, y0 + 1]], '#ffd23a'); P.ell(h.x, y0 - 1.5, 1, 1, '#ff4a6a'); }
    if (x.has('moon')) { P.ell(h.x, h.y - h.r * .5, 2.4, 2.4, c3); P.ell(h.x + 1.1, h.y - h.r * .5 - .6, 2, 2, c1); }

    // ---- 顔 ----
    const ey = h.y + (h.flat ? 0 : -h.r * .08), ex = h.eyes;
    const eye = (px) => { P.rect(Math.round(px - 1), Math.round(ey - 1.5), 2, 3, INK); P.rect(Math.round(px - 1), Math.round(ey - 1.5), 1, 1, '#ffffff'); };
    eye(h.x - ex); eye(h.x + ex);
    if (x.has('blush') || L.b === 'round' || L.b === 'jelly') { P.ell(h.x - ex - 2, ey + 2.4, 1.6, 1, c3 + 'cc'); P.ell(h.x + ex + 2, ey + 2.4, 1.6, 1, c3 + 'cc'); }
    if (h.beak) P.poly([[h.x - 1.6, ey + 1.6], [h.x + 1.6, ey + 1.6], [h.x, ey + 4]], c3);
    else if (h.carrot) P.poly([[h.x, ey + 1], [h.x, ey + 3], [h.x + 5, ey + 2]], c3);
    else if (x.has('nose')) P.ell(h.x, ey + 2.6, 2.2, 1.6, c3);
    else P.line([[h.x - 1.2, ey + 2.6], [h.x, ey + 3.3], [h.x + 1.2, ey + 2.6]], INK, .8);
  }

  function finish(src, sil) {
    // アルファで二値化し、1ドットの輪郭線を付ける
    const g = src.getContext('2d'), d = g.getImageData(0, 0, N, N), a = d.data;
    const solid = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      if (a[i * 4 + 3] >= 110) { solid[i] = 1; a[i * 4 + 3] = 255; } else a[i * 4 + 3] = 0;
    }
    const out = mk(), o = out.getContext('2d'), od = o.createImageData(N, N), b = od.data;
    const inkC = [0x1d, 0x14, 0x28];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (solid[i]) {
        if (sil) { b[i * 4] = 0x2a; b[i * 4 + 1] = 0x22; b[i * 4 + 2] = 0x3a; }
        else { b[i * 4] = a[i * 4]; b[i * 4 + 1] = a[i * 4 + 1]; b[i * 4 + 2] = a[i * 4 + 2]; }
        b[i * 4 + 3] = 255;
      } else if ((x > 0 && solid[i - 1]) || (x < N - 1 && solid[i + 1]) || (y > 0 && solid[i - N]) || (y < N - 1 && solid[i + N])) {
        b[i * 4] = inkC[0]; b[i * 4 + 1] = inkC[1]; b[i * 4 + 2] = inkC[2]; b[i * 4 + 3] = 255;
      }
    }
    o.putImageData(od, 0, 0);
    return out;
  }

  SP.sprite = function (id, sil) {
    const key = id + (sil ? 's' : '');
    if (cache.has(key)) return cache.get(key);
    const c = mk(), g = c.getContext('2d');
    draw(g, SP.byId(id).look);
    const out = finish(c, !!sil);
    cache.set(key, out);
    return out;
  };
  // 中心(x,y)に scale 倍で描く（ctx は任意の変換中でよい）
  SP.drawSprite = function (ctx, id, x, y, scale, sil, flip) {
    const s = SP.sprite(id, sil), w = N * scale;
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    if (flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(s, -w / 2, -w / 2, w, w); ctx.restore(); }
    else ctx.drawImage(s, x - w / 2, y - w / 2, w, w);
    ctx.imageSmoothingEnabled = prev;
  };
})(globalThis.SP = globalThis.SP || {});
