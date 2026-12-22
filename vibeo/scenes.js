// Every picture in Vibeo is drawn here. A scene is a pure function of time,
// so pausing, seeking and thumbnails all come out exactly the same each time.
(function () {
  const V = window.V;
  const TAU = Math.PI * 2;

  const rng = seed => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  V.rng = rng;

  // The keys scene and the sound engine share this melody, so notes land on the keys you see.
  V.noteAt = (seed, i) => {
    const r = rng(seed * 7919 + i * 131 + 5);
    if (r() < 0.3 && i % 4) return null;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    return { step: scale[Math.floor(r() * scale.length)], len: r() < 0.2 ? 2 : 1 };
  };

  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wrap = (x, m) => ((x % m) + m) % m;
  const mix = (a, b, k) => {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const ch = s => Math.round(lerp((x >> s) & 255, (y >> s) & 255, k));
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  };
  const sky = (c, y0, y1, stops) => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = fill; c.fill(); };
  const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); c.fillStyle = fill; c.fill(); };
  const box = (c, x, y, w, h, r, fill) => {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); else c.rect(x, y, w, h);
    c.fillStyle = fill; c.fill();
  };
  const glow = (c, x, y, r, color) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const poly = (c, pts, fill) => {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath(); c.fillStyle = fill; c.fill();
  };
  const line = (c, pts, color, width) => {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  };
  const steam = (c, x, y, s, t, n, spread) => {
    for (let i = 0; i < n; i++) {
      const ph = wrap(t * 0.35 + i / n, 1);
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        pts.push([x + (i - (n - 1) / 2) * spread + Math.sin(k * 0.6 + t * 2 + i) * s * 0.018, y - ph * s * 0.2 - k * s * 0.016]);
      }
      line(c, pts, `rgba(255,255,255,${0.3 * Math.sin(ph * Math.PI)})`, s * 0.018);
    }
  };
  const pine = (c, x, y, h, fill) => {
    for (let k = 0; k < 3; k++) {
      const yy = y - k * h * 0.26, ww = h * (0.34 - k * 0.07);
      poly(c, [[x - ww, yy], [x, yy - h * 0.48], [x + ww, yy]], fill);
    }
    c.fillStyle = fill; c.fillRect(x - h * 0.035, y - 1, h * 0.07, h * 0.12);
  };
  const stars = (c, w, h, s, t, R, n) => {
    for (let i = 0; i < n; i++) {
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.3));
      disc(c, R() * w, R() * h, R() * s * 0.0032 + 0.5, i % 9 ? '#ffffff' : '#9bd1ff');
    }
    c.globalAlpha = 1;
  };

  const S = {};

  S.peaks = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), day = clamp(p * 1.5, 0, 1);
    c.fillStyle = sky(c, 0, h * 0.75, [mix('#2b1e5b', '#3b7bd6', day), mix('#a2508f', '#8cc4f0', day), mix('#ff9e6b', '#ffe3b0', day)]);
    c.fillRect(0, 0, w, h);
    const sx = w * (0.68 - 0.12 * p), sy = h * (0.5 - 0.28 * clamp(p * 1.3, 0, 1));
    glow(c, sx, sy, s * 0.46, 'rgba(255,214,140,.75)');
    disc(c, sx, sy, s * 0.085, '#ffe9a8');
    c.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) {
      const cw = s * (0.24 + R() * 0.2), y = h * (0.09 + R() * 0.24);
      const x = wrap(R() * w + t * (4 + R() * 6) * s / 360, w + cw * 2) - cw;
      box(c, x, y, cw, cw * 0.15, cw, '#fff4ea');
      box(c, x + cw * 0.2, y - cw * 0.08, cw * 0.5, cw * 0.18, cw, '#fff4ea');
    }
    c.globalAlpha = 1;
    const ridge = (base, amp, color, drift) => {
      const a = R() * 9, b = R() * 9, d = R() * 9, pts = [[0, h]];
      for (let x = 0; x <= w + 8; x += 8) {
        const u = (x + drift) / s;
        pts.push([x, h * base - s * amp * (0.55 * Math.abs(Math.sin(u * 1.9 + a)) + 0.3 * Math.abs(Math.sin(u * 4.3 + b)) + 0.1 * Math.sin(u * 11 + d))]);
      }
      pts.push([w + 8, h]);
      poly(c, pts, color);
    };
    ridge(0.7, 0.3, mix('#5b3f7a', '#6e8fb8', day), t * 1.5 * s / 360);
    ridge(0.8, 0.24, mix('#3d2a5c', '#3f6a7a', day), t * 4 * s / 360);
    ridge(0.94, 0.2, mix('#221a3d', '#1f4a3e', day), t * 9 * s / 360);
    for (let i = 0; i < 14; i++) {
      const x = wrap(R() * w * 1.2 - t * 14 * s / 360, w * 1.2) - w * 0.1;
      pine(c, x, h * (0.91 + R() * 0.08), s * (0.09 + R() * 0.1), mix('#120e22', '#10291f', day));
    }
    for (let i = 0; i < 5; i++) {
      const bx = wrap(R() * w + t * (12 + i * 2) * s / 360, w * 1.2) - w * 0.1;
      const by = h * (0.2 + R() * 0.16) + Math.sin(t * 1.3 + i) * s * 0.012;
      const f = Math.sin(t * 6 + i * 2) * s * 0.012, b = s * 0.022;
      line(c, [[bx - b, by - f], [bx, by], [bx + b, by - f]], 'rgba(30,18,50,.75)', Math.max(1, s * 0.005));
    }
  };

  S.tide = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), hz = h * 0.52, sx = w * 0.5, sy = hz - s * 0.11 + p * s * 0.16;
    c.fillStyle = sky(c, 0, hz, ['#2a2160', '#c2547f', '#ffb36b']); c.fillRect(0, 0, w, hz + 1);
    glow(c, sx, sy, s * 0.52, 'rgba(255,190,110,.7)');
    c.save(); c.beginPath(); c.rect(0, 0, w, hz); c.clip(); disc(c, sx, sy, s * 0.14, '#ffd9a0'); c.restore();
    c.fillStyle = sky(c, hz, h, ['#7a3f74', '#1e1a48']); c.fillRect(0, hz, w, h - hz);
    for (let i = 0; i < 18; i++) {
      const k = i / 18, rw = s * (0.28 - k * 0.14) * (0.6 + 0.4 * Math.sin(t * 2 + i * 1.7));
      c.globalAlpha = 0.55 * (1 - k * 0.7);
      box(c, sx - rw / 2 + Math.sin(t * 1.4 + i) * s * 0.022, hz + s * 0.012 + k * (h - hz) * 0.9, rw, s * 0.008, s, '#ffcb8a');
    }
    c.globalAlpha = 1;
    const bx = wrap(w * 0.3 + t * s * 0.012, w * 1.3) - w * 0.15, by = hz + s * 0.06 + Math.sin(t * 1.8) * s * 0.006;
    c.save(); c.translate(bx, by); c.rotate(Math.sin(t * 1.8) * 0.04);
    poly(c, [[-s * 0.075, 0], [s * 0.075, 0], [s * 0.048, s * 0.027], [-s * 0.048, s * 0.027]], '#1b1436');
    poly(c, [[0, -s * 0.125], [0, -s * 0.008], [s * 0.058, -s * 0.008]], '#f7e8d0');
    poly(c, [[-s * 0.007, -s * 0.1], [-s * 0.007, -s * 0.008], [-s * 0.044, -s * 0.008]], '#ff8a9b');
    c.restore();
    for (let i = 0; i < 7; i++) {
      const k = i / 6, y0 = hz + (h - hz) * (0.2 + k * 0.8), amp = s * (0.006 + k * 0.018), pts = [[0, h]];
      for (let x = 0; x <= w + 10; x += 10) pts.push([x, y0 + Math.sin(x / (s * (0.08 + k * 0.09)) + t * (1.2 + k) + i * 2) * amp]);
      pts.push([w + 10, h]);
      poly(c, pts, `rgba(${Math.round(34 - k * 16)},${Math.round(26 - k * 10)},${Math.round(76 - k * 32)},${0.35 + k * 0.35})`);
    }
  };

  S.city = (c, w, h, t, p, R, seed) => {
    const s = Math.min(w, h);
    c.fillStyle = sky(c, 0, h, ['#0e0a2a', '#2a1a55', '#6a2f72']); c.fillRect(0, 0, w, h);
    stars(c, w, h * 0.45, s, t, R, 50);
    glow(c, w * 0.78, h * 0.18, s * 0.2, 'rgba(200,190,255,.35)');
    disc(c, w * 0.78, h * 0.18, s * 0.06, '#ede6ff');
    disc(c, w * 0.78 + s * 0.024, h * 0.18 - s * 0.014, s * 0.052, '#24184e');
    const layer = (base, lo, hi, color, lit, speed, salt) => {
      const bw = s * 0.14, off = t * speed * s / 360, first = Math.floor(off / bw);
      for (let k = -1; k * bw < w + bw; k++) {
        const r = rng(seed * 53 + salt + (first + k) * 977);
        const bh = s * (lo + r() * (hi - lo)), x = k * bw - (off % bw), width = bw * (0.72 + r() * 0.26);
        c.fillStyle = color; c.fillRect(x, h * base - bh, width, bh + h);
        for (let wy = h * base - bh + s * 0.022; wy < h * base - s * 0.024; wy += s * 0.03) {
          for (let wx = x + s * 0.013; wx < x + width - s * 0.018; wx += s * 0.026) {
            const q = r();
            if (q < 0.4) { c.fillStyle = Math.sin(t * 0.3 + q * 97) > -0.6 ? lit : 'rgba(255,255,255,.07)'; c.fillRect(wx, wy, s * 0.012, s * 0.014); }
          }
        }
      }
    };
    layer(0.78, 0.18, 0.46, '#261a4c', '#8f7bd6', 3, 1);
    layer(0.86, 0.1, 0.34, '#150f32', '#ffc56b', 9, 5000);
    c.fillStyle = '#0b0820'; c.fillRect(0, h * 0.86, w, h * 0.14);
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 ? 1 : -1, y = h * (0.9 + (i % 2) * 0.045) + R() * s * 0.016, len = s * (0.08 + R() * 0.14);
      const x = wrap(R() * w * 1.5 + dir * t * s * (0.25 + R() * 0.2), w + len * 2) - len;
      const g = c.createLinearGradient(x, 0, x + len, 0);
      g.addColorStop(dir > 0 ? 0 : 1, 'rgba(0,0,0,0)'); g.addColorStop(dir > 0 ? 1 : 0, dir > 0 ? '#ffe3a3' : '#ff5fa2');
      c.fillStyle = g; c.fillRect(x, y, len, s * 0.009);
    }
    const tx = wrap(t * s * 0.09 + w * 0.55, w + s * 1.2) - s * 0.5, ty = h * 0.86 - s * 0.078;
    box(c, tx, ty, s * 0.44, s * 0.078, s * 0.022, '#ffae1f');
    for (let i = 0; i < 6; i++) box(c, tx + s * 0.028 + i * s * 0.066, ty + s * 0.015, s * 0.046, s * 0.028, s * 0.006, '#fff3d6');
    disc(c, tx + s * 0.075, ty + s * 0.08, s * 0.014, '#0b0820'); disc(c, tx + s * 0.365, ty + s * 0.08, s * 0.014, '#0b0820');
  };

  S.ramen = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), tall = h > w, cx = w * (tall ? 0.46 : 0.5), cy = h * 0.53, br = s * (tall ? 0.33 : 0.37);
    c.fillStyle = '#8a4b2a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,.08)' : 'rgba(255,220,180,.05)'; c.fillRect(0, i * h / 16, w, h / 30); }
    box(c, cx - br * 1.34, cy - br * 1.14, br * 2.68, br * 2.28, s * 0.045, '#2e2a5a');
    disc(c, cx + s * 0.015, cy + s * 0.028, br * 1.06, 'rgba(0,0,0,.32)');
    disc(c, cx, cy, br * 1.06, '#f4eee6'); disc(c, cx, cy, br * 0.98, '#c53d2c'); disc(c, cx, cy, br * 0.9, '#f4eee6');
    const g = c.createRadialGradient(cx - br * 0.2, cy - br * 0.2, br * 0.1, cx, cy, br * 0.86);
    g.addColorStop(0, '#f5bd50'); g.addColorStop(1, '#b4661b'); disc(c, cx, cy, br * 0.86, g);
    for (let i = 0; i < 10; i++) {
      const pts = [];
      for (let k = 0; k <= 20; k++) pts.push([cx - br * 0.6 + k * br * 0.06, cy - br * 0.3 + i * br * 0.085 + Math.sin(k * 0.9 + i + t * 0.7) * s * 0.011 + Math.sin(k * 0.25 + i) * s * 0.018]);
      line(c, pts, i % 2 ? '#ffe3a0' : '#f7d584', s * 0.012);
    }
    c.save(); c.translate(cx + br * 0.46, cy - br * 0.42); c.rotate(0.4); box(c, -br * 0.19, -br * 0.24, br * 0.38, br * 0.48, s * 0.01, '#163523'); c.restore();
    const egg = (x, y, a) => {
      c.save(); c.translate(x, y); c.rotate(a);
      oval(c, 0, 0, br * 0.2, br * 0.155, '#fff8ec'); disc(c, br * 0.02, 0, br * 0.088, '#f28c1e'); disc(c, 0, -br * 0.012, br * 0.045, '#ffbe45');
      c.restore();
    };
    egg(cx - br * 0.43, cy - br * 0.26, 0.5); egg(cx - br * 0.12, cy - br * 0.47, -0.3);
    for (let i = 0; i < 2; i++) {
      const x = cx + br * (0.02 + i * 0.27), y = cy - br * (0.05 - i * 0.13);
      oval(c, x, y, br * 0.2, br * 0.17, '#b9715a'); oval(c, x, y, br * 0.14, br * 0.11, '#e5a58a');
    }
    for (let i = 0; i < 26; i++) {
      const x = cx + (R() - 0.45) * br * 1.1, y = cy + (R() - 0.3) * br * 0.95, ph = wrap(t * 0.45 + R() * 2.6, 2.6);
      const k = ph < 0.35 ? 1 + (0.35 - ph) * 3.5 : 1;
      c.beginPath(); c.arc(x, y, s * 0.012 * k, 0, TAU); c.strokeStyle = i % 3 ? '#6fb53f' : '#d9f2b4'; c.lineWidth = s * 0.008 * k; c.stroke();
    }
    steam(c, cx, cy - br * 0.25, s * 1.3, t, 5, br * 0.3);
    const dip = Math.max(0, Math.sin(t * 1.1)) * br * 0.14;
    line(c, [[cx + br * 1.5, cy + br * 0.5], [cx + br * 0.14 + dip * 0.3, cy + br * 0.14 + dip]], '#4a2a18', s * 0.019);
    line(c, [[cx + br * 1.5, cy + br * 0.7], [cx + br * 0.2 + dip * 0.3, cy + br * 0.28 + dip]], '#4a2a18', s * 0.019);
  };

  S.orbit = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), cx = w / 2, cy = h / 2;
    const base = Math.min(w * 0.95, h * 1.7) / 1.2, tilt = h > w ? 0.95 : 0.42;
    c.fillStyle = sky(c, 0, h, ['#070517', '#1a1140', '#0a0720']); c.fillRect(0, 0, w, h);
    stars(c, w, h, s, t, R, 100);
    glow(c, cx, cy, s * 0.34, 'rgba(255,176,32,.55)');
    disc(c, cx, cy, s * 0.085 * (1 + Math.sin(t * 2) * 0.02), '#ffc14d'); disc(c, cx - s * 0.02, cy - s * 0.02, s * 0.048, '#ffdc92');
    [[0.17, 1.1, 0.018, '#c9b8a6'], [0.25, 0.72, 0.028, '#6fa8ff'], [0.34, 0.5, 0.023, '#e0663f'], [0.45, 0.3, 0.048, '#d9b27a', true], [0.56, 0.18, 0.033, '#7fe0d6']]
      .forEach(([orb, speed, rad, color, ring], i) => {
        const a = t * speed * 0.6 + i * 1.9, rx = orb * base, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * rx * tilt;
        c.beginPath(); c.ellipse(cx, cy, rx, rx * tilt, 0, 0, TAU); c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.stroke();
        disc(c, x, y, rad * s, color); disc(c, x + rad * s * 0.25, y + rad * s * 0.2, rad * s * 0.7, 'rgba(10,6,30,.32)');
        if (ring) { c.beginPath(); c.ellipse(x, y, rad * s * 1.75, rad * s * 0.5, -0.35, 0, TAU); c.strokeStyle = 'rgba(255,230,190,.85)'; c.lineWidth = s * 0.008; c.stroke(); }
      });
    const rp = wrap(t * 0.07 + 0.25, 1.4);
    c.save(); c.translate(lerp(-0.1, 1.1, rp) * w, h * (0.9 - 0.55 * rp)); c.rotate(-Math.atan2(h * 0.55, w * 1.2));
    glow(c, -s * 0.055, 0, s * 0.055, 'rgba(255,140,60,.85)');
    box(c, -s * 0.038, -s * 0.015, s * 0.076, s * 0.03, s, '#f2eeff');
    poly(c, [[s * 0.028, -s * 0.015], [s * 0.062, 0], [s * 0.028, s * 0.015]], '#ff5fa2');
    disc(c, s * 0.008, 0, s * 0.007, '#2b2f77');
    c.restore();
  };

  S.campfire = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), gy = h * 0.76, fx = w * 0.44;
    c.fillStyle = sky(c, 0, h, ['#0a0e2c', '#1f2250', '#31275a']); c.fillRect(0, 0, w, h);
    stars(c, w, h * 0.4, s, t, R, 45);
    for (let i = 0; i < 24; i++) pine(c, R() * w, gy - R() * h * 0.04, s * (0.14 + R() * 0.17), '#131a40');
    c.fillStyle = '#19142f'; c.fillRect(0, gy - s * 0.012, w, h);
    const tx = w * 0.74, ty = gy + s * 0.07, tw = s * 0.21;
    poly(c, [[tx - tw, ty], [tx, ty - tw * 1.05], [tx + tw, ty]], '#e8734a');
    glow(c, tx, ty - tw * 0.25, tw * 0.75, 'rgba(255,220,130,.75)');
    poly(c, [[tx - tw * 0.32, ty], [tx, ty - tw * 0.62], [tx + tw * 0.32, ty]], '#ffd27a');
    glow(c, fx, gy, s * 0.52, `rgba(255,140,40,${0.4 + 0.07 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23)})`);
    [0.3, -0.3].forEach(a => { c.save(); c.translate(fx, gy + s * 0.045); c.rotate(a); box(c, -s * 0.1, -s * 0.017, s * 0.2, s * 0.034, s, '#5b3420'); c.restore(); });
    [['#ff5a1f', 1], ['#ff9f1c', 0.72], ['#ffe27a', 0.45]].forEach(([color, k], j) => {
      const fh = s * 0.19 * k * (1 + 0.14 * Math.sin(t * 11 + j * 2) + 0.08 * Math.sin(t * 17 + j));
      const fw = s * 0.075 * k, sway = Math.sin(t * 7 + j) * s * 0.012, y = gy + s * 0.035;
      c.beginPath(); c.moveTo(fx - fw, y);
      c.bezierCurveTo(fx - fw * 1.1, y - fh * 0.35, fx - fw * 0.2 + sway, y - fh * 0.6, fx + sway, y - fh);
      c.bezierCurveTo(fx + fw * 0.3 + sway, y - fh * 0.55, fx + fw * 1.2, y - fh * 0.3, fx + fw, y);
      c.quadraticCurveTo(fx, y + s * 0.035, fx - fw, y);
      c.fillStyle = color; c.fill();
    });
    for (let i = 0; i < 18; i++) {
      const life = wrap(t * (0.3 + R() * 0.3) + R(), 1);
      c.globalAlpha = 1 - life;
      disc(c, fx + Math.sin(life * 8 + i) * s * 0.03 + (R() - 0.5) * s * 0.06, gy - life * s * 0.45, s * 0.004, '#ffc15e');
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? R() * w * 0.14 : w - R() * w * 0.08;
      pine(c, x, gy + s * 0.12 + R() * s * 0.08, s * (0.32 + R() * 0.18), '#0a0a1e');
    }
  };

  S.skate = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), L = w * 0.07, Rt = w * 0.93, mid = (L + Rt) / 2, half = (Rt - L) / 2;
    const top = h * 0.55, bot = h * 0.85, ramp = x => bot - (bot - top) * Math.pow(Math.min(1, Math.abs(x - mid) / half), 3);
    c.fillStyle = sky(c, 0, h * 0.8, ['#4b2a7a', '#e0577e', '#ffc371']); c.fillRect(0, 0, w, h);
    glow(c, w * 0.3, h * 0.36, s * 0.35, 'rgba(255,220,150,.7)'); disc(c, w * 0.3, h * 0.36, s * 0.09, '#ffe9b8');
    for (let i = 0; i < 16; i++) {
      const bw = w / 14, bh = s * (0.07 + R() * 0.2);
      c.fillStyle = 'rgba(52,22,76,.6)'; c.fillRect(i * bw - bw * 0.5, h * 0.66 - bh, bw * 0.9, bh + h * 0.2);
    }
    const pts = [[0, top]];
    for (let x = L; x <= Rt; x += 6) pts.push([x, ramp(x)]);
    pts.push([Rt, top], [w, top], [w, h], [0, h]);
    poly(c, pts, '#2b1742');
    line(c, pts.slice(0, -2), '#9be8ff', s * 0.01);
    const u = Math.sin(t * 1.5), air = Math.max(0, Math.abs(u) - 0.85) / 0.15, x = mid + half * 0.9 * u;
    const unit = s * 0.0105, k = 1 - air * 0.3;
    c.save();
    c.translate(x, ramp(x) - air * s * 0.14);
    c.rotate(Math.atan((ramp(x + 2) - ramp(x - 2)) / 4) * (1 - air * 0.5) + Math.sign(u) * air * 0.5);
    box(c, -6.5 * unit, -2.6 * unit, 13 * unit, 1.4 * unit, unit, '#ffae1f');
    disc(c, -4 * unit, -0.6 * unit, 0.9 * unit, '#ffffff'); disc(c, 4 * unit, -0.6 * unit, 0.9 * unit, '#ffffff');
    line(c, [[-3 * unit, -3 * unit], [-2 * unit, -6.5 * unit * k], [0, -8.5 * unit * k], [2 * unit, -6 * unit * k], [3 * unit, -3 * unit]], '#140a26', 1.9 * unit);
    line(c, [[0, -8.5 * unit * k], [0.6 * unit, -13.5 * unit * k]], '#35d0ba', 3.2 * unit);
    line(c, [[-5 * unit, -10.5 * unit * k + Math.sin(t * 5) * unit], [0.5 * unit, -12.5 * unit * k], [5.5 * unit, -12 * unit * k - Math.sin(t * 5) * unit]], '#140a26', 1.4 * unit);
    disc(c, unit, -16.3 * unit * k, 2.4 * unit, '#f2b48c');
    box(c, -1.4 * unit, -19 * unit * k, 5 * unit, 2 * unit, unit, '#ff5fa2');
    c.restore();
  };

  S.wheel = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), cx = w / 2, base = h * 0.74;
    c.fillStyle = sky(c, 0, h, ['#f6dfca', '#e2b193']); c.fillRect(0, 0, w, h);
    c.fillStyle = '#a36a48'; c.fillRect(0, h * 0.22, w, s * 0.022);
    for (let i = 0; i < 6; i++) {
      const x = w * (0.09 + i * 0.165) + R() * s * 0.03, ph = s * (0.06 + R() * 0.07), pw = s * (0.035 + R() * 0.028), y = h * 0.22;
      c.beginPath(); c.moveTo(x - pw * 0.6, y);
      c.bezierCurveTo(x - pw * 1.2, y - ph * 0.6, x - pw * 0.4, y - ph * 0.75, x - pw * 0.35, y - ph);
      c.lineTo(x + pw * 0.35, y - ph);
      c.bezierCurveTo(x + pw * 0.4, y - ph * 0.75, x + pw * 1.2, y - ph * 0.6, x + pw * 0.6, y);
      c.fillStyle = ['#3e6b8f', '#c2512b', '#6e8b57', '#fff3e0'][i % 4]; c.fill();
    }
    c.fillStyle = '#5a3a2e'; c.fillRect(0, base + s * 0.05, w, h);
    oval(c, cx, base + s * 0.032, s * 0.31, s * 0.075, '#38303f'); oval(c, cx, base, s * 0.31, s * 0.075, '#5a526e');
    for (let i = 0; i < 8; i++) oval(c, cx + Math.cos(t * 5 + i * TAU / 8) * s * 0.26, base + Math.sin(t * 5 + i * TAU / 8) * s * 0.062, s * 0.012, s * 0.005, 'rgba(255,255,255,.25)');
    const H = s * 0.42 * (0.6 + 0.4 * clamp(p * 2.2, 0, 1)), shape = 1.4 + 0.5 * Math.sin(t * 0.23);
    const rad = u => s * (0.105 + 0.045 * Math.sin(u * Math.PI * shape + 0.4) - 0.035 * u * u + Math.max(0, u - 0.9) * 0.3);
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push([cx - rad(k / 24), base - (k / 24) * H]);
    for (let k = 24; k >= 0; k--) pts.push([cx + rad(k / 24), base - (k / 24) * H]);
    const g = c.createLinearGradient(cx - s * 0.15, 0, cx + s * 0.15, 0);
    g.addColorStop(0, '#8e4526'); g.addColorStop(0.35, '#d68050'); g.addColorStop(1, '#74361d');
    poly(c, pts, g);
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7.5, a = wrap(t * 5 + i * 1.7, TAU);
      if (a < Math.PI) { c.beginPath(); c.ellipse(cx, base - u * H, rad(u), rad(u) * 0.18, 0, Math.max(0.15, a - 0.7), a); c.strokeStyle = 'rgba(255,228,205,.45)'; c.lineWidth = s * 0.006; c.stroke(); }
    }
    oval(c, cx, base - H, rad(1), rad(1) * 0.24, '#5c2a17');
    const hy = base - H * (0.45 + 0.18 * Math.sin(t * 0.8)), grip = rad((base - hy) / H);
    [-1, 1].forEach(d => {
      c.save(); c.translate(cx + d * (grip + s * 0.016), hy); c.rotate(d * 0.28);
      box(c, d < 0 ? -s * 0.24 : 0, -s * 0.03, s * 0.24, s * 0.062, s, '#f0b790');
      box(c, d < 0 ? -s * 0.03 : -s * 0.01, -s * 0.07, s * 0.04, s * 0.08, s, '#f0b790');
      c.restore();
    });
  };

  S.keys = (c, w, h, t, p, R, seed, raw) => {
    const s = Math.min(w, h), top = h * 0.74, n = w > h ? 22 : 15, kw = w / n, beat = 0.42, look = 2.6;
    const whiteIndex = step => Math.floor(step / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][step % 12];
    c.fillStyle = sky(c, 0, top, ['#120c2e', '#3d1f60']); c.fillRect(0, 0, w, h);
    for (let i = 1; i < n; i += 1) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(i * kw, 0, 1, top); }
    const lit = {};
    c.save(); c.beginPath(); c.rect(0, 0, w, top); c.clip();
    for (let i = Math.floor(raw / beat) - 3; i <= Math.ceil((raw + look) / beat); i++) {
      const note = i >= 0 && V.noteAt(seed, i);
      if (!note) continue;
      const key = whiteIndex(note.step) + (n > 15 ? 6 : 2), start = i * beat, len = note.len * beat * 0.88;
      const y1 = top - ((start - raw) / look) * top, y0 = y1 - (len / look) * top;
      if (start <= raw && raw < start + len) lit[key] = key % 2 ? '#ffae1f' : '#ff5fa2';
      if (y1 < 0 || y0 > top) continue;
      glow(c, key * kw + kw / 2, y1, kw * 1.7, key % 2 ? 'rgba(255,174,31,.3)' : 'rgba(255,95,162,.3)');
      box(c, key * kw + kw * 0.12, y0, kw * 0.76, y1 - y0, kw * 0.3, key % 2 ? '#ffae1f' : '#ff5fa2');
    }
    c.restore();
    for (let k = 0; k < n; k++) box(c, k * kw + 0.5, top, kw - 1, h - top - s * 0.02, s * 0.01, lit[k] || '#f4f0ff');
    for (let k = 0; k < n - 1; k++) if (k % 7 !== 2 && k % 7 !== 6) box(c, (k + 1) * kw - kw * 0.3, top, kw * 0.6, (h - top) * 0.58, s * 0.006, '#1a1433');
    c.fillStyle = '#ff5fa2'; c.fillRect(0, top - s * 0.008, w, s * 0.008);
  };

  S.desk = (c, w, h, t, p, R, seed) => {
    const s = Math.min(w, h), cx = w / 2, dy = h * 0.74, mw = Math.min(s * 0.92, w * 0.66), mh = s * 0.5, mx = cx - mw / 2, my = dy - mh - s * 0.09;
    c.fillStyle = sky(c, 0, h, ['#1b1640', '#2d2154']); c.fillRect(0, 0, w, h);
    box(c, w * 0.05, h * 0.07, s * 0.24, s * 0.28, s * 0.02, '#0e0a26');
    disc(c, w * 0.05 + s * 0.16, h * 0.07 + s * 0.09, s * 0.035, '#ede6ff');
    c.fillStyle = '#7c4a33'; c.fillRect(0, dy, w, s * 0.05); c.fillStyle = '#3a2640'; c.fillRect(0, dy + s * 0.05, w, h);
    glow(c, cx, my + mh / 2, s * 0.66, 'rgba(125,190,255,.2)');
    box(c, mx, my, mw, mh, s * 0.028, '#0b0920'); box(c, mx + s * 0.018, my + s * 0.018, mw - s * 0.036, mh - s * 0.036, s * 0.012, '#151136');
    box(c, cx - s * 0.03, my + mh, s * 0.06, s * 0.08, 2, '#2d2752'); box(c, cx - s * 0.12, dy - s * 0.02, s * 0.24, s * 0.022, s, '#2d2752');
    const lineH = s * 0.037, rows = Math.floor((mh - s * 0.07) / lineH), per = 24;
    const visible = rows * per * 0.65 + wrap(t * 11, rows * per * 0.35);
    const colors = ['#9be8ff', '#ffae1f', '#ff5fa2', '#c9c2f0', '#7fe0a0'];
    for (let i = 0; i < rows; i++) {
      const r = rng(seed * 31 + i + 7), avail = visible - i * per;
      if (avail <= 0) break;
      let x = mx + s * 0.046 + (i % 5 === 0 ? 0 : 1 + Math.floor(r() * 2)) * s * 0.03, used = 0;
      const y = my + s * 0.046 + i * lineH, words = 1 + Math.floor(r() * 4);
      for (let k = 0; k < words; k++) {
        const len = 2 + Math.floor(r() * 6), shown = Math.min(len, avail - used);
        const color = colors[Math.floor(r() * colors.length)];
        if (shown <= 0 || x + len * s * 0.012 > mx + mw - s * 0.04) break;
        box(c, x, y, shown * s * 0.012, s * 0.015, s, color);
        x += len * s * 0.012 + s * 0.016; used += len + 1;
      }
      if (avail < per && Math.sin(t * 6) > 0) box(c, x, y - s * 0.004, s * 0.007, s * 0.023, 1, '#ffffff');
    }
    const lx = w * 0.9;
    glow(c, lx - s * 0.1, dy - s * 0.22, s * 0.3, 'rgba(255,200,110,.42)');
    line(c, [[lx, dy], [lx + s * 0.03, dy - s * 0.2], [lx - s * 0.07, dy - s * 0.3]], '#c9c2f0', s * 0.012);
    poly(c, [[lx - s * 0.06, dy - s * 0.33], [lx - s * 0.15, dy - s * 0.25], [lx - s * 0.04, dy - s * 0.23]], '#ffae1f');
    const mgx = w * 0.09;
    box(c, mgx, dy - s * 0.09, s * 0.075, s * 0.09, s * 0.012, '#ff5fa2');
    c.beginPath(); c.arc(mgx + s * 0.075, dy - s * 0.048, s * 0.022, -1.4, 1.4); c.strokeStyle = '#ff5fa2'; c.lineWidth = s * 0.012; c.stroke();
    steam(c, mgx + s * 0.038, dy - s * 0.1, s * 0.6, t, 2, s * 0.03);
    const kx = w * 0.75, k = '#08061a';
    line(c, [[kx + s * 0.05, dy - s * 0.02], [kx + s * 0.13, dy - s * 0.02], [kx + s * 0.13 + Math.sin(t * 2) * s * 0.022, dy - s * 0.1]], k, s * 0.022);
    oval(c, kx, dy - s * 0.047, s * 0.063, s * 0.05, k); disc(c, kx - s * 0.047, dy - s * 0.1, s * 0.037, k);
    poly(c, [[kx - s * 0.08, dy - s * 0.11], [kx - s * 0.074, dy - s * 0.16], [kx - s * 0.048, dy - s * 0.132]], k);
    poly(c, [[kx - s * 0.046, dy - s * 0.132], [kx - s * 0.018, dy - s * 0.16], [kx - s * 0.014, dy - s * 0.11]], k);
    if (wrap(t, 4) > 0.16) { disc(c, kx - s * 0.06, dy - s * 0.104, s * 0.0055, '#ffe27a'); disc(c, kx - s * 0.034, dy - s * 0.104, s * 0.0055, '#ffe27a'); }
  };

  S.court = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), floor = h * 0.8, hx = w * 0.74, hy = h * 0.38;
    c.fillStyle = sky(c, 0, floor, ['#1f2c5a', '#3f5090']); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) disc(c, R() * w, h * 0.13 + R() * h * 0.28 + Math.sin(t * 3 + i) * s * 0.003, s * 0.012, ['#ff5fa2', '#ffae1f', '#9be8ff', '#f4f0ff', '#8f7bd6'][i % 5]);
    c.fillStyle = 'rgba(31,44,90,.6)'; c.fillRect(0, 0, w, h * 0.46);
    c.fillStyle = '#c98a4b'; c.fillRect(0, floor, w, h - floor);
    line(c, [[0, floor + s * 0.03], [w, floor + s * 0.03]], 'rgba(255,255,255,.7)', s * 0.008);
    c.fillStyle = '#8992bd'; c.fillRect(hx + s * 0.11, hy, s * 0.02, floor - hy);
    box(c, hx + s * 0.092, hy - s * 0.18, s * 0.022, s * 0.23, s * 0.008, '#f4f0ff');
    const cycle = 2.4, ph = wrap(t, cycle) / cycle, x0 = w * 0.22, y0 = floor - s * 0.25;
    const swish = ph > 0.6 && ph < 0.82 ? Math.sin((ph - 0.6) / 0.22 * Math.PI) : 0;
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      line(c, [[hx - s * 0.075 + u * s * 0.15, hy], [hx - s * 0.045 + u * s * 0.09 + Math.sin(i * 2) * swish * s * 0.02, hy + s * 0.095 + swish * s * 0.04]], 'rgba(255,255,255,.85)', s * 0.004);
    }
    const jump = ph < 0.16 ? Math.sin(ph / 0.16 * Math.PI) * s * 0.05 : 0, fy = floor - jump, px = x0 - s * 0.045;
    line(c, [[px - s * 0.035, fy], [px, fy - s * 0.11], [px + s * 0.035, fy]], '#140a26', s * 0.028);
    line(c, [[px, fy - s * 0.11], [px + s * 0.008, fy - s * 0.21]], '#ff5fa2', s * 0.055);
    line(c, [[px + s * 0.01, fy - s * 0.19], [px + s * 0.04, fy - s * 0.2], [px + s * 0.055, fy - s * (ph < 0.3 ? 0.28 : 0.22)]], '#f2b48c', s * 0.018);
    disc(c, px + s * 0.012, fy - s * 0.265, s * 0.033, '#f2b48c');
    let bx, by;
    if (ph < 0.6) { const u = ph / 0.6; bx = lerp(x0, hx, u); by = lerp(y0, hy - s * 0.02, u) - Math.sin(u * Math.PI) * s * 0.26; }
    else { const u = (ph - 0.6) / 0.4; bx = hx - u * s * 0.02; by = lerp(hy - s * 0.02, floor - s * 0.045, u * u); }
    box(c, hx - s * 0.085, hy - s * 0.009, s * 0.178, s * 0.018, s, '#ff6a2b');
    c.save(); c.translate(bx, by); c.rotate(t * 6);
    disc(c, 0, 0, s * 0.045, '#e8742a');
    line(c, [[-s * 0.045, 0], [s * 0.045, 0]], '#5a2a10', s * 0.005); line(c, [[0, -s * 0.045], [0, s * 0.045]], '#5a2a10', s * 0.005);
    c.restore();
    box(c, w * 0.05, h * 0.07, s * 0.22, s * 0.11, s * 0.022, '#120c2e');
    c.fillStyle = '#ffae1f'; c.font = `700 ${s * 0.062}px Unbounded, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(12 + Math.floor(t / cycle) % 88), w * 0.05 + s * 0.11, h * 0.07 + s * 0.059);
  };

  S.rain = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), sill = h * 0.82;
    c.fillStyle = sky(c, 0, h, ['#141a40', '#2d285c', '#432c56']); c.fillRect(0, 0, w, h);
    const hues = ['255,176,32', '255,95,162', '155,232,255', '255,230,190'];
    for (let i = 0; i < 30; i++) {
      const x = R() * w, y = h * (0.2 + R() * 0.55), r = s * (0.016 + R() * 0.048);
      c.globalAlpha = 0.72 + 0.28 * Math.sin(t * 0.6 + i * 2);
      glow(c, x, y, r * 1.8, `rgba(${hues[i % 4]},.55)`); disc(c, x, y, r * 0.55, `rgba(${hues[i % 4]},.42)`);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 80; i++) {
      const x = R() * w * 1.1, speed = 0.9 + R() * 0.8, y = wrap(R() * h + t * h * speed, h * 1.1) - h * 0.05;
      line(c, [[x, y], [x - s * 0.012, y + s * 0.05]], 'rgba(200,215,255,.22)', Math.max(1, s * 0.003));
    }
    for (let i = 0; i < 55; i++) {
      const x = R() * w, y0 = R() * h, r = s * (0.004 + R() * 0.01), slides = R() < 0.22, speed = 1 + R() * 2;
      const y = slides ? wrap(y0 + t * h * 0.045 * speed + Math.sin(t * 3 + i) * 2, h) : y0;
      if (slides) { c.fillStyle = 'rgba(170,200,255,.13)'; c.fillRect(x - r * 0.4, y - s * 0.08, r * 0.8, s * 0.08); }
      disc(c, x, y, r, 'rgba(170,200,255,.3)'); disc(c, x - r * 0.3, y - r * 0.3, r * 0.34, 'rgba(255,255,255,.75)');
    }
    c.fillStyle = '#120c22'; c.fillRect(w * 0.64, 0, s * 0.024, h);
    c.fillStyle = '#4a2c3a'; c.fillRect(0, sill, w, s * 0.035); c.fillStyle = '#26182c'; c.fillRect(0, sill + s * 0.035, w, h);
    const kx = w * 0.3, breathe = 1 + Math.sin(t * 1.6) * 0.035, fur = '#e08a4a';
    oval(c, kx, sill - s * 0.052 * breathe, s * 0.125, s * 0.062 * breathe, fur);
    disc(c, kx + s * 0.108, sill - s * 0.064, s * 0.048, fur);
    poly(c, [[kx + s * 0.068, sill - s * 0.092], [kx + s * 0.082, sill - s * 0.14], [kx + s * 0.11, sill - s * 0.108]], fur);
    poly(c, [[kx + s * 0.118, sill - s * 0.108], [kx + s * 0.148, sill - s * 0.138], [kx + s * 0.152, sill - s * 0.09]], fur);
    [0.094, 0.128].forEach(dx => line(c, [[kx + s * (dx - 0.01), sill - s * 0.065], [kx + s * dx, sill - s * 0.058], [kx + s * (dx + 0.01), sill - s * 0.065]], '#4a2412', s * 0.005));
    line(c, [[kx - s * 0.11, sill - s * 0.04], [kx - s * 0.13, sill - s * 0.008], [kx - s * 0.02 + Math.sin(t) * s * 0.01, sill - s * 0.01]], '#c96f35', s * 0.028);
    const mx = w * 0.76;
    box(c, mx, sill - s * 0.085, s * 0.072, s * 0.085, s * 0.012, '#9be8ff');
    steam(c, mx + s * 0.036, sill - s * 0.095, s * 0.55, t, 2, s * 0.028);
  };

  S.balloon = (c, w, h, t, p, R) => {
    const s = Math.min(w, h), hz = h * 0.66;
    c.fillStyle = sky(c, 0, hz, ['#4f9be0', '#bde0ff', '#ffe8c2']); c.fillRect(0, 0, w, h);
    glow(c, w * 0.12, h * 0.42, s * 0.3, 'rgba(255,240,190,.9)'); disc(c, w * 0.12, h * 0.42, s * 0.055, '#fff6d2');
    const hill = (base, amp, color, f) => {
      const pts = [[0, h]];
      for (let x = 0; x <= w + 10; x += 10) pts.push([x, h * base - s * amp * (0.6 + 0.4 * Math.sin((x + t * s * 0.008 * f) / (s * 0.2) + f))]);
      pts.push([w + 10, h]); poly(c, pts, color);
    };
    hill(0.66, 0.11, '#9db8d8', 1); hill(0.69, 0.07, '#7aa87a', 2.6);
    const fields = ['#7fb55a', '#e9c46a', '#5e9e4e', '#c9a24a', '#9cc56b', '#d98e4a'];
    for (let row = 0; row < 6; row++) {
      const y0 = hz + (h - hz) * Math.pow(row / 6, 1.2), y1 = hz + (h - hz) * Math.pow((row + 1) / 6, 1.2);
      const fw = s * (0.12 + row * 0.07), off = t * s * 0.01 * (row + 1), first = Math.floor(off / fw);
      for (let k = -1; k * fw < w + fw; k++) {
        c.fillStyle = fields[wrap(first + k + row * 3, fields.length)];
        c.fillRect(k * fw - (off % fw), y0, fw + 1, y1 - y0 + 1);
      }
    }
    const fly = (x, y, r, body, stripe) => {
      c.save(); c.translate(x, y);
      c.beginPath(); c.moveTo(0, r * 1.25);
      c.bezierCurveTo(-r * 1.35, r * 0.35, -r * 1.1, -r * 1.15, 0, -r * 1.15);
      c.bezierCurveTo(r * 1.1, -r * 1.15, r * 1.35, r * 0.35, 0, r * 1.25);
      c.fillStyle = body; c.fill();
      oval(c, 0, -r * 0.01, r * 0.4, r * 1.14, stripe);
      line(c, [[-r * 0.2, r * 1.55], [-r * 0.08, r * 1.2]], '#6b3e26', r * 0.05); line(c, [[r * 0.2, r * 1.55], [r * 0.08, r * 1.2]], '#6b3e26', r * 0.05);
      box(c, -r * 0.24, r * 1.52, r * 0.48, r * 0.34, r * 0.08, '#6b3e26');
      c.restore();
    };
    fly(w * 0.62 + Math.sin(t * 0.3) * s * 0.025, h * 0.36 - p * h * 0.1 + Math.sin(t * 0.7) * s * 0.012, s * 0.13, '#ff5fa2', '#ffe3ef');
    fly(w * 0.27 + Math.sin(t * 0.25 + 2) * s * 0.03, h * 0.23 - p * h * 0.06 + Math.sin(t * 0.6 + 1) * s * 0.012, s * 0.078, '#ffae1f', '#fff1cc');
    fly(w * 0.87 + Math.sin(t * 0.2 + 4) * s * 0.02, h * 0.19 + Math.sin(t * 0.5 + 2) * s * 0.01, s * 0.046, '#7c5cff', '#e4dbff');
  };

  V.sceneNames = Object.keys(S);

  V.drawScene = (c, w, h, video, t) => {
    const seed = video.seed || 1;
    const p = video.dur ? clamp(t / video.dur, 0, 1) : 0;
    c.save();
    (S[video.scene] || S.peaks)(c, w, h, t + seed * 3.1, p, rng(seed), seed, t);
    c.restore();
  };

  // ---- thumbnails, avatars, banners ----
  const cache = new Map();
  const overlay = (c, w, h, text) => {
    const s = Math.min(w, h);
    let size = Math.round(s * 0.14);
    c.font = `700 ${size}px Unbounded, "Schibsted Grotesk", sans-serif`;
    const max = w - s * 0.14;
    const measured = c.measureText(text).width;
    if (measured > max) { size = Math.floor(size * max / measured); c.font = `700 ${size}px Unbounded, "Schibsted Grotesk", sans-serif`; }
    c.textAlign = 'left'; c.textBaseline = 'top'; c.lineJoin = 'round';
    c.lineWidth = size * 0.3; c.strokeStyle = '#17122b';
    c.strokeText(text, s * 0.06, s * 0.07);
    c.fillStyle = '#ffe27a'; c.fillText(text, s * 0.06, s * 0.07);
  };
  V.thumbCache = cache;
  V.thumb = (video, w = 480, h = 270) => {
    if (video.thumbURL) return video.thumbURL;
    const key = `${video.id}:${w}x${h}`;
    if (!cache.has(key)) {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const c = cv.getContext('2d');
      V.drawScene(c, w, h, video, video.thumbAt ?? (video.dur || 10) * 0.4);
      if (video.overlay && w > h) overlay(c, w, h, video.overlay);
      cache.set(key, cv.toDataURL('image/jpeg', 0.84));
    }
    return cache.get(key);
  };

  V.avatar = ch => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="${ch.color}"/>${ch.mark}</svg>`);

  V.banner = ch => V.thumb({ id: 'banner-' + ch.id, scene: ch.scene, seed: 99, dur: 100 }, 750, 225);
})();
