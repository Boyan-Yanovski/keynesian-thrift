
const STALL_LOOK = (() => {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const SPEC = { s: 0.9, W: 44, D: 28, Z1: 58, Z0: 52, AY: 30 };

  // Day woodcut material palette (harmonized with assets/houses-fortune.js; cooled/darkened at night)
  const MAT_DAY = {
    rotWood: '#5E4D39', rotWood2: '#4B3D2D', mud: '#6E604B', damp: '#5F614E',
    rawPlank: '#C7A97A', rawPlank2: '#A88B5E', sack: '#B8AA8E', sackDark: '#8F8268',
    oldCanvas: '#D2C7AF', rust: '#8C4E32', rustHi: '#A86240', tin: '#7C8286',
    weed: '#5A783C', weedHi: '#74924B', deadStem: '#6D583F',
    oak: '#87603B', oakHi: '#A4784C', oakDark: '#5B3F25', benchTop: '#BA8F5A',
    wicker: '#AF8347', wicker2: '#8F6834', stave: '#88613B', stave2: '#6E4D2D',
    honeyStone: '#D8C093', honeyStone2: '#C2AA7D', tudorBrick: '#9D5B45', tudorBrick2: '#874B38',
    ashlar: '#E3DDD1', ashlar2: '#CCC4B4', marble: '#F3EFE7', marble2: '#DDD7CA',
    venetian: '#EDD8C2', terracotta: '#B86642', terracotta2: '#964F31',
    verdigris: '#578E7A', verdigris2: '#457563', indigo: '#2D527A', indigo2: '#406B98',
    velvetRed: '#8E2F28', royalPurple: '#5D4585', creamHi: '#F5ECDB', linen: '#EFE6D2',
    iron: '#484D52', ironDark: '#303438', steel: '#959DA6', steelHi: '#B6BEC7',
    copper: '#BD6B3D', copperHi: '#D68453', bronze: '#9E7438', brass: '#C7983A',
    gilt: '#DDA938', giltHi: '#F3CD63', silver: '#CFD5DC',
    // Trade goods
    loaf: '#D29B52', loafHi: '#E6B973', crust: '#9E6832', flour: '#EFE5CE',
    cheese: '#F2DA8B', cheeseRind: '#D4A13E', appleRed: '#BE422D', appleGreen: '#8CA844',
    cabbage: '#82A84E', cabbageHi: '#A4C66C', pumpkin: '#D8832B', pumpkin2: '#B8691E',
    garlic: '#F0EAD8', sausage: '#963F2E', berry: '#8E2942', honey: '#E2A42E',
    paper: '#F1E8D0', paperOld: '#CFC2A3', sea: '#4676A6', land: '#6D9B4C',
    glass: '#BFD6D2', emeraldGlass: '#459668', amberGlass: '#D69430', sapphireGlass: '#3B72B0',
    candle: '#F3EAD0', flame: '#F7BC4C', lily: '#F8F4EA', petalGold: '#ECC04B', petalRose: '#D98296',
  };
  const SPINES = ['#8E3B2E', '#355A84', '#4B6E3B', '#7D5A2F', '#5E477A', '#A4782C'];
  const PAINTS = ['#C8422E', '#E4B038', '#356CB0', '#498C52', '#F4EFE2'];

  function tone(hex, night) {
    if (!night) return hex;
    const n = parseInt(hex.slice(1), 16);
    const f = (v, k) => Math.min(255, Math.round(v * k));
    return '#' + ((1 << 24) + (f((n >> 16) & 255, 0.56) << 16) + (f((n >> 8) & 255, 0.58) << 8) + f(n & 255, 0.67)).toString(16).slice(1);
  }
  function getM(night) {
    const out = {};
    for (const k in MAT_DAY) out[k] = tone(MAT_DAY[k], night);
    out.spines = SPINES.map(c => tone(c, night));
    out.paints = PAINTS.map(c => tone(c, night));
    return out;
  }

  // Box helper: fill small boxes solid so vdone() culls hidden faces cleanly (including under chips
  // or atop shelves/counters); for large boxes (like the 44x8x12 counter), emit only the 3 camera-facing
  // sides (+x, +y, +z) so hidden back/left/bottom walls are never drawn.
  function shellBox(m, x0, y0, z0, w, d, h, colFn) {
    const fn = typeof colFn === 'function', solid = w * d * h <= 250;
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < d; dy++) for (let dz = 0; dz < h; dz++) {
      if (!solid && dx < w - 1 && dy < d - 1 && dz < h - 1) continue;
      const c = fn ? colFn(dx, dy, dz) : colFn;
      if (c) vset(m, x0 + dx, y0 + dy, z0 + dz, c, 0.97);
    }
  }

  function putFlame(m, x, y, z, night, glows, rGlow = 8) {
    vset(m, x, y, z, night ? PAL.glow : MAT_DAY.flame, night ? -1.08 : 1.08);
    if (glows && rGlow > 0) glows.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, r: rGlow });
  }

  function putCandle(m, M, x, y, z, h, night, glows, rGlow = 0) {
    for (let dz = 0; dz < h; dz++) vset(m, x, y, z + dz, M.candle, 1.03 - dz * 0.015);
    putFlame(m, x, y, z + h, night, glows, rGlow);
  }

  // =========================================================================
  // HIGH-DETAIL 3D OBJECT PRIMITIVES (s = 0.9)
  // =========================================================================

  // Plump round sourdough boule (4x4x3) with flour-scored top
  function roundLoaf(m, M, x, y, z, r) {
    for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 4; dy++) {
      const corner = (dx === 0 || dx === 3) && (dy === 0 || dy === 3);
      if (!corner) vset(m, x + dx, y + dy, z, M.crust, 0.94 + r() * 0.05);
      if (!corner) vset(m, x + dx, y + dy, z + 1, (dx === 0 || dx === 3 || dy === 0 || dy === 3) ? M.loaf : M.loafHi, 0.97 + r() * 0.05);
      if (dx >= 1 && dx <= 2 && dy >= 1 && dy <= 2) {
        vset(m, x + dx, y + dy, z + 2, (dx + dy) % 2 ? M.flour : M.loafHi, 1.02);
      }
    }
  }

  // Woven wicker basket (w x d) brimming with angled crusty baguettes or round produce
  function wickerBasket(m, M, x, y, z, w, d, mode, cols, r) {
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < d; dy++) {
      const rim = dx === 0 || dy === 0 || dx === w - 1 || dy === d - 1;
      vset(m, x + dx, y + dy, z, M.wicker2, 0.94);
      if (rim) {
        vset(m, x + dx, y + dy, z + 1, (dx + dy) % 2 ? M.wicker : M.wicker2, 0.97);
        vset(m, x + dx, y + dy, z + 2, (dx + dy + 1) % 2 ? M.wicker : M.wicker2, 0.99);
      }
    }
    if (mode === 'baguettes') {
      for (let b = 0; b < 3; b++) {
        const bx = x + 1 + b * 2;
        for (let k = 0; k < 5; k++) {
          const bz = z + 1 + Math.floor(k * 0.85);
          const by = y + 1 + Math.min(d - 2, Math.floor(k * 0.45));
          vset(m, bx, by, bz, k % 2 ? M.loafHi : M.loaf, 1.0);
          if (bx + 1 < x + w - 1) vset(m, bx + 1, by, bz, M.crust, 0.95);
        }
      }
    } else if (cols && cols.length) {
      for (let dx = 1; dx < w - 1; dx++) for (let dy = 1; dy < d - 1; dy++) {
        const mid = dx > 1 && dx < w - 2 && dy > 1 && dy < d - 2;
        const h = 2 + (mid ? 2 : (dx + dy) % 2);
        for (let dz = 1; dz <= h; dz++) {
          vset(m, x + dx, y + dy, z + dz, cols[(r() * cols.length) | 0], 0.95 + r() * 0.09);
        }
      }
    }
  }

  // Waxed golden cheese wheel (5x5x3 or 6x6x4) with missing front-right wedge revealing creamy interior
  function cheeseWheel(m, M, x, y, z, size, cut) {
    const R = (size - 1) / 2;
    for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) {
      if (Math.hypot(dx - R, dy - R) > R + 0.35) continue;
      if (cut && dx > R && dy > R) continue;
      const innerCut = cut && ((Math.abs(dx - Math.ceil(R)) <= 0 && dy >= R) || (Math.abs(dy - Math.ceil(R)) <= 0 && dx >= R));
      const h = size >= 6 ? 4 : 3;
      for (let dz = 0; dz < h; dz++) {
        const isRind = !innerCut && (dz === h - 1 || Math.hypot(dx - R, dy - R) > R - 0.75);
        vset(m, x + dx, y + dy, z + dz, isRind ? M.cheeseRind : M.cheese, innerCut ? 1.04 : 0.98);
      }
    }
  }

  // Slatted wooden market crate (w x d x h) with mounded produce fill
  function produceCrate(m, M, x, y, z, w, d, h, cols, r) {
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < d; dy++) for (let dz = 0; dz < h; dz++) {
      const ex = dx === 0 || dx === w - 1, ey = dy === 0 || dy === d - 1;
      if (!ex && !ey && dz > 0) continue;
      const post = ex && ey;
      vset(m, x + dx, y + dy, z + dz, post ? M.stave2 : dz % 2 ? M.oakHi : M.stave, 0.96 + r() * 0.05);
    }
    if (!cols) return;
    for (let dx = 1; dx < w - 1; dx++) for (let dy = 1; dy < d - 1; dy++) {
      const dist = Math.min(dx, w - 1 - dx, dy, d - 1 - dy);
      const topH = h - 1 + dist + (r() < 0.45 ? 1 : 0);
      for (let zc = Math.max(1, h - 2); zc <= topH; zc++) {
        vset(m, x + dx, y + dy, z + zc, cols[(r() * cols.length) | 0], 0.95 + r() * 0.1);
      }
    }
  }

  // Ribbed round pumpkin (4x4x3 or 5x5x4) with curled green stem
  function pumpkin3D(m, M, x, y, z, big) {
    const S = big ? 5 : 4, H = big ? 4 : 3, R = (S - 1) / 2;
    for (let dx = 0; dx < S; dx++) for (let dy = 0; dy < S; dy++) {
      const dist = Math.hypot(dx - R, dy - R);
      if (dist > R + 0.35) continue;
      for (let dz = 0; dz < H; dz++) {
        if ((dz === 0 || dz === H - 1) && dist > R - 0.2) continue;
        const rib = (dx + dy) % 2 === 0;
        vset(m, x + dx, y + dy, z + dz, rib ? M.pumpkin : M.pumpkin2, 0.97);
      }
    }
    const cx = x + Math.floor(R), cy = y + Math.floor(R);
    vset(m, cx, cy, z + H, M.weed, 0.95);
    vset(m, cx + 1, cy, z + H + 1, M.weedHi, 1.0);
  }

  // Hooped oak cider/wine barrel (upright or on cradle) with brass spigot
  function hoopedBarrel(m, M, x, y, z, h, gilt) {
    const hoop = gilt ? M.gilt : M.iron;
    for (let dz = 0; dz < h; dz++) {
      const bulge = dz >= 2 && dz <= h - 3;
      for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
        const d = Math.hypot(dx, dy);
        const lim = bulge ? 3.25 : 2.75;
        if (d > lim || (dz > 0 && dz < h - 1 && d < lim - 1.05)) continue;
        const isHoop = dz === 1 || dz === h - 2 || (h >= 8 && dz === Math.floor(h / 2));
        vset(m, x + dx, y + dy, z + dz, isHoop ? hoop : (dx + dy) & 1 ? M.stave : M.stave2, isHoop ? 1.02 : 0.96);
      }
    }
    // Brass spigot on front face
    vset(m, x, y + 4, z + 2, M.brass, 1.05);
    vset(m, x, y + 4, z + 3, M.giltHi, 1.08);
  }

  // Classic blacksmith's horned anvil on an iron-banded oak stump
  function hornedAnvil(m, M, x, y, z, stumpH, shiny) {
    for (let dz = 0; dz < stumpH; dz++) {
      for (let dx = -2; dx <= 3; dx++) for (let dy = -2; dy <= 3; dy++) {
        if (Math.hypot(dx - 0.5, dy - 0.5) > 2.9) continue;
        const band = dz === stumpH - 1;
        vset(m, x + dx, y + dy, z + dz, band ? M.iron : (dx + dy) & 1 ? M.oak : M.oakDark, 0.95);
      }
    }
    const az = z + stumpH, body = shiny ? M.steel : M.iron, top = shiny ? M.steelHi : M.steel;
    // Foot
    for (let dx = -3; dx <= 3; dx++) for (let dy = -1; dy <= 2; dy++) vset(m, x + dx, y + dy, az, body, 0.94);
    // Waisted neck
    for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy <= 1; dy++) for (let dz = 1; dz <= 2; dz++) vset(m, x + dx, y + dy, az + dz, body, 0.96);
    // Flat steel working table + heel + tapering horn (-x/+x)
    for (let dx = -4; dx <= 3; dx++) for (let dy = -1; dy <= 2; dy++) {
      vset(m, x + dx, y + dy, az + 3, body, 0.98);
      vset(m, x + dx, y + dy, az + 4, top, 1.04);
    }
    // Tapering horn to +x
    for (let h = 1; h <= 4; h++) {
      const ySpan = h <= 2 ? [0, 1] : [0];
      for (const dy of ySpan) {
        vset(m, x + 3 + h, y + dy, az + 4, top, 1.05);
        if (h <= 2) vset(m, x + 3 + h, y + dy, az + 3, body, 0.96);
      }
    }
    // Small hammer resting on anvil top
    for (let k = 0; k < 4; k++) vset(m, x - 1 + k, y + 1, az + 5, M.oakHi, 0.98);
    vset(m, x - 2, y, az + 5, M.ironDark, 1.0);
    vset(m, x - 2, y + 1, az + 5, M.ironDark, 1.02);
    vset(m, x - 2, y + 2, az + 5, M.steel, 1.04);
  }

  // High-detail spoked wooden cartwheel (diameter 17 cubes at R=8)
  function cartWheel(m, M, x, y, z, R, broken, hubCol) {
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      if (broken && dx > 1 && dz > 0) continue; // missing broken quadrant at -3
      const d = Math.hypot(dx, dz);
      const tire = d >= R - 0.65 && d <= R + 0.45;
      const felloe = d >= R - 1.65 && d < R - 0.65;
      const hub = d <= 1.75;
      const spoke = d > 1.75 && d < R - 1.5 && (Math.abs(dx) <= 0.55 || Math.abs(dz) <= 0.55 || Math.abs(Math.abs(dx) - Math.abs(dz)) <= 0.65);
      if (!tire && !felloe && !hub && !spoke) continue;
      const col = hub ? hubCol : tire ? M.iron : felloe ? M.stave2 : M.oakHi;
      vset(m, x + dx, y, z + R + dz, col, hub ? 1.05 : 0.97);
      if (tire || felloe || hub) vset(m, x + dx, y - 1, z + R + dz, col, 0.92);
    }
    vset(m, x, y + 1, z + R, hubCol, 1.08);
  }

  // Bellied hammered-copper cauldron / pot with dark mouth and rim
  function copperPot(m, M, x, y, z, rad, h, col, hiCol) {
    for (let dz = 0; dz < h; dz++) {
      const rNow = dz === 0 || dz === h - 1 ? rad - 0.4 : rad + 0.25;
      for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
        const d = Math.hypot(dx, dy);
        if (d > rNow) continue;
        if (dz === h - 1 && d < rNow - 0.95) {
          vset(m, x + dx, y + dy, z + dz - 1, M.ironDark, 0.8);
          continue;
        }
        if (dz > 0 && dz < h - 1 && d < rNow - 1.05) continue;
        vset(m, x + dx, y + dy, z + dz, dz === h - 1 ? hiCol : col, dz === h - 1 ? 1.06 : 0.96);
      }
    }
  }

  // Terrestrial / celestial globe in a brass meridian cradle on a 3-legged stand
  function scholarGlobe(m, M, x, y, z, broken, ornate) {
    const legCol = ornate ? M.marble2 : M.stave2;
    if (broken) {
      // Toppled wooden cradle & dull cracked sphere on the cobbles
      for (let k = 0; k < 5; k++) { vset(m, x - 2 + k, y, z, M.rotWood, 0.92); vset(m, x, y - 2 + k, z, M.rotWood2, 0.9); }
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = 0; dz <= 3; dz++) {
        if (dx * dx + dy * dy + (dz - 1.5) ** 2 <= 4.5) vset(m, x + 3 + dx, y + 1 + dy, z + dz, M.sackDark, 0.92);
      }
      return;
    }
    // Tripod legs & turned central column
    for (const [lx, ly] of [[-2, -2], [2, -2], [0, 3]]) {
      for (let dz = 0; dz < 4; dz++) vset(m, x + Math.round(lx * (1 - dz * 0.15)), y + Math.round(ly * (1 - dz * 0.15)), z + dz, legCol, 0.94);
    }
    for (let dz = 3; dz <= 6; dz++) vset(m, x, y, z + dz, ornate ? M.brass : M.stave, 1.0);
    // Sphere (center at z + 10, radius 3.4)
    const cz = z + 10;
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) {
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 11.5 || d2 < 5) continue;
      const cont = Math.sin(dx * 0.95 + 0.5) + Math.cos(dy * 0.85 - dz * 0.7) > 0.45;
      vset(m, x + dx, y + dy, cz + dz, cont ? M.land : M.sea, 0.98);
    }
    // Brass meridian ring & equatorial horizon ring
    const ringC = ornate ? M.giltHi : M.brass;
    for (let a = 0; a < 16; a++) {
      const th = (a * Math.PI * 2) / 16;
      vset(m, x + Math.round(Math.cos(th) * 4), y, cz + Math.round(Math.sin(th) * 4), ringC, 1.05);
      if (ornate) vset(m, x + Math.round(Math.cos(th) * 4), y + Math.round(Math.sin(th) * 4), cz, M.brass, 1.02);
    }
    vset(m, x, y, cz + 4, ringC, 1.08);
  }

  // Brass refracting telescope on a tall wooden tripod aimed skyward
  function brassTelescope(m, M, x, y, z, grand) {
    const legH = grand ? 10 : 8;
    for (const [lx, ly] of [[-3, -2], [3, -2], [0, 3]]) {
      for (let dz = 0; dz < legH; dz++) {
        const t = dz / legH;
        vset(m, x + Math.round(lx * (1 - t * 0.85)), y + Math.round(ly * (1 - t * 0.85)), z + dz, M.oakDark, 0.95);
      }
    }
    vset(m, x, y, z + legH, M.brass, 1.04);
    vset(m, x, y, z + legH + 1, M.brass, 1.04);
    // Angled stepped brass tube pointing up and diagonally right across screen (dx - dy = +0.9/step!)
    const len = grand ? 10 : 8;
    for (let k = -3; k <= len; k++) {
      const tx = x + Math.round(k * 0.65), ty = y - Math.round(k * 0.25), tz = z + legH + 2 + Math.round(k * 0.52);
      const col = k >= len - 1 ? M.giltHi : k < 0 ? M.copper : M.gilt;
      vset(m, tx, ty, tz, col, 1.05);
      vset(m, tx, ty + 1, tz, col, 0.99);
      if (k >= 1) {
        vset(m, tx, ty, tz + 1, col, 1.03);
        if (k >= len - 1) vset(m, tx + 1, ty, tz + 1, k === len ? M.sapphireGlass : M.giltHi, 1.1);
      }
    }
  }

  // Open illustrated folio on angled wooden bookstand + quill in inkwell
  function openFolio(m, M, x, y, z, gilt) {
    for (let dx = 0; dx < 8; dx++) for (let dy = 0; dy < 5; dy++) {
      const lift = Math.floor((4 - dy) * 0.5);
      vset(m, x + dx, y + dy, z + lift, gilt ? M.indigo : M.oakDark, 0.95);
      const gutter = dx === 3 || dx === 4;
      const rubric = !gutter && ((dx === 1 && dy === 2) || (dx === 6 && dy === 1));
      vset(m, x + dx, y + dy, z + lift + 1, gutter ? (gilt ? M.gilt : M.paperOld) : rubric ? M.paints[0] : M.paper, gutter ? 0.94 : 1.03);
    }
    // Brass inkwell & white goose-quill feather rising at an angle
    vset(m, x + 9, y + 2, z, M.brass, 1.04);
    vset(m, x + 9, y + 2, z + 1, M.ironDark, 0.9);
    for (let q = 1; q <= 4; q++) vset(m, x + 9 + Math.floor(q / 2), y + 2, z + 1 + q, M.creamHi, 1.08);
  }

  // Framed painting standing upright (w x h) with recognizable miniature composition
  function framedPainting(m, M, x, y, z, w, h, motif, frameCol) {
    for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < h; dz++) {
      const edge = dx === 0 || dz === 0 || dx === w - 1 || dz === h - 1;
      if (edge) {
        vset(m, x + dx, y, z + dz, frameCol, 1.0);
        continue;
      }
      const u = (dx - 1) / Math.max(1, w - 3), v = (dz - 1) / Math.max(1, h - 3);
      let c = M.paper;
      if (motif === 'torn') {
        if ((dx + dz) % 3 === 0 && u > 0.25 && u < 0.75 && v > 0.2 && v < 0.75) continue; // gaping tear!
        c = M.sack;
      } else if (motif === 'sketch') {
        c = (Math.abs(u - 0.5) < 0.22 && v < 0.7) && ((dx + dz) & 1) ? M.iron : M.oldCanvas;
      } else if (motif === 'landscape') {
        const sun = u > 0.65 && v > 0.68;
        const river = v < 0.32 && Math.abs(u - 0.45 - v * 0.4) < 0.18;
        c = sun ? M.giltHi : v > 0.56 ? M.sea : river ? M.sapphireGlass : v > 0.28 ? M.land : M.weed;
      } else if (motif === 'portrait') {
        const face = Math.abs(u - 0.5) < 0.22 && v > 0.44 && v < 0.78;
        const body = Math.abs(u - 0.5) < 0.36 && v <= 0.44;
        c = face ? M.venetian : body ? M.paints[0] : M.indigo;
      } else {
        // Rich still-life / golden triptych
        c = v < 0.35 ? M.oak : Math.hypot(u - 0.5, v - 0.55) < 0.28 ? M.paints[(dx + dz) % 3] : M.royalPurple;
      }
      vset(m, x + dx, y, z + dz, c, 1.02);
    }
  }

  // Tall A-frame studio easel holding a framed canvas
  function studioEasel(m, M, x, y, z, lv) {
    const wood = lv <= -2 ? M.rotWood : lv >= 2 ? M.oakHi : M.stave;
    // Left, right & rear tripod legs meeting at apex (x + 5, y - 1, z + 19)
    for (let dz = 0; dz <= 18; dz++) {
      const shrink = Math.floor(dz * 0.22);
      vset(m, x + shrink, y + 1, z + dz, wood, 0.96);
      vset(m, x + 10 - shrink, y + 1, z + dz, wood, 0.96);
      if (dz <= 15) vset(m, x + 5, y - 4 + Math.floor(dz * 0.25), z + dz, M.oakDark, 0.9);
    }
    vset(m, x + 5, y, z + 19, lv >= 2 ? M.gilt : wood, 1.04);
    // Horizontal canvas shelf ledge
    for (let dx = 0; dx <= 10; dx++) vset(m, x + dx, y + 2, z + 5, M.oakDark, 0.98);
    const motif = lv <= -3 ? 'torn' : lv <= -1 ? 'sketch' : 'landscape';
    const frame = lv <= -2 ? M.rotWood2 : lv <= 0 ? M.stave : M.gilt;
    framedPainting(m, M, x + 1, y + 2, z + 6, 9, 10, motif, frame);
  }

  // Classical sculpture pedestal + evolving marble sculpture (stump -> rough block -> bust -> statue -> winged Victory)
  function sculpturePedestal(m, M, x, y, z, lv) {
    const st1 = lv >= 2 ? M.marble : PAL.stone, st2 = lv >= 2 ? M.marble2 : PAL.stone2;
    if (lv <= -3) {
      // Cracked plinth stump + fallen marble rubble on ground
      shellBox(m, x, y, z, 6, 6, 4, (dx, dy, dz) => (dx === 5 && dz >= 2 ? null : (dx + dz) & 1 ? PAL.stone : PAL.stone2));
      vset(m, x + 7, y + 2, z, M.marble2, 0.95);
      vset(m, x + 8, y + 3, z, M.marble, 0.98);
      vset(m, x + 7, y + 3, z + 1, M.marble2, 0.96);
      return;
    }
    // Moulded stone/marble pedestal (z = 0..7)
    shellBox(m, x - 1, y - 1, z, 8, 8, 2, st2);
    shellBox(m, x, y, z + 2, 6, 6, 5, (dx, dy) => ((dx + dy) & 1 ? st1 : st2));
    shellBox(m, x - 1, y - 1, z + 7, 8, 8, 1, lv >= 3 ? M.gilt : st1);
    const sz = z + 8;
    if (lv === -2) {
      // Rough uncarved quarry block + wooden mallet
      shellBox(m, x + 1, y + 1, sz, 4, 4, 5, (dx, dy, dz) => (dx === 3 && dy === 3 && dz === 4 ? null : M.marble2));
      vset(m, x + 6, y + 5, z, M.oakDark, 0.96); vset(m, x + 5, y + 5, z, M.oakHi, 1.0);
      return;
    }
    // Moulded socle foot + classical marble bust / figure
    for (let dx = 1; dx <= 4; dx++) for (let dy = 1; dy <= 4; dy++) vset(m, x + dx, y + dy, sz, M.marble2, 0.97);
    // Draped shoulders
    for (let dx = 0; dx <= 5; dx++) for (let dy = 1; dy <= 4; dy++) for (let dz = 1; dz <= 3; dz++) {
      if ((dx === 0 || dx === 5) && dz === 1) continue;
      vset(m, x + dx, y + dy, sz + dz, (dx + dz) % 3 === 0 ? M.marble2 : M.marble, 1.0);
    }
    if (lv <= 1) {
      // Neck & classical head with nose ridge
      for (let dx = 2; dx <= 3; dx++) for (let dy = 2; dy <= 3; dy++) vset(m, x + dx, y + dy, sz + 4, M.marble2, 0.96);
      for (let dx = 1; dx <= 4; dx++) for (let dy = 1; dy <= 4; dy++) for (let dz = 5; dz <= 8; dz++) {
        if ((dx === 1 || dx === 4) && (dy === 1 || dy === 4)) continue;
        vset(m, x + dx, y + dy, sz + dz, dz === 8 && lv === 1 ? M.gilt : M.marble, 1.03);
      }
      vset(m, x + 2, y + 5, sz + 6, M.marble, 1.06);
    } else {
      // Full classical standing figure (+2) or Winged Victory with golden wreath (+3)
      for (let dz = 4; dz <= 9; dz++) for (let dx = 1; dx <= 4; dx++) for (let dy = 2; dy <= 3; dy++) {
        vset(m, x + dx, y + dy, sz + dz, (dx + dz) & 1 ? M.marble : M.marble2, 1.01);
      }
      // Head & golden laurel crown
      for (let dx = 2; dx <= 3; dx++) for (let dy = 2; dy <= 3; dy++) {
        vset(m, x + dx, y + dy, sz + 10, M.marble, 1.04);
        vset(m, x + dx, y + dy, sz + 11, lv >= 3 ? M.giltHi : M.marble, 1.08);
      }
      // Raised arm holding golden wreath/torch
      for (let k = 0; k < 4; k++) vset(m, x + 5, y + 3, sz + 8 + k, k === 3 ? M.giltHi : M.marble, 1.05);
      if (lv >= 3) {
        // Sweeping white feathered wings behind the shoulders!
        for (let w = 1; w <= 5; w++) for (let dz = 0; dz <= 4; dz++) {
          vset(m, x + 1 - w, y + 1, sz + 6 + w + Math.floor(dz / 2), dz === 4 ? M.marble : M.creamHi, 1.05);
          vset(m, x + 4 + w, y + 1, sz + 6 + w + Math.floor(dz / 2), dz === 4 ? M.marble : M.creamHi, 1.05);
        }
      }
    }
  }

  // Sanctuary wayside belfry arch with flared bronze/golden bell (or empty yoke at -3)
  function sanctuaryBelfry(m, M, x, y, z, lv) {
    const postC = lv <= -2 ? M.rotWood : lv <= 0 ? M.oakDark : lv <= 2 ? M.ashlar : M.marble;
    const capC = lv >= 3 ? M.gilt : lv >= 1 ? M.ashlar2 : M.oak;
    const H = lv >= 1 ? 16 : 14;
    // Twin posts
    for (const px of [x, x + 8]) {
      for (let dz = 0; dz < H; dz++) for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) {
        vset(m, px + dx, y + dy, z + dz, postC, 0.96);
      }
    }
    // Cross-yoke & pitched hood / Gothic gablet
    for (let dx = -1; dx <= 10; dx++) for (let dy = -1; dy <= 2; dy++) {
      const arch = Math.floor((5 - Math.abs(dx - 4.5)) * 0.7);
      if (lv <= -2 && dx > 7) continue;
      vset(m, x + dx, y + dy, z + H + Math.max(0, arch), capC, 0.99);
    }
    if (lv >= 3) vset(m, x + 5, y + 1, z + H + 5, M.giltHi, 1.1);
    if (lv <= -3) {
      // Empty bell yoke — only a frayed rope dangling!
      for (let dz = 1; dz <= 5; dz++) vset(m, x + 4, y + 1, z + H - dz, M.sack, 0.92);
      return;
    }
    // Flared bell hanging at center (x + 3..6, y - 1..2)
    const bellC = lv <= -2 ? M.iron : lv >= 3 ? M.giltHi : M.bronze;
    const bz = z + H - 6;
    // Crown
    for (let dx = 4; dx <= 5; dx++) for (let dy = 0; dy <= 1; dy++) vset(m, x + dx, y + dy, bz + 5, M.ironDark, 0.95);
    // Waist
    for (let dz = 2; dz <= 4; dz++) for (let dx = 3; dx <= 6; dx++) for (let dy = -1; dy <= 2; dy++) {
      if ((dx === 3 || dx === 6) && (dy === -1 || dy === 2)) continue;
      vset(m, x + dx, y + dy, bz + dz, bellC, 1.02);
    }
    // Wide flared sound-bow rim
    for (let dx = 2; dx <= 7; dx++) for (let dy = -2; dy <= 3; dy++) {
      const d = Math.hypot(dx - 4.5, dy - 0.5);
      if (d > 3.2 || d < 1.8) continue;
      vset(m, x + dx, y + dy, bz + 1, lv >= 2 ? M.giltHi : bellC, 1.06);
    }
    // Clapper
    vset(m, x + 4, y + 1, bz, M.ironDark, 0.88);
  }

  // Sculpted urn overflowing with white & golden lilies
  function lilyUrn(m, M, x, y, z, lv) {
    if (lv <= -3) {
      // Tipped cracked clay pot & dead stems
      for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 3; dy++) vset(m, x + dx, y + dy, z, M.terracotta2, 0.9);
      vset(m, x + 1, y + 1, z + 1, M.terracotta, 0.92);
      vset(m, x + 4, y + 1, z, M.deadStem, 0.88);
      vset(m, x + 5, y + 2, z, M.deadStem, 0.88);
      return;
    }
    const urnC = lv >= 2 ? M.marble : lv === 1 ? M.ashlar : M.terracotta;
    const trimC = lv >= 3 ? M.gilt : lv >= 1 ? M.ashlar2 : M.terracotta2;
    // Foot & bellied urn body
    for (let dx = 1; dx <= 4; dx++) for (let dy = 1; dy <= 4; dy++) vset(m, x + dx, y + dy, z, trimC, 0.95);
    for (let dz = 1; dz <= 5; dz++) {
      const rNow = dz === 1 || dz === 4 ? 2.2 : 2.9;
      for (let dx = 0; dx <= 5; dx++) for (let dy = 0; dy <= 5; dy++) {
        const d = Math.hypot(dx - 2.5, dy - 2.5);
        if (d > rNow || (dz === 5 && d < 1.5)) continue;
        vset(m, x + dx, y + dy, z + dz, dz === 5 ? trimC : urnC, 0.99);
      }
    }
    // Tall green lily stalks & white/gold trumpet blooms
    const blooms = lv <= -1 ? [[2, 2, 3, M.lily], [3, 3, 2, M.lily]]
      : [[1, 2, 4, M.lily], [4, 2, 5, M.lily], [2, 4, 4, M.petalGold], [3, 1, 3, M.lily], [2, 2, 6, lv >= 2 ? M.petalGold : M.lily]];
    for (const [bx, by, bh, bc] of blooms) {
      for (let dz = 0; dz < bh; dz++) vset(m, x + bx, y + by, z + 5 + dz, dz & 1 ? M.land : M.weed, 0.96);
      vset(m, x + bx, y + by, z + 5 + bh, bc, 1.08);
      if (lv >= 1) {
        vset(m, x + bx + 1, y + by, z + 5 + bh, M.lily, 1.05);
        vset(m, x + bx, y + by + 1, z + 5 + bh, bc, 1.05);
      }
    }
  }

  // =========================================================================
  // BACK DISPLAY HUTCH / WORKWALL & HANGING EAVES GOODS (y <= 8, z <= 25)
  // =========================================================================
  function buildBackInterior(m, M, i, lv, night, glows, r) {
    const wood = lv <= -2 ? M.rotWood : lv === -1 ? M.oakDark : M.oak;
    const topC = lv <= -2 ? M.rotWood2 : lv >= 2 ? M.oakHi : M.benchTop;

    // 1. Back workbench / hutch structure (x = 5..38, y = 1..7, worktop at z = 8)
    for (const lx of [6, 21, 37]) for (const ly of [1, 6]) {
      for (let z = 0; z < 8; z++) vset(m, lx, ly, z, wood, 0.93);
    }
    if (lv >= 0) {
      // Lower storage shelf / panelled back-board
      for (let x = 6; x <= 37; x++) {
        for (let y = 1; y <= 6; y++) if (lv >= 1 && z0Check(x)) vset(m, x, y, 2, M.oakDark, 0.9);
        for (let z = 1; z <= (lv >= 1 ? 16 : 14); z++) vset(m, x, 1, z, (x % 4 === 0 || z === 14) ? wood : hshade(wood, 1.12), 0.94);
      }
    }
    for (let x = 5; x <= 38; x++) for (let y = 1; y <= 7; y++) {
      if (lv <= -3 && ((x === 14 || x === 29) && y >= 5)) continue; // missing broken plank
      vset(m, x, y, 8, (y & 1) ? topC : hshade(topC, 0.94), 0.97 + r() * 0.04);
    }
    // Upper display shelf at z = 15 (y = 1..4) from level -1 up (keeps objects <= z=23, safely below front valance!)
    if (lv >= -1) {
      for (let x = 6; x <= 37; x++) for (let y = 1; y <= 4; y++) {
        vset(m, x, y, 15, topC, 0.96);
      }
      for (const sx of [6, 22, 37]) for (let z = 9; z <= 15; z++) vset(m, sx, 4, z, wood, 0.95);
    }

    // 2. Trade-specific back display items
    if (i === 0) {
      // AGGIE (FOOD): bakery loaves, cheese wheels, jam/honey jars, hanging garlic & sausages
      if (lv <= -3) {
        vset(m, 10, 4, 9, M.crust, 0.92); vset(m, 11, 4, 9, M.loaf, 0.94); // 1 stale crust
        // Overturned empty crate on right end of table
        shellBox(m, 28, 2, 9, 6, 4, 3, (dx, dy, dz) => (dz === 0 ? null : M.rotWood));
      } else if (lv === -2) {
        wickerBasket(m, M, 7, 2, 9, 6, 5, 'heap', [M.loaf, M.crust], r);
        cheeseWheel(m, M, 27, 2, 9, 4, true);
      } else {
        wickerBasket(m, M, 6, 2, 9, 8, 5, 'baguettes', null, r);
        roundLoaf(m, M, 16, 3, 9, r);
        if (lv >= 0) roundLoaf(m, M, 21, 2, 9, r);
        cheeseWheel(m, M, 27, 2, 9, lv >= 1 ? 6 : 5, true);
        if (lv >= 0) produceCrate(m, M, 33, 2, 9, 5, 5, 3, [M.appleGreen, M.appleRed], r);
        // Upper shelf (z = 16): cloth-topped berry jam & honey jars + round loaves
        for (let j = 0; j < (lv >= 1 ? 5 : 3); j++) {
          const jx = 8 + j * 5, col = j % 2 ? M.berry : M.honey;
          for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) {
            vset(m, jx + dx, 2 + dy, 16, col, 1.02);
            vset(m, jx + dx, 2 + dy, 17, col, 1.04);
            vset(m, jx + dx, 2 + dy, 18, j % 2 ? M.creamHi : M.appleRed, 1.05);
          }
        }
        if (lv >= 2) cheeseWheel(m, M, 32, 1, 16, 4, false);
      }
      // Hanging garlic braids & smoked sausages under the front awning beam (y = 24, z = 35..44 — clearly visible below valance!)
      if (lv >= 0) {
        const spots = lv >= 2 ? [7, 12, 31, 36] : [7, 35];
        spots.forEach((hx, idx) => {
          const isGarlic = idx % 2 === 0;
          vset(m, hx, 24, 44, M.weed, 0.96);
          for (let dz = 1; dz <= 9; dz++) {
            const c = isGarlic ? (dz === 1 ? M.weedHi : M.garlic) : M.sausage;
            vset(m, hx, 24, 44 - dz, c, 1.04);
            if (dz % 2 === 0) vset(m, hx + 1, 24, 44 - dz, isGarlic ? M.creamHi : hshade(M.sausage, 0.88), 1.0);
          }
        });
      }
    } else if (i === 1) {
      // BARNABY (CRAFTSMANSHIP): toolboard with handsaw/tongs/square, toolbox, hammered copper pots & clockwork gears
      if (lv <= -3) {
        for (let k = 0; k < 5; k++) vset(m, 11 + k, 4, 9, M.rust, 0.9);
        vset(m, 27, 3, 9, M.ironDark, 0.88); vset(m, 28, 4, 9, M.rotWood, 0.9);
      } else {
        // Wooden joiner's toolbox with carry bar (center-left)
        shellBox(m, 17, 2, 9, 8, 4, 3, M.stave);
        for (let x = 17; x <= 24; x++) vset(m, x, 3, 13, M.oakDark, 1.02);
        vset(m, 19, 3, 12, M.steel, 1.04); vset(m, 21, 3, 12, M.iron, 1.0); vset(m, 23, 3, 12, M.brass, 1.05);
        // Hammered copper cauldrons & brass pots
        copperPot(m, M, 9, 4, 9, 2, lv >= 0 ? 4 : 3, M.copper, M.copperHi);
        if (lv >= -1) copperPot(m, M, 31, 4, 9, lv >= 1 ? 3 : 2, lv >= 1 ? 5 : 4, lv >= 2 ? M.brass : M.copper, lv >= 2 ? M.giltHi : M.copperHi);
        if (lv >= 0) {
          // Upper tool shelf & pegged handsaw + L-square
          for (let sx = 8; sx <= 15; sx++) {
            vset(m, sx, 2, 18, sx <= 9 ? M.oakHi : M.steelHi, 1.04);
            if (sx > 9 && sx < 14) vset(m, sx, 2, 19, M.steel, 1.0);
          }
          // Brass carpenter's L-square & tongs on upper rack
          for (let k = 0; k < 4; k++) { vset(m, 20 + k, 2, 16, M.brass, 1.05); vset(m, 20, 2, 16 + k, M.steelHi, 1.04); }
          copperPot(m, M, 28, 2, 16, 2, 3, M.brass, M.giltHi);
          copperPot(m, M, 34, 2, 16, 2, 4, lv >= 2 ? M.silver : M.copper, M.creamHi);
          // Hanging iron horseshoe (left) & brass/gilt cogwheel (right, +1..+3) under front eaves!
          for (const [dx, dz] of [[-2, 0], [-2, 1], [-2, 2], [-1, 3], [0, 3], [1, 3], [2, 2], [2, 1], [2, 0]]) {
            vset(m, 8 + dx, 24, 37 + dz, lv >= 3 ? M.giltHi : M.steel, 1.05);
          }
          vset(m, 8, 24, 41, M.ironDark, 0.95); vset(m, 8, 24, 42, M.ironDark, 0.95);
        }
        if (lv >= 1) {
          for (const gx of (lv >= 2 ? [34] : [34])) {
            vset(m, gx, 24, 42, M.ironDark, 0.95); vset(m, gx, 24, 43, M.ironDark, 0.95);
            for (let a = 0; a < 8; a++) {
              const th = (a * Math.PI) / 4;
              vset(m, gx + Math.round(Math.cos(th) * 3), 24, 38 + Math.round(Math.sin(th) * 3), lv >= 3 ? M.giltHi : M.brass, 1.07);
              vset(m, gx + Math.round(Math.cos(th) * 2), 24, 38 + Math.round(Math.sin(th) * 2), M.brass, 1.02);
            }
            vset(m, gx, 24, 38, M.iron, 0.98);
          }
        }
      }
    } else if (i === 2) {
      // COSIMA (RESEARCH): leather-bound books, scroll cubbies, glowing alchemy flasks & retort
      if (lv <= -3) {
        vset(m, 9, 2, 9, M.spines[0], 0.9); vset(m, 10, 3, 9, M.spines[1], 0.9);
        for (let dx = 0; dx < 4; dx++) vset(m, 24 + dx, 4 + (dx & 1), 9, M.paperOld, 0.94);
      } else {
        // Lower row of standing bound tomes
        const xEnd = lv === -2 ? 16 : 24;
        for (let bx = 7; bx <= xEnd; bx += 2) {
          const col = M.spines[((bx * 3) + 1) % M.spines.length], bh = 3 + ((bx * 7) % 3);
          for (let dz = 0; dz < bh; dz++) for (let dy = 2; dy <= 4; dy++) {
            const band = lv >= 2 && dz === bh - 2;
            vset(m, bx, dy, 9 + dz, band ? M.gilt : col, 0.98);
            vset(m, bx + 1, dy, 9 + dz, dz === bh - 1 ? M.paper : col, 0.95);
          }
        }
        // Stacked parchment scrolls in cubbies on right
        for (const [sx, sz] of [[27, 9], [30, 9], [33, 9], ...(lv >= 0 ? [[28, 11], [31, 11]] : [])]) {
          for (let dy = 2; dy <= 5; dy++) vset(m, sx, dy, sz, M.paper, 1.03);
          vset(m, sx + 1, 5, sz, M.paints[0], 1.04); // wax seal!
        }
        if (lv >= -1) {
          // Upper shelf: second tier of books + glowing emerald/sapphire/amber glass flasks!
          for (let bx = 8; bx <= 20; bx += 2) {
            const col = M.spines[(bx + 2) % M.spines.length], bh = 4 + (bx % 2);
            for (let dz = 0; dz < bh; dz++) { vset(m, bx, 2, 16 + dz, col, 0.98); vset(m, bx, 3, 16 + dz, col, 0.96); }
          }
          const flasks = [[25, M.emeraldGlass], [29, M.amberGlass], ...(lv >= 1 ? [[33, M.sapphireGlass]] : [])];
          for (const [fx, fc] of flasks) {
            for (let dx = 0; dx < 2; dx++) for (let dy = 2; dy <= 3; dy++) {
              vset(m, fx + dx, dy, 16, fc, night && lv >= 1 ? -0.95 : 1.05);
              vset(m, fx + dx, dy, 17, fc, night && lv >= 1 ? -1.0 : 1.07);
            }
            vset(m, fx, 2, 18, M.glass, 1.06);
            vset(m, fx, 2, 19, M.brass, 1.04);
          }
          if (night && lv >= 1) glows.push({ x: 29, y: 3, z: 17, r: 9 });
        }
      }
    } else if (i === 3) {
      // DOTTIE (ART): gallery wall of framed paintings + glazed ceramic amphorae & pigment jars
      if (lv <= -3) {
        // Crooked empty frame & cracked clay pot
        framedPainting(m, M, 10, 2, 9, 8, 7, 'torn', M.rotWood);
        vset(m, 28, 4, 9, M.terracotta2, 0.9); vset(m, 29, 4, 9, M.terracotta, 0.92);
      } else if (lv === -2) {
        framedPainting(m, M, 9, 2, 9, 8, 7, 'sketch', M.stave2);
        vset(m, 26, 4, 9, M.terracotta, 0.95); vset(m, 26, 4, 10, M.paints[0], 1.02);
      } else {
        const f1 = lv >= 1 ? M.gilt : M.brass, f2 = lv >= 2 ? M.giltHi : M.stave;
        framedPainting(m, M, 7, 2, 9, 10, 8, 'landscape', f1);
        framedPainting(m, M, 19, 2, 9, 8, 7, lv >= 1 ? 'portrait' : 'still', f2);
        if (lv >= 1) framedPainting(m, M, 29, 2, 9, 8, 8, 'still', f1);
        // Pigment pots & polychrome ceramic vase on front of worktop
        for (const [px, pk] of [[18, 0], [27, 2], [35, 1]]) {
          vset(m, px, 5, 9, M.terracotta, 0.96);
          vset(m, px, 5, 10, M.paints[pk], 1.05);
        }
        if (lv >= 2) {
          // Upper shelf porcelain & terracotta vases
          copperPot(m, M, 10, 2, 17, 2, 4, M.indigo2, M.giltHi);
          copperPot(m, M, 33, 2, 17, 2, 4, M.velvetRed, M.giltHi);
        }
      }
    } else {
      // GIDEON (RELIGION): stepped altar credence, carved/gilded retable, flickering beeswax tapers & lily vases
      if (lv <= -3) {
        vset(m, 21, 3, 9, M.candle, 0.9); // cold snuffed stub
        vset(m, 9, 3, 9, M.terracotta2, 0.88); vset(m, 9, 3, 10, M.deadStem, 0.86);
      } else if (lv === -2) {
        putCandle(m, M, 18, 3, 9, 2, night, glows, 7);
        vset(m, 23, 3, 9, M.candle, 0.92);
      } else {
        // Gothic triptych altarpiece centerpiece (x = 16..27, z = 9..24)
        const retC = lv >= 2 ? M.gilt : lv >= 0 ? M.oakHi : M.oakDark;
        for (let rx = 16; rx <= 27; rx++) {
          const dist = Math.abs(rx - 21.5);
          const archH = 17 + Math.floor(Math.max(0, 5.5 - dist) * (lv >= 2 ? 1.25 : 0.85));
          for (let rz = 9; rz <= archH; rz++) {
            const lancetL = lv >= 1 && rx >= 18 && rx <= 19 && rz >= 11 && rz <= archH - 2;
            const lancetM = lv >= 0 && rx >= 21 && rx <= 22 && rz >= 11 && rz <= archH - 2;
            const lancetR = lv >= 1 && rx >= 24 && rx <= 25 && rz >= 11 && rz <= archH - 2;
            const stainCol = lancetM ? M.amberGlass : lancetL ? M.sapphireGlass : M.petalRose;
            const isStain = lancetL || lancetM || lancetR;
            vset(m, rx, 2, rz, isStain ? stainCol : retC, isStain && night ? -1.02 : 1.03);
          }
        }
        if (lv >= 2) vset(m, 21, 2, 25, M.giltHi, 1.1);
        // Rows of lit beeswax tapers along the credence
        const cSpots = lv === -1 ? [11, 14, 29, 32] : [10, 12, 14, 29, 31, 33];
        cSpots.forEach((cx, idx) => putCandle(m, M, cx, 4, 9, 2 + (idx % 3), night, null, 0));
        if (lv >= 1) {
          for (const cx of [11, 14, 29, 32]) putCandle(m, M, cx, 3, 16, 3, night, null, 0);
        }
        glows.push({ x: 22, y: 3.5, z: 14, r: lv >= 2 ? 16 : 12 });
        // Flanking lily vases at x = 7 and x = 35
        for (const vx of [7, 35]) {
          for (let dz = 0; dz < 3; dz++) vset(m, vx, 4, 9 + dz, lv >= 2 ? M.marble : M.terracotta, 0.98);
          vset(m, vx, 4, 12, M.land, 0.96); vset(m, vx, 4, 13, M.lily, 1.08);
          if (lv >= 1) { vset(m, vx + 1, 4, 13, M.petalGold, 1.06); vset(m, vx - 1, 4, 12, M.lily, 1.05); }
        }
      }
    }
  }
  function z0Check(x) { return x > 6 && x < 37; }

  // =========================================================================
  // COUNTER-TOP FOREGROUND WARES (y = 21..26, z = 12..21 — right in front!)
  // =========================================================================
  // Note: keeps x = 11..15 low so the stall owner at (12, 12) behind is cleanly framed,
  // and keeps x <= 25 so the till at x = 27..33 and right post at x = 40..43 never overlap!
  function buildCounterWares(m, M, i, lv, night, glows, r) {
    if (i === 0) {
      // FOOD: baguette basket + boule on left (x = 4..10), cut cheese wheel (x = 16..20), pie or copper samovar urn (x = 21..24)
      if (lv <= -3) {
        vset(m, 7, 24, 12, M.rotWood, 0.9); vset(m, 8, 24, 12, M.crust, 0.92);
      } else if (lv === -2) {
        roundLoaf(m, M, 5, 22, 12, r);
      } else {
        if (lv >= 1) {
          wickerBasket(m, M, 4, 21, 12, 6, 5, 'baguettes', null, r);
          roundLoaf(m, M, 10, 23, 12, r);
        } else {
          for (let dx = 0; dx < 7; dx++) for (let dy = 0; dy < 5; dy++) vset(m, 4 + dx, 22 + dy, 12, M.benchTop, 0.98);
          roundLoaf(m, M, 5, 23, 13, r);
          vset(m, 10, 24, 13, M.appleRed, 1.04); vset(m, 9, 25, 13, M.appleGreen, 1.02);
        }
        if (lv >= 0) {
          cheeseWheel(m, M, 15, 22, 12, 5, true);
        }
        if (lv === 1) {
          for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 4; dy++) {
            vset(m, 21 + dx, 22 + dy, 12, M.creamHi, 1.0);
            vset(m, 21 + dx, 22 + dy, 13, (dx + dy) & 1 ? M.loafHi : M.berry, 1.03);
          }
        } else if (lv >= 2) {
          // Burnished copper samovar urn with gilt lid, side handles & brass tap (contrasts crisply with honey-stone!)
          copperPot(m, M, 22, 23, 12, 2, 6, M.copper, M.giltHi);
          vset(m, 22, 23, 18, M.giltHi, 1.1);
          vset(m, 20, 23, 16, M.gilt, 1.05); vset(m, 24, 23, 16, M.gilt, 1.05);
          vset(m, 22, 26, 14, M.giltHi, 1.08);
        }
      }
    } else if (i === 1) {
      // CRAFTSMANSHIP: upright tool rack with steel handsaw & hammer (x = 4..10), copper kettle / brass clockwork gears (x = 16..24)
      if (lv <= -3) {
        vset(m, 6, 24, 12, M.rust, 0.9); vset(m, 7, 24, 12, M.rustHi, 0.92);
      } else if (lv === -2) {
        copperPot(m, M, 6, 24, 12, 2, 3, M.iron, M.steel);
      } else {
        // Upright carpenter & smith tool rack on left (angled steel handsaw + cross-peen hammer!)
        for (const rx of [4, 10]) for (let dz = 0; dz < 4; dz++) vset(m, rx, 22, 12 + dz, M.oakDark, 0.96);
        for (let x = 4; x <= 10; x++) vset(m, x, 22, 15, M.oak, 0.98);
        // Bright steel handsaw with oak D-handle
        vset(m, 5, 23, 14, M.oakHi, 1.02); vset(m, 5, 23, 15, M.oakHi, 1.02);
        for (let k = 0; k < 5; k++) {
          vset(m, 6 + k, 23, 15 + Math.floor(k / 2), M.steelHi, 1.07);
          if (k < 4) vset(m, 6 + k, 23, 14 + Math.floor(k / 2), M.steel, 1.0);
        }
        // Iron smith's hammer resting in front
        for (let k = 0; k < 4; k++) vset(m, 5 + k, 25, 12, M.oakHi, 0.99);
        for (let dy = -1; dy <= 1; dy++) vset(m, 5, 25 + dy, 12, M.ironDark, 1.02);

        if (lv <= 1) {
          copperPot(m, M, 18, 23, 12, 2, 4, M.copper, M.copperHi);
          if (lv === 1) {
            copperPot(m, M, 22, 24, 12, 2, 5, M.brass, M.giltHi);
          }
        } else {
          // Interlocking brass & steel clockwork gear train in an A-frame on right-center (x = 16..23)!
          for (const gx of [16, 22]) for (let dz = 0; dz < 5; dz++) vset(m, gx, 23, 12 + dz, M.ironDark, 0.96);
          for (let a = 0; a < 8; a++) {
            const th = (a * Math.PI) / 4;
            vset(m, 18 + Math.round(Math.cos(th) * 2), 24, 16 + Math.round(Math.sin(th) * 2), lv >= 3 ? M.giltHi : M.brass, 1.08);
          }
          vset(m, 18, 24, 16, M.steelHi, 1.08);
          for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) vset(m, 21 + dx, 24, 15 + dz, M.copperHi, 1.05);
          vset(m, 21, 24, 15, M.giltHi, 1.08);
        }
      }
    } else if (i === 2) {
      // RESEARCH: open illustrated folio + quill on lectern (x = 3..11), hourglass / balance scales / planetary orrery (x = 16..24)
      if (lv <= -3) {
        vset(m, 6, 23, 12, M.paperOld, 0.93); vset(m, 7, 24, 12, M.paperOld, 0.9);
      } else if (lv === -2) {
        for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 3; dy++) vset(m, 5 + dx, 23 + dy, 12, M.spines[1], 0.96);
      } else {
        openFolio(m, M, 3, 22, 12, lv >= 2);
        if (lv === 0) {
          // Sand hourglass & emerald distillation flask (x = 17..22)
          for (const dz of [0, 4]) for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) vset(m, 17 + dx, 23 + dy, 12 + dz, M.brass, 1.04);
          vset(m, 17, 23, 13, M.amberGlass, 1.05); vset(m, 18, 24, 14, M.glass, 1.06); vset(m, 17, 23, 15, M.glass, 1.05);
          for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) vset(m, 21 + dx, 23 + dy, 12, M.emeraldGlass, 1.05);
          vset(m, 21, 23, 13, M.emeraldGlass, 1.06); vset(m, 21, 23, 14, M.glass, 1.08);
        } else if (lv >= 1 && lv <= 2) {
          // Brass balance scales with crossbeam & two suspended pans (x = 17..23)
          for (let dz = 0; dz <= 6; dz++) vset(m, 20, 23, 12 + dz, M.brass, 1.05);
          for (let dx = -3; dx <= 3; dx++) vset(m, 20 + dx, 23, 18, M.giltHi, 1.07);
          for (const px of [17, 23]) {
            vset(m, px, 23, 16, M.brass, 1.0);
            for (let dx = -1; dx <= 1; dx++) vset(m, px + dx, 23, 14, M.gilt, 1.06);
          }
        } else if (lv >= 3) {
          // Mechanical planetary orrery on dark indigo velvet plinth (pops sharply against marble!)
          for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
            if (Math.hypot(dx, dy) <= 2.3) vset(m, 20 + dx, 23 + dy, 12, M.indigo, 0.98);
          }
          vset(m, 20, 23, 13, M.brass, 1.04); vset(m, 20, 23, 14, M.brass, 1.04);
          vset(m, 20, 23, 16, night ? PAL.glow : M.giltHi, night ? -1.1 : 1.12); // glowing golden Sun!
          for (let a = 0; a < 12; a++) {
            const th = (a * Math.PI * 2) / 12;
            vset(m, 20 + Math.round(Math.cos(th) * 3), 23 + Math.round(Math.sin(th) * 2), 15, M.brass, 1.04);
          }
          vset(m, 23, 23, 16, M.sapphireGlass, 1.1); // blue Earth
          vset(m, 17, 24, 16, M.paints[0], 1.08);    // red Mars
        }
      }
    } else if (i === 3) {
      // ART: thumb-hole painter's palette spotted with bright pigments (x = 4..10) + brush jar & glazed amphora (x = 17..24)
      if (lv <= -3) {
        vset(m, 6, 24, 12, M.terracotta2, 0.9);
      } else {
        for (let dx = 0; dx < 7; dx++) for (let dy = 0; dy < 5; dy++) {
          if ((dx === 0 || dx === 6) && (dy === 0 || dy === 4)) continue;
          if (dx === 5 && dy === 3) continue; // thumb-hole!
          vset(m, 4 + dx, 22 + dy, 12, M.benchTop, 1.0);
        }
        if (lv >= -1) {
          vset(m, 5, 23, 13, M.paints[0], 1.08);
          vset(m, 7, 23, 13, M.paints[1], 1.08);
          vset(m, 9, 24, 13, M.paints[2], 1.08);
          if (lv >= 0) vset(m, 6, 25, 13, M.paints[3], 1.08);
        }
        if (lv >= -1) {
          // Ceramic jar bristling with upright paintbrushes at x = 17..18
          for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) {
            vset(m, 17 + dx, 23 + dy, 12 + dz, lv >= 2 ? M.indigo2 : M.terracotta, 1.0);
          }
          for (const [bx, by, bh, tip] of [[17, 23, 3, M.paints[0]], [18, 24, 4, M.paints[1]], [18, 23, 3, M.paints[2]]]) {
            for (let dz = 0; dz < bh; dz++) vset(m, bx, by, 15 + dz, M.oakHi, 1.0);
            vset(m, bx, by, 15 + bh, tip, 1.08);
          }
        }
        if (lv >= 1) {
          copperPot(m, M, 22, 23, 12, 2, 5, M.velvetRed, M.giltHi);
        }
      }
    } else {
      // RELIGION: illuminated scripture psalter on velvet cushion (x = 3..10), jeweled chalice & golden candelabrum (x = 17..24)
      if (lv <= -3) {
        vset(m, 6, 24, 12, M.candle, 0.9);
      } else {
        if (lv >= 0) {
          // Open illuminated psalter on royal-purple velvet cushion (left counter)
          for (let dx = 0; dx < 6; dx++) for (let dy = 0; dy < 4; dy++) {
            vset(m, 4 + dx, 22 + dy, 12, M.royalPurple, 0.98);
            const spine = dx === 2 || dx === 3;
            const cross = (dx === 1 || dx === 4) && dy === 2;
            vset(m, 4 + dx, 22 + dy, 13, spine ? M.gilt : cross ? M.giltHi : M.paper, 1.04);
          }
          putCandle(m, M, 10, 23, 12, 2, night, glows, 6);
        } else {
          putCandle(m, M, 5, 24, 12, 2, night, glows, 6);
        }
        if (lv >= 0) {
          // Jeweled brass/gold chalice with crimson ruby stem node at x = 17..19
          const ch = lv >= 2 ? M.giltHi : M.brass;
          for (let dx = 0; dx < 3; dx++) vset(m, 16 + dx, 24, 12, ch, 1.04);
          vset(m, 17, 24, 13, M.velvetRed, 1.06); // ruby stem node!
          vset(m, 17, 24, 14, ch, 1.04);
          for (let dx = 0; dx < 3; dx++) for (let dy = -1; dy <= 1; dy++) {
            vset(m, 16 + dx, 24 + dy, 15, ch, 1.08);
            if (dx === 0 || dx === 2 || dy !== 0) vset(m, 16 + dx, 24 + dy, 16, ch, 1.09);
          }
        }
        if (lv >= 1) {
          // Branched golden candelabrum at x = 22!
          const cb = lv >= 3 ? M.giltHi : M.brass;
          for (let dz = 0; dz <= 4; dz++) vset(m, 22, 23, 12 + dz, cb, 1.06);
          for (let dx = -2; dx <= 2; dx++) vset(m, 22 + dx, 23, 15, cb, 1.06);
          for (const armX of [20, 22, 24]) putCandle(m, M, armX, 23, 16, 2, night, armX === 22 ? glows : null, 8);
        }
      }
    }
  }

  // =========================================================================
  // SIDE DISPLAY COURTYARD (x = 45..66, y = 1..24)
  // =========================================================================
  function buildSideDisplay(m, M, i, lv, night, glows, r) {
    // 1. Ground plinth / courtyard paving at +1..+3 (or weeds at -3..-2)
    if (lv <= -2) {
      const weeds = lv === -3 ? [[45, 16], [46, 17], [55, 20], [60, 12], [48, 6]] : [[45, 18], [58, 15]];
      for (const [wx, wy] of weeds) {
        vset(m, wx, wy, 0, M.weed, 0.95);
        if ((wx + wy) & 1) vset(m, wx, wy, 1, M.weedHi, 1.0);
      }
    } else if (lv >= 1) {
      const p1 = lv >= 3 ? M.marble : lv === 2 ? M.ashlar : PAL.stone;
      const p2 = lv >= 3 ? (i === 0 ? M.honeyStone : M.marble2) : lv === 2 ? M.ashlar2 : PAL.stone2;
      const kerb = lv >= 3 ? M.gilt : p2;
      for (let x = 45; x <= 64; x++) for (let y = 2; y <= 21; y++) {
        const edge = x === 45 || x === 64 || y === 2 || y === 21;
        const checker = ((x >> 1) + (y >> 1)) & 1;
        vset(m, x, y, 0, edge ? kerb : checker ? p1 : p2, 0.98);
        if (lv >= 3 && edge && ((x + y) % 4 === 0)) vset(m, x, y, 1, M.giltHi, 1.05);
      }
    }
    const gz = lv >= 1 ? 1 : 0;

    // 2. Trade-specific side showcase objects
    if (i === 0) {
      // AGGIE (FOOD): produce crates, ribbed pumpkins, hooped cider barrels & harvest lantern
      if (lv <= -3) {
        shellBox(m, 47, 7, 0, 7, 5, 3, (dx, dy, dz) => (dz === 0 ? null : M.rotWood));
        vset(m, 56, 14, 0, M.rotWood2, 0.9); vset(m, 57, 15, 0, M.pumpkin2, 0.88);
      } else if (lv === -2) {
        produceCrate(m, M, 47, 5, 0, 8, 6, 3, [M.cabbage, M.weed], r);
        pumpkin3D(m, M, 49, 14, 0, false);
      } else if (lv === -1) {
        produceCrate(m, M, 47, 3, 0, 8, 6, 4, [M.cabbage, M.cabbageHi], r);
        produceCrate(m, M, 47, 11, 0, 7, 6, 3, [M.appleRed, M.appleGreen], r);
      } else {
        // Tiered crates of cabbages & apples + round ribbed pumpkins + hooped cider barrel (+1..+3)
        produceCrate(m, M, 46, 3, gz, 9, 6, 5, [M.cabbage, M.cabbageHi, M.land], r);
        produceCrate(m, M, 46, 10, gz, 8, 6, 3, [M.appleRed, M.appleRed, M.appleGreen], r);
        pumpkin3D(m, M, 47, 17, gz, true);
        pumpkin3D(m, M, 53, 17, gz, false);
        if (lv === 0) pumpkin3D(m, M, 56, 11, gz, true);
        if (lv >= 1) {
          hoopedBarrel(m, M, 59, 8, gz, lv >= 2 ? 9 : 8, lv >= 3);
        }
        if (lv >= 2) {
          wickerBasket(m, M, 55, 14, gz, 7, 6, 'baguettes', null, r);
        }
      }
    } else if (i === 1) {
      // BARNABY (CRAFTSMANSHIP): horned anvil on stump + spoked cartwheel + tool cask + forge brazier
      if (lv <= -3) {
        cartWheel(m, M, 53, 15, 0, 7, true, M.rust);
        shellBox(m, 48, 4, 0, 5, 5, 5, (dx, dy, dz) => (dx === 4 && dz > 2 ? null : M.rotWood));
      } else if (lv === -2) {
        cartWheel(m, M, 53, 16, 0, 7, true, M.iron);
        shellBox(m, 48, 5, 0, 5, 5, 4, M.oakDark);
        shellBox(m, 48, 5, 4, 5, 3, 2, M.iron);
      } else {
        // Recognizable horned anvil on banded oak block (front-right) + full spoked wheel + hooped tool cask!
        hornedAnvil(m, M, 50, 15, gz, 4, lv >= 1);
        const hubC = lv >= 3 ? M.giltHi : lv >= 1 ? M.brass : M.iron;
        cartWheel(m, M, 56, 10, gz, 8, false, hubC);
        // Hooped cask of long-handled tools behind
        hoopedBarrel(m, M, 49, 6, gz, 7, lv >= 3);
        for (const [tx, ty, th, tc] of [[48, 5, 5, M.oakHi], [50, 6, 6, M.steelHi], [49, 7, 4, M.brass]]) {
          for (let dz = 0; dz < th; dz++) vset(m, tx, ty, gz + 7 + dz, tc, 1.02);
        }
        if (lv >= 2) {
          // Glowing wrought-iron forge brazier with heaped embers & red-hot steel bar!
          for (let dz = 0; dz < 4; dz++) for (const [bx, by] of [[58, 16], [62, 16], [58, 20], [62, 20]]) vset(m, bx, by, gz + dz, M.ironDark, 0.95);
          for (let dx = 58; dx <= 62; dx++) for (let dy = 16; dy <= 20; dy++) {
            const rim = dx === 58 || dx === 62 || dy === 16 || dy === 20;
            vset(m, dx, dy, gz + 4, M.iron, 0.98);
            if (rim) vset(m, dx, dy, gz + 5, M.ironDark, 0.96);
            else {
              vset(m, dx, dy, gz + 5, night ? PAL.glow : M.pumpkin, night ? -1.08 : 1.08);
              if (dx === 60 && dy === 18) vset(m, dx, dy, gz + 6, night ? PAL.glow : M.flame, night ? -1.12 : 1.12);
            }
          }
          for (let k = 0; k < 4; k++) vset(m, 57 + k, 18, gz + 6 + Math.floor(k / 2), k === 0 ? M.flame : M.steel, 1.06);
          glows.push({ x: 60, y: 18, z: gz + 5.5, r: 13 });
        }
      }
    } else if (i === 2) {
      // COSIMA (RESEARCH): terrestrial globe in front-left + brass telescope in back-right (clean screen separation!)
      if (lv <= -3) {
        scholarGlobe(m, M, 51, 13, 0, true, false);
      } else if (lv === -2) {
        scholarGlobe(m, M, 50, 14, 0, false, false);
      } else {
        scholarGlobe(m, M, 49, 16, gz, false, lv >= 2);
        if (lv <= 0) {
          produceCrate(m, M, 54, 5, gz, 7, 5, 4, null, r);
          for (const sx of [56, 58]) for (let dz = 1; dz <= 6; dz++) vset(m, sx, 7, gz + dz, M.paper, 1.04);
        }
        if (lv >= 1) {
          // Sleek brass refracting telescope on tripod in back-right aimed skyward!
          brassTelescope(m, M, 56, 5, gz, lv >= 2);
        }
        if (lv >= 3) {
          // Golden brass astrolabe column on right-front corner
          for (let dz = 0; dz < 5; dz++) vset(m, 59, 16, gz + dz, M.marble, 1.02);
          for (let a = 0; a < 12; a++) {
            const th = (a * Math.PI * 2) / 12;
            vset(m, 59 + Math.round(Math.cos(th) * 2), 16, gz + 7 + Math.round(Math.sin(th) * 2), M.giltHi, 1.08);
          }
        }
      }
    } else if (i === 3) {
      // DOTTIE (ART): tall A-frame studio easel with painted canvas + classical marble bust / Winged Victory on pedestal
      studioEasel(m, M, 45, 15, gz, lv);
      sculpturePedestal(m, M, 56, 4, gz, lv);
      if (lv >= 1) {
        copperPot(m, M, 59, 15, gz, 2, 5, lv >= 3 ? M.gilt : M.terracotta, M.giltHi);
      }
    } else {
      // GIDEON (RELIGION): sanctuary wayside belfry with flared bronze/gold bell + lily urn + votive candle stand
      sanctuaryBelfry(m, M, 47, 4, gz, lv);
      lilyUrn(m, M, 56, 13, gz, lv);
      if (lv >= -2) {
        // Low votive candle stand
        for (let x = 47; x <= 53; x++) for (let y = 16; y <= 18; y++) vset(m, x, y, gz + 2, lv >= 2 ? M.marble2 : M.oak, 0.98);
        for (const lx of [47, 53]) for (let dz = 0; dz < 2; dz++) { vset(m, lx, 16, gz + dz, M.oakDark, 0.94); vset(m, lx, 18, gz + dz, M.oakDark, 0.94); }
        const nCand = lv <= -2 ? 1 : lv <= 0 ? 3 : 4;
        for (let c = 0; c < nCand; c++) {
          putCandle(m, M, 48 + c * 2, 17, gz + 3, 2 + (c % 2), night, c === 1 ? glows : null, 10);
        }
      }
    }

    // At +3, a dedicated low warm pedestal lamp on the outer corner of the dais
    if (lv >= 3) {
      const lx = 63, ly = 20;
      for (let dz = 0; dz < 6; dz++) vset(m, lx, ly, gz + dz, M.marble, 1.0);
      vset(m, lx, ly, gz + 6, M.gilt, 1.05);
      vset(m, lx, ly, gz + 7, night ? PAL.glow : M.amberGlass, night ? -1.08 : 1.06);
      vset(m, lx, ly, gz + 8, M.giltHi, 1.08);
      glows.push({ x: lx + 0.5, y: ly + 0.5, z: gz + 7.5, r: 12 });
    }
  }

  // =========================================================================
  // ROOF FINIAL (+3) & LANTERNS
  // =========================================================================
  function buildRoofFinial(m, M, i, cx, cy, z0) {
    // Gilded pedestal base on ridge
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) vset(m, cx + dx, cy + dy, z0, M.gilt, 1.04);
    vset(m, cx, cy, z0 + 1, M.giltHi, 1.08);
    if (i === 0) {
      // Golden harvest sheaf / apple-and-wheat finial
      for (let dz = 2; dz <= 6; dz++) vset(m, cx, cy, z0 + dz, M.giltHi, 1.08);
      for (const sx of [-2, -1, 1, 2]) vset(m, cx + sx, cy, z0 + 4 + (Math.abs(sx) === 2 ? 1 : 0), M.gilt, 1.06);
    } else if (i === 1) {
      // Golden gear-and-hammer finial
      for (let a = 0; a < 8; a++) {
        const th = (a * Math.PI) / 4;
        vset(m, cx + Math.round(Math.cos(th) * 3), cy, z0 + 5 + Math.round(Math.sin(th) * 3), M.giltHi, 1.09);
      }
      vset(m, cx, cy, z0 + 5, M.steelHi, 1.08);
    } else if (i === 2) {
      // Golden armillary sphere finial
      for (let a = 0; a < 12; a++) {
        const th = (a * Math.PI * 2) / 12;
        vset(m, cx + Math.round(Math.cos(th) * 3), cy, z0 + 5 + Math.round(Math.sin(th) * 3), M.giltHi, 1.09);
        vset(m, cx + Math.round(Math.cos(th) * 3), cy + Math.round(Math.sin(th) * 2), z0 + 5, M.gilt, 1.06);
      }
      vset(m, cx, cy, z0 + 5, M.sapphireGlass, 1.1);
    } else if (i === 3) {
      // Gilded lyre / winged palette crest
      for (const sx of [-2, 2]) for (let dz = 2; dz <= 6; dz++) vset(m, cx + sx, cy, z0 + dz, M.giltHi, 1.08);
      vset(m, cx - 3, cy, z0 + 7, M.giltHi, 1.1); vset(m, cx + 3, cy, z0 + 7, M.giltHi, 1.1);
      for (let dz = 2; dz <= 6; dz++) vset(m, cx, cy, z0 + dz, M.gilt, 1.05);
    } else {
      // Radiant golden sun-wheel cross finial
      for (let dz = 2; dz <= 8; dz++) vset(m, cx, cy, z0 + dz, M.giltHi, 1.1);
      for (let dx = -3; dx <= 3; dx++) vset(m, cx + dx, cy, z0 + 5, M.giltHi, 1.1);
      for (const [dx, dz] of [[-2, 3], [2, 3], [-2, 7], [2, 7]]) vset(m, cx + dx, cy, z0 + dz, M.gilt, 1.07);
    }
  }

  function putPostLantern(m, M, x, y, z, lv, night, lit, ornate) {
    const iron = ornate ? M.gilt : PAL.stoneDark;
    vset(m, x, y, z + 5, iron, 1.02);
    for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) {
      vset(m, x + dx, y + dy, z + 4, iron, 0.98);
      vset(m, x + dx, y + dy, z, iron, 0.94);
      for (const gz of [1, 2, 3]) {
        const col = !lit ? M.ironDark : night ? PAL.glow : M.amberGlass;
        vset(m, x + dx, y + dy, z + gz, col, lit && night ? -1.05 : 1.04);
      }
    }
  }

  // =========================================================================
  // MAIN STALL BUILDER (part: 'back' or 'front')
  // =========================================================================
  function buildModel(i, part, PAL, level = 0, opt = {}) {
    const { W: SW, D: SD, Z1, Z0, AY } = SPEC;
    const lv = clamp(level | 0, -3, 3);
    const closed = !!opt.closed;
    const night = PAL === DUSK;
    const r = mulberry32((0x80074 ^ (i * 4099) ^ ((lv + 7) * 131071) ^ (part === 'back' ? 11 : 97)) >>> 0);
    const m = vmodel();
    const glows = (m.mark.glows = []);
    const M = getM(night);

    const famRaw = TCOL[i];
    const fam = night ? hshade(famRaw, 0.65) : famRaw;
    const famDark = hshade(fam, 0.78);
    const famHi = hshade(fam, 1.15);
    const cream = lv <= -3 ? M.sack : lv === -2 ? M.oldCanvas : lv >= 2 ? M.creamHi : PAL.wall;
    const stripe = lv <= -3 ? hshade(fam, 0.62) : lv === -2 ? hshade(fam, 0.78) : lv === -1 ? hshade(fam, 0.88) : fam;
    const postWood = lv <= -2 ? M.rotWood : lv <= 0 ? PAL.timber : lv === 1 ? M.oak : M.oakHi;

    const awZ = y => Z1 - Math.round(((Z1 - Z0) * y) / AY);

    const postCut = px => (px === SW - 4 ? 28 : 20);
    const postCol = (z, fluted) => {   // a front post's cube: its band at z = 13 and near the top, fluted at +2 / +3
      if (!closed && lv >= 3) return z === 13 || z === 42 ? M.gilt : fluted ? M.marble2 : M.marble;
      if (!closed && lv === 2) return z === 13 || z === 42 ? M.brass : fluted ? M.ashlar2 : M.ashlar;
      if (!closed && lv === 1 && (z === 13 || z === 41)) return fam;
      return postWood;
    };
    // the tied-back silk curtain at a front post at +2 / +3, split like the post: below postCut(px) in `front` (the right
    // one's tail, z = 24..27, hangs in front of the till's corner), the rest in `back`
    const drapeW = z => (z < 24 || z > 45 ? 0 : z > 36 ? Math.min(5, Math.floor((z - 34) * 0.6)) : z < 29 ? Math.min(3, Math.floor((30 - z) * 0.5)) : 1);
    const drape = (px, front) => {
      if (closed || lv < 2) return;
      const inward = px === 0 ? 1 : -1, baseX = px === 0 ? 4 : SW - 5;
      for (let z = 24; z <= 45; z++) {
        if (front !== z < postCut(px)) continue;
        const w = drapeW(z);
        for (let k = 0; k < w; k++) {
          const isGold = lv >= 3 && (z === 29 || k === w - 1);
          vset(m, baseX + k * inward, SD - 1, z, isGold ? M.giltHi : stripe, 1.0);
        }
      }
    };

    // Awning stripe colour function across x (-4..SW+3) and y (0..AY)
    const awCol = (x, y) => {
      const band = Math.floor((x + 4) / 6) % 2 === 0;
      if (lv <= -3) {
        if (((x * 13 + y * 7) & 15) === 0) return M.sackDark;
        return band ? stripe : cream;
      }
      if (lv === -2) {
        // Rusted sheet-iron & pale raw-canvas repair patches on outer bays (away from central emblem)
        if (x >= 1 && x <= 8 && y >= 6 && y <= 15) return (x + y) & 1 ? M.rust : M.rustHi;
        if (x >= 35 && x <= 42 && y >= 14 && y <= 23) return M.rawPlank;
        return band ? stripe : cream;
      }
      if (lv >= 3) {
        // Masterwork bordered & diaper-accented canopy
        if (x <= -2 || x >= SW + 1 || y === 0 || y === AY) return M.gilt;
        const dia = ((x + y) % 4 === 0) && band;
        return dia ? famHi : band ? stripe : cream;
      }
      if (lv === 2) {
        if (x === -4 || x === SW + 3) return M.brass;
        return band ? ((x + y) % 3 === 0 ? famDark : stripe) : cream;
      }
      if (lv === 1) {
        if (x === -4 || x === SW + 3) return famDark;
        return band ? stripe : cream;
      }
      return band ? stripe : cream;
    };

    if (part === 'back') {
      m.mark.shadow = [
        { x: SW / 2 + 2, y: SD / 2, rx: 41, ry: 14.5 },
        { x: 54, y: 11, rx: 18, ry: 8.5 },
      ];

      // 1. Back posts (x = 0..3 and SW-4..SW-1, y = 0..3) on stone pads
      const padCol = lv >= 2 ? M.ashlar : PAL.stone;
      for (const px of [0, SW - 4]) {
        for (let dx = -1; dx <= 4; dx++) for (let dy = -1; dy <= 4; dy++) {
          if ((dx === -1 || dx === 4) && (dy === -1 || dy === 4)) continue;
          vset(m, px + dx, dy, 0, padCol, 0.94 + r() * 0.06);
          if (lv >= 2) vset(m, px + dx, dy, 1, M.ashlar2, 0.96);
        }
        for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 4; dy++) {
          const trim = lv >= 1 && (dx === 0 || dx === 3) && (dy === 0 || dy === 3);
          for (let z = 1; z < awZ(0); z++) {
            const splash = lv <= -2 && z < 8 ? 0.82 : z < 5 ? 0.9 : 1;
            const c = lv >= 3 && (z === 12 || z === 42) ? M.gilt : trim && lv >= 1 ? famDark : postWood;
            vset(m, px + dx, dy, z, c, (0.94 + ((dx + dy) & 1) * 0.04) * splash);
          }
        }
        if (lv <= -2) {
          vset(m, px - 1, 3, 0, M.weed, 0.95);
          if (lv === -3) vset(m, px + 4, 2, 0, M.weedHi, 0.98);
        }
      }

      // 2. Upper front posts (z = postCut..awZ), knee braces, silk curtains & post lanterns!
      // Lower front post bases (z = 12..postCut - 1) sit in `front` so they depth-sort cleanly with the counter and till,
      // while upper shafts (z = postCut..awZ) sit in `back` so they depth-sort cleanly beneath the awning & valance!
      for (const px of [0, SW - 4]) {
        for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 4; dy++) {
          const sy = SD - 4 + dy;
          const fluted = lv >= 2 && !closed && (dx === 1 || dx === 2) && dy === 3;
          for (let z = postCut(px); z < awZ(sy); z++) vset(m, px + dx, sy, z, postCol(z, fluted), 0.97);
        }
        // Tied-back silk corner curtain drapes at +2/+3 (drape; the right one's tail in `front`)!
        drape(px, false);
      }
      // Overhead front tie-beam & mortised knee braces (missing left brace at -3)
      for (let x = 4; x < SW - 4; x++) {
        for (let z = awZ(SD - 2) - 2; z < awZ(SD - 2); z++) {
          vset(m, x, SD - 2, z, !closed && lv >= 2 ? famDark : postWood, 0.94);
        }
      }
      for (let k = 0; k < 10; k++) {
        const braceC = !closed && lv >= 3 ? M.gilt : !closed && lv === 2 ? M.ashlar2 : postWood;
        for (const dz of [0, 1, 2]) {
          if (lv > -3 || closed) vset(m, 4 + k, SD - 2, 37 + k + dz, braceC, 0.96);
          vset(m, SW - 5 - k, SD - 2, 37 + k + dz, braceC, 0.96);
        }
      }
      // Hanging post lanterns (right post from -2 up; unlit broken at -3/closed; TWIN left+right lanterns from +1 up!)
      const litR = !closed && lv >= -2;
      for (let dx = 0; dx <= 2; dx++) vset(m, SW + dx, SD - 2, 43, !closed && lv >= 3 ? M.gilt : PAL.stoneDark, 1.0);
      putPostLantern(m, M, SW + 1, SD - 3, 38, lv, night, litR, !closed && lv >= 2);
      if (!closed && lv >= 1) {
        for (let dx = 0; dx <= 2; dx++) vset(m, -1 - dx, SD - 2, 43, lv >= 3 ? M.gilt : PAL.stoneDark, 1.0);
        putPostLantern(m, M, -3, SD - 3, 38, lv, night, true, lv >= 2);
        glows.push({ x: -2, y: SD - 2, z: 40, r: 13 });
      }

      // Back interior shelves, trestle & hanging eaves items
      if (!closed) buildBackInterior(m, M, i, lv, night, glows, r);
      else {
        // Bare empty trestle when family left town
        for (const lx of [6, 37]) for (const ly of [1, 6]) for (let z = 0; z < 8; z++) vset(m, lx, ly, z, M.rotWood, 0.9);
        for (let x = 5; x <= 38; x++) for (let y = 1; y <= 6; y++) vset(m, x, y, 8, M.rotWood2, 0.92);
      }

      // 3. Closed stall: rolled-up awning on back beam, unlit dark lantern, no crest
      if (closed) {
        for (let x = -2; x <= SW + 1; x++) for (const [y, z] of [[0, awZ(0)], [1, awZ(0)], [0, awZ(0) + 1], [1, awZ(0) + 1]]) {
          vset(m, x, y, z, hshade(awCol(x, 0), 0.88), 0.95);
        }
        m.mark.lamp = { x: SW + 2, y: SD - 2, z: 39, halo: false };
        m.mark.crest = null;
        return vdone(m);
      }

      // 4. Pitched Canopy / Awning (x = -4..SW+3, y = 0..AY), keeping x = 9..35 intact for trade crest at every stage!
      // Bare wooden rafters under holes at -3
      if (lv <= -3) {
        for (const rx of [2, 7, 37, 41]) for (let y = 0; y <= AY; y++) vset(m, rx, y, awZ(y) - 1, M.rotWood2, 0.88);
      }
      for (let y = 0; y <= AY; y++) {
        const z = awZ(y);
        for (let x = -4; x <= SW + 3; x++) {
          // Ragged outer-bay holes at -3 (never inside central crest zone x = 9..35!)
          if (lv <= -3) {
            const holeL = x >= 0 && x <= 6 && y >= 7 && y <= 16 && ((x + y) % 5 !== 0);
            const holeR = x >= 37 && x <= 42 && y >= 15 && y <= 23 && ((x * 3 + y) % 4 !== 0);
            const frayEdge = (x === -4 || x === SW + 3) && ((y * 5 + x) % 3 === 0);
            if (holeL || holeR || frayEdge) continue;
          }
          vset(m, x, y, z, awCol(x, y), (y === AY ? 0.93 : 0.98) + r() * 0.03);
        }
      }

      // Compute awning step faces for paintRoofIcon (trade emblem centered on canopy at all 7 stages)
      const faces = [];
      let u = 0;
      for (let y = 0; y <= AY;) {
        let y1 = y;
        while (y1 < AY && awZ(y1 + 1) === awZ(y)) y1++;
        const z = awZ(y) + 1, run = y1 + 1 - y;
        faces.push({ o: { y, z }, d: { x: 0, y: 1, z: 0 }, u0: u, u1: u + run });
        u += run;
        if (y1 < AY) {
          const drop = awZ(y) - awZ(y1 + 1);
          faces.push({ o: { y: y1 + 1, z }, d: { x: 0, y: 0, z: -1 }, u0: u, u1: u + drop, riser: true });
          u += drop;
        }
        y = y1 + 1;
      }
      m.mark.crest = { x: 22.5, u: u / 2, size: 28, faces };

      // Back ridge roll / gilded ridge cresting (+2/+3)
      for (let x = -4; x <= SW + 3; x++) {
        for (const dz of [0, 1]) vset(m, x, -1, Z1 + dz, hshade(awCol(x, 0), 0.9), 0.97);
        if (lv >= 2 && (x + 4) % 2 === 0) {
          vset(m, x, -1, Z1 + 2, lv >= 3 ? M.giltHi : M.brass, 1.06);
          if (lv >= 3 && (x + 4) % 4 === 0) vset(m, x, -1, Z1 + 3, M.giltHi, 1.1);
        }
      }
      for (const x of [-5, SW + 4]) vset(m, x, -1, Z1, lv >= 2 ? M.gilt : M.oakDark, 1.02);

      // Sculpted 3D golden trade finial at +3 on the ridge crown!
      if (lv >= 3) buildRoofFinial(m, M, i, 22, -1, Z1 + 2);

      // Front & side valances (frayed at -3, straight austere at -1, scalloped at 0+, gilt-fringed at +3)
      for (let x = -4; x <= SW + 3; x++) {
        let drop;
        if (lv <= -3) drop = [1, 4, 2, 0, 3, 5, 2][(x + 8) % 7];
        else if (lv === -2) drop = [3, 4, 2, 3, 5][(x + 8) % 5];
        else if (lv === -1) drop = 3;
        else {
          const inStripe = ((x + 4) % 6 + 6) % 6;
          const tip = inStripe === 2 || inStripe === 3;
          drop = (lv >= 1 ? 4 : 3) + (tip ? 2 : 0);
        }
        for (let dz = 1; dz <= drop; dz++) {
          const isTip = dz === drop && lv >= 2;
          vset(m, x, AY, Z0 - dz, isTip ? (lv >= 3 ? M.giltHi : famDark) : awCol(x, AY), 0.96);
        }
      }
      if (lv !== -1) {
        for (const sx of [-4, SW + 3]) for (let y = 0; y < AY; y++) {
          if (lv <= -3 && (y * 3 + sx) % 4 === 0) continue;
          const z1 = awZ(y), tip = y % 6 === 2 || y % 6 === 3;
          const drop = lv <= -2 ? 2 + (y % 3 === 0 ? 2 : 0) : 3 + (tip ? 2 : 0);
          for (let dz = 1; dz <= drop; dz++) {
            const isTip = dz === drop && lv >= 3;
            vset(m, sx, y, z1 - dz, isTip ? M.giltHi : stripe, 0.95);
          }
        }
      }

      // Primary lantern mark (for ground light pool in night sprite)
      const LX = SW + 2, LY = SD - 2;
      if (lv <= -3) {
        m.mark.lamp = { x: 39.5, y: 25.5, z: 13.5, halo: false, poolRx: 11, poolRy: 5, poolA: 0.12 };
      } else {
        m.mark.lamp = { x: LX + 1, y: LY + 1, z: 39, r: lv === -2 ? 9 : 13, poolRx: 22, poolRy: 10, poolA: lv === -2 ? 0.13 : 0.2 };
        if (lv >= 1) m.mark.lamp2 = { x: -2, y: LY + 1, z: 39, poolRx: 20, poolRy: 9, poolA: 0.18 };
      }

      // Player's pennant pole above back-right corner post
      if (opt.you) {
        for (let z = awZ(0); z <= Z1 + 22; z++) {
          vset(m, SW - 2, 1, z, postWood, 0.95);
          vset(m, SW - 1, 1, z, postWood, 0.93);
        }
        for (let dx = -2; dx <= -1; dx++) for (let dy = 0; dy <= 1; dy++) {
          vset(m, SW + dx, 1 + dy, Z1 + 23, TIER[3].f, night ? 0.75 : 1.08);
        }
        m.mark.flag = { x: SW - 1, y: 1.5, z: Z1 + 22.5 };
      }

      return vdone(m);
    }

    // =========================================================================
    // PART === 'FRONT': Counter, Frontal cloth, Till, Wares & Side Courtyard
    // =========================================================================

    if (!closed && lv <= -3) {
      // Tiny lone tallow stub glowing dimly on counter corner so -3 isn't pitch-black at night
      putCandle(m, M, 36, 25, 12, 1, night, glows, 8);
    }

    // 1. Counter Body (x = 0..SW-1, y = SD-8..SD-1, z = 0..11, overhanging lip at y = SD, z = 10..11)
    const counterTop = closed ? M.rotWood : lv <= -3 ? M.rotWood : lv === -2 ? M.oak : lv >= 3 ? (i === 0 ? M.honeyStone : M.marble) : hshade(M.benchTop, 1.06);
    const plinthC = closed || lv <= -2 ? M.mud : lv >= 1 ? PAL.stone2 : M.oakDark;
    const famBody = (x, z) => {
      if (closed || lv <= -3) return ((x * 5 + z * 3) % 11 === 0) ? M.rawPlank2 : (Math.floor(x / 3) & 1) ? M.rotWood : M.rotWood2;
      if (lv === -2) return (x >= 7 && x <= 11 && z >= 4 && z <= 7) ? M.rawPlank : (Math.floor(x / 4) & 1) ? M.oakDark : M.oak;
      if (lv === -1) return (Math.floor(x / 3) & 1) ? M.oakDark : M.stave;
      if (lv === 0) return (Math.floor(x / 4) & 1) ? M.benchTop : hshade(M.benchTop, 0.92);
      if (lv === 1) {
        const frame = x % 9 === 4 || z === 2 || z === 9;
        return frame ? famDark : hshade(M.benchTop, 1.04);
      }

      const trim = x % 10 === 4 || z === 2 || z === 9;
      if (trim) return lv >= 3 ? M.gilt : M.ashlar2;
      if (i === 0) return ((x + z) & 1) ? M.honeyStone : M.honeyStone2;
      if (i === 1) return ((x + z) & 1) ? M.tudorBrick : M.tudorBrick2;
      if (i === 2) return (x % 2 === 0) ? M.ashlar : M.ashlar2;
      if (i === 3) return ((x + z) % 4 === 0) ? M.terracotta : M.venetian;
      return ((x + z) & 1) ? M.ashlar : M.marble2;
    };

    shellBox(m, 0, SD - 8, 0, SW, 8, 12, (dx, dy, dz) => {
      const isCornerPost = dx < 4 || dx >= SW - 4;
      if (dz === 11) return counterTop;
      if (dz <= (!closed && lv >= 1 ? 1 : 0)) return plinthC;
      if (isCornerPost) return !closed && lv >= 3 ? M.marble2 : !closed && lv === 2 ? M.ashlar2 : postWood;
      return famBody(dx, dz);
    });
    // Lower front post shafts (z = 12..postCut - 1) inside `front` so they cleanly occlude the rear corner of the counter
    // and the till's edge!
    for (const px of [0, SW - 4]) {
      for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 4; dy++) {
        const sy = SD - 4 + dy;
        const fluted = lv >= 2 && !closed && (dx === 1 || dx === 2) && dy === 3;
        for (let z = 12; z < postCut(px); z++) vset(m, px + dx, sy, z, postCol(z, fluted), 0.97);
      }
      drape(px, true);
    }
    // Front overhanging counter lip (z = 10..11, flush with corner posts)
    for (let x = 0; x < SW; x++) {
      if ((closed || lv <= -3) && (x === 16 || x === 17)) continue;
      vset(m, x, SD, 11, hshade(counterTop, 0.96), 0.98);
      if (!closed && lv >= 1) vset(m, x, SD, 10, lv >= 3 ? M.gilt : hshade(counterTop, 0.86), 0.95);
    }

    // 2. Counter Frontal Cloth / Apron (x = 10..33, y = SD; omitted when closed!)
    if (!closed) {
      if (lv <= -3) {
        for (let x = 13; x <= 19; x++) for (let z = 7; z <= 11; z++) {
          if ((x + z) % 4 !== 0) vset(m, x, SD, z, M.sackDark, 0.92);
        }
      } else if (lv === -2) {
        for (let x = 14; x <= 26; x++) for (let z = 5; z <= 11; z++) {
          vset(m, x, SD, z, x === 14 || x === 26 || z === 5 ? stripe : M.oldCanvas, 0.95);
        }
      } else {
        const x0 = lv === -1 ? 14 : 10, x1 = lv === -1 ? 29 : 33;
        const zBot = lv === -1 ? 4 : 2;
        const clothBg = lv >= 3 ? stripe : M.linen;
        const borderC = lv >= 3 ? M.giltHi : stripe;
        for (let x = x0; x <= x1; x++) {
          const edge = x <= x0 + 1 || x >= x1 - 1;
          vset(m, x, SD - 1, 11, borderC, 0.99);
          vset(m, x, SD, 11, borderC, 0.96);
          for (let z = zBot; z <= 10; z++) {
            const hem = z === zBot || (lv >= 1 && z === zBot + 1);
            const motif = lv >= 2 && Math.abs(x - (x0 + x1) / 2) <= 2 && z >= zBot + 3 && z <= zBot + 6;
            const c = edge || hem ? borderC : motif ? (lv >= 3 ? M.giltHi : famDark) : clothBg;
            vset(m, x, SD, z, c, 0.99);
          }
          if (lv >= 0 && (x % 2 === 0)) {
            vset(m, x, SD, zBot - 1, lv >= 3 ? M.gilt : famDark, 0.95);
          }
        }
      }
    }

    // 3. The Till (x = 27..33, y = 21..25 — 100% clear of the right front post!) & Coin Stacks
    if (!closed) {
      if (lv <= -3) {
        for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 3; dy++) {
          if (dx === 3 && dy === 2) continue;
          vset(m, 29 + dx, 22 + dy, 12, M.terracotta2, 0.93);
        }
      } else if (lv === -2) {
        shellBox(m, 28, 22, 12, 5, 4, 3, M.tin);
        vset(m, 26, 24, 12, tone(TIER[3].f, night), 1.0);
      } else {
        const boxW = 7, boxH = lv >= 2 ? 6 : 5;
        const bodyC = lv >= 3 ? M.gilt : lv === 2 ? M.oakDark : M.iron;
        const bandC = lv >= 3 ? M.giltHi : M.brass;
        shellBox(m, 27, 21, 12, boxW, 5, boxH, (dx, dy, dz) => {
          const rim = (dx === 0 || dx === boxW - 1) && (dy === 4 || dz === boxH - 1);
          const slot = dz === boxH - 1 && dy === 2 && dx >= 2 && dx <= boxW - 3;
          if (slot) return M.ironDark;
          if (rim || (lv >= 1 && dz === 0)) return bandC;
          return dz === boxH - 1 ? hshade(bodyC, 1.14) : bodyC;
        });
        vset(m, 30, 26, 14, bandC, 1.1); vset(m, 31, 26, 14, bandC, 1.06);
        const stacks = lv === -1 ? [[25, 24, 2]]
          : lv === 0 ? [[25, 24, 3], [26, 23, 2]]
          : lv === 1 ? [[25, 24, 5], [26, 23, 3], [24, 25, 2]]
          : [[25, 24, 7], [26, 23, 5], [25, 22, 4], [24, 25, 3]];
        for (const [cx, cy, ch] of stacks) {
          for (let dz = 0; dz < ch; dz++) {
            vset(m, cx, cy, 12 + dz, tone(dz & 1 ? TIER[3].f : hshade(TIER[3].f, 0.9), night), 1.06);
          }
        }
      }
    }

    // 4. Foreground Counter Wares & Side Showcase Courtyard
    if (!closed) {
      buildCounterWares(m, M, i, lv, night, glows, r);
      buildSideDisplay(m, M, i, lv, night, glows, r);
    }

    vdone(m);
    // Suppress the top diamond face of the two front post bases' top cubes (z = postCut - 1) so the join with `back` is
    // seamless, and of a curtain's top cubes in `front` where the curtain goes on above in `back`
    for (const v of m.sorted) {
      if ((v.x < 4 || v.x >= SW - 4) && v.y >= SD - 4 && v.z === postCut(v.x < 4 ? 0 : SW - 4) - 1) v.fT = false;
      else if (!closed && lv >= 2 && v.y === SD - 1) for (const px of [0, SW - 4]) {
        const zc = postCut(px) - 1, k = px === 0 ? v.x - 4 : SW - 5 - v.x;
        if (v.z === zc && drapeW(zc) > 0 && k >= 0 && k < drapeW(zc + 1)) v.fT = false;
      }
    }
    return m;
  }


  return { spec: SPEC, model: buildModel };
})();
