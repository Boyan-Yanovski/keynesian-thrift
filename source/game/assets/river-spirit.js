
const RIVER_SPIRIT = (() => {
  const rnd = mulberry32(1936);
  const R = (a, b) => a + rnd() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const night = () => PAL === DUSK;
  const AT = { x: 879, y: 130 };     // his feet, on the river's east arm between the hill and the observatory
  const CUBE = 1.25;                 // valley units a cube
  // ------------------------------------------------------------------ colours: his, then as mist (dark stays darker)
  const KC = { suit: '#3F434C', suit2: '#33363E', lapel: '#4A4F59', vest: '#5A5F69', button: '#2A2C31', shirt: '#F4F1EA',
    tie: '#7A2E3A', kerchief: '#F2EEE6', skin: '#E6C6A4', lip: '#C9967C', hair: '#3A2E25', grey: '#7C746C', eye: '#1E1A16',
    hat: '#474B53', band: '#15171B', boots: '#1E1A18', chain: '#D8B04A', watch: '#E0BE5A', brolly: '#202328', ferrule: '#B8B4AA',
    handle: '#6B4A2E' };
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgbHex = (r, g, b) => '#' + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1);
  const lum = h => { const [r, g, b] = hexRGB(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
  const mix = (a, b, k) => { const A = hexRGB(a), B = hexRGB(b); return rgbHex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); };
  const C = (() => { const o = {}; for (const k in KC) o[k] = mix('#7A8CA3', '#F5FAFF', Math.pow(lum(KC[k]), 0.6)); return o; })();
  Object.assign(C, { eye: '#2E3A4C', hair: '#4E5D72', band: '#46546A', button: '#5C6B80', brolly: '#56657A' });   // the face and the dark details stay legible
  C.chain = mix(C.chain, '#FFF4C8', 0.5); C.watch = mix(C.watch, '#FFF0B0', 0.6);   // the gold keeps a warm glint
  // ------------------------------------------------------------------ his poses
  // Built looking down-left (+y) round the middle of cube 0, as the townsfolk are. Boots 0-2, trousers to 19, jacket
  // 16-41 (open, over the waistcoat), collar and neck 41-42, head 43-54, homburg 55-61. The arms run from the shoulder
  // (x +-6, z 39) through the elbow to the hand ([elbow, hand]): G, the arm on the screen's left (-x), which gestures
  // (towards the town, down to the left; to the hill); B, the other, which holds the rolled umbrella (leaning in
  // front of him, or hanging from the wrist). down lowers the lids; watch: the watch in G's hand; lift: the hat raised;
  // point: G's hand a fist with the index finger out along the forearm (pointing, beckoning).
  // Which way he faces is not part of the pose: he is drawn turned about his axis (turned(), below), the head on its
  // own as well (it and the hat are the cubes marked hd).
  const ST = { G: [[-6, 0, 31], [-6, 1, 24]], B: [[6, 0, 31], [6, 1, 25]], brolly: 'lean' };
  const POSE = {
    stand: ST,
    watch:{ ...ST, G: [[-7, 2, 31], [-3, 6, 34]], watch: true, down: true },
    you: { ...ST, G: [[-8, 3, 38], [-11, 10, 41]], point: true },
    beckon: { ...ST, G: [[-9, 4, 35], [-9, 6, 42]], point: true },
    beckon2: { ...ST, G: [[-9, 4, 35], [-6, 7, 38]], point: true },
    hat: { ...ST, G: [[-8, 2, 46], [-4, 2, 57]], lift: 2 },
    address: { ...ST, G: [[-9, 3, 38], [-12, 7, 44]], B: [[9, 3, 38], [12, 7, 44]], brolly: 'hang' },
  };
  function keynes(name) {
    const P = POSE[name], m = vmodel();
    const G = (x, y, z, a = 0.02) => 1 + ((((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % 7 - 3) * a;
    let HD = false;   // building the head and the hat (they turn on their own)
    const put = (x, y, z, c, j) => { vset(m, x, y, z, c, j == null ? G(x, y, z) : j); const v = m.list[m.occ.get(vkey(x, y, z))]; if (v) v.hd = HD; };
    const box = (x0, x1, y0, y1, z0, z1, c, j) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, c, j); };
    // a limb or the umbrella: cubes along a line, w cubes thick
    const seg = (a, b, w, c, j) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2) + 1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
        const o = (w - 1) / 2;
        for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < w; dy++) put(Math.round(x - o + dx), Math.round(y - o + dy), Math.round(z), c, j);
      }
    };
    // boots, toe caps forward; trousers
    for (const [a, b] of [[-4, -1], [1, 4]]) { box(a, b, -2, 2, 0, 2, C.boots); box(a, b, 3, 3, 0, 1, C.boots, 1.06); box(a, b, -2, 1, 3, 19, C.suit2); }
    for (const x of [-3, 2]) for (let z = 4; z <= 18; z++) put(x, 2, z, C.suit2, 1.05);    // the creases
    // the jacket: body, its skirt over the hips (a vent behind), the shoulders
    box(-4, 4, -2, 2, 20, 40, C.suit);
    box(-5, 5, -3, 2, 16, 21, C.suit);
    for (let z = 16; z <= 19; z++) vset(m, 0, -3, z, null);
    box(-5, 5, -2, 2, 38, 41, C.suit);
    // its open front: the jacket's edges, the waistcoat and its buttons, the lapels, the shirt, tie and pocket square
    for (let z = 22; z <= 40; z++) for (let x = -4; x <= 4; x++) {
      const ax = Math.abs(x), v = z <= 33 ? 2 : z <= 36 ? 1 : 0;
      let c = ax > 2 ? C.suit : C.vest;
      if (z >= 34 && ax >= 2) c = C.lapel;
      if (z >= 34 && ax <= 1) c = x === 0 && z <= 39 ? C.tie : C.shirt;
      if (z <= 33 && ax <= v) c = C.vest;
      put(x, 3, z, c, ax > 2 ? 0.95 : 1.02);
    }
    for (const z of [24, 27, 30, 33]) put(0, 3, z, C.button, 1);
    for (const [x, z] of [[-2, 30], [-1, 29], [0, 29], [1, 29], [2, 30]]) put(x, 4, z, C.chain, 1.1);
    put(-3, 4, 37, C.kerchief, 1.08); put(-4, 4, 37, C.kerchief, 1.02);
    for (const x of [-2, -1, 1, 2]) put(x, 3, 41, C.shirt, 1.05);                          // the collar's points
    box(-1, 1, -1, 1, 41, 42, C.skin, 0.96);                                                 // the neck
    // the head (rounded)
    HD = true;
    for (let z = 43; z <= 54; z++) for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) {
      if (Math.abs(x) === 3 && Math.abs(y) === 3) continue;
      if (z <= 44 && (Math.abs(x) === 3 || y === -3)) continue;                               // the jaw narrower
      put(x, y, z, C.skin, y === 3 ? 1.03 : 0.97);
    }
    for (const s of [-1, 1]) for (let z = 48; z <= 50; z++) put(4 * s, 0, z, C.skin, 0.94);  // the ears
    const f = (x, z, c, j = 1, y = 3) => put(x, y, z, c, j);
    for (const x of [-3, -2, -1]) f(x, 52, C.hair, 1); for (const x of [1, 2, 3]) f(x, 52, C.hair, 1);   // brows
    f(-2, 50, C.eye, 1); f(2, 50, C.eye, 1);                                                  // eyes
    if (P.down) { f(-2, 51, C.skin, 0.9); f(2, 51, C.skin, 0.9); }                            // looking down: lids
    f(0, 48, C.skin, 1.06, 4); f(0, 49, C.skin, 1.04, 4);                                     // the nose
    for (let x = -2; x <= 2; x++) { f(x, 47, C.hair, 1.02, 4); f(x, 46, C.hair, 0.96, 4); }  // the moustache
    for (const x of [-1, 0, 1]) f(x, 45, C.lip, 1);
    for (let z = 47; z <= 54; z++) for (let x = -2; x <= 2; x++) put(x, -3, z, C.hair, 0.96); // hair behind, the temples grey
    for (const s of [-1, 1]) for (let y = -3; y <= 0; y++) for (let z = 49; z <= 53; z++) put(3 * s, y, z, z <= 50 ? C.grey : C.hair, 0.97);
    // the homburg: brim curled up at the sides, a band, the crown with its dent along the top and pinched in front
    const h = 55 + (P.lift || 0), hy = P.lift ? 1 : 0;
    for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
      if (Math.abs(x) + Math.abs(y) > 8) continue;
      put(x, y + hy, Math.abs(x) === 5 ? h + 1 : h, C.hat, Math.abs(x) >= 4 ? 0.92 : 1);
    }
    for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) {
      if (Math.abs(x) === 3 && Math.abs(y) === 3) continue;
      put(x, y + hy, h + 1, C.band, 1);
      for (let z = h + 2; z <= h + 6; z++) {
        if (z === h + 6 && (x === 0 || Math.abs(x) === 3 || Math.abs(y) === 3)) continue;   // the dent, and the crown's edge
        if (z >= h + 5 && y === 3 && Math.abs(x) === 1) continue;                            // pinched in front
        put(x, y + hy, z, C.hat, z === h + 6 ? 1.07 : 1);
      }
    }
    // the arms: sleeve to the elbow and on, a white cuff, the hand
    HD = false;
    for (const [s, A] of [[1, P.B], [-1, P.G]]) {
      const sh = [6 * s, 0, 39], [el, ha] = A;
      seg(sh, el, 2, C.suit, 0.97);
      const cuff = [ha[0] + (el[0] - ha[0]) * 0.18, ha[1] + (el[1] - ha[1]) * 0.18, ha[2] + (el[2] - ha[2]) * 0.18];
      seg(el, cuff, 2, C.suit, 0.97);
      seg(cuff, [ha[0] + (el[0] - ha[0]) * 0.1, ha[1] + (el[1] - ha[1]) * 0.1, ha[2] + (el[2] - ha[2]) * 0.1], 2, C.shirt, 1.05);
      box(ha[0] - 1, ha[0], ha[1] - 1, ha[1], ha[2] - 1, ha[2], C.skin, 1.04);
      if (s < 0 && P.point) {
        const d = [ha[0] - el[0], ha[1] - el[1], ha[2] - el[2]], n = Math.hypot(...d), c = ha.map(v => v - 0.5);
        seg(c.map((v, i) => v + d[i] / n * 1.6), c.map((v, i) => v + d[i] / n * 4.6), 1, C.skin, 1.08);
      }
    }
    if (P.watch) { box(-3, -2, 7, 7, 34, 35, C.watch, 1.12); put(-2, 5, 32, C.chain, 1.1); put(-1, 4, 31, C.chain, 1.1); }
    // the rolled umbrella
    const lh = P.B[1];
    if (P.brolly === 'lean') {
      seg([lh[0], lh[1] + 1, lh[2] - 2], [lh[0] + 1, lh[1] + 6, 2], 1, C.brolly, 1);
      seg([lh[0], lh[1] + 2, lh[2] - 5], [lh[0] + 1, lh[1] + 5, 7], 2, C.brolly, 0.94);         // the furled cloth
      put(lh[0] + 1, lh[1] + 6, 1, C.ferrule, 1.1); put(lh[0] + 1, lh[1] + 6, 0, C.ferrule, 1.1);
      for (const [dy, dz] of [[1, 1], [1, 2], [2, 3], [3, 3], [4, 2]]) put(lh[0], lh[1] + dy - 1, lh[2] + dz, C.handle, 1.05);
    } else {
      const len = Math.min(26, lh[2] - 2);
      for (let z = lh[2] - 2; z >= lh[2] - len; z--) put(lh[0], lh[1] + 1, z, C.brolly, 1);
      for (let z = lh[2] - 8; z >= lh[2] - len + 6; z--) put(lh[0] - 1, lh[1] + 1, z, C.brolly, 0.94);
      put(lh[0], lh[1] + 1, lh[2] - len - 1, C.ferrule, 1.1);
      for (const [dy, dz] of [[0, 0], [1, 1], [2, 0], [2, -1]]) put(lh[0], lh[1] + dy, lh[2] + dz, C.handle, 1.05);
    }
    return m;
  }

  const models = new Map();
  const model = pose => { let m = models.get(pose); if (!m) { m = keynes(pose); models.set(pose, m); } return m; };
  const LX = -0.243, LY = 0.97;          // the sun's way in his ground plane: a +y side lit 0.9, a +x side 0.64, as paintVox
  const DZ = 2 * EXV.y / VZ;              // how much nearer us a cube is per cube higher (the view's slant)
  function* turned(m, ab, ah) {
    const rot = [ab, ab + ah].map(d => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)]);
    const s = CUBE, XS = EXV.x * s, YS = EXV.y * s, ZS = s * VZ;
    const cover = (v, dx, dy, dz) => {
      const i = m.occ.get(vkey(v.x + dx, v.y + dy, v.z + dz)), w = i === undefined ? null : m.list[i];
      return !!w && (!!w.hd === !!v.hd || ah === 0);
    };
    const cubes = [];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const pt = (out, X, Y, Z) => {
      const sx = (X - Y) * XS, sy = (X + Y) * YS - Z * ZS;
      out.push(sx, sy);
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
    };
    for (let n = 0; n < m.list.length; n++) {
      const v = m.list[n];
      if (n % 250 === 249) yield;
      if (!v) continue;
      const [co, si] = rot[v.hd ? 1 : 0];
      const cx = v.x * co - v.y * si + 0.5, cy = v.x * si + v.y * co + 0.5, z0 = v.z, z1 = v.z + 1;
      const faces = [];
      for (const [nx, ny, dx, dy] of [[co, si, 1, 0], [-co, -si, -1, 0], [-si, co, 0, 1], [si, -co, 0, -1]]) {
        if (nx + ny <= 1e-3 || cover(v, dx, dy, 0)) continue;
        const fx = cx + nx / 2, fy = cy + ny / 2, tx = -ny / 2, ty = nx / 2, p = [];
        pt(p, fx + tx, fy + ty, z1); pt(p, fx - tx, fy - ty, z1); pt(p, fx - tx, fy - ty, z0); pt(p, fx + tx, fy + ty, z0);
        faces.push(p, fshade(v.c, clamp(0.692 + 0.214 * (nx * LX + ny * LY), 0.55, 0.92) * v.j));
      }
      if (!cover(v, 0, 0, 1)) {
        const ux = co / 2, uy = si / 2, wx = -si / 2, wy = co / 2, p = [];
        pt(p, cx - ux - wx, cy - uy - wy, z1); pt(p, cx + ux - wx, cy + uy - wy, z1); pt(p, cx + ux + wx, cy + uy + wy, z1); pt(p, cx - ux + wx, cy - uy + wy, z1);
        faces.push(p, fshade(v.c, 1.14 * v.j));
      }
      if (faces.length) cubes.push({ d: cx + cy + DZ * (v.z + 0.5), faces });
    }
    cubes.sort((a, b) => a.d - b.d);
    return { cubes, x0, x1, y0, y1 };
  }
  function* paintTurned(g, t) {
    g.lineJoin = 'round';
    let cur = '', n = 0;
    for (const q of t.cubes) for (let i = 0; i < q.faces.length; i += 2) {
      if (++n % 300 === 0) { yield; g.fillStyle = g.strokeStyle = cur; }
      const p = q.faces[i], col = q.faces[i + 1];
      if (col !== cur) g.fillStyle = g.strokeStyle = cur = col;
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.lineTo(p[6], p[7]); g.closePath(); g.fill(); g.stroke();
    }
  }
  // ------------------------------------------------------------------ sprites, baked at the sharpness drawn
  // each pose at each angle: the figure (its feet dissolving into the water), its outline (a ring just outside the
  // figure) and the outline's glow (the ring blurred). Baking one takes some 14 ms (at K 4), too long for one frame, so
  // those his animations show are baked ahead, a slice of about BAKE ms a frame, from when he shows (and again when
  // the camera's zoom asks for another sharpness), the coming gesture's first. Until one is ready, the nearest ready one
  // of the same pose stands in; only if there is none is it baked at once (as when he first shows). Angles his
  // animations do not plan (a pose fading out while another animation is asked for in mid-turn) are never baked
  // ahead: the nearest ready one stands in for them.
  const sprites = new Map(), jobs = new Map(), queue = [], BAKE = 2;
  let warmK = 0, swept = 0;
  const kOf = c => { const tf = c.getTransform(); return clamp(Math.pow(2, Math.ceil(Math.log2(Math.max(1, Math.hypot(tf.a, tf.b))) - 0.1)), 1, 8); };
  const keyOf = (pose, ab, ah, K) => pose + '|' + ab + '|' + ah + '|' + K;
  const run = g => { let r; while (!(r = g.next()).done); return r.value; };
  function* bake(pose, ab, ah, K) {
    const t = yield* turned(model(pose), ab, ah), { x0, x1, y0, y1 } = t;
    const pad = 3, Cs = 1.25, W = Math.ceil((x1 - x0 + 2 * pad) * K), H = Math.ceil((y1 - y0 + 2 * pad) * K);
    const mk = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return cv; };
    const fig = mk(), g = fig.getContext('2d');
    g.setTransform(K, 0, 0, K, (pad - x0) * K, (pad - y0) * K); g.lineWidth = 0.7 * Cs / K;
    yield* paintTurned(g, t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    yield;
    const fade = cv => {   // the feet dissolve into the water: from 86% of the figure's height down
      const q = cv.getContext('2d'), w = cv.width, h = cv.height, f = h / H; q.globalCompositeOperation = 'destination-in';
      const top = pad * K * f, foot = h - pad * K * f, gr = q.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#000'); gr.addColorStop((top + (foot - top) * 0.86) / h, '#000'); gr.addColorStop(Math.min(1, (foot + K * f) / h), 'rgba(0,0,0,0)');
      q.fillStyle = gr; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over';
    };
    const ring = mk(), r = ring.getContext('2d'), rr = Math.max(1, Math.round(K * 0.75));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; r.drawImage(fig, Math.round(Math.cos(a) * rr), Math.round(Math.sin(a) * rr)); if (i === 7) yield; }
    r.globalCompositeOperation = 'source-in'; r.fillStyle = '#EEF7FF'; r.fillRect(0, 0, W, H);
    r.globalCompositeOperation = 'destination-out'; r.drawImage(fig, 0, 0); r.globalCompositeOperation = 'source-over';
    yield;
    // the glow at half the sharpness (it is a blur; a quarter of the work and the memory)
    const glow = document.createElement('canvas'); glow.width = Math.ceil(W / 2); glow.height = Math.ceil(H / 2);
    const q = glow.getContext('2d');
    q.filter = `blur(${Math.max(1, K * 1.1)}px)`; q.drawImage(ring, 0, 0, glow.width, glow.height); q.drawImage(ring, 0, 0, glow.width, glow.height); q.filter = 'none';
    yield;
    fade(fig); yield; fade(ring); fade(glow);
    // ox, oy: where his feet are in the sprite (the foot of cube 0's middle)
    const sp = { fig, ring, glow, ox: pad - x0, oy: pad - y0, w: W / K, h: H / K, K, pose, ab, ah, used: V.t };
    const k = keyOf(pose, ab, ah, K);
    if (sprites.has(k)) { drop(sp); return sprites.get(k); }
    sprites.set(k, sp);
    if (sprites.size > 80) {   // the one shown longest ago goes (34 pictures at each sharpness: two sharpnesses fit while the zoom changes)
      let ok = null, ou = 1e18;
      for (const [kk, s2] of sprites) if (s2.used < ou) { ou = s2.used; ok = kk; }
      drop(sprites.get(ok)); sprites.delete(ok);
    }
    return sp;
  }
  function drop(sp) {
    for (const cv of [sp.fig, sp.ring, sp.glow]) { const b = bufs.get(cv); if (b) { b.cv.width = b.cv.height = 0; bufs.delete(cv); } cv.width = cv.height = 0; }
  }
  function want(pose, ab, ah, K, first) {
    const k = keyOf(pose, ab, ah, K);
    if (sprites.has(k)) return;
    if (!jobs.has(k)) jobs.set(k, bake(pose, ab, ah, K));
    const i = queue.indexOf(k);
    if (first) { if (i !== 0) { if (i > 0) queue.splice(i, 1); queue.unshift(k); } }
    else if (i < 0) queue.push(k);
  }
  function work() {   // one slice of baking
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < BAKE) {
      const k = queue[0], j = jobs.get(k);
      if (!j || sprites.has(k) || j.next().done) { queue.shift(); jobs.delete(k); }
    }
  }
  function sweep() {   // now and then: the swaying copies of sprites not shown for 30 s go, and other sharpnesses' after 8 s
    if (V.t - swept < 1000) return;
    swept = V.t;
    for (const [k, sp] of sprites) {
      const idle = V.t - sp.used;
      if (sp.K !== warmK && idle > 8000) { drop(sp); sprites.delete(k); }
      else if (idle > 30000) for (const cv of [sp.fig, sp.ring]) { const b = bufs.get(cv); if (b) { b.cv.width = b.cv.height = 0; bufs.delete(cv); } }
    }
  }
  function sprite(c, pose, ab = 0, ah = 0) {
    const K = kOf(c);
    let sp = sprites.get(keyOf(pose, ab, ah, K));
    if (!sp && !hold) {
      if (PLANNED.has(pose + '|' + ab + '|' + ah)) want(pose, ab, ah, K, true);
      let bd = 1e9;
      for (const s2 of sprites.values()) if (s2.pose === pose) { const d = Math.abs(s2.ab - ab) + Math.abs(s2.ah - ah) + (s2.K === K ? 0 : 0.5); if (d < bd) { bd = d; sp = s2; } }
    }
    if (!sp) sp = run(bake(pose, ab, ah, K));
    sp.used = V.t;
    return sp;
  }

  const FADE = 380, TURN = 0.1, HEADT = 0.15, STEP = 5;
  const ANIM = {
    linger: () => [['stand', R(4200, 6400), 0]],
    watch: () => [['stand', 500, -15], ['watch', 3800, -15], ['stand', 600, -15], ['stand', 400, 0]],
    shake: () => [['stand', 520, 0, 30], ['stand', 520, 0, -30], ['stand', 520, 0, 30], ['stand', 520, 0, -30], ['stand', 900, 0, 0]],
    you: () => [['stand', 450, -30], ['you', 2600, -30], ['beckon', 650, -30], ['beckon2', 650, -30], ['beckon', 650, -30], ['beckon2', 650, -30], ['stand', 600, -30], ['stand', 450, 0]],
    hat: () => [['stand', 500, -45], ['hat', 2300, -45], ['stand', 600, -45], ['stand', 500, 0]],
    address: () => [['stand', 450, 30], ['address', 5200, 30], ['stand', 700, 30], ['stand', 450, 0]],
  };
  // what each animation shows, [pose, facing, head], the steps of its turns included, in the order shown (to bake ahead)
  const USES = {};
  for (const name in ANIM) {
    const out = [], seen = new Set(), add = (p, b, h) => { const k = p + '|' + b + '|' + h; if (!seen.has(k)) { seen.add(k); out.push([p, b, h]); } };
    let pb = 0, ph = 0;
    for (const st of ANIM[name]()) {
      const b = st[2] || 0, h = st[3] || 0;
      for (let a = pb; Math.abs(b - a) > 1e-6; a += Math.sign(b - a) * Math.min(STEP, Math.abs(b - a))) add(st[0], a, ph);
      for (let a = ph; Math.abs(h - a) > 1e-6; a += Math.sign(h - a) * Math.min(STEP, Math.abs(h - a))) add(st[0], b, a);
      add(st[0], b, h); pb = b; ph = h;
    }
    USES[name] = out;
  }
  const PLANNED = new Set(Object.values(USES).flat().map(u => u.join('|')));   // only these are baked ahead
  // what he does next, by why he is there
  const WEIGHTS = {
    river: { linger: 2, shake: 2, watch: 1, hat: 1 },
    you: { linger: 2, you: 3, watch: 2, shake: 1, hat: 1 },
    approval: { linger: 2, watch: 2, shake: 2, hat: 1, address: 1 },
    meeting: { address: 4, linger: 1, hat: 1 },
  };
  // ab, ah: which way he faces and his head turns now; fb, fh: where this step's turn began
  const A = { name: null, steps: [], i: 0, t: 0, forced: null, prev: null, pf: 1, ab: 0, ah: 0, fb: 0, fh: 0 };
  const ease = k => k * k * (3 - 2 * k);
  function enter() { A.fb = A.ab; A.fh = A.ah; }    // a step begins: its turn starts from where he faces now
  const turnMs = s => Math.max(Math.abs((s[2] || 0) - A.fb) / TURN, Math.abs((s[3] || 0) - A.fh) / HEADT);
  const span = () => Math.max(A.steps[A.i][1], turnMs(A.steps[A.i]));   // a step lasts at least as long as its turn
  function turning(dt) {
    const s = A.steps[A.i];
    if (!s) return;
    const tb = s[2] || 0, th = s[3] || 0;
    const db = Math.max(1, Math.abs(tb - A.fb) / TURN), dh = Math.max(1, Math.abs(th - A.fh) / HEADT);
    A.ab = A.fb + (tb - A.fb) * ease(Math.min(1, A.t / db));
    A.ah = A.fh + (th - A.fh) * ease(Math.min(1, A.t / dh));
  }
  function next(why) {
    const w = { ...(WEIGHTS[why] || WEIGHTS.river) };
    if (A.name && A.name !== 'linger') delete w[A.name];
    if (A.name !== 'linger' && A.name) w.linger = (w.linger || 0) + 2;                       // a pause between gestures
    let sum = 0; for (const k in w) sum += w[k];
    let r = rnd() * sum, pick = 'linger';
    for (const k in w) { r -= w[k]; if (r <= 0) { pick = k; break; } }
    start(pick);
  }
  function start(name) {
    const was = A.steps[A.i] ? A.steps[A.i][0] : 'stand';
    A.name = name; A.steps = ANIM[name](); A.i = 0; A.t = 0; enter();
    if (warmK) for (const u of USES[name].slice().reverse()) want(u[0], u[1], u[2], warmK, true);   // its sprites first
    if (A.steps[0][0] !== was) { A.prev = was; A.pf = 0; }
  }
  // ------------------------------------------------------------------ how much he shows
  const V = { seen: 0, need: 0, why: null, t: 0, puffs: [], puffDue: 0 };
  let active = false, hold = null;   // hold: one pose kept still, at an angle (galleries only)
  const target = need => need > 0 ? 0.1 + 0.9 * need : 0;
  function tick(dt) {
    if (!dt) return;
    const n = spiritNeed();
    V.why = n.why; V.t += dt;
    const goal = target(n.all);
    if (REDUCED) { V.need = n.all; V.seen = goal; V.puffs.length = 0; }
    else {
      const k = 1 - Math.exp(-dt / 900);                                                     // about 2.5 s to settle
      V.need += (n.all - V.need) * k;
      V.seen += (goal - V.seen) * k;
      if (goal === 0 && V.seen < 0.01) V.seen = 0;
    }
    if (V.seen > 0 && !active) { active = true; A.name = null; A.steps = []; A.ab = A.ah = 0; }
    if (V.seen === 0) { active = false; A.name = null; A.steps = []; A.ab = A.ah = 0; }
    if (active) {
      if (hold) { A.steps = [[hold.pose, 1e9, hold.ab, hold.ah]]; A.i = 0; A.pf = 1; A.prev = null; A.ab = hold.ab; A.ah = hold.ah; }
      else if (REDUCED) {   // still: the animation's gesture (or standing), facing as it does
        A.name = A.forced || 'linger';
        const st = A.forced ? ANIM[A.forced]().find(s => s[0] !== 'stand') || ANIM[A.forced]()[0] : ['stand', 0, 0, 0];
        A.steps = [[st[0], 1e9, st[2] || 0, st[3] || 0]]; A.i = 0; A.pf = 1; A.prev = null; A.ab = st[2] || 0; A.ah = st[3] || 0;
      }
      else {
        if (A.forced && A.name !== A.forced) start(A.forced);
        if (!A.name) start('linger');
        A.t += dt; A.pf = Math.min(1, A.pf + dt / FADE);
        while (A.t > span()) {
          A.ab = A.steps[A.i][2] || 0; A.ah = A.steps[A.i][3] || 0;          // a step ends where it turns to
          A.t -= span();
          const was = A.steps[A.i][0];
          if (A.i + 1 < A.steps.length) { A.i++; enter(); if (A.steps[A.i][0] !== was) { A.prev = was; A.pf = 0; } }
          else if (A.forced) { A.i = 0; enter(); if (A.steps[0][0] !== was) { A.prev = was; A.pf = 0; } }
          else next(V.why);
        }
        turning(dt);
      }
      // soft puffs drift up off the water round his feet, more the clearer he is
      if (!REDUCED) {
        V.puffDue += dt * (1.5 + 5 * V.seen) / 1000;
        for (; V.puffDue >= 1; V.puffDue--) V.puffs.push({ x: AT.x + R(-16, 16), y: AT.y + R(-6, 10), t: 0, dur: R(2400, 4200), r: R(3, 6), dy: R(0.003, 0.008) });
      }
    }
    for (const p of V.puffs) { p.t += dt; p.y -= p.dy * dt; }
    V.puffs = V.puffs.filter(p => p.t < p.dur);
  }
  // soft round spots (the light on the water, the puffs), each colour painted once and then only stretched
  const spots = new Map();
  function spot(col, edge) {
    const k = col + edge;
    let cv = spots.get(k);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, col); gr.addColorStop(1, edge); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      spots.set(k, cv);
    }
    return cv;
  }
  function halo(c, x, y, rx, ry, col, a) {
    if (a <= 0.003) return;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a);
    c.drawImage(spot(col, 'rgba(0,0,0,0)'), x - rx, y - ry, 2 * rx, 2 * ry); c.restore();
  }
  // a sprite drawn in thin strips, each swaying a little, so the figure wavers like mist; the strips go to a buffer at
  // full strength first (whole device rows, so no seams show between them), then the buffer is drawn faded. Each
  // sprite's swaying copy is made anew at most every 90 ms (the sway is slow), one a frame, and reused in between.
  const bufs = new WeakMap();
  let remadeAt = -1;
  function strips(c, cv, sp, x, y, a, sway) {
    if (a <= 0.003) return;
    c.save(); c.globalAlpha = a;
    if (!sway) { c.drawImage(cv, x - sp.ox, y - sp.oy, sp.w, sp.h); c.restore(); return; }
    const M = Math.ceil(sp.K * 1.2), W = cv.width + 2 * M, H = cv.height;
    let b = bufs.get(cv);
    if (!b) { b = { cv: document.createElement('canvas'), t: -1e9 }; b.cv.width = W; b.cv.height = H; bufs.set(cv, b); }
    if (b.t === -1e9 || (Math.abs(V.t - b.t) >= 90 && remadeAt !== V.t)) {
      b.t = V.t; remadeAt = V.t;
      const g = b.cv.getContext('2d'); g.clearRect(0, 0, W, H);
      const step = Math.max(2, Math.round(2.4 * sp.K));
      for (let py = 0; py < H; py += step) {
        const yy = py / sp.K, hh = Math.min(step, H - py);
        const o = (Math.sin(yy * 0.19 + V.t / 560) * 0.55 + Math.sin(yy * 0.06 - V.t / 950) * 0.45) * sp.K;
        g.drawImage(cv, 0, py, cv.width, hh, M + o, py, cv.width, hh);
      }
    }
    c.drawImage(b.cv, 0, 0, W, H, x - sp.ox - M / sp.K, y - sp.oy, W / sp.K, H / sp.K);
    c.restore();
  }
  let box = { x0: AT.x - 30, y0: AT.y - 96, x1: AT.x + 30, y1: AT.y + 12 }, drawn = [];   // drawn: the last frame's layers (checks)
  function paint(c) {
    const n = night(), sv = V.seen;
    for (const p of V.puffs) {
      const k = p.t / p.dur, rx = p.r * (1.6 + k * 1.4), ry = p.r * (0.8 + k * 0.7);
      c.save(); c.globalAlpha = Math.sin(k * Math.PI) * (n ? 0.38 : 0.45) * (0.4 + 0.6 * sv);
      c.drawImage(spot(n ? 'rgba(200,220,236,1)' : 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'), p.x - rx, p.y - ry, 2 * rx, 2 * ry); c.restore();
    }
    if (sv <= 0.004) return;
    const fillA = Math.pow(clamp((sv - 0.16) / 0.84, 0, 1), 1.25) * 0.86;                    // the mist inside
    const ringA = clamp(sv * 2, 0, 1) * (n ? 0.95 : 0.8);                                    // the outline
    const glowA = (0.18 + 0.55 * sv) * (n ? 1.35 : 0.85);                                      // its glow
    const bob = REDUCED ? 0 : Math.sin(V.t / 1400) * 0.7;
    const x = AT.x, y = AT.y - bob;
    // the light on the water round his feet, and at night a little on what is near
    halo(c, x, AT.y + 2, 26, 8, n ? 'rgba(170,215,255,1)' : 'rgba(235,248,255,1)', (0.12 + 0.4 * sv) * (n ? 1.2 : 0.7));
    if (n) halo(c, x, AT.y - 40, 70, 60, 'rgba(120,170,230,1)', 0.1 * sv);
    // what to draw: the pose at the angles nearest (on the STEP-degree steps); while he changes pose, the two poses
    // cross-fading; while he turns, the two steps either side blended (the body's turn first, then the head's)
    if (!REDUCED && !hold) {   // bake ahead what his animations show, at this sharpness
      const K = kOf(c);
      if (K !== warmK) { warmK = K; for (const name in USES) for (const u of USES[name]) want(u[0], u[1], u[2], K); }
    }
    const cur = A.steps[A.i] ? A.steps[A.i][0] : 'stand';
    const near = a => Math.round(a / STEP) * STEP, ab = near(A.ab), ah = near(A.ah);
    let layers;
    if (A.pf < 1 && A.prev) layers = [[A.prev, ab, ah, 1 - A.pf], [cur, ab, ah, A.pf]];
    else if (Math.abs(A.ab - ab) > 0.05 || Math.abs(A.ah - ah) > 0.05) {
      const body = Math.abs(A.ab - ab) > 0.05, a = body ? A.ab : A.ah, lo = Math.floor(a / STEP) * STEP, f = (a - lo) / STEP;
      layers = body ? [[cur, lo, ah, 1 - f], [cur, lo + STEP, ah, f]] : [[cur, ab, lo, 1 - f], [cur, ab, lo + STEP, f]];
    } else layers = [[cur, ab, ah, 1]];
    layers = layers.filter(l => l[3] > 0.02);
    // two layers: the one beneath a little stronger, so that together they are as solid as one (a over b: a + b - ab)
    const over = (a, k, last) => last ? a * k : a * k / Math.max(1e-3, 1 - a * (1 - k));
    // only the angles a turn starts and ends at sway (the steps between pass in a moment; a swaying copy each would cost)
    const st = A.steps[A.i], tb = st ? st[2] || 0 : 0, th = st ? st[3] || 0 : 0;
    const sways = (b, h) => !REDUCED && (b === tb || b === near(A.fb)) && (h === th || h === near(A.fh));
    drawn = [];
    layers.forEach(([pose, b, h, w], i) => {
      const sp = sprite(c, pose, b + 0, h + 0), last = i === layers.length - 1 || layers.length === 1;
      drawn.push([pose, b + 0, h + 0, w, sp.ab, sp.ah]);   // what was wanted, and the angles of the picture drawn
      if (pose === cur) box = { x0: x - sp.ox, y0: y - sp.oy, x1: x - sp.ox + sp.w, y1: AT.y + 10 };
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, glowA * w);
      c.drawImage(sp.glow, x - sp.ox, y - sp.oy, sp.w, sp.h); c.restore();
      strips(c, sp.fig, sp, x, y, layers.length > 1 ? over(fillA, w, last) : fillA, sways(b, h));
      strips(c, sp.ring, sp, x, y, layers.length > 1 ? over(ringA, w, last) : ringA, sways(b, h));
    });
    work(); sweep();
  }
  // into the frame's list of what stands up: after slot 4's crag (its storm cloud shows through him, he being mist)
  function items(list, inV) {
    if (V.seen <= 0.004 && !V.puffs.length) return;
    if (!inV(box.x0 - 10, box.y0 - 10, box.x1 + 10, box.y1 + 10)) return;
    const h4 = LAY.homes[4];
    list.push({ y: Math.max(AT.y + 30, h4 && h4.mt ? h4.mt.y + 2 : 0), paint });
  }
  function focus() {
    if (V.seen < 0.45 || !A.name) return null;
    const strong = A.name === 'address' || (A.name === 'you' && V.need > 0.6);
    return strong ? { x: AT.x, y: AT.y - 40, all: true } : null;
  }
  return {
    tick, items, focus,
    anims: Object.keys(ANIM),
    play(name) { A.forced = name && ANIM[name] ? name : null; if (A.forced && active && !REDUCED) start(A.forced); },
    hold(pose, ab = 0, ah = 0) { hold = pose && POSE[pose] ? { pose, ab, ah } : null; },
    poses: Object.keys(POSE), STEP, TURN,
    get drawn() { return drawn.map(l => l.slice()); },
    get on() { return active; }, get busy() { return active || V.puffs.length > 0; },
    get state() { return { active, seen: V.seen, need: V.need, why: V.why, anim: active ? A.name : null, pose: A.steps[A.i] ? A.steps[A.i][0] : null, facing: Math.round(A.ab), head: Math.round(A.ah), box: { ...box } }; },
    reset() { active = false; V.seen = 0; V.need = 0; V.puffs = []; A.name = null; A.steps = []; A.forced = null; A.ab = A.ah = 0; },
  };
})();
