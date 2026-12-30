
const RV = (() => {
  const CS = HALL.s;                  // a cube of the hill, and of the hall drawn on it (1.5 units)
  const H = 15, LIFT = H * CS * VZ;    // the hilltop 15 cubes up
  const O = { x: LAY.hall.x, y: LAY.hall.y + LIFT };   // the hall's far corner on the ground, before the hill lifts it
  const night = () => PAL === DUSK;
  const plan = p => ({ x: p.x, y: p.y * 2 });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixC = (a, b, t) => {        // two #rrggbb colours mixed, t of the second
    const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), ch = k => Math.round(((p >> k) & 255) * (1 - t) + ((q >> k) & 255) * t);
    return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
  };
  const nc = c => night() ? hshade(c, 0.55) : c;
  const SC = (i, j, z = 0) => at3(O, CS, i, j, z);
  const HW = HALL.W, HD = HALL.D, HM = HALL.M;           // the hall's footprint and the middle of its front
  // the river: its middle line (x, y on the ground, and its width there as a share of hb), hb its half width full
  const d = {
    hb: 20,
    ctrl: [[1180, -34], [1080, -12], [990, 8], [928, 28, 0.85], [900, 52, 0.7], [884, 80, 0.6], [879, 110, 0.56], [877, 140, 0.56], [869, 165, 0.58], [852, 183, 0.6], [826, 194, 0.62], [796, 198, 0.64], [762, 199, 0.66], [728, 197, 0.68], [692, 190, 0.66], [661, 176, 0.64], [641, 160, 0.6], [629, 134, 0.55], [627, 104, 0.55], [629, 72, 0.6], [613, 44, 0.8], [540, 26], [440, 25], [320, 30], [220, 36], [120, 46], [20, 60], [-90, 70], [-230, 72], [-420, 60]],
  };
  // ------------------------------------------------------------------ the river's line
  function line(ctrl, step = 3) {
    const P = ctrl.map(([x, y, w]) => ({ ...plan({ x, y }), w: w || 1 })), dense = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, e) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
        dense.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), w: p1.w + (p2.w - p1.w) * sstep(0, 1, t) });
      }
    }
    dense.push(P[P.length - 1]);
    const out = [];
    let acc = 0, want = 0;
    for (let i = 0; i < dense.length - 1; i++) {
      const a = dense[i], b = dense[i + 1], dd = Math.hypot(b.x - a.x, b.y - a.y);
      while (want <= acc + dd) {
        const t = dd ? (want - acc) / dd : 0;
        out.push({ px: a.x + (b.x - a.x) * t, py: a.y + (b.y - a.y) * t, s: want, wf: a.w + ((b.w || 1) - a.w) * t });
        want += step;
      }
      acc += dd;
    }
    for (let i = 0; i < out.length; i++) {
      const a = out[Math.max(0, i - 2)], b = out[Math.min(out.length - 1, i + 2)];
      const dx = b.px - a.px, dy = b.py - a.py, l = Math.hypot(dx, dy) || 1;
      Object.assign(out[i], { tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l, x: out[i].px, y: out[i].py / 2 });
    }
    out.len = acc;
    return out;
  }
  let L = null;
  const lineOf = () => L || (L = line(d.ctrl));
  const off = (q, dd) => ({ x: q.px + q.nx * dd, y: (q.py + q.ny * dd) / 2 });
  // a band along the river, its half width w(q, i) (undistorted units)
  function band(g, Ln, w, i0 = 0, i1 = Ln.length - 1, more = false) {
    if (!more) g.beginPath();
    for (let i = i0; i <= i1; i++) { const p = off(Ln[i], w(Ln[i], i)); i === i0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); }
    for (let i = i1; i >= i0; i--) { const p = off(Ln[i], -w(Ln[i], i)); g.lineTo(p.x, p.y); }
    g.closePath();
  }
  // from a point on the ground to the river's bank (plan units; negative in the river)
  function bankDist(p) {
    const Ln = lineOf(), q = plan(p);
    let best = 1e9;
    for (let k = 0; k < Ln.length; k += 2) { const a = Ln[k]; best = Math.min(best, Math.hypot(q.x - a.px, q.y - a.py) - d.hb * (a.wf || 1)); }
    return best;
  }

  // ------------------------------------------------------------------ the water
  function lvAt(st, s, len) {        // the level at s along the river, while the change runs down it
    const front = -40 + st.u * (len + 80);
    const k = 1 - sstep(front - 26, front + 26, s);
    return { lv: st.lv0 + (st.lv1 - st.lv0) * k, front, k };
  }
  function drawRiver(g, Ln, st) {
    const C = envC(), hb = d.hb * (st.bed || 1), r = mulberry32(4242), HB = q => hb * (q.wf || 1);
    const wet = fshade(PAL.pathEdge, night() ? 0.7 : 0.72), bed = fshade(PAL.pathEdge, 0.97), bed2 = fshade(PAL.pathB, 0.92);
    // the banks: earth, then the bed of sand and gravel
    g.globalAlpha = 0.9; g.fillStyle = C.bank; band(g, Ln, (q, i) => HB(q) + 5.5 + Math.sin(i * 0.37) * 1.2); g.fill();
    g.globalAlpha = 1; g.fillStyle = bed; band(g, Ln, (q, i) => HB(q) + 2.2 + Math.sin(i * 0.53) * 0.8); g.fill();
    g.fillStyle = bed2; band(g, Ln, q => HB(q) * 0.86); g.fill();
    // gravel and stones in the bed
    for (let i = 0; i < Ln.length; i += 1) {
      if (r() < 0.25) continue;
      const q = Ln[i], o = (r() * 2 - 1) * HB(q), p = off(q, o);
      envFlag(g, p.x, p.y, 0.8 + r() * 0.9, 0.7 + r() * 0.7, 0.4, fshade(r() < 0.5 ? PAL.stone : PAL.pathEdge, 0.95 + r() * 0.15), fshade(PAL.stone2, 0.8));
    }
    // how wide the water runs at each point
    const W = Ln.map(q => { const a = lvAt(st, q.s, Ln.len); return { ...a, w: HB(q) * clamp(a.lv, 0.05, 1.3) }; });
    const rising = st.lv1 > st.lv0 + 0.004, falling = st.lv1 < st.lv0 - 0.004, moving = st.u > 0 && st.u < 1;

    const LV = clamp(st.lv1, 0, 1.3), shal = clamp((0.6 - LV) / 0.5, 0, 1), dpk = clamp((LV - 0.6) / 0.4, 0, 1);
    const SHC = night() ? { edge: '#56605A', mid: '#4C5B58', deep: '#2E3F4D' } : { edge: '#B7BCA4', mid: '#A2B2AA', deep: '#617D91' };
    const water2 = mixC(PAL.water2, SHC.edge, 0.8 * shal), water1 = mixC(mixC(PAL.water, SHC.mid, 0.7 * shal), SHC.deep, 0.55 * dpk);
    // the bore: a little higher just behind the front while the water rises
    const bore = i => rising && moving ? 1 + 0.14 * Math.exp(-(((W[i].front - 14 - Ln[i].s) / 22) ** 2)) : 1;
    // sand still wet where the water has just fallen away (drying further up)
    if (falling) {
      const wet2 = fshade(PAL.pathEdge, night() ? 0.55 : 0.58), rp = mulberry32(606);
      g.fillStyle = wet2;
      for (let i = 0; i < Ln.length - 1; i++) {
        const behind = W[i].front - Ln[i].s;
        if (behind < -26) continue;
        const a = st.u >= 1 ? 0.22 : clamp(1 - behind / 420, 0.22, 1);
        g.globalAlpha = a * 0.95;
        band(g, Ln, q => HB(q) * clamp(st.lv0, 0.05, 1.3) + 1.6, i, i + 1); g.fill();
      }
      // puddles left in the sand just behind the front
      g.fillStyle = PAL.water2;
      for (let i = 0; i < Ln.length; i += 2) {
        const behind = W[i].front - Ln[i].s;
        if (behind < 0 || behind > 160 || st.u >= 1 || rp() < 0.5) continue;
        const q = Ln[i], o = (rp() < 0.5 ? -1 : 1) * (W[i].w + rp() * Math.max(0, HB(q) * st.lv0 - W[i].w)), p = off(q, o);
        g.globalAlpha = 0.7 * (1 - behind / 160); g.beginPath(); g.ellipse(p.x, p.y, 1.6 + rp() * 1.6, 0.8 + rp() * 0.6, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.fillStyle = wet; g.globalAlpha = 0.75; band(g, Ln, (q, i) => W[i].w * bore(i) + 2); g.fill(); g.globalAlpha = 1;
    // the water: shallows at the edges, deeper towards the middle
    g.fillStyle = water2; band(g, Ln, (q, i) => W[i].w * bore(i)); g.fill();
    g.fillStyle = water1; band(g, Ln, (q, i) => W[i].w * bore(i) * (0.7 + 0.08 * Math.sin(i * 0.21))); g.fill();
    if (rising && moving) {
      g.fillStyle = C.glint;
      for (let i = 0; i < Ln.length - 1; i++) {
        const behind = W[i].front - Ln[i].s;
        if (behind < -10 || behind > 220) continue;
        g.globalAlpha = 0.42 * (1 - behind / 220); band(g, Ln, (q, k) => W[k].w * bore(k), i, i + 1); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.globalAlpha = clamp(0.08 + 0.7 * LV, 0.08, 0.8); g.fillStyle = C.deep; band(g, Ln, (q, i) => W[i].w * bore(i) * (0.34 + 0.08 * Math.sin(i * 0.13 + 1))); g.fill(); g.globalAlpha = 1;
    // boulders: dry above the water, a ripple where it just covers them
    const rb = mulberry32(777);
    for (let i = 4; i < Ln.length - 4; i += 4 + ((rb() * 7) | 0)) {
      const q = Ln[i], o = (rb() < 0.5 ? -1 : 1) * (0.42 + rb() * 0.55) * HB(q), p = off(q, o), big = 1.5 + rb() * 1.5;
      const free = Math.abs(o) - W[i].w;
      if (free > -0.5) envFlag(g, p.x, p.y, big, big * 0.8, big * 0.9, fshade(PAL.stone, 1.05 + rb() * 0.1), fshade(PAL.stoneDark, 1));
      else if (free > -5) { g.globalAlpha = 0.55; g.strokeStyle = C.glint; g.lineWidth = 0.8; g.beginPath(); g.ellipse(p.x, p.y, big * 1.6, big * 0.7, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
    }
    // the current: short light streaks along the flow (further and paler where it is shallow)
    const rs = mulberry32(99);
    g.lineCap = 'round';
    for (let i = 0; i < Ln.length; i += 3) {
      if (rs() < 0.4) continue;
      const len = 3 + rs() * 4, o = (rs() * 2 - 1) * 0.8, bend = (rs() - 0.5) * 2.4;
      const q = Ln[i], w = W[i].w * bore(i);
      if (w < 3) continue;
      const a = off(q, o * w), b = { x: a.x + q.tx * len, y: a.y + q.ty * len / 2 }, m = { x: (a.x + b.x) / 2 + q.nx * bend, y: (a.y + b.y) / 2 + q.ny * bend / 2 };
      g.globalAlpha = 0.2 + 0.4 * rs(); g.strokeStyle = C.glint; g.lineWidth = 0.6 + rs() * 0.4;
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(m.x, m.y, b.x, b.y); g.stroke();
    }
    g.globalAlpha = 1;

    if (LV < 0.7) {
      const rb2 = mulberry32(2718), dry = fshade(PAL.pathEdge, 1.02), dry2 = fshade(PAL.pathB, 0.97);
      for (let ic = 12; ic < Ln.length - 12; ic += 22 + ((rb2() * 30) | 0)) {
        const t = 0.3 + rb2() * 0.25, hl = 6 + ((rb2() * 10) | 0), oc = (rb2() * 2 - 1) * 0.12, wmax = 0.22 + rb2() * 0.16;
        if (LV >= t) continue;
        const grow = Math.pow((t - LV) / t, 0.7), i0 = Math.max(0, ic - hl), i1 = Math.min(Ln.length - 1, ic + hl);
        const half = (i, extra) => {
          const q = Ln[i], k = (i - ic) / hl, c = oc * HB(q);
          const w = Math.min(HB(q) * wmax * grow * Math.sqrt(Math.max(0, 1 - k * k)), W[i].w - 2.5 - Math.abs(c));
          return w > 0 ? w + extra : 0;
        };
        for (const [col, extra, a] of [[wet, 1.2, 0.85], [dry2, 0, 1], [dry, -0.8, 1]]) {
          g.globalAlpha = a; g.fillStyle = col; g.beginPath();
          for (let i = i0; i <= i1; i++) { const q = Ln[i], p = off(q, oc * HB(q) + Math.max(0, half(i, extra))); i === i0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); }
          for (let i = i1; i >= i0; i--) { const q = Ln[i], p = off(q, oc * HB(q) - Math.max(0, half(i, extra))); g.lineTo(p.x, p.y); }
          g.closePath(); g.fill();
        }
      }
      g.globalAlpha = 1;
      const rr = mulberry32(1618);
      for (let i = 6; i < Ln.length - 6; i += 5 + ((rr() * 9) | 0)) {
        const q = Ln[i], o = (rr() * 2 - 1) * 0.38 * HB(q), t = 0.18 + rr() * 0.4, big = 1.1 + rr() * 1.3, c1 = rr();
        if (Math.abs(o) > W[i].w - 0.5) continue;        // on the dry bed: its gravel is there already
        const p = off(q, o);
        if (LV < t) envFlag(g, p.x, p.y, big, big * 0.8, big * 0.85, fshade(PAL.stone, 1.02 + c1 * 0.1), fshade(PAL.stoneDark, 1));
        else if (LV < t + 0.1) { g.globalAlpha = 0.5; g.strokeStyle = C.glint; g.lineWidth = 0.7; g.beginPath(); g.ellipse(p.x, p.y, big * 1.5, big * 0.65, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
      }
    }
    // the front itself: foam across the water while it rises, a dark line of wet sand while it falls
    if (moving) {
      const i = Ln.findIndex(q => q.s >= W[0].front);
      if (i > 0 && i < Ln.length - 1) {
        const q = Ln[i], w = (rising ? Math.max(W[i].w, HB(q) * st.lv1) * 1.12 : HB(q) * st.lv0) + 1;
        const rf = mulberry32(i);
        if (rising) {
          g.strokeStyle = night() ? '#C8D2D6' : '#F4F7F2'; g.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            g.globalAlpha = [1, 0.7, 0.4][k]; g.lineWidth = [3.2, 2.2, 1.5][k];
            g.beginPath();
            for (let t = -1; t <= 1.001; t += 0.1) {
              const bulge = (1 - t * t) * 5 - k * 4;
              const p = { x: q.px + q.nx * t * w + q.tx * bulge, y: (q.py + q.ny * t * w + q.ty * bulge) / 2 };
              t <= -1 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
            }
            g.stroke();
          }
          g.fillStyle = '#FFFFFF';
          for (let k = 0; k < 28; k++) {
            const t = rf() * 2 - 1, f = 2 + rf() * 6, p = { x: q.px + q.nx * t * w + q.tx * f, y: (q.py + q.ny * t * w + q.ty * f) / 2 };
            g.globalAlpha = 0.5 + rf() * 0.5; g.fillRect(p.x - 0.6, p.y - 0.6, 1.2, 1.2);
          }
        } else {
          g.strokeStyle = C.glint; g.lineCap = 'round';
          for (let k = 0; k < 2; k++) {
            g.globalAlpha = [0.75, 0.4][k]; g.lineWidth = [1.6, 1][k];
            g.beginPath();
            for (let t = -1; t <= 1.001; t += 0.1) {
              const bulge = -(1 - t * t) * 3 - k * 3, ww = W[i].w + 1;
              const p = { x: q.px + q.nx * t * ww + q.tx * bulge, y: (q.py + q.ny * t * ww + q.ty * bulge) / 2 };
              t <= -1 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
            }
            g.stroke();
          }
        }
        g.globalAlpha = 1;
      }
    }
  }
  // reeds and stones along the banks, painted far to near (in the same layer as the water)
  function bankLife(g, Ln, bed = 1) {
    const r = mulberry32(31337), C = envC(), items = [];
    for (let i = 4; i < Ln.length - 4; i += 5 + ((r() * 9) | 0)) {
      const side = r() < 0.5 ? -1 : 1, q = Ln[i], p = off(q, side * (d.hb * bed * (q.wf || 1) + 3.5 + r() * 2));
      if (r() < 0.45) {        // a clump of reeds
        const m = vmodel(), n = 3 + ((r() * 4) | 0);
        for (let k = 0; k < n; k++) {
          const x = (r() * 4) | 0, y = (r() * 3) | 0, h = 4 + ((r() * 5) | 0), c = hshade(PAL.reed, 0.86 + r() * 0.22);
          for (let z = 0; z < h; z++) vset(m, x, y, z, z > h - 3 ? hshade(c, 1.15) : c, 0.9 + z * 0.02);
          if (r() < 0.35) { vset(m, x, y, h, C.rush, 1); vset(m, x, y, h + 1, C.rush, 1.08); }
        }
        items.push({ ...p, m, cx: 2, cy: 1.5, s: 0.62 });
      } else {                 // a stone or two
        const m = vmodel(), w = r() < 0.5 ? 2 : 1;
        for (let x = 0; x < w; x++) vset(m, x, 0, 0, r() < 0.5 ? PAL.stone : PAL.stone2, 0.88 + r() * 0.16);
        if (r() < 0.3) vset(m, 0, 0, 1, C.moss, 0.95);
        items.push({ ...p, m, cx: w / 2, cy: 0.5, s: 1.45 });
      }
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) { const o = vpt({ x: it.cx, y: it.cy, z: 0 }, it.s); paintVox(g, it.m, it.x - o.x, it.y - o.y, { s: it.s }); }
  }

  // ------------------------------------------------------------------ bridges where a road crosses
  function crossings(Ln, roads) {
    const out = [];
    for (const rd of roads) {
      for (let k = 0; k < rd.pts.length - 1; k++) {
        const a = plan(rd.pts[k]), b = plan(rd.pts[k + 1]);
        for (let i = 0; i < Ln.length - 1; i++) {
          const c = { x: Ln[i].px, y: Ln[i].py }, e = { x: Ln[i + 1].px, y: Ln[i + 1].py };
          const den = (b.x - a.x) * (e.y - c.y) - (b.y - a.y) * (e.x - c.x);
          if (Math.abs(den) < 1e-9) continue;
          const t = ((c.x - a.x) * (e.y - c.y) - (c.y - a.y) * (e.x - c.x)) / den;
          const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
          if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          out.push({ px: a.x + (b.x - a.x) * t, py: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, q: Ln[i], name: rd.name, foot: rd.foot });
        }
      }
    }
    return out;
  }
  function bridgeSprite(x) {
    const half = (d.hb * (x.q.wf || 1) + 7) / Math.max(0.45, Math.abs(x.dx * x.q.nx + x.dy * x.q.ny));
    const wd = x.foot ? 4.2 : 6.5, lift = 3.2;
    const P = (a, b, z = 0) => ({ x: x.px + x.dx * a - x.dy * b, y: (x.py + x.dy * a + x.dx * b) / 2 - z });
    const ends = [P(-half, -wd), P(half, -wd), P(half, wd), P(-half, wd)];
    const xs = ends.map(p => p.x), ys = ends.map(p => p.y);
    const x0 = Math.min(...xs) - 4, x1 = Math.max(...xs) + 4, y0 = Math.min(...ys) - 12, y1 = Math.max(...ys) + 6;
    const wood = night() ? '#4A3A2A' : '#8C6E4E', wood2 = night() ? '#3A2D20' : '#715739', woodHi = night() ? '#5A4733' : '#A6865F';
    const cv = bake(x1 - x0, y1 - y0, g => {
      g.translate(-x0, -y0);
      const quad = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill(); };
      // shadow on the water
      g.globalAlpha = 0.28; quad([P(-half + 3, -wd + 2), P(half - 3, -wd + 2), P(half - 3, wd + 3), P(-half + 3, wd + 3)].map(p => ({ x: p.x + 1.5, y: p.y + 2.5 })), '#1E2A30'); g.globalAlpha = 1;
      // piles under the deck
      for (const a of [-half * 0.45, half * 0.45]) for (const b of [-wd + 0.8, wd - 0.8]) {
        const p = P(a, b); g.fillStyle = wood2; g.fillRect(p.x - 0.8, p.y - lift, 1.6, lift + 1.5);
      }
      // the deck's edge, then its planks
      const near = [P(-half, wd, lift), P(half, wd, lift), P(half, wd, lift - 1.6), P(-half, wd, lift - 1.6)];
      const nearB = [P(half, -wd, lift), P(half, wd, lift), P(half, wd, lift - 1.6), P(half, -wd, lift - 1.6)];
      quad(near, wood2); quad(nearB, wood2);
      quad([P(-half, -wd, lift), P(half, -wd, lift), P(half, wd, lift), P(-half, wd, lift)], wood);
      g.strokeStyle = wood2; g.lineWidth = 0.45;
      for (let a = -half + 1.6; a < half; a += 1.9) { const p = P(a, -wd, lift), q = P(a, wd, lift); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
      // rails on both sides: posts and a top bar
      for (const b of [-wd + 0.5, wd - 0.5]) {
        const posts = [];
        for (let a = -half + 1; a <= half - 0.9; a += (2 * half - 2) / Math.max(2, Math.round(half / 5))) posts.push(P(a, b, lift));
        g.fillStyle = wood2; for (const p of posts) g.fillRect(p.x - 0.55, p.y - 4.2, 1.1, 4.2);
        g.strokeStyle = woodHi; g.lineWidth = 1;
        g.beginPath(); posts.forEach((p, i) => i ? g.lineTo(p.x, p.y - 4.2) : g.moveTo(p.x, p.y - 4.2)); g.stroke();
      }
      if (PAL.sky) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = PAL.sky; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    }, SPR);
    // a footbridge sorts by its far edge, so those on it are drawn over it
    return { sp: { cv, ox: -x0, oy: -y0 }, x: 0, y: 0, sortY: x.foot ? Math.min(...ys) + 4 : Math.max(...ys) - 2, name: x.name };
  }

  // ------------------------------------------------------------------ the hill
  const hash = (a, b, s = 0) => { let h = (a * 374761393 + b * 668265263 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function angNoise(th, n, seed) {                // smooth noise once round a circle, n bumps
    const u = ((th / (Math.PI * 2)) % 1 + 1) % 1 * n, a = Math.floor(u), f = u - a, s = f * f * (3 - 2 * f);
    const A = hash(a % n, 7, seed), B = hash((a + 1) % n, 7, seed);
    return A + (B - A) * s;
  }
  function vnoise(x, y, seed) {                   // smooth noise over the ground
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), e = hash(xi + 1, yi + 1, seed);
    const top = a + (b - a) * sx, bot = c + (e - c) * sx;
    return top + (bot - top) * sy;
  }
  const CEN = { i: HW / 2, j: HD / 2 };
  const thOf = (i, j) => Math.atan2(j - CEN.j, i - CEN.i);
  // the hilltop: a rounded, uneven oval round the hall's footprint (a superellipse, 38 by 27 cubes from the middle,
  // its edge wandering by up to 3 cubes in or out), reaching further out before the door
  const PA = 38, PB = 27, PN = 2.4;
  function edgeR(th) {               // how far the hilltop's edge lies from the middle, in this direction (cubes)
    const c = Math.cos(th), s2 = Math.sin(th);
    const r0 = 1 / Math.pow(Math.pow(Math.abs(c) / PA, PN) + Math.pow(Math.abs(s2) / PB, PN), 1 / PN);
    const wob = (angNoise(th, 6, 3) - 0.5) * 4 + (angNoise(th, 11, 5) - 0.5) * 2.4;
    const door = 7 * Math.exp(-(((th - Math.PI / 2) / 0.32) ** 2));      // the terrace before the door (+j, the front)
    return r0 + wob + door;
  }
  // cubes beyond the hilltop's edge (negative on it)
  function beyondEdge(i, j) { return Math.hypot(i - CEN.i, j - CEN.j) - edgeR(thOf(i, j)); }
  const beyond = (i, j) => Math.hypot(Math.max(0, -i, i - HW), Math.max(0, -j, j - HD));   // cubes beyond the footprint
  // the worn path from the terrace down to the footbridge (on the ground, before the hill lifts it)
  const PATH = [[726, 141], [722, 149], [727, 157], [735, 166], [733, 175], [724, 183], [719, 189]];
  const pathPts = () => PATH.map(([x, y]) => ({ x, y }));
  function distSeg(p, a, b) {
    const ax = b.x - a.x, ay = (b.y - a.y) * 2, px = p.x - a.x, py = (p.y - a.y) * 2, l = ax * ax + ay * ay;
    const t = l ? clamp((px * ax + py * ay) / l, 0, 1) : 0;
    return Math.hypot(px - ax * t, py - ay * t);
  }
  const pathDist = p => { const P = pathPts(); let b = 1e9; for (let k = 0; k < P.length - 1; k++) b = Math.min(b, distSeg(p, P[k], P[k + 1])); return b; };
  const toCube = p => { const x = (p.x - O.x) / (CS * EXV.x), y = (p.y - O.y) / (CS * EXV.y); return { i: (x + y) / 2, j: (y - x) / 2 }; };
  // the heights: every column of the hill, from the hilltop down to the river's banks and out over the meadow
  const I0 = -36, I1 = 100, J0 = -46, J1 = 86;
  let HMAP = null, BENCH = null;
  function heights() {
    if (HMAP) return HMAP;
    const map = new Map();
    for (let i = I0; i <= I1; i++) for (let j = J0; j <= J1; j++) {
      const g = SC(i + 0.5, j + 0.5, 0);
      const e = Math.min(beyondEdge(i, j), beyond(i, j) - 1.5);
      let h;
      if (e <= 0 || beyond(i, j) <= 1) {
        // the top is gently rounded: a cube lower in a ring near its edge (never where the hall stands, nor on the path)
        h = H;
        if (beyond(i, j) > 3 && e > -4.5 + (vnoise(i / 5, j / 5, 17) - 0.5) * 4 && pathDist(g) > 3.5) h = H - 1;
      } else {
        const b = bankDist(g) / (CS * EXV.x * 2) - 2;             // cubes left to the bank (keeping a strip of flat bank)
        if (b <= 0) continue;
        const th = thOf(i, j), backness = Math.max(0, Math.cos(th + 0.75 * Math.PI));   // 1 straight up the screen
        // how wide the slope is (cubes): 8 to 12 towards the river, a long gentle 30 or so at the back (so it shows),
        // never more than 85% of the way to the river's bank
        const want = 8 + 4 * angNoise(th, 7, 9) + 22 * Math.pow(backness, 1.5);
        const w = Math.min(want, 0.85 * (e + b));
        const ee = e + (vnoise(i / 4, j / 4, 13) - 0.5) * 3 * Math.min(1, e / 2);   // the contours wander: spurs and hollows
        h = H * (1 - sstep(0, 1, clamp(ee / w, 0, 1)));
        if (h < 0.6) continue;
        h = Math.max(1, Math.round(h));
      }
      if (h > 0) map.set(i * 1000 + j, Math.min(H, h));
    }
    // Grade a small patch in front of each plank so the boots and the bench legs
    // share the same ground, including benches on the rounded rim of the hill.
    BENCH = placeBenches(map);
    for (const [al, i0, j0] of BENCH) {
      const level = map.get(i0 * 1000 + j0);
      for (let a = 0; a <= 8; a++) for (let b = 3; b <= 5; b++) {
        const i = i0 + (al === 'i' ? a : b), j = j0 + (al === 'i' ? b : a);
        map.set(i * 1000 + j, level);
      }
    }
    HMAP = map;
    return map;
  }
  const hAt = (i, j) => heights().get(Math.round(i) * 1000 + Math.round(j)) || 0;
  const onTop = (i, j) => hAt(i, j) >= H;
  // where someone stands at cube (i, j) of the hill (on the top, or partway down the path)
  const top = (i, j) => SC(i, j, hAt(i, j));
  // a point drawn on the hill (raised) -> its cube, looking for the column whose top is drawn there
  function cubeAt(p) {
    for (let z = H; z >= 0; z--) {
      const c = toCube({ x: p.x, y: p.y + z * CS * VZ });
      if (hAt(c.i, c.j) >= z && (z === 0 || hAt(c.i, c.j) === z || z === H)) return { ...c, z };
    }
    return { ...toCube(p), z: 0 };
  }
  function hillPart(paved) {
    const m = vmodel(), r = mulberry32(8181), C = envC(), Hm = heights();
    const grass = [PAL.tuft, hshade(PAL.tuft, 0.95), hshade(PAL.lush, 1.04), hshade(PAL.tuft, 1.03)];
    const grassDk = [hshade(PAL.tuft, 0.88), hshade(PAL.lush, 0.92)];
    const G = (i, j) => Hm.get(i * 1000 + j) || 0;
    for (const [k, tp] of Hm) {
      const i = Math.round(k / 1000), j = k - i * 1000;
      const g = SC(i + 0.5, j + 0.5, 0), onPath = pathDist(g) < 3.2;
      const lowNb = Math.min(G(i + 1, j), G(i, j + 1)), drop = tp - Math.min(lowNb, G(i - 1, j), G(i, j - 1));
      const steep = tp - lowNb >= 2;
      const patch = vnoise(i / 4, j / 4, 21) > 0.62;
      for (let z = Math.max(0, lowNb - 1); z < tp; z++) {
        let c, jj = 0.95 + r() * 0.05;
        if (z === tp - 1) {
          if (onPath) c = drop >= 1 && tp < H ? (r() < 0.5 ? PAL.stone : PAL.stone2) : paved ? (r() < 0.5 ? PAL.stone : PAL.stone2) : r() < 0.5 ? PAL.path : PAL.pathB;
          else if (r() < 0.014) c = PAL.flw[(r() * 4) | 0];
          else c = patch ? grassDk[(r() * 2) | 0] : grass[(r() * 4) | 0];
          jj = 0.97 + r() * 0.05;
        } else if (steep && z < tp - 1) c = r() < 0.08 ? PAL.stoneDark : (z + i) % 3 === 1 ? PAL.stone2 : PAL.stone;
        else if (steep) c = r() < 0.5 ? C.moss : hshade(PAL.shrub, 0.98);
        else c = z === tp - 2 ? hshade(PAL.shrub, 0.96) : hshade(PAL.soil, 0.9);
        if (onPath && z < tp - 1) c = PAL.stone2;
        vset(m, i, j, z, c, jj);
      }
    }
    // boulders, bushes and a few small trees, on the slopes and at the foot (never on the path or the hilltop)
    const rb = mulberry32(77), leaf = [PAL.treeA, PAL.treeB, C.oakHi];
    const keys = [...Hm.keys()];
    let bushes = 0, stones = 0, trees = 0;
    for (let n = 0; n < 4000 && (bushes < 34 || stones < 22 || trees < 5); n++) {
      const k = keys[(rb() * keys.length) | 0], i = Math.round(k / 1000), j = k - i * 1000, tp = Hm.get(k);
      if (tp >= H || pathDist(SC(i + 0.5, j + 0.5, 0)) < 7) continue;
      if (beyond(i, j) < 2) continue;
      const kind = rb();
      if (kind < 0.5 && bushes < 34) { vblob(m, i, j, tp, 1 + (rb() < 0.45 ? 1 : 0), leaf, rb); bushes++; }
      else if (kind < 0.8 && stones < 22) {
        const w = 1 + ((rb() * 2) | 0);
        for (let a = 0; a <= w; a++) for (let b = 0; b < w; b++) vset(m, i + a, j + b, tp, rb() < 0.25 ? C.moss : rb() < 0.5 ? PAL.stone : PAL.stone2, 0.9 + rb() * 0.15);
        if (w > 1) vset(m, i, j, tp + 1, PAL.stone, 1.02);
        stones++;
      } else if (trees < 5 && tp <= H - 2 && tp >= 2) {
        for (let z = tp; z < tp + 5; z++) vset(m, i, j, z, PAL.trunk || '#6B4E33', 0.9);
        vblob(m, i, j, tp + 7, 3, leaf, rb); trees++;
      }
    }
    const sp = envSprite(m, CS, SPR, {});
    return { sp, x: O.x, y: O.y, sortY: SC(I0, J0, H).y - 3, name: 'hill' };
  }
  const DS = 0.85;
  function envSlice(sorted, s, k) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const v of sorted) {
      const a = (v.x - v.y) * EXV.x * s, b = (v.x + v.y) * EXV.y * s;
      x0 = Math.min(x0, a - EXV.x * s); x1 = Math.max(x1, a + EXV.x * s);
      y0 = Math.min(y0, b - (v.z + 1) * s * VZ); y1 = Math.max(y1, b + 2 * EXV.y * s - v.z * s * VZ);
    }
    const pad = 1, w = Math.ceil(x1 - x0 + 2 * pad), h = Math.ceil(y1 - y0 + 2 * pad);
    const cv = bake(w, h, g => {
      paintVox(g, { sorted }, pad - x0, pad - y0, { s });
      if (PAL.sky) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = PAL.sky; g.fillRect(0, 0, w, h); }
    }, k);
    return { cv, ox: pad - x0, oy: pad - y0 };
  }
  function onHill(m, i, j, sortDy = 0, cx = 0, cy = 0) {
    const sp = envSprite(m, DS, SPR, {}), p = SC(i, j, hAt(i, j)), o = vpt({ x: cx, y: cy, z: 0 }, DS);
    return { sp, x: p.x - o.x, y: p.y - o.y, sortY: p.y + sortDy, name: 'bench' };
  }

  function benchOnHill(al, i, j) {
    const full = vdone(bench(al)), p = SC(i, j, hAt(i, j));
    const sp = envSprite(full, DS, SPR, {});
    const parts = [[0, 5], [5, 10], [10, 15]].map(([a0, a1]) => {
      const sub = full.sorted.filter(v => { const a = al === 'i' ? v.x : v.y; return a >= a0 && a < a1; });
      const ssp = envSlice(sub, DS, SPR);
      const midA = (a0 + a1) / 2;
      const sortY = p.y + (midA + 2.6) * EXV.y * DS;
      return { sp: ssp, x: p.x, y: p.y, sortY, box: spBox(ssp, p.x, p.y) };
    });
    return { sp, x: p.x, y: p.y, sortY: p.y + (7.5 + 2.6) * EXV.y * DS, name: 'bench', parts };
  }
  // ------------------------------------------------------------------ benches facing the river
  function bench(along) {           // along 'i': the seat runs down-right and faces down-left; 'j': runs down-left, faces down-right
    const m = vmodel(), Lb = 15, D = 4, seat = nc('#8C6E4E'), dark = nc('#5E4630');
    const put = (a, b, z, c, j = 1) => along === 'i' ? vset(m, a, b, z, c, j) : vset(m, b, a, z, c, j);
    // The top of the fourth course supports a seated villager just below the hips.
    const plank = 3;
    for (let a = 0; a < Lb; a++) for (let b = 1; b < D; b++) put(a, b, plank, seat, a % 4 ? 1.02 : 0.94);
    for (const a of [1, Lb - 2]) {
      for (let z = 0; z < plank; z++) for (let b = 1; b < D; b += 2) put(a, b, z, dark, 0.95);
      for (let z = 0; z <= plank + 6; z++) put(a, 0, z, dark, 0.95);
    }
    for (let a = 0; a < Lb; a++) for (const z of [plank + 3, plank + 6]) put(a, 0, z, seat, z === plank + 6 ? 1.05 : 0.98);
    return m;
  }
  // near the hilltop's edge, facing the river: each on level ground, clear of the path (five of these six spots are)
  const BENCH_AT = [[1.32, 'i'], [2.0, 'i'], [0.62, 'j'], [-0.2, 'j'], [2.62, 'i'], [0.98, 'i']];
  function placeBenches(map) {
    const out = [];
    for (const [th, al] of BENCH_AT) {
      let rr = 10; for (; rr < 70; rr += 0.5) if (beyondEdge(CEN.i + rr * Math.cos(th), CEN.j + rr * Math.sin(th)) > 0) break;
      for (let inset = 5; inset < 14; inset += 1) {
        const ti = CEN.i + (rr - inset) * Math.cos(th), tj = CEN.j + (rr - inset) * Math.sin(th);
        const i0 = Math.round(al === 'i' ? ti - 4.25 : ti - 1.1), j0 = Math.round(al === 'i' ? tj - 1.1 : tj - 4.25);
        const cells = [];
        for (let a = 0; a <= 8; a++) for (let b = 0; b <= 2; b++) {
          const i = i0 + (al === 'i' ? a : b), j = j0 + (al === 'i' ? b : a);
          cells.push(map.get(i * 1000 + j) || 0);
        }
        if (cells.some(h => h !== cells[0]) || cells[0] < H - 1) continue;
        if (pathDist(SC(ti, tj, 0)) < 9) continue;
        if (out.some(([, i, j]) => Math.hypot(i - i0, j - j0) < 11)) continue;
        out.push([al, i0, j0]); break;
      }
    }
    return out;
  }
  function benches() { heights(); return BENCH; }

  const benchKept = (_b, founded) => !founded;
  // ------------------------------------------------------------------ the ways down: the path, the footbridge, the green
  function hillRoute() {             // from the terrace down the path to its foot, as one walks it (raised by the hill)
    const P = pathPts(), out = [];
    for (let k = 0; k < P.length - 1; k++) for (let t = 0; t < 1; t += 0.34) {
      const g = { x: P[k].x + (P[k + 1].x - P[k].x) * t, y: P[k].y + (P[k + 1].y - P[k].y) * t }, c = toCube(g);
      out.push({ x: g.x, y: g.y - hAt(c.i, c.j) * CS * VZ });
    }
    out.push(P[P.length - 1]);
    return out;
  }
  const FOOT = { x: 716, y: 210 };   // the footbridge's near end
  function footPath() {              // on the ground: the path's foot, over the footbridge, to the green's edge
    const P = pathPts(), rim = { x: 628, y: rimY(628) };
    const k = P.findIndex(p => { const c = toCube(p); return hAt(c.i, c.j) === 0; });   // where the path leaves the hill
    return [...P.slice(Math.max(0, k - 1)), FOOT, ...bez(FOOT, rim, { x: 6, y: -4 }, 10).slice(1)];
  }
  // the hall's road as one walks it, from its step down the hill, over the footbridge, to the green (LAY.hallRoad)
  function hallRoad(step) {
    const up = hillRoute().filter(p => Math.hypot(p.x - step.x, p.y - step.y) > 2);
    const rim = { x: 628, y: rimY(628) };
    return [step, ...up, FOOT, ...bez(FOOT, rim, { x: 6, y: -4 }, 10).slice(1)];
  }
  function trodden(g, pts, seed, wide = 6) {
    const r = mulberry32(seed);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
    g.strokeStyle = PAL.path; g.globalAlpha = night() ? 0.3 : 0.4; g.lineWidth = wide; g.stroke();
    g.strokeStyle = PAL.pathB; g.globalAlpha = 0.35; g.lineWidth = wide * 0.42; g.stroke();
    g.restore();
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let dd = 3; dd < len; dd += 7) {
        if (r() < 0.55) continue;
        const t = dd / len;
        envFlag(g, a.x + (b.x - a.x) * t + (r() - 0.5) * 3, a.y + (b.y - a.y) * t + (r() - 0.5) * 1.5, 1.4 + r() * 0.5, 1 + r() * 0.3, 0.6, fshade(PAL.pathB, 0.95 + r() * 0.1), PAL.pathEdge);
      }
    }
  }
  function bez(a, b, bow, n = 14) {
    const mid = { x: (a.x + b.x) / 2 + bow.x, y: (a.y + b.y) / 2 + bow.y }, pts = [];
    for (let t = 0; t <= n; t++) { const u = t / n, v = 1 - u; pts.push({ x: v * v * a.x + 2 * v * u * mid.x + u * u * b.x, y: v * v * a.y + 2 * v * u * mid.y + u * u * b.y }); }
    return pts;
  }

  const MON = { x: 627, y: 216, W: 47, s: 1.2, K: 0.33, F: 22, sp: 1.5, Hs: 29, base: 2, lines: ['THE RIVER', 'OF', 'SPENDING'] };
  const monFont = () => `700 ${MON.F}px ${fontOK ? 'Pagella,' : ''} Georgia, serif`;
  const monW = () => MON.W;
  // a point of the stone's model (cubes) on the ground, in the valley
  const monAt = (x, y, z = 0) => { const W = monW(), a = vpt({ x, y, z }, MON.s), o = vpt({ x: W / 2, y: 0, z: 0 }, MON.s); return { x: MON.x + a.x - o.x, y: MON.y + a.y - o.y }; };
  // within m of the stone's plinth on the ground (the meadow's tufts, flowers and stones keep off it)
  function byStone(p, m = 0) {
    const W = monW(), a = monAt(-3, -2), b = monAt(W + 3, -2), ex = b.x - a.x, ey = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / (ex * ex + ey * ey)));
    return Math.hypot(p.x - a.x - ex * t, p.y - a.y - ey * t) < 5 + m;
  }
  function monument() {
    const { s, K, sp, Hs, base, lines } = MON, W = monW(), font = monFont(), r = mulberry32(0x57E1E), m = vmodel();
    const stone = night() ? '#6C695F' : '#B7B2A3', plinth = PAL.plinth, moss = night() ? '#38432A' : '#6E7F45';
    for (let x = -3; x < W + 3; x++) for (let y = -6; y <= 2; y++) for (let z = 0; z < base; z++) {
      const e = Math.min(x + 3, W + 2 - x, y + 6, 2 - y);
      if (e === 0 && z === base - 1 && r() < 0.5) continue;
      if (e === 0 && r() < 0.12) continue;
      vset(m, x, y, z, z === base - 1 ? hshade(plinth, 1.06) : plinth, 0.9 + r() * 0.12);
    }
    const half = (W - 1) / 2;
    for (let x = 0; x < W; x++) {
      const u = (x - half) / half, h = Hs - Math.round(7 * u ** 4 + 2 * u * u) - (r() < 0.25 ? 1 : 0);
      for (let y = -3; y <= 0; y++) for (let z = base; z < base + h; z++) {
        if ((x === 0 || x === W - 1) && (y === -3 || y === 0) && r() < 0.5) continue;
        vset(m, x, y, z, z < base + 2 && r() < 0.35 ? moss : stone, 0.9 + r() * 0.13);
      }
    }
    const pts = [];
    for (const x of [-4, W + 4]) for (const y of [-7, 3]) for (const z of [0, base + Hs + 1]) pts.push(vpt({ x, y, z }, s));
    const x0 = Math.floor(Math.min(...pts.map(q => q.x)) - 3), x1 = Math.ceil(Math.max(...pts.map(q => q.x)) + 3);
    const y0 = Math.floor(Math.min(...pts.map(q => q.y)) - 3), y1 = Math.ceil(Math.max(...pts.map(q => q.y)) + 4);
    const mid = vpt({ x: W / 2, y: -2, z: 0 }, s), at = vpt({ x: W / 2, y: 0, z: 0 }, s);
    const cv = bake(x1 - x0, y1 - y0, g => {
      g.translate(-x0, -y0);
      g.fillStyle = PAL.shadow; g.beginPath(); g.ellipse(mid.x + 3, mid.y + 2, W * s * 0.62, 6, Math.atan2(EXV.y, EXV.x), 0, Math.PI * 2); g.fill();
      paintVox(g, vdone(m), 0, 0, { s });
      const c = vpt({ x: W / 2, y: 1, z: base + Hs * 0.47 }, s);
      g.save(); g.transform(EXV.x * K, EXV.y * K, 0, VZ * K, c.x, c.y);
      g.font = font; g.letterSpacing = sp + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const ys = [-25, 0, 25];
      g.fillStyle = hshade(stone, 1.22); lines.forEach((t, i) => g.fillText(t, 0, ys[i] + 1.6));   // the cut's light lower lip
      g.fillStyle = night() ? '#1E2226' : '#2B3236'; lines.forEach((t, i) => g.fillText(t, 0, ys[i]));   // the cut, blacked
      g.restore();
    }, SPR);
    return { sp: { cv, ox: at.x - x0, oy: at.y - y0 }, x: MON.x, y: MON.y, sortY: MON.y, name: 'monument' };
  }

  // ------------------------------------------------------------------ what each set gets
  function roads() {
    const out = [];
    for (const h of LAY.homes) if (h) out.push({ name: 'home' + h.j, pts: h.path });
    for (const [k, nm] of [['bankRoad', 'bank'], ['bank2Road', 'bank2']]) if (LAY[k]) out.push({ name: nm, pts: LAY[k] });
    out.push({ name: 'footbridge', pts: footPath(), foot: !stateOn() });
    return out;
  }
  // the still parts, baked with the set (bakeCivic): the hill, the bridges, the benches and the river's stone (the hall
  // is the set's own)
  function bakeStill(set) {
    const founded = stateOn(), out = [hillPart(founded)];
    for (const x of crossings(lineOf(), roads())) out.push(bridgeSprite(x));
    for (const b of benches()) if (benchKept(b, founded)) out.push(benchOnHill(b[0], b[1], b[2]));
    out.push(monument());
    for (const q of out) q.box = spBox(q.sp, q.x, q.y);
    set.rvStill = out;
    set.rvFounded = founded;
    return out;
  }
  // what stands still now (Bank 2's bridge only while its road is there)
  const still = set => (set.rvStill || bakeStill(set)).filter(q => q.name !== 'bank2' || rivalOpen());

  // ------------------------------------------------------------------ the water's level, following what the town spends
  // the town's spending on a day: every stall's takings together, before any sales tax
  const takeOf = rec => rec ? rec.seats.reduce((a, x) => a + (x.grossIncome != null ? x.grossIncome : x.income || 0), 0) : null;
  function startSet(k, def) { try { const v = (setInPlay ? JSON.parse(setInPlay) : setNow)[k]; return Number.isFinite(+v) ? +v : def; } catch (e) { return def; } }
  // what the town spends as usual at the start: every family its usual, and the banker the interest on what they owe
  const bankEach = () => bankOn() ? startSet('rate', RULES.rate) * startSet('startDebt', RULES.startDebt) : 0;
  const bankStart = () => N * bankEach();
  const usual = () => N * startSet('usual', RULES.usual) + bankStart();
  const S0 = () => (typeof S !== 'undefined' && S) || null;

  const hereN = () => { const g = S0(); return g && g.out ? N - g.out.filter(Boolean).length : N; };
  const bankHere = () => { const g = S0(); return g && bankOn() && (g.bank.open || rivalOpen()) ? hereN() * bankEach() : g ? 0 : bankStart(); };

  const usualHere = () => hereN() * startSet('usual', RULES.usual) + bankHere();
  const want = () => (S0() ? TC.targetWellbeing(S0()) : 12);
  // the bed is full: every family still here buying the wellbeing promised (12 a day while they satisfice), the banker
  // (while a bank is open) as at the start; fullAll(): everyone, as at the start
  const full = () => Math.max(1, hereN() * want() + bankHere());
  const fullAll = () => Math.max(1, N * want() + bankStart());

  const bedOf = () => clamp(full() / fullAll(), 0.2, 1);
  const takeNow = () => { const g = S0(); return g && g.history && g.history.length ? takeOf(g.history[g.history.length - 1]) : usual(); };

  const low = () => hereN() * (TC.TRUST && Number.isFinite(TC.TRUST.floor) ? TC.TRUST.floor : 4) + bankHere();
  const riverLow = () => clamp(startSet('riverLow', 8) / 100, 0, 0.95);
  function lvOf(take) {
    const F = full(), Lo = clamp(low(), 0, F - 1), a = riverLow();
    return take >= Lo ? a + (1 - a) * (take - Lo) / (F - Lo) : Lo > 0 ? a * Math.max(0, take) / Lo : a;
  }
  const st = { lv0: 0.7, lv1: 0.7, u: 1, bed0: 1, bed1: 1 };
  let shown = null, shownBed = null, anim = null, ver = 0;
  const SAY = { x: 716, y: 214 };     // where the day's change is written, by the footbridge
  const SAY_TINT = d => d > 0 ? INK.gain : INK.loss;

  function dropLabel(a, instant = false) {
    const l = a && a.label;
    if (!l) return;
    const i = labels.indexOf(l);
    if (i < 0) return;
    if (instant || l.delay > 0) { labels.splice(i, 1); return; }
    if (!Number.isFinite(l.dur) || l.dur - l.t > MT_SAY.gone) {
      const a0 = labelLook(l).a;
      if (a0 <= 0) { labels.splice(i, 1); return; }
      l.dur = l.t + MT_SAY.gone; l.fout = MT_SAY.gone / a0;
    }
  }
  function sync(fade) {
    const take = takeNow(), lv = lvOf(take), bed = bedOf();
    const sameTake = shown != null && Math.abs(take - shown) < 0.01, sameBed = shownBed != null && Math.abs(bed - shownBed) < 1e-6;
    if (sameTake && sameBed) {                                  // nothing new: a change on its way runs on
      if (!anim && Math.abs(st.lv1 - lv) > 1e-6) { st.lv0 = st.lv1 = lv; st.u = 1; ver++; }
      return;
    }
    if (sameTake && !fade && !REDUCED) return;                  // the bed waits for the morning
    if (shown == null || !fade || REDUCED) {
      const was = shown;
      dropLabel(anim, true);
      shown = take; shownBed = bed; anim = null;
      st.lv0 = st.lv1 = lv; st.bed0 = st.bed1 = bed; st.u = 1; ver++;
      if (fade && REDUCED && was != null && Math.abs(take - was) >= 0.05) say(take - was);
      return;
    }
    const from = anim ? anim.to : st.lv1, bedFrom = anim ? anim.bedTo : st.bed1;   // (a change still on its way is done by now: see tick)
    dropLabel(anim, false);
    anim = { from, to: lv, bedFrom, bedTo: bed, front: WAVE.from, drawn: WAVE.from, pace: null, label: null, dawn: turn };   // dawn: the day it sets off in (its last seconds)
    st.lv0 = from; st.lv1 = lv; st.bed0 = bedFrom; st.bed1 = bed; st.u = 0;
    if (!sameTake && Math.abs(take - shown) >= 0.05) anim.label = say(take - shown, frontAt(anim.front), true);
    shown = take; shownBed = bed; ver++;
  }
  function say(dd, at = SAY, ride = false) {
    const l = { text: `${dd > 0 ? '+' : '−'}${num(Math.abs(dd))}¤`, x: at.x, y: at.y, col: SAY_TINT(dd), t: 0,
      dur: ride ? Infinity : MT_SAY.dur, delay: MT_SAY.delay,
      fin: MT_SAY.fin, rise: MT_SAY.rise, fout: MT_SAY.fout, real: true, mt: !ride, river: true };
    labels.push(l);
    return l;
  }
  // where the front is on screen, a little over the water (the change's amount rides there)
  function frontAt(s) {
    const Ln = lineOf(), i = Math.max(0, Math.min(Ln.length - 1, Ln.findIndex(q => q.s >= s)));
    const q = Ln[i < 0 ? Ln.length - 1 : i];
    return { x: q.x, y: q.y - 9 };
  }

  const WAVE = { from: 368, pace: 0.04, eve: 4000, redraw: 2 };   // s where it sets off; units a ms in the morning; ms of the evening to finish in; px moved to paint anew
  function tick(dn, dk) {
    prepare();
    if (!anim) return;
    const Ln = lineOf(), end = Ln.len + 40;
    if (turn && turn !== anim.dawn) {                   // a day you went shopping for after it set off
      if (turn.mtHold) anim.front = end;                // supper: done
      else {
        if (anim.pace == null) anim.pace = Math.max(WAVE.pace * DAYS.eve, (end - anim.front) / WAVE.eve);
        anim.front += anim.pace * dk;
      }
    } else anim.front += WAVE.pace * dn;
    st.u = Math.min(1, Math.max(0, (anim.front - WAVE.from) / (end - WAVE.from)));
    // the valley's still picture is painted anew once the front has moved about 2 pixels on screen (each frame, a slow
    // front moves less than one, and painting it every frame tripled what a morning's frame cost)
    if (anim.front - anim.drawn >= WAVE.redraw / camK() || anim.front >= end) { anim.drawn = anim.front; ver++; }
    if (anim.label && labels.includes(anim.label)) Object.assign(anim.label, frontAt(Math.min(anim.front, Ln.len - 3)));
    if (anim.front >= end) { dropLabel(anim, false); st.lv0 = st.lv1 = anim.to; st.bed0 = st.bed1 = anim.bedTo; st.u = 1; anim = null; ver++; }
  }
  // the water at one level, baked for this set (with the hill's ground shadow and the path to the footbridge); the two
  // last used are kept
  const XR = { x0: -560, x1: 1520, y0: -80, y1: 330 };
  function water(set, lv = st.lv1, bed = st.bed1) {
    const founded = stateOn(), key = `${lv.toFixed(5)}|${bed.toFixed(5)}|${founded ? 1 : 0}`;
    const C = set.rvWater || (set.rvWater = []);
    const hit = C.find(w => w.key === key);
    if (hit) return hit;
    while (C.length >= 2) dropCv(C.shift().sp.cv);
    const was = PAL; PAL = set.pal;
    let cv;
    try {
      const Ln = lineOf(), { x0, x1, y0, y1 } = XR;
      cv = bake(x1 - x0, y1 - y0, g => {
        g.translate(-x0, -y0);
        const hc = SC(CEN.i, CEN.j, 0), gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, 'rgba(0,0,0,0.2)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.translate(hc.x + 8, hc.y + 10); g.scale(118, 58); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
        if (founded) pathTiles(g, footPath(), mulberry32(4)); else trodden(g, footPath(), 913);
        drawRiver(g, Ln, { lv0: lv, lv1: lv, u: 1, bed });
        bankLife(g, Ln, bed);
        if (PAL.sky) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = PAL.sky; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
      }, BAKE);
    } finally { PAL = was; }
    const w = { key, sp: { cv, ox: -XR.x0, oy: -XR.y0 } };
    C.push(w);
    return w;
  }
  // the band between half widths wIn and wOut on either side of the river, from i0 to i1, as two plain shapes (no edge
  // across the water between them)
  function sides(g, Ln, wOut, wIn, i0, i1) {
    g.beginPath();
    for (const dir of [1, -1]) {
      for (let i = i0; i <= i1; i++) { const p = off(Ln[i], wIn(Ln[i]) * dir); i === i0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); }
      for (let i = i1; i >= i0; i--) { const p = off(Ln[i], wOut(Ln[i]) * dir); g.lineTo(p.x, p.y); }
      g.closePath();
    }
    g.fill();
  }

  function fadeBehind(g, Ln, front, i1, a0, len, n, fill) {
    let keep = 1;                                   // how much shows through the strips longer than this one
    for (let m = n; m >= 1; m--) {                  // the longest first
      const want = a0 * (1 - (m - 0.5) / n), am = 1 - (1 - want) / keep;
      keep *= 1 - am;
      let i0 = i1;
      while (i0 > 0 && front - Ln[i0 - 1].s <= len * m / n) i0--;
      if (i0 >= i1 || am <= 0) continue;
      g.globalAlpha = am; fill(i0, i1);
    }
  }
  // the front on its way: behind it fresh glints (rising) or sand still wet and puddles (falling), the foam or the dark
  // line of wet sand across the water at it
  function frontFx(g, Ln, a, front) {

    const C = envC(), bf = a.bedFrom || 1, bt = a.bedTo || 1, HBf = q => d.hb * bf * (q.wf || 1), HBt = q => d.hb * bt * (q.wf || 1);
    const rising = a.to * bt > a.from * bf, i = Ln.findIndex(q => q.s >= front);
    const top = i < 0 ? Ln.length - 1 : i;
    g.save();

    if (bt < bf - 1e-6) {
      g.fillStyle = fshade(PAL.pathEdge, night() ? 0.62 : 0.66);
      fadeBehind(g, Ln, front, Math.min(top, Ln.length - 1), 0.9, 600, 24,
        (i0, i1) => sides(g, Ln, q => HBf(q) + 6.5, q => HBt(q) + 4.5, i0, i1));
    }
    if (rising) {
      g.fillStyle = C.glint;
      let i1 = Math.min(top + 3, Ln.length - 1);
      while (i1 > 0 && front - Ln[i1].s < -10) i1--;
      fadeBehind(g, Ln, front, i1, 0.42, 220, 16, (i0, i1) => { band(g, Ln, q => HBt(q) * clamp(a.to, 0.05, 1.3), i0, i1); g.fill(); });
    } else {
      g.fillStyle = fshade(PAL.pathEdge, night() ? 0.55 : 0.58);
      fadeBehind(g, Ln, front, Math.min(top, Ln.length - 1), 0.95, 420, 24,
        (i0, i1) => sides(g, Ln, q => HBf(q) * clamp(a.from, 0.05, 1.3) + 1.6, q => HBt(q) * clamp(a.to, 0.05, 1.3), i0, i1));
      const rp = mulberry32(606);
      g.fillStyle = PAL.water2;
      for (let k = Math.max(0, top - 54); k < top; k += 2) {
        const behind = front - Ln[k].s;
        if (behind < 0 || behind > 160 || rp() < 0.5) continue;
        const q = Ln[k], w1 = HBt(q) * clamp(a.to, 0.05, 1.3), o = (rp() < 0.5 ? -1 : 1) * (w1 + rp() * Math.max(0, HBf(q) * a.from - w1)), p = off(q, o);
        g.globalAlpha = 0.7 * (1 - behind / 160); g.beginPath(); g.ellipse(p.x, p.y, 1.6 + rp() * 1.6, 0.8 + rp() * 0.6, 0, 0, Math.PI * 2); g.fill();
      }
    }
    if (i > 0 && i < Ln.length - 1) {
      const q = Ln[i], rf = mulberry32(i);
      g.lineCap = 'round';
      if (rising) {
        const w = HBt(q) * clamp(a.to, 0.05, 1.3) * 1.12 + 1;
        g.strokeStyle = night() ? '#C8D2D6' : '#F4F7F2';
        for (let k = 0; k < 3; k++) {
          g.globalAlpha = [1, 0.7, 0.4][k]; g.lineWidth = [3.2, 2.2, 1.5][k];
          g.beginPath();
          for (let s = -1; s <= 1.001; s += 0.1) {
            const bulge = (1 - s * s) * 5 - k * 4, p = { x: q.px + q.nx * s * w + q.tx * bulge, y: (q.py + q.ny * s * w + q.ty * bulge) / 2 };
            s <= -1 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
          }
          g.stroke();
        }
        g.fillStyle = '#FFFFFF';
        for (let k = 0; k < 28; k++) {
          const s = rf() * 2 - 1, f = 2 + rf() * 6, p = { x: q.px + q.nx * s * w + q.tx * f, y: (q.py + q.ny * s * w + q.ty * f) / 2 };
          g.globalAlpha = 0.5 + rf() * 0.5; g.fillRect(p.x - 0.6, p.y - 0.6, 1.2, 1.2);
        }
      } else {
        const ww = HBf(q) * clamp(a.from, 0.05, 1.3) + 1;
        g.strokeStyle = C.glint;
        for (let k = 0; k < 2; k++) {
          g.globalAlpha = [0.75, 0.4][k]; g.lineWidth = [1.6, 1][k];
          g.beginPath();
          for (let s = -1; s <= 1.001; s += 0.1) {
            const bulge = -(1 - s * s) * 3 - k * 3, p = { x: q.px + q.nx * s * ww + q.tx * bulge, y: (q.py + q.ny * s * ww + q.ty * bulge) / 2 };
            s <= -1 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
          }
          g.stroke();
        }
      }
    }
    g.restore();
  }
  // only the part of the picture the camera sees (v: the view's x0, y0, x1, y1), so a frame draws no more than it shows
  function part(g, w, v) {
    const x0 = Math.max(XR.x0, Math.floor(v[0]) - 1), y0 = Math.max(XR.y0, Math.floor(v[1]) - 1);
    const x1 = Math.min(XR.x1, Math.ceil(v[2]) + 1), y1 = Math.min(XR.y1, Math.ceil(v[3]) + 1);
    if (x1 <= x0 || y1 <= y0) return;
    const k = w.sp.cv.k;
    g.drawImage(w.sp.cv, (x0 - XR.x0) * k, (y0 - XR.y0) * k, (x1 - x0) * k, (y1 - y0) * k, x0, y0, x1 - x0, y1 - y0);
  }
  function drawWater(g, set, inV, v) {
    if (!inV(XR.x0, XR.y0, XR.x1, XR.y1)) return;
    if (!anim) { part(g, water(set), v); return; }
    const Ln = lineOf(), front = anim.drawn, i = Ln.findIndex(q => q.s >= front), top = i < 0 ? Ln.length - 1 : i;
    const wide = q => d.hb * (q.wf || 1) + 12;
    if (top > 0) {
      g.save(); g.beginPath(); g.rect(XR.x0, XR.y0, XR.x1 - XR.x0, XR.y1 - XR.y0); band(g, Ln, wide, 0, top, true); g.clip('evenodd');
      part(g, water(set, anim.from, anim.bedFrom), v);
      g.restore();
      // behind the front, the water as it is now (its banks too, wide enough for all)
      g.save(); band(g, Ln, wide, 0, top); g.clip();
      part(g, water(set, anim.to, anim.bedTo), v);
      g.restore();
    } else part(g, water(set, anim.from, anim.bedFrom), v);
    frontFx(g, Ln, anim, front);
  }
  // the coming morning's water, baked ahead while the night is quiet (the day's spending is known once it is played):
  // a set a frame, from the families' supper on (turn.mtHold), so the change at daybreak bakes nothing
  let ahead = null;
  function prepare() {
    if (!turn || !turn.mtHold || REDUCED) { if (!turn) ahead = null; return; }
    const take = takeNow(), bed = bedOf();
    if (Math.abs(take - (shown == null ? take : shown)) < 0.01 && Math.abs(bed - (shownBed == null ? bed : shownBed)) < 1e-6) return;
    const lv = lvOf(take);
    if (!ahead || ahead.lv !== lv || ahead.bed !== bed) ahead = { lv, bed, done: [] };
    for (const k of ['l', 'd']) {
      if (ahead.done.includes(k) || !SETS[k]) continue;
      ahead.done.push(k);
      const C = SETS[k].rvWater || [];
      if (C.length >= 2) { const cur = C.find(w => w.key === `${st.lv1.toFixed(5)}|${st.bed1.toFixed(5)}|${stateOn() ? 1 : 0}`); if (cur) { C.splice(C.indexOf(cur), 1); C.push(cur); } }   // keep tonight's
      water(SETS[k], lv, bed);
      return;                          // one a frame
    }
  }
  // ------------------------------------------------------------------ the rest of the valley keeps clear of it
  const distTo = p => { const Ln = lineOf(), q = plan(p); let best = 1e9; for (let i = 0; i < Ln.length; i += 2) best = Math.min(best, Math.hypot(q.x - Ln[i].px, q.y - Ln[i].py)); return best; };
  // in the river or on its banks (a margin past its bed)
  const wet = (p, margin = 8) => distTo(p) < d.hb + margin;
  // a tree that would stand in the river, on the hill, by the footpath, by the river's stone or by the moved landmark goes
  function treeGone(t, plot) {
    if (distTo(t) < d.hb + 26) return true;
    if (byStone(t, 26)) return true;
    if (t.x > 600 && t.x < 900 && t.y > -40 && t.y < 200) return true;
    if (footPath().some(p => (t.x - p.x) ** 2 + (t.y - p.y) ** 2 < 30 * 30)) return true;
    return !!plot && (t.x - plot.x) ** 2 + (t.y - plot.y) ** 2 < 78 * 78;
  }
  return {
    d, O, S: CS, DS, H, LIFT, HW, HD, HM, CEN, FOOT,
    SC, top, hAt, onTop, heights, toCube, cubeAt, beyond, beyondEdge, hillRoute, footPath, hallRoad, benches, benchKept,
    bakeStill, still, drawWater, water, sync, tick, wet, treeGone, full, fullAll, low, lvOf, bedOf, usual, usualHere, takeNow, lineOf, frontFx, off, MON, byStone, monAt, monW,
    get ver() { return ver; }, get moving() { return !!anim; }, get level() { return { ...st, shown, shownBed, full: full(), low: low(), bed: st.bed1 }; },
    get wave() { return anim && { front: anim.front, pace: anim.pace, end: lineOf().len + 40, from: WAVE.from }; }, WAVE,
    say: () => ({ ...SAY }),
  };
})();
