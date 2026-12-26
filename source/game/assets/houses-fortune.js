
const HOUSE_LOOK = (() => {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = hsMix;

  // Darken custom day hexes cleanly for DUSK (matches kit.js lmCool)
  function dk(hex, night) {
    return night ? lmCool(hex) : hex;
  }

  // Deterministic integer hashes in [0, 1)
  const h2 = (x, y, s = 0) => mtHash(x, y, s);
  const h3 = (x, y, z, s = 0) => mtHash(x * 7 + z * 13, y * 11 - z * 5, s);

  // Curated woodcut-harmonious material palette (day values; darkened via dk() at night)
  const MAT_DAY = {
    // Dilapidation & raw fabric
    rotThatch: '#695A42', rotThatch2: '#564935', mudDaub: '#8A7A62', dampStain: '#6B6855',
    soot: '#45433F', rust: '#8A4E32', rustHi: '#A4603E', tar: '#3E3C37',
    rawBoard: '#C2A476', rawBoard2: '#A1845A', oldCanvas: '#D4C9B2', lath: '#6B5038',
    moss: '#667B43', lichen: '#848A6A', weed: '#58743B', weedHi: '#73904A', deadTwig: '#695640',
    // Vernacular & fine roofs
    reed: '#B79A5C', reed2: '#9E8249', reedHi: '#C8AC6E',
    pantile: '#A85234', pantile2: '#8F4329', ochreTile: '#CC8E35', ochreTile2: '#B07728',
    welshSlate: '#4B5E6D', welshSlate2: '#3D4D5A', indigoTile: '#2C5178', indigoTile2: '#406B96',
    seaSlate: '#4C6A74', venetianRed: '#A24B39', heatherSlate: '#584F6D', heatherSlate2: '#473F59',
    copper: '#B56A3F', copper2: '#985531', verdigris: '#578E7A', verdigris2: '#467765',
    lead: '#949EA5',
    // Family-specific opulent wall fabrics & stone dressings
    creamHi: '#F4EBDA', butterWall: '#F2E4C6', honeyStone: '#D8C093', honeyStone2: '#C4AB7E',
    tudorBrick: '#9D5B45', tudorBrick2: '#894D39', sandWall: '#E7DBC3', venetianStucco: '#EED9C3',
    venetianStucco2: '#E1C4A8', silverAshlar: '#E7E2D8',
    limestone: '#E4DCD0', limestone2: '#D1C7B6', marble: '#F2EEE6', marble2: '#DDD7CA',
    gilt: '#D8A438', giltHi: '#EFC85E', brass: '#C69536',
    // Stained glass (day)
    sgAmber: '#D9952E', sgRuby: '#C2463A', sgSapphire: '#356BA6', sgEmerald: '#498C62', sgViolet: '#7D5BA6',
    // Stained glass (emissive night)
    ngAmber: '#FFC454', ngRuby: '#F26D5B', ngSapphire: '#68A8F8', ngEmerald: '#6CD492', ngViolet: '#B48CF2',
  };

  function getMat(night) {
    const M = {};
    for (const k in MAT_DAY) {
      M[k] = k.startsWith('ng') ? MAT_DAY[k] : dk(MAT_DAY[k], night);
    }
    return M;
  }

  // Family architectural & material profiles
  // 0 Aggie (food), 1 Barnaby (craft), 2 Cosima (research), 3 Dottie (art), 4 Gideon (religion)
  const FAM_PROF = [
    { hip: 5, lucarne: true, chimX: 0.58, sg: ['sgAmber', 'sgEmerald', 'ngAmber', 'ngEmerald'] },
    { hip: 0, crossW: 6, chimX: 0.16, twinChim: true, sg: ['sgSapphire', 'sgAmber', 'ngSapphire', 'ngAmber'] },
    { hip: 0, dormers: true, hood: 'pediment', chimX: 0.54, sg: ['sgSapphire', 'sgAmber', 'ngSapphire', 'ngAmber'] },
    { hip: 0, studioW: 6, steppedGable: true, chimX: 0.74, sg: ['sgRuby', 'sgEmerald', 'ngRuby', 'ngEmerald'] },
    { hip: 0, porch: true, lancets: true, chimX: 0.26, sg: ['sgViolet', 'sgAmber', 'ngViolet', 'ngAmber'] },
  ];

  // =========================================================================
  // HOUSE BUILDER — "FABRIC AND FINERY"
  // =========================================================================
  function buildCarbonHouse(o, PAL) {
    const W = o.w, D = o.d, H = o.h, L = clamp(o.level | 0, -3, 3), famI = o.emblem | 0;
    const night = PAL === DUSK || o.win === 'glow';
    const C = HS_COL[night ? 'd' : 'l'];
    const LM = LM_COL[night ? 'd' : 'l'];
    const M = getMat(night);
    const P = FAM_PROF[famI] || FAM_PROF[0];
    const r = mulberry32(((o.seed * 1e9) | 0) ^ 0x43415242 ^ ((L + 11) * 4099));
    const jit = (a, b) => a + r() * (b - a);

    const famRaw = TCOL[famI];
    const fam = night ? hshade(famRaw, 0.72) : famRaw;
    const famD = hshade(fam, 0.82);
    const famHi = hshade(fam, 1.14);

    const m = vmodel();
    const wins = (m.mark.wins = []);
    const mid = (D - 1) / 2;
    const RH = (D + 1) / 2;
    const ridge = H + 1 + RH;
    const xc = Math.round(W / 2);

    const hMain = (x, y) => {
      if (x < -2 || x > W + 1 || y < -2 || y > D + 1) return -99;
      const slope = H + 1 + Math.min(y + 2, D + 1 - y);
      const capped = famI === 0 && L <= 0 && Math.abs(y - mid) <= 1 ? ridge - 1 : slope;
      if (P.hip) {
        const hipL = ridge + x + 2 - P.hip;
        const hipR = ridge + (W - 1 - x) + 2 - P.hip;
        return Math.min(capped, hipL, hipR);
      }
      return capped;
    };

    // ---- 1. Visible front & gable structural shell (no hidden back/floor cubes; roof inner faces culled below) ----
    const roofCubes = new Set();
    const setRoof = (x, y, z, c, j) => { vset(m, x, y, z, c, j); roofCubes.add(vkey(x, y, z)); };
    for (let x = 0; x < W; x++) {
      const zFront = hMain(x, D - 1) - 1;
      for (let z = H + 1; z <= zFront; z++) vset(m, x, D - 1, z, PAL.timber, 0.92);
    }

    // ---- 2. Plinth, Family-Distinct Wall Fabric, Quoins & Three-Bay Framing ----
    const bayL = xc - 5, bayR = xc + 5;
    const iconY0 = Math.floor(D / 2 - 7), iconY1 = Math.ceil(D / 2 + 7);
    const iconZ0 = 4, iconZ1 = 18;
    const inIconPatch = (y, z) => y >= iconY0 && y <= iconY1 && z >= iconZ0 && z <= iconZ1;
    const inIconGuard = (y, z) => y >= iconY0 - 1 && y <= iconY1 + 1 && z >= iconZ0 - 1 && z <= iconZ1 + 2;

    const quoinStone = famI === 0 ? M.honeyStone : famI === 3 ? M.marble : M.limestone;
    const quoinStone2 = famI === 0 ? M.honeyStone2 : famI === 3 ? M.marble2 : M.limestone2;

    function plinthColor(u, z) {
      const n = h2(u, z, 101 + famI * 7);
      if (L === -3) {
        if (z === 0 && n < 0.35) return PAL.soil;
        if (n < 0.4) return M.moss;
        return n < 0.72 ? PAL.stoneDark : M.dampStain;
      }
      if (L === -2) return n < 0.28 ? M.moss : n < 0.65 ? PAL.stoneDark : PAL.plinth;
      if (L === -1) return n < 0.5 ? PAL.plinth : PAL.stone2;
      if (L === 0) return z === 2 ? PAL.stone : (n < 0.45 ? PAL.stone2 : PAL.stone);
      if (L === 1) return z === 2 ? quoinStone : (n < 0.5 ? quoinStone2 : PAL.stone);
      if (L === 2) return z === 2 ? quoinStone : ((u >> 1) + z) % 2 === 0 ? quoinStone2 : PAL.stone;
      if (z === 2) return M.marble;
      return ((u >> 1) + z) % 2 === 0 ? quoinStone : quoinStone2;
    }

    function wallFabric(u, z, onGable, yGable) {
      // Always keep the 14x14 trade icon patch flat, plain, and light at EVERY level!
      if (onGable && inIconPatch(yGable, z)) {
        const gn = h2(yGable, z, 211 + famI);
        if (L <= -2) return gn < 0.38 ? PAL.wall2 : PAL.wall;
        if (L === -1) return gn < 0.25 ? PAL.wall2 : PAL.wall;
        if (L <= 1) return gn < 0.12 ? PAL.wall2 : PAL.wall;
        return famI === 0 ? M.butterWall : (gn < 0.2 ? M.limestone : M.creamHi);
      }
      // Flush heraldic cartouche frame right around the 14x14 icon patch
      if (onGable) {
        const onFrameY = (yGable === iconY0 - 1 || yGable === iconY1 + 1) && z >= iconZ0 - 1 && z <= iconZ1 + 1;
        const onFrameZ = (z === iconZ0 - 1 || z === iconZ1 + 1) && yGable >= iconY0 - 1 && yGable <= iconY1 + 1;
        if (onFrameY || onFrameZ) {
          const corner = (yGable === iconY0 - 1 || yGable === iconY1 + 1) && (z === iconZ0 - 1 || z === iconZ1 + 1);
          if (L === -3) return h2(yGable, z, 31) < 0.45 ? M.dampStain : C.bark;
          if (L === -2) return h2(yGable, z, 32) < 0.35 ? PAL.wall2 : PAL.timber;
          if (L === -1) return hshade(PAL.timber, 0.9);
          if (L === 0) return PAL.timber;
          if (L === 1) return corner ? quoinStone : fam;
          if (L === 2) return corner ? M.brass : ((yGable + z) % 2 === 0 ? quoinStone : fam);
          return corner ? M.giltHi : ((yGable + z) % 3 === 0 ? M.gilt : fam);
        }
      }

      const n = mtNoise(u / 3.2, z / 2.7, 130 + famI * 13);
      const h = h2(u, z, 150 + famI * 19);

      if (L === -3) {
        if (z <= 5 && n < 0.65) return z === 3 ? M.moss : M.dampStain;
        const crack = Math.abs(((u * 0.7 + z) % 12) - 6.0) < 0.6 && z >= 6 && z <= H - 3;
        if (crack) return famI === 3 ? LM.brick : famI === 1 ? M.soot : M.lath;
        if (n > 0.6) {
          if (famI === 0) return h < 0.5 ? M.mudDaub : M.rawBoard2;
          if (famI === 1) return h < 0.55 ? M.soot : C.bark;
          if (famI === 2) return h < 0.5 ? M.lichen : M.dampStain;
          if (famI === 3) return (u + z) % 2 ? LM.brick : LM.brick2;
          return h < 0.5 ? PAL.stoneDark : M.lichen;
        }
        return mix(PAL.wall2, M.mudDaub, 0.48);
      }
      if (L === -2) {
        // High-texture blotchy peeling limewash over darker substrate (distinct from calm -1!)
        if (z <= 4 && n < 0.5) return M.dampStain;
        if (n > 0.58) return famI === 3 ? LM.brick2 : famI === 1 ? M.soot : M.mudDaub;
        return n < 0.35 ? PAL.wall : PAL.wall2;
      }
      if (L === -1) {
        // Intact, calm, weathered buff plaster
        return h < 0.25 ? mix(PAL.wall2, M.mudDaub, 0.18) : PAL.wall2;
      }
      if (L === 0) {
        return h < 0.14 ? PAL.wall2 : PAL.wall;
      }
      if (L === 1) {
        if (famI === 0) return M.butterWall;
        if (famI === 1) return (z & 1) ? mix(PAL.wall, M.tudorBrick, 0.22) : PAL.wall;
        if (famI === 2) return M.sandWall;
        if (famI === 3) return M.venetianStucco;
        return M.silverAshlar;
      }
      if (L === 2) {
        if (famI === 0) return M.butterWall;
        if (famI === 1) return ((u + z) & 1) ? M.tudorBrick : M.tudorBrick2; // Master guildhall brick!
        if (famI === 2) {
          const course = (z - 3) >> 1;
          return ((u + (course & 1) * 2) % 4 === 0) ? M.honeyStone2 : M.sandWall;
        }
        if (famI === 3) return ((u + z) % 5 === 0) ? M.venetianStucco2 : M.venetianStucco;
        const course = (z - 3) >> 1;
        return ((u + (course & 1) * 2) % 4 === 0) ? M.limestone2 : M.silverAshlar;
      }
      // L === 3: Distinct opulent wall fabric per family!
      if (famI === 0) return ((u + z) % 6 === 0) ? M.honeyStone : M.butterWall;
      if (famI === 1) return (z % 4 === 0) ? M.limestone : (((u + z) & 1) ? M.tudorBrick : M.tudorBrick2);
      if (famI === 2) {
        const course = (z - 3) >> 1;
        return ((u + (course & 1) * 2) % 4 === 0) ? M.honeyStone : M.creamHi;
      }
      if (famI === 3) return (((u >> 1) + (z >> 1)) & 1) ? M.venetianStucco : M.venetianStucco2;
      return ((u + z) % 5 === 0) ? M.limestone : M.marble;
    }

    function frameColor(u, z) {
      if (L === -3) return h2(u, z, 41) < 0.3 ? M.rawBoard2 : hshade(PAL.timber, 0.85);
      if (L === -2) return hshade(PAL.timber, 0.9);
      if (L === -1) return PAL.timber;
      if (L === 0) return PAL.timber;
      if (L === 1) return fam;
      if (L === 2) return (u + z) % 5 === 0 ? famHi : fam;
      return (u + z) % 4 === 0 ? M.gilt : fam;
    }

    function friezeColor(u, z) {
      if (L <= -1) return u % 4 === 0 ? frameColor(u, z) : wallFabric(u, z, false, 0);
      if (L === 0) return u % 3 === 0 ? PAL.timber : PAL.wall;
      if (L === 1) return u % 3 === 0 ? fam : wallFabric(u, z, false, 0);
      if (L === 2) {
        if (famI === 0) return (u + z) % 2 === 0 ? M.ochreTile : M.butterWall;
        if (famI === 1) return u % 2 === 0 ? fam : M.brass;
        if (famI === 2) return u % 3 === 0 ? fam : M.sandWall;
        if (famI === 3) return [LM.art0, LM.art1, LM.art2, LM.art3][(u >> 1) & 3];
        return u % 2 === 0 ? fam : M.silverAshlar;
      }
      if (famI === 3) return u % 3 === 0 ? M.giltHi : [LM.art0, LM.art1, LM.art2, fam][(u >> 1) & 3];
      return u % 3 === 0 ? M.giltHi : (u % 3 === 1 ? fam : quoinStone);
    }

    // Paint Front Wall (y = D - 1)
    for (let x = 0; x < W; x++) {
      const isBayPost = x === bayL || x === bayR;
      for (let z = 0; z <= H; z++) {
        if (z <= 2) {
          vset(m, x, D - 1, z, plinthColor(x, z), jit(0.92, 1.05));
          continue;
        }
        if (L >= 1 && (x <= 1 || x >= W - 2)) {
          const wide = ((z >> 1) & 1) === 0;
          if (x === 0 || x === W - 1 || wide) {
            const qc = L === 3 && z % 4 === 0 ? M.gilt : quoinStone;
            vset(m, x, D - 1, z, qc, jit(0.96, 1.03));
            continue;
          }
        }
        if (z === H || z === H - 3 || isBayPost || (L <= 0 && (x === 0 || x === W - 1))) {
          vset(m, x, D - 1, z, frameColor(x, z), jit(0.93, 1.03));
        } else if (z === H - 2 || z === H - 1) {
          vset(m, x, D - 1, z, friezeColor(x, z), jit(0.95, 1.04));
        } else {
          const braceL = (x >= 2 && x <= 5 && z === H - 4 - (5 - x));
          const braceR = (x >= W - 6 && x <= W - 3 && z === H - 4 - (x - (W - 6)));
          if ((braceL || braceR) && L >= 0) {
            vset(m, x, D - 1, z, frameColor(x, z), jit(0.94, 1.02));
          } else {
            vset(m, x, D - 1, z, wallFabric(x, z, false, 0), jit(0.95, 1.04));
          }
        }
      }
    }

    // Paint Gable Wall (x = W - 1)
    for (let y = 0; y < D; y++) {
      for (let z = 0; z <= H; z++) {
        if (z <= 2) {
          vset(m, W - 1, y, z, plinthColor(W + y, z), jit(0.92, 1.05));
          continue;
        }
        if (!inIconPatch(y, z) && L >= 1 && (y <= 1 || y >= D - 2)) {
          const wide = ((z >> 1) & 1) === 0;
          if (y === 0 || y === D - 1 || wide) {
            const qc = L === 3 && z % 4 === 0 ? M.gilt : quoinStone;
            vset(m, W - 1, y, z, qc, jit(0.96, 1.03));
            continue;
          }
        }
        if (!inIconPatch(y, z) && (z === H || (L <= 0 && (y === 0 || y === D - 1)))) {
          vset(m, W - 1, y, z, frameColor(W + y, z), jit(0.93, 1.03));
        } else {
          vset(m, W - 1, y, z, wallFabric(W + D - y, z, true, y), jit(0.96, 1.03));
        }
      }
    }

    // Proud Plinth Skirt & Bay Pilasters
    for (let x = 0; x < W; x++) {
      if (x >= xc - 3 && x <= xc + 3) continue;
      if (L === -3 && h2(x, 0, 77) < 0.38) continue;
      vset(m, x, D, 0, plinthColor(x, 0), jit(0.9, 1.02));
      if (L >= 0) vset(m, x, D, 1, plinthColor(x, 1), jit(0.94, 1.04));
    }
    for (let y = 0; y < D; y++) {
      if (inIconGuard(y, 3)) continue;
      if (L === -3 && h2(y, 1, 78) < 0.4) continue;
      if (y <= 3 || y >= D - 3) {
        vset(m, W, y, 0, plinthColor(y, 0), jit(0.9, 1.02));
        if (L >= 0) vset(m, W, y, 1, plinthColor(y, 1), jit(0.94, 1.04));
      }
    }
    if (L >= -1) {
      for (const px of [bayL, bayR]) {
        for (let z = 2; z <= H - 1; z++) {
          const pc = L >= 2 ? (z === H - 1 ? (L === 3 ? M.giltHi : quoinStone) : quoinStone) : frameColor(px, z);
          vset(m, px, D, z, pc, jit(0.94, 1.03));
        }
      }
    }

    // ---- 3. Trade Wall Icon Mark ----
    m.mark.wallIcons = [{ plane: 'gable', x: W + 0.08, y: D / 2, z: 11.2, w: 14, h: 14 }];

    // ---- 4. Front Casement Windows (cL = 6, cR = W - 7) ----
    const cL = 6, cR = W - 7;
    const sgDayA = M[P.sg[0]], sgDayB = M[P.sg[1]], sgNightA = M[P.sg[2]], sgNightB = M[P.sg[3]];

    function buildFrontWindow(cxW, isRight) {
      const u0 = cxW - 2, u1 = cxW + 3, z0 = 6, z1 = 13;
      for (let x = u0 - 1; x <= u1 + 1; x++) {
        for (let z = z0 - 1; z <= z1 + 1; z++) {
          vset(m, x, D - 2, z, PAL.wall2, 0.88);
        }
      }

      if (L === -3 && !isRight) {
        // Boarded dark left window
        for (let x = u0; x <= u1; x++) for (let z = z0; z <= z1; z++) {
          vset(m, x, D - 1, z, null);
          vset(m, x, D - 2, z, PAL.cold, 0.78);
        }
        for (const bz of [7, 9, 11, 12]) {
          for (let x = u0 - 1; x <= u1 + 1; x++) {
            if (bz === 11 && x > u0 + 3) continue;
            vset(m, x, D, bz, bz & 1 ? M.rawBoard : M.rawBoard2, jit(0.88, 1.02));
          }
        }
        for (let x = u0; x <= u1; x++) vset(m, x, D - 1, z0 - 1, PAL.stoneDark, 0.9);
        return;
      }

      if (L === -3 && isRight) {
        // Half-boarded right window with one clear candlelit corner at night
        for (let x = u0; x <= u1; x++) for (let z = z0; z <= z1; z++) {
          vset(m, x, D - 1, z, null);
          if (x === cxW || z === z0 + 4) vset(m, x, D - 2, z, PAL.timber, 0.86);
          else if (z >= z0 + 4 || x <= u0 + 1) vset(m, x, D - 2, z, PAL.cold, 0.8);
          else vset(m, x, D - 2, z, night ? PAL.glow : PAL.glass, night ? -0.88 : 0.92);
        }
        for (const bz of [10, 12]) for (let x = u0; x <= u1 + 1; x++) vset(m, x, D, bz, M.rawBoard, 0.94);
        for (let x = u0; x <= u1; x++) vset(m, x, D - 1, z0 - 1, PAL.stoneDark, 0.9);
        wins.push({ x: cxW + 1.5, y: D - 1, z: z0 + 2, g: true });
        return;
      }

      // L >= -2
      for (let x = u0; x <= u1; x++) {
        for (let z = z0; z <= z1; z++) {
          vset(m, x, D - 1, z, null);
          const transom = z === z1 - 2;
          if (x === cxW || transom) {
            const bc = L >= 2 ? quoinStone : PAL.timber;
            vset(m, x, D - 2, z, bc, 0.94);
          } else if (L === -2 && ((isRight && z >= z1 - 1) || (!isRight && (z >= z1 - 1 || x <= cxW - 1)))) {
            vset(m, x, D - 2, z, (x + z) & 1 ? M.rawBoard : PAL.cold, 0.92);
          } else if (L >= 2 && z > z1 - 2) {
            const alt = ((x + z) & 1) === 0;
            if (night) {
              vset(m, x, D - 2, z, L === 3 ? (alt ? sgNightA : sgNightB) : mix(PAL.glow, sgNightA, 0.48), -1.06);
            } else {
              vset(m, x, D - 2, z, L === 3 ? (alt ? sgDayA : sgDayB) : mix(PAL.glass, sgDayA, 0.55), 1.02);
            }
          } else if (night) {
            const gj = L === -2 ? -0.84 : L === -1 ? -0.94 : -1.02;
            vset(m, x, D - 2, z, PAL.glow, gj * jit(0.97, 1.03));
          } else {
            const glint = (x - u0 + z1 - z) === 3 || (x - u0 + z1 - z) === 4;
            vset(m, x, D - 2, z, glint ? hshade(PAL.glass, 1.25) : PAL.glass, jit(0.95, 1.03));
          }
        }
      }
      wins.push({ x: cxW + 0.5, y: D - 1, z: z0 + 3.5, g: true });

      const sillCol = L <= -1 ? PAL.stone2 : L === 0 ? PAL.stone : quoinStone;
      for (let x = u0 - (L >= 1 ? 1 : 0); x <= u1 + (L >= 1 ? 1 : 0); x++) {
        vset(m, x, D - 1, z0 - 1, sillCol, 0.96);
        if (L >= 0) vset(m, x, D, z0 - 1, sillCol, 1.0);
      }
      const lintelCol = L <= 0 ? PAL.timber : quoinStone;
      for (let x = u0 - 1; x <= u1 + 1; x++) {
        vset(m, x, D - 1, z1 + 1, lintelCol, 0.97);
        if (L >= 1) vset(m, x, D, z1 + 1, L === 3 && (x === u0 - 1 || x === u1 + 1) ? M.gilt : lintelCol, 1.02);
      }
      if (L >= 2 && (famI === 3 || famI === 4)) {
        vset(m, cxW, D, z1 + 2, L === 3 ? M.giltHi : quoinStone, 1.04);
        vset(m, cxW + 1, D, z1 + 2, L === 3 ? M.giltHi : quoinStone, 1.04);
      }

      if (L === -2) {
        if (isRight) for (let z = z0; z <= z1 - 1; z++) vset(m, u1 + 2, D, z, LM.board, 0.9);
      } else if (L >= -1) {
        const shMain = L === -1 ? LM.plank : fam;
        const shEdge = L === -1 ? hshade(LM.plank, 0.85) : famD;
        for (let z = z0; z <= z1; z++) {
          for (const [sx, outer] of [[u0 - 2, true], [u0 - 1, false], [u1 + 2, false], [u1 + 3, true]]) {
            if (sx <= 0 || sx >= W - 1 || sx === bayL || sx === bayR) continue;
            const clasp = L === 3 && (z === z0 + 1 || z === z1 - 1) && outer;
            vset(m, sx, D, z, clasp ? M.giltHi : (outer ? shEdge : shMain), outer ? 0.94 : 1.02);
          }
        }
      }

      // Window Flower / Herb Troughs (L >= 0)
      if (L >= 0) {
        const boxC = L === 0 ? C.stave : quoinStone2;
        const flC = famI === 0 ? C.crop[0] : famI === 4 ? PAL.flw[3] : PAL.flw[1 + ((famI + (isRight ? 1 : 0)) % 3)];
        for (let x = u0; x <= u1; x++) {
          vset(m, x, D + 1, z0 - 1, L === 3 && (x === u0 || x === u1) ? M.gilt : boxC, 0.96);
          if (L >= 1 || (x + (isRight ? 1 : 0)) % 2 === 0) {
            vset(m, x, D + 1, z0, (x & 1) ? flC : PAL.lush, jit(0.95, 1.06));
          }
        }
        if (L >= 2) {
          vset(m, u0 + 1, D + 1, z0 - 2, PAL.lush, 0.9);
          vset(m, u1 - 1, D + 1, z0 - 2, PAL.lush, 0.9);
        }
      }
    }

    buildFrontWindow(cL, false);
    buildFrontWindow(cR, true);

    // ---- 5. Central Doorway, Fanlight & Entrance Hood / Porch ----
    const dx0 = xc - 2, dx1 = xc + 2;
    for (let x = dx0 - 1; x <= dx1 + 1; x++) for (let z = 2; z <= 15; z++) vset(m, x, D - 2, z, PAL.wall2, 0.86);
    for (let x = dx0; x <= dx1; x++) {
      for (let z = 2; z <= 11; z++) {
        vset(m, x, D - 1, z, null);
        if (L === -3) {
          const batten = z === 5 || z === 8 || x === xc;
          vset(m, x, D - 2, z, batten ? LM.board : hshade(PAL.timber, 0.82), jit(0.88, 1.0));
        } else if (L <= -1) {
          const strap = (z === 4 || z === 9) && x < dx1;
          vset(m, x, D - 2, z, strap ? C.iron : ((x - dx0) & 1 ? LM.board : LM.plank), 0.95);
        } else {
          const strap = (z === 4 || z === 9) && x < dx1;
          const strapC = L === 3 ? M.gilt : L === 2 ? M.brass : C.iron;
          vset(m, x, D - 2, z, strap ? strapC : ((x - dx0) & 1 ? famD : fam), jit(0.96, 1.04));
        }
      }
    }
    if (L >= 0) vset(m, dx1 - 1, D - 2, 6, L >= 2 ? M.giltHi : C.gilt, 1.1);

    // Doorway Fanlight (lit only from L >= 0 so -3..-1 night steps progress cleanly!)
    for (let x = dx0; x <= dx1; x++) {
      vset(m, x, D - 1, 11, L >= 2 ? quoinStone : PAL.timber, 0.94);
      for (let z = 12; z <= 13; z++) {
        vset(m, x, D - 1, z, null);
        if (L <= -2) {
          vset(m, x, D - 2, z, z === 13 ? M.rawBoard2 : PAL.cold, 0.85);
        } else if (x === xc) {
          vset(m, x, D - 2, z, L >= 2 ? quoinStone : PAL.timber, 0.94);
        } else if (night && L >= 0) {
          const fc = L === 3 ? sgNightA : L === 2 ? mix(PAL.glow, sgNightA, 0.35) : PAL.glow;
          vset(m, x, D - 2, z, fc, -1.04);
        } else {
          vset(m, x, D - 2, z, L >= 2 ? sgDayA : PAL.glass, 0.96);
        }
      }
    }
    if (L >= 0) wins.push({ x: xc + 0.5, y: D - 1, z: 12.5, g: true });

    const jambC = L <= 0 ? PAL.timber : quoinStone;
    for (let z = 2; z <= 14; z++) {
      vset(m, dx0 - 1, D - 1, z, jambC, 0.96);
      vset(m, dx1 + 1, D - 1, z, jambC, 0.96);
      if (L >= 1) {
        vset(m, dx0 - 1, D, z, L === 3 && z === 13 ? M.giltHi : jambC, 1.0);
        vset(m, dx1 + 1, D, z, L === 3 && z === 13 ? M.giltHi : jambC, 1.0);
      }
    }
    for (let x = dx0 - 1; x <= dx1 + 1; x++) {
      vset(m, x, D - 1, 14, jambC, 0.96);
      if (L >= 1) vset(m, x, D, 14, L === 3 && x === xc ? M.giltHi : jambC, 1.02);
    }
    for (let x = dx0 - 1; x <= dx1 + 1; x++) {
      if (L === -3 && (x === dx0 - 1 || x === dx1 + 1)) continue;
      const sc1 = L <= -2 ? PAL.stoneDark : L <= 0 ? PAL.stone : quoinStone;
      const sc0 = L <= -2 ? PAL.soil : L <= 0 ? PAL.stone2 : quoinStone2;
      vset(m, x, D, 0, sc0, 0.94);
      vset(m, x, D, 1, sc1, 1.0);
      if (x >= dx0 && x <= dx1) vset(m, x, D + 1, 0, sc1, 0.97);
      if (L >= 2 && x >= dx0 && x <= dx1) vset(m, x, D + 2, 0, (x & 1) ? sc1 : sc0, 0.99);
    }

    if (P.porch) {
      const pw = 4, zp = 14, pd = 3;
      const pPostC = L === -3 ? LM.board : L <= 0 ? PAL.timber : quoinStone;
      for (const px of [xc - pw, xc + pw]) {
        for (let z = 1; z < zp; z++) {
          if (L === -3 && px === xc - pw && z === 6) { vset(m, px + 1, D + pd - 1, z, M.rawBoard, 0.9); continue; }
          vset(m, px, D + pd - 1, z, L === 3 && z === zp - 1 ? M.gilt : pPostC, 0.97);
        }
      }
      for (let x = xc - pw - 1; x <= xc + pw + 1; x++) {
        for (let y = D; y <= D + pd; y++) {
          const pz = zp + pw + 1 - Math.abs(x - xc) - (L === -3 && x < xc && y === D + pd ? 1 : 0);
          const pc = L <= -2 ? M.rotThatch : L === -1 ? PAL.worksRoof2 : L === 0 ? o.roof
            : L === 1 ? M.heatherSlate : L === 2 ? ((x + y) & 1 ? M.heatherSlate : M.lead)
              : ((x + y) & 1 ? M.copper : M.heatherSlate);
          vset(m, x, y, pz, x === xc && L === 3 ? M.giltHi : pc, 0.98);
        }
      }
      const ly = D + pd - 1;
      vset(m, xc, ly, zp, C.iron, 1);
      if (L >= 0) {
        vset(m, xc, ly, zp - 1, L >= 2 ? M.gilt : C.iron, 1);
        vset(m, xc, ly, zp - 2, night ? PAL.glow : M.sgViolet, night ? -1.06 : 1.0);
        wins.push({ x: xc + 0.5, y: ly + 0.5, z: zp - 1.5, g: true });
      }
    } else {
      for (let x = dx0 - 2; x <= dx1 + 2; x++) {
        if (L === -3 && (x === dx0 - 2 || x === dx1 + 1)) continue;
        const ped = (P.hood === 'pediment' || L >= 2) ? Math.max(0, 2 - Math.floor(Math.abs(x - xc) / 2)) : 0;
        const hz0 = 15 + ped;
        const hc = L === -3 ? M.rawBoard2 : L === -2 ? LM.board : L === -1 ? PAL.timber
          : L === 0 ? o.roof : quoinStone;
        vset(m, x, D, hz0 + 1, L === 3 && x === xc ? M.giltHi : hc, 0.98);
        vset(m, x, D + 1, hz0, L === 3 && Math.abs(x - xc) <= 1 ? M.gilt : hc, 0.96);
      }
      if (L >= -1) {
        for (const bx of [dx0 - 1, dx1 + 1]) {
          vset(m, bx, D, 15, L >= 2 ? (L === 3 ? M.gilt : quoinStone2) : PAL.timber, 0.92);
        }
      }
    }

    // ---- 6. Wall Lanterns & Heraldic Silk Banners (+1 .. +3) ----
    function addWallLantern(lx, ly, lz) {
      vset(m, lx, ly, lz + 1, L === 3 ? M.gilt : C.iron, 1);
      vset(m, lx, ly, lz, night ? PAL.glow : (L === 3 ? M.sgAmber : PAL.glass), night ? -1.08 : 1.02);
      vset(m, lx, ly, lz - 1, L === 3 ? M.giltHi : M.brass, 1);
      wins.push({ x: lx + 0.5, y: ly + 0.5, z: lz + 0.2, g: true });
    }
    if (L === 1) {
      addWallLantern(dx1 + 2, D, 11);
    } else if (L >= 2) {
      addWallLantern(bayL - 1, D, 11);
      addWallLantern(bayR + 1, D, 11);
    }

    if (L >= 2) {
      for (const bx of [bayL + 1, bayR - 1]) {
        vset(m, bx, D, H - 3, L === 3 ? M.giltHi : M.brass, 1.05);
        for (let z = H - 10; z <= H - 4; z++) {
          if (z === H - 10 && L === 2) continue;
          const trim = (z === H - 10 || z === H - 7) && L === 3;
          vset(m, bx, D, z, trim ? M.giltHi : fam, trim ? 1.08 : 1.0);
        }
      }
    }

    // ---- 7. Roof Geometry, Holes/Patches (-3..-2) & Opulent Finishes (+1..+3) ----
    const gab = [];
    if (P.lucarne) {
      gab.push({ xc, w: 4, yf: D, zw: H + 6, wall: true, kind: 'lucarne' });
    } else if (P.crossW) {
      gab.push({ xc, w: P.crossW, yf: D, zw: H + 8, wall: true, kind: 'cross' });
    } else if (P.studioW) {
      gab.push({ xc: xc - 1, w: P.studioW, yf: D, zw: H + 8, wall: true, kind: 'studio' });
    }
    if (P.dormers) {
      for (const dx of [cL + 1, cR]) {
        const yf = D - 3;
        gab.push({ xc: dx, w: 3, yf, zw: hMain(dx, yf) + 4, wall: false, kind: 'dormer' });
      }
    }
    if (P.lancets) {
      for (const dx of [cL + 1, cR]) {
        const yf = D - 3;
        gab.push({ xc: dx, w: 2, yf, zw: hMain(dx, yf) + 4, wall: false, kind: 'lancet' });
      }
    }
    const gH = (g, x) => g.zw + g.w + 1 - Math.abs(x - g.xc);

    // Bold roof holes at L === -3 -> clear contrasting patches at L === -2
    const holes = [
      { x: Math.round(W * 0.23), y: D - 4, rx: 2.7, ry: 2.1 },
      { x: Math.round(W * 0.77), y: D - 5, rx: 2.5, ry: 2.0 },
    ];
    function holeState(x, y) {
      for (const hl of holes) {
        if (gab.some(g => Math.abs(x - g.xc) <= g.w + 1)) continue;
        const d = ((x - hl.x) / hl.rx) ** 2 + ((y - hl.y) / hl.ry) ** 2;
        if (d < 0.68) return 'core';
        if (d < 1.42) return 'rim';
      }
      return null;
    }

    function patchMat(x, y) {
      const k = (x + y) & 1;
      if (famI === 0) return k ? M.reedHi : M.tar;
      if (famI === 1) return k ? M.rustHi : M.rust;
      if (famI === 2) return k ? M.rawBoard : M.tar;
      if (famI === 3) return k ? M.oldCanvas : M.rawBoard2;
      return k ? M.rawBoard : M.moss;
    }

    // Notice `along` is x on main roof, y on cross-gables/dormers so patterns work symmetrically on all slopes!
    function roofTileColor(x, y, z, along, isRidge) {
      const n = h2(x, y, 301 + famI * 11);
      if (L === -3) {
        if (n < 0.25 && y >= D - 5) return [M.moss, jit(0.88, 1.0)];
        if (famI === 0 || famI === 4) return [n < 0.5 ? M.rotThatch : M.rotThatch2, jit(0.86, 0.98)];
        if (famI === 1) return [n < 0.5 ? M.soot : PAL.worksRoof2, jit(0.86, 0.98)];
        return [mix(o.roof, M.soot, 0.62), jit(0.86, 0.98)];
      }
      if (L === -2) {
        if (n < 0.24 && y >= D - 6) return [M.moss, jit(0.9, 1.02)];
        if (famI === 0) return [n < 0.5 ? C.thatch2 : M.rotThatch, jit(0.88, 1.0)];
        if (famI === 1) return [n < 0.5 ? PAL.worksRoof2 : M.rotThatch2, jit(0.88, 1.0)];
        return [mix(o.roof, PAL.stoneDark, 0.48), jit(0.88, 1.0)];
      }
      if (L === -1) {
        if (n < 0.12 && y >= D - 3) return [M.moss, 0.94];
        if (famI === 0) return [z & 1 ? C.thatch2 : C.thatch, jit(0.9, 1.0)];
        if (famI === 1) return [z & 1 ? mix(o.roof, PAL.worksRoof2, 0.5) : mix(o.roof, PAL.stoneDark, 0.35), jit(0.92, 1.0)];
        return [hshade(o.roof, 0.85), jit(0.92, 1.0)];
      }
      if (L === 0) {
        if (famI === 0) {
          if (isRidge) return [M.reed2, 0.92];
          return [(along + z) % 3 === 0 ? M.reedHi : (z & 1 ? M.reed2 : M.reed), jit(0.94, 1.04)];
        }
        if (isRidge) return [hshade(o.roof, 0.78), 0.98];
        return [z & 1 ? hshade(o.roof, 0.92) : o.roof, jit(0.95, 1.03)];
      }
      if (L === 1) {
        const base = famI === 0 ? M.pantile : famI === 1 ? M.welshSlate : famI === 2 ? M.indigoTile
          : famI === 3 ? M.seaSlate : M.heatherSlate;
        const alt = famI === 0 ? M.pantile2 : famI === 1 ? M.welshSlate2 : famI === 2 ? hshade(M.indigoTile, 0.88)
          : famI === 3 ? hshade(M.seaSlate, 0.9) : M.heatherSlate2;
        if (isRidge) return [famI === 3 ? M.venetianRed : hshade(base, 0.8), 1.0];
        return [z & 1 ? alt : base, jit(0.96, 1.03)];
      }
      if (L === 2) {
        const dia = ((along >> 1) + (z >> 1)) & 1;
        if (famI === 0) return [isRidge ? M.pantile2 : (dia ? M.ochreTile : M.pantile), 1.0];
        if (famI === 1) return [isRidge ? M.copper : (z % 4 === 0 ? M.copper : (z & 1 ? M.welshSlate2 : M.welshSlate)), 1.0];
        if (famI === 2) return [isRidge ? M.brass : (dia ? M.indigoTile : M.indigoTile2), 1.0];
        if (famI === 3) {
          const p = (along + z * 2 + 60) % 6;
          return [isRidge ? M.venetianRed : (p < 2 ? M.venetianRed : p < 4 ? M.ochreTile : M.seaSlate), 1.0];
        }
        return [isRidge ? M.brass : (dia ? M.lead : M.heatherSlate), 1.0];
      }
      // L === 3: Tasteful woodcut-rich masterwork roofs!
      if (isRidge) return [M.gilt, 1.06];
      const dia3 = ((along + z + 80) % 4) < 2;
      if (famI === 0) {
        // Warm glazed terracotta & honey-gold harvest diaper with copper eave/mid bands!
        if (z === H + 2 || z === ridge - 3) return [M.verdigris, 1.02];
        return [dia3 ? M.ochreTile : M.pantile, 1.02];
      }
      if (famI === 1) {
        return [dia3 ? M.verdigris : M.copper, 1.02];
      }
      if (famI === 2) {
        const rib = (along % 5 + 5) % 5 === 0;
        return [rib ? M.gilt : ((z & 1) ? M.indigoTile : M.indigoTile2), rib ? 1.06 : 1.0];
      }
      if (famI === 3) {
        return [((along + z + 80) % 5 === 0) ? M.copper : ((z & 1) ? M.verdigris2 : M.verdigris), 1.02];
      }
      return [(((along >> 1) + (z >> 1)) & 1) ? M.copper : M.heatherSlate, 1.02];
    }

    // Fill main roof shell
    for (let x = -2; x <= W + 1; x++) {
      for (let y = -2; y <= D + 1; y++) {
        const z = hMain(x, y);
        if (z <= H) continue;
        if (gab.some(g => Math.abs(x - g.xc) <= g.w && y >= mid && (g.wall || y <= g.yf) && gH(g, x) > z)) continue;

        const isRidge = Math.abs(y - mid) <= 0.6 && z >= ridge - 1;
        const hs = (L <= -2 && y > mid + 1 && x >= 2 && x <= W - 3) ? holeState(x, y) : null;

        if (L === -3 && hs === 'core') {
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            vset(m, x + dx, y + dy, z - 2, PAL.cold, 0.78);
            if (dx || dy) vset(m, x + dx, y + dy, z - 1, PAL.cold, 0.8);
          }
          if (x % 2 === 0) vset(m, x, y, z - 1, PAL.timber, 0.92);
          continue;
        }
        if (L === -3 && hs === 'rim') {
          setRoof(x, y, z, patchMat(x, y), jit(0.92, 1.04));
        } else if (L === -2 && (hs === 'core' || hs === 'rim')) {
          setRoof(x, y, z, hs === 'core' ? patchMat(x, 0) : M.rawBoard2, jit(0.94, 1.04));
        } else {
          const [rc, rj] = roofTileColor(x, y, z, x, isRidge);
          setRoof(x, y, z, rc, rj);
        }

        // Gable bargeboard / Stone coping
        if (x === W + 1 && y >= -1 && y <= D) {
          if (L <= 0) {
            setRoof(x, y, z - 1, L === -3 && (y % 4 === 0) ? M.rawBoard2 : PAL.timber, 0.94);
          } else {
            const copeC = L === 3 ? (y % 3 === 0 ? M.giltHi : quoinStone) : quoinStone;
            setRoof(x, y, z, copeC, 1.02);
            setRoof(x, y, z - 1, quoinStone2, 0.96);
            if (P.steppedGable && (y % 3 === 0)) setRoof(x, y, z + 1, L === 3 ? M.gilt : copeC, 1.04);
          }
        }
      }
    }

    // Eave corbels along front wall
    for (let x = 1; x < W - 1; x += 3) {
      if (gab.some(g => g.wall && Math.abs(x - g.xc) <= g.w)) continue;
      if (L === -3 && x % 2 === 0) continue;
      const cc = L <= 0 ? PAL.timber : L === 1 ? fam : L === 2 ? quoinStone : M.gilt;
      vset(m, x, D + 1, H, cc, 0.95);
    }

    // Upper Gable Wall (x = W - 1, z = H + 1 .. hMain - 1)
    for (let y = 0; y < D; y++) {
      const zTop = hMain(W - 1, y) - 1;
      for (let z = H + 1; z <= zTop; z++) {
        const a = Math.abs(y - mid);
        const stud = (a % 4 === 0 && a > 0) || z === H + 1;
        vset(m, W - 1, y, z, stud ? frameColor(y, z) : wallFabric(W + y, z, false, y), 0.98);
      }
    }

    // Signature Upper Gable Window (lit only from L >= 0 so -1 keeps dark attic!)
    {
      const gz0 = H + 3, gz1 = H + (P.hip ? 5 : 7);
      for (let y = mid - 3; y <= mid + 3; y++) for (let z = gz0 - 1; z <= gz1 + 1; z++) vset(m, W - 2, y, z, PAL.wall2, 0.88);
      for (let y = mid - 2; y <= mid + 2; y++) {
        for (let z = gz0; z <= gz1; z++) {
          const dy = Math.abs(y - mid), dz = z - (gz0 + gz1) / 2;
          if ((famI === 1 || famI === 2) && Math.hypot(dy, dz) > 2.3) continue;
          if (famI === 4 && dy > (gz1 - z + 1)) continue;
          const rim = L >= 1 && ((famI === 1 || famI === 2) ? Math.hypot(dy, dz) > 1.5 : (dy === 2 || z === gz0));
          if (rim) {
            vset(m, W - 1, y, z, L === 3 ? M.giltHi : (famI === 2 ? M.brass : quoinStone), 1.02);
            continue;
          }
          vset(m, W - 1, y, z, null);
          if (L <= -2) {
            vset(m, W - 2, y, z, (L === -2 && dy === 0) ? M.rawBoard : PAL.cold, 0.85);
          } else if (dy === 0 && famI === 1) {
            vset(m, W - 2, y, z, L >= 2 ? M.brass : C.iron, 0.95);
          } else if (night && L >= 0) {
            const gc = L >= 2 ? ((y + z) & 1 ? sgNightA : sgNightB) : PAL.glow;
            vset(m, W - 2, y, z, gc, -1.04);
          } else {
            vset(m, W - 2, y, z, L >= 2 ? sgDayA : PAL.glass, 0.96);
          }
        }
      }
      if (L >= 0) wins.push({ x: W - 1, y: mid + 0.5, z: (gz0 + gz1) / 2 });
    }

    // ---- 8. Front Roof Gablets, Lucarnes, Studio Bay & Dormers ----
    for (const g of gab) {
      for (let x = g.xc - g.w - 1; x <= g.xc + g.w + 1; x++) {
        for (let y = mid; y <= g.yf + 1; y++) {
          const gz = gH(g, x);
          if (gz <= hMain(x, y)) continue;
          const isGRidge = Math.abs(x - g.xc) === 0;
          const [rc, rj] = roofTileColor(x, y, gz, y, isGRidge);
          setRoof(x, y, gz, rc, rj);
          if (y === g.yf + 1 && Math.abs(x - g.xc) <= g.w) {
            const bc = L <= 0 ? PAL.timber : L <= 2 ? quoinStone : M.gilt;
            setRoof(x, y, gz - 1, bc, 0.98);
          }
        }
      }
      for (let x = g.xc - g.w; x <= g.xc + g.w; x++) {
        const zb = g.wall ? H + 1 : hMain(x, g.yf);
        for (let z = zb; z < gH(g, x); z++) {
          const edge = Math.abs(x - g.xc) === g.w || z === gH(g, x) - 1;
          vset(m, x, g.yf, z, edge ? frameColor(x, z) : wallFabric(x, z, false, 0), 0.98);
        }
      }
      for (let y = mid; y < g.yf; y++) {
        for (let z = hMain(g.xc + g.w, y); z < gH(g, g.xc + g.w); z++) {
          vset(m, g.xc + g.w, y, z, L >= 2 ? quoinStone2 : PAL.wall2, 0.94);
        }
      }

      const wz0 = (g.wall ? H + 2 : hMain(g.xc, g.yf) + 1);
      const wz1 = wz0 + (g.wall ? 4 : 2);
      const ww = g.kind === 'studio' ? 4 : g.kind === 'cross' ? 2 : g.kind === 'lucarne' ? 2 : 1;
      for (let x = g.xc - ww - 1; x <= g.xc + ww + 1; x++) {
        for (let z = wz0 - 1; z <= wz1 + 1; z++) vset(m, x, g.yf - 1, z, PAL.wall2, 0.88);
      }
      for (let x = g.xc - ww; x <= g.xc + ww; x++) {
        for (let z = wz0; z <= wz1; z++) {
          vset(m, x, g.yf, z, null);
          if (g.kind === 'cross' && famI === 1 && L <= 1) {
            vset(m, x, g.yf - 1, z, L <= -2 ? M.rawBoard2 : L === -1 ? LM.plank : ((x - g.xc) & 1 ? famD : fam), 0.96);
          } else if (L <= -2) {
            vset(m, x, g.yf - 1, z, (x === g.xc && L === -2) ? M.oldCanvas : PAL.cold, 0.85);
          } else if ((g.kind === 'studio' && Math.abs(x - g.xc) === 2) || (ww >= 2 && x === g.xc && g.kind !== 'studio')) {
            vset(m, x, g.yf - 1, z, L >= 2 ? quoinStone : PAL.timber, 0.95);
          } else if (night && L >= 0) {
            const sc = L >= 2 ? ((x + z) & 1 ? sgNightA : sgNightB) : PAL.glow;
            vset(m, x, g.yf - 1, z, sc, -1.04);
          } else {
            vset(m, x, g.yf - 1, z, L >= 2 ? ((x + z) & 1 ? sgDayA : sgDayB) : PAL.glass, 0.96);
          }
        }
      }
      if (L >= 0 && !(g.kind === 'cross' && famI === 1 && L <= 1)) {
        wins.push({ x: g.xc + 0.5, y: g.yf, z: (wz0 + wz1) / 2 });
      }
      if (g.kind === 'cross' && famI === 1) {
        const hz = gH(g, g.xc) - 1;
        const maxY = L === -3 ? g.yf + 1 : g.yf + 2;
        for (let y = g.yf + 1; y <= maxY; y++) vset(m, g.xc, y, hz, L === 3 ? M.gilt : PAL.timber, 0.98);
        if (L >= -1) vset(m, g.xc, g.yf + 2, hz - 1, L >= 2 ? M.brass : C.iron, 1);
      }
    }

    // ---- 9. Gilded Ridge Cresting (+3) & Gable Finial / Player Flag ----
    if (L === 3) {
      const rx0 = P.hip ? P.hip - 1 : -1, rx1 = P.hip ? W - P.hip : W;
      for (let x = rx0; x <= rx1; x += 2) {
        const rz = hMain(x, mid);
        if (rz > H) vset(m, x, mid, rz + 1, (x % 4 === 0) ? M.giltHi : M.gilt, 1.08);
      }
    }

    const ax = P.hip ? W + 1 - P.hip : W + 1;
    const az = hMain(ax, mid);
    if (o.flag) {
      const poleC = L === 3 ? M.gilt : L >= 1 ? C.iron : PAL.timber;
      for (let z = az + 1; z <= az + 8; z++) vset(m, ax, mid, z, poleC, 1.0);
      m.mark.flag = { x: ax + 0.5, y: mid + 0.5, z: az + 9.2 };
    } else if (L >= 0) {
      const finCol = L === 3 ? M.giltHi : L === 2 ? M.brass : C.iron;
      const finH = L === 0 ? 2 : L === 1 ? 3 : L === 2 ? 4 : 5;
      for (let z = az + 1; z <= az + finH; z++) vset(m, ax, mid, z, z === az + 1 && L === 0 ? PAL.timber : finCol, 1.04);
      if (L >= 2) {
        if (famI === 0) {
          for (const dy of [-1, 1]) vset(m, ax, mid + dy, az + finH - 1, finCol, 1.04);
        } else if (famI === 1) {
          for (const dy of [-1, 0, 1]) vset(m, ax, mid + dy, az + finH, finCol, 1.05);
        } else if (famI === 2) {
          for (const dy of [-2, -1, 1, 2]) vset(m, ax, mid + dy, az + finH - 1, finCol, 1.05);
          vset(m, ax, mid, az + finH + 1, M.giltHi, 1.1);
        } else if (famI === 3) {
          vset(m, ax, mid + 1, az + finH, fam, 1.06);
          vset(m, ax, mid, az + finH + 1, finCol, 1.1);
        } else {
          for (const [dy, dz] of [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]]) {
            vset(m, ax, mid + dy, az + finH - 1 + dz, finCol, 1.08);
          }
        }
      }
    }

    // ---- 10. Chimney Stack ----
    const cs = clamp(Math.round(W * P.chimX), 4, W - 7);
    const chimW = (P.twinChim || L >= 2) ? 3 : 2;
    const zChimTop = ridge + (L === -3 ? 2 : L <= 0 ? 4 : 5);
    for (let x = cs; x <= cs + chimW; x++) {
      for (let y = mid - 1; y <= mid + 1; y++) {
        for (let z = Math.max(H + 1, hMain(x, y)); z <= zChimTop; z++) {
          if (L === -3 && z === zChimTop && (x === cs + chimW || y === mid + 1)) continue;
          let cc;
          if (L === -3) cc = (x + z) % 3 === 0 ? M.soot : LM.brick2;
          else if (L === -2) cc = (x + z) & 1 ? PAL.stoneDark : LM.brick2;
          else if (L <= 0) cc = (x + y + z) % 3 === 0 ? PAL.stone2 : PAL.stone;
          else if (L <= 2) cc = z === zChimTop ? quoinStone : ((z & 1) ? M.tudorBrick : quoinStone2);
          else cc = z === zChimTop ? M.gilt : ((x + z) & 1 ? M.marble : quoinStone);
          vset(m, x, y, z, cc, jit(0.92, 1.04));
        }
      }
    }
    if (L >= 0) {
      for (let x = cs - 1; x <= cs + chimW + 1; x++) {
        for (let y = mid - 2; y <= mid + 2; y++) {
          if (x < cs || x > cs + chimW || y < mid - 1 || y > mid + 1) {
            vset(m, x, y, zChimTop - 1, L === 3 ? M.marble : (L >= 1 ? quoinStone2 : PAL.stone2), 0.98);
          }
        }
      }
      const potC = L === 3 ? M.giltHi : L === 2 ? M.copper : C.chimPot;
      vset(m, cs + 1, mid, zChimTop + 1, potC, 1.02);
      if (chimW >= 3 && L >= 1) vset(m, cs + 2, mid, zChimTop + 1, potC, 1.02);
    }
    m.mark.chim = { x: cs + 1.5, y: mid + 0.5, z: zChimTop + (L >= 0 ? 2 : 1) };

    // ---- 11. Forecourt Strip & +3 Illuminated Parterre ----
    if (L <= -2) {
      for (let x = -1; x <= W; x++) {
        if (x >= dx0 - 1 && x <= dx1 + 1) continue;
        const hn = h2(x, 3, 501 + famI);
        if (hn < (L === -3 ? 0.62 : 0.28)) {
          const wy = D + 1 + (hn < 0.2 ? 1 : 0);
          vset(m, x, wy, 0, L === -3 && hn < 0.25 ? PAL.soil : M.weed, 0.92);
          if (hn < (L === -3 ? 0.38 : 0.14)) {
            vset(m, x, wy, 1, hn < 0.16 ? M.weedHi : M.weed, 0.96);
            if (L === -3 && hn < 0.12) vset(m, x, wy, 2, M.deadTwig, 0.95);
          }
        }
      }
      for (const y of [1, 2, D - 2, D - 1]) {
        if (h2(y, 7, 503) < 0.6) vset(m, W + 1, y, 0, M.weed, 0.94);
      }
    } else if (L === 0) {
      // Rain barrel at near gable corner + family doorstep touch
      for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) {
        if ((dx === 0 || dx === 2) && (dy === 0 || dy === 2)) continue;
        const bx = W + dx, by = D - 2 + dy;
        for (let z = 0; z <= 3; z++) {
          vset(m, bx, by, z, z === 3 && dx === 1 && dy === 1 ? PAL.water : (z === 1 || z === 3 ? C.iron : C.stave), 0.96);
        }
      }
    } else if (L >= 1) {
      const segments = [[1, bayL - 1], [bayR + 1, W - 2]];
      for (const [xa, xb] of segments) {
        for (let x = xa; x <= xb; x++) {
          const kerbC = L === 3 ? ((x & 1) ? M.marble : quoinStone) : quoinStone2;
          vset(m, x, D + 2, 0, kerbC, 0.98);
          if (L === 1) {
            vset(m, x, D + 1, 0, PAL.path, 0.96);
            if (x % 4 === 2) {
              vset(m, x, D + 1, 1, LM.hedge, 0.98);
              vset(m, x, D + 1, 2, PAL.flw[(x + famI) % 4], 1.04);
            }
          } else if (L === 2) {
            vset(m, x, D + 1, 0, quoinStone2, 0.95);
            vset(m, x, D + 1, 1, (x & 1) ? LM.hedge : LM.hedge2, 0.98);
            if (x === xa + 1 || x === xb - 1) {
              vset(m, x, D + 1, 2, LM.hedge2, 1.0);
              vset(m, x, D + 1, 3, fam, 1.05);
            }
          } else {
            vset(m, x, D + 3, 0, kerbC, 0.99);
            vset(m, x, D + 1, 1, LM.hedge, 0.98);
            vset(m, x, D + 2, 1, (x % 3 === 0) ? fam : LM.hedge2, 1.02);
            if (x === xa + 1 || x === xb - 1) {
              vset(m, x, D + 2, 1, M.gilt, 1.05);
              vset(m, x, D + 2, 2, LM.hedge, 1.0);
              vset(m, x, D + 2, 3, LM.hedge2, 1.02);
              vset(m, x, D + 2, 4, M.giltHi, 1.08);
            }
          }
        }
      }
      // At L === 3: Twin warm garden post-lanterns at outer parterre corners so +3 shines unmistakably at night!
      if (L === 3) {
        for (const lx of [1, W - 2]) {
          for (let z = 1; z <= 5; z++) vset(m, lx, D + 3, z, z === 5 ? M.gilt : quoinStone, 1.02);
          vset(m, lx, D + 3, 6, night ? PAL.glow : M.sgAmber, night ? -1.08 : 1.04);
          vset(m, lx, D + 3, 7, M.giltHi, 1.08);
          wins.push({ x: lx + 0.5, y: D + 3.2, z: 6.2, g: true });
        }
      }
    }

    // Strip roof faces that look into the roof's own solid interior (matches kit.js buildHouse)
    const inBody = (g, x, y) => Math.abs(x - g.xc) <= g.w && y >= mid && y <= g.yf;
    const solid = (x, y, z) => (z > H && z < hMain(x, y) && x >= -1 && x < W && y >= 0 && y < D &&
      !(L === -3 && holeState(x, y) === 'core' && z >= hMain(x, y) - 2)) ||
      gab.some(g => inBody(g, x, y) && z < gH(g, x));
    vdone(m);
    for (const v of m.sorted) {
      if (!roofCubes.has(vkey(v.x, v.y, v.z))) continue;
      if (v.fX && solid(v.x + 1, v.y, v.z)) v.fX = false;
      if (v.fY && solid(v.x, v.y + 1, v.z)) v.fY = false;
    }
    m.sorted = m.sorted.filter(v => v.fT || v.fX || v.fY);
    return m;
  }

  // =========================================================================
  // COMPANION 0 — AGGIE'S POTAGER & ORANGERY PAVILION
  // =========================================================================
  function compGarden(m, r, P, C, fam, L, night, M) {
    const J = k => 1 - k + r() * 2 * k;

    for (let x = -16; x <= 16; x++) {
      for (let y = -16; y <= 16; y++) {
        const path = Math.abs(x) <= 1 || Math.abs(y) <= 1;
        const h = h2(x, y, 601);
        let gc;
        if (L === -3) gc = path ? (h < 0.5 ? P.soil : P.pathEdge) : (h < 0.45 ? P.soil : M.weed);
        else if (L === -2) gc = path ? P.pathEdge : (h < 0.35 ? P.wild : M.weed);
        else if (L <= 0) gc = path ? (h < 0.3 ? P.pathB : P.path) : (h < 0.3 ? P.tuft : P.wild);
        else if (L === 1) gc = path ? (h < 0.5 ? P.plaza : P.path) : P.ground;
        else if (L === 2) gc = path ? ((x + y) & 1 ? M.honeyStone : M.honeyStone2) : P.ground;
        else gc = path ? (((x >> 1) + (y >> 1)) & 1 ? M.creamHi : M.honeyStone) : P.lush;
        vset(m, x, y, 0, gc, J(0.03));
      }
    }

    // Perimeter Enclosure
    for (let x = -16; x <= 16; x++) {
      for (let y = -16; y <= 16; y++) {
        if (Math.abs(x) !== 16 && Math.abs(y) !== 16) continue;
        if (x === 16 && Math.abs(y) <= 1) {
          if (L === -3 && y === 0) continue;
          const gzMax = L <= -2 ? 2 : L <= 1 ? 3 : 4;
          const gateC = L <= -2 ? C.board : L === -1 ? C.plank : L === 3 && y === 0 ? M.gilt : fam;
          for (let z = 1; z <= gzMax; z++) vset(m, x, y, z, gateC, 0.98);
          continue;
        }
        const u = Math.abs(x) === 16 ? y : x;
        const isPost = (u % 4 === 0) || (Math.abs(x) === 16 && Math.abs(y) === 16) || (x === 16 && Math.abs(y) === 2);
        if (L === -3) {
          if (h2(x, y, 605) < 0.38) {
            if (h2(x, y, 606) < 0.5) vset(m, x, y, 1, M.weed, 0.95);
            continue;
          }
          const fh = isPost ? 4 : (u & 1 ? 3 : 1);
          for (let z = 1; z <= fh; z++) vset(m, x, y, z, M.rotThatch, 0.9);
        } else if (L === -2) {
          if (!isPost && h2(x, y, 607) < 0.22) continue;
          const fh = isPost ? 4 : (u & 1 ? 3 : 2);
          for (let z = 1; z <= fh; z++) vset(m, x, y, z, isPost ? C.board : hshade(C.picket, 0.82), 0.92);
        } else if (L === -1) {
          const fh = isPost ? 4 : (u & 1 ? 3 : 2);
          for (let z = 1; z <= fh; z++) vset(m, x, y, z, C.plank, 0.95);
        } else if (L === 0) {
          if (isPost) for (let z = 1; z <= 5; z++) vset(m, x, y, z, z === 5 ? fam : C.plank, 0.97);
          else if (u & 1) for (let z = 1; z <= 4; z++) vset(m, x, y, z, C.picket, 0.98);
          else vset(m, x, y, 2, hshade(C.picket, 0.9), 0.95);
        } else if (L === 1) {
          vset(m, x, y, 1, P.stone, 0.96);
          if (isPost) for (let z = 2; z <= 5; z++) vset(m, x, y, z, z === 5 ? M.honeyStone : P.stone2, 0.98);
          else if (u & 1) for (let z = 2; z <= 4; z++) vset(m, x, y, z, C.picket, 0.99);
        } else {
          vset(m, x, y, 1, L === 3 ? M.honeyStone : M.honeyStone2, 0.97);
          vset(m, x, y, 2, L === 3 ? M.creamHi : M.honeyStone, 1.0);
          if (isPost) {
            for (let z = 3; z <= 5; z++) vset(m, x, y, z, z === 5 ? (L === 3 ? M.giltHi : fam) : M.honeyStone, 1.02);
          } else if (u & 1) {
            vset(m, x, y, 3, C.iron, 1.0);
            if (L === 3 && (u % 4 === 1 || u % 4 === -3)) vset(m, x, y, 4, M.gilt, 1.04);
          }
        }
      }
    }

    if (L >= -2) {
      const archC = L <= -1 ? C.board : L === 0 ? C.plank : M.honeyStone;
      for (const y of [-2, 2]) for (let z = 1; z <= 10; z++) vset(m, 16, y, z, archC, 0.97);
      for (let y = -2; y <= 2; y++) vset(m, 16, y, Math.abs(y) <= 1 ? 11 : 10, L === 3 && y === 0 ? M.giltHi : archC, 1.0);
      if (L >= 0) {
        for (let y = -2; y <= 2; y++) for (let z = 4; z <= 12; z++) {
          if ((Math.abs(y) === 2 && z <= 11) || z >= 11) {
            if (h3(16, y, z, 610) < (L >= 2 ? 0.75 : 0.55)) {
              const rc = h3(y, z, L, 611) < 0.38 ? (L === 3 ? fam : C.rose) : C.leaf;
              lmAdd(m, z >= 11 ? 16 : 15, y, z >= 11 ? 12 : z, rc, J(0.04));
            }
          }
        }
      }
    }

    // Back-Right Garden Pavilion / Ribbed Glasshouse / Orangery
    const gx0 = 2, gx1 = 14, gy0 = -14, gy1 = -4, gh = 9;
    for (let x = gx0; x <= gx1; x++) {
      for (let y = gy0; y <= gy1; y++) {
        const edge = x === gx0 || x === gx1 || y === gy0 || y === gy1;
        vset(m, x, y, 1, L <= -1 ? P.stoneDark : (L >= 2 ? M.honeyStone : P.stone), 0.95);
        if (!edge) continue;
        const corner = (x === gx0 || x === gx1) && (y === gy0 || y === gy1);
        const rib = (x - gx0) % 3 === 0 || (y - gy0) % 3 === 0;
        const door = y === gy1 && x >= 7 && x <= 9;
        for (let z = 2; z <= gh; z++) {
          if (door && z <= 7) {
            vset(m, x, y, z, L === -3 && x === 8 ? PAL.cold : (L <= -1 ? C.board : fam), 0.96);
            continue;
          }
          if (z === 2) {
            vset(m, x, y, z, L <= -2 ? M.dampStain : L <= 0 ? C.plank : M.honeyStone, 0.96);
          } else if (corner || rib || z === gh) {
            const rc = L === -3 ? M.rotThatch2 : L <= -1 ? C.board : L === 0 ? P.timber : (L === 3 && z === gh ? M.gilt : fam);
            vset(m, x, y, z, rc, 0.98);
          } else if (L === -3) {
            vset(m, x, y, z, (x + z) % 3 === 0 ? M.rawBoard : P.cold, 0.88);
          } else if (L === -2) {
            vset(m, x, y, z, (x + z) % 4 === 0 ? M.rawBoard2 : P.glass, 0.92);
          } else if (night && L >= 0) {
            vset(m, x, y, z, L === 3 && z === gh - 1 ? M.ngAmber : P.glow, L === 0 ? -0.88 : -1.0);
          } else {
            vset(m, x, y, z, (x + z) % 3 === 0 ? hshade(P.glass, 1.2) : P.glass, 0.98);
          }
        }
      }
    }
    // Pavilion Roof (ribbed skylight so night glow looks architectural, not a flat slab!)
    const gym = (gy0 + gy1) / 2;
    for (let x = gx0 - 1; x <= gx1 + 1; x++) {
      for (let y = gy0 - 1; y <= gy1 + 1; y++) {
        const dist = Math.round(Math.min(y - (gy0 - 1), (gy1 + 1) - y));
        const rz = gh + 1 + Math.min(5, dist);
        if (L === -3 && x >= 6 && x <= 9 && y >= -8 && y <= -6) {
          vset(m, x, y, rz - 1, x & 1 ? P.timber : P.cold, 0.85);
          continue;
        }
        const skyRib = (x - gx0) % 3 === 0 || x <= gx0 || x >= gx1;
        const inSky = L >= 0 && Math.abs(y - gym) <= 2 && !skyRib;
        let rc;
        if (L === -3) rc = (x + y) % 3 === 0 ? M.tar : M.rotThatch;
        else if (L === -2) rc = (x > 8 && y > -8) ? M.rawBoard : C.board;
        else if (L === -1) rc = P.worksRoof2;
        else if (inSky) rc = night ? hshade(P.glow, 0.82) : hshade(P.glass, 1.18);
        else if (L === 0) rc = M.reed;
        else if (L === 1) rc = M.pantile;
        else if (L === 2) rc = ((x + y) & 1) ? M.ochreTile : M.pantile;
        else rc = Math.abs(y - gym) === 0 ? M.giltHi : (skyRib && Math.abs(y - gym) <= 2 ? M.verdigris : (((x + y) & 1) ? M.ochreTile : M.pantile));
        vset(m, x, y, rz, rc, (night && inSky) ? -0.88 : 1.0);
      }
    }
    if (L >= 0) m.mark.fx.wins = [{ x: 8, y: gy1, z: 5.5 }, { x: 14, y: -9, z: 5.5 }];

    // Raised Beds
    const beds = [[-13, -3, -13, -3], [3, 13, 3, 13]];
    for (const [bx0, bx1, by0, by1] of beds) {
      for (let x = bx0; x <= bx1; x++) {
        for (let y = by0; y <= by1; y++) {
          const edge = x === bx0 || x === bx1 || y === by0 || y === by1;
          if (edge) {
            if (L === -3 && h2(x, y, 620) < 0.3) continue;
            const ec = L <= -2 ? C.board : L <= 0 ? C.plank : L === 1 ? P.stone : M.honeyStone;
            vset(m, x, y, 1, ec, 0.96);
            if (L >= -1) vset(m, x, y, 2, L === 3 && (x === bx0 || x === bx1) && (y === by0 || y === by1) ? M.gilt : ec, 0.99);
          } else {
            vset(m, x, y, 1, (x % 3 === 0) ? P.soilRow : P.soil, 0.95);
            const cn = h2(x, y, 625 + L);
            if (L === -3) {
              if (cn < 0.28) vset(m, x, y, 2, cn < 0.1 ? M.deadTwig : M.weed, 0.92);
            } else if (L === -2) {
              if (cn < 0.35) vset(m, x, y, 2, cn < 0.18 ? C.cabbage : M.weed, 0.95);
            } else if (L === -1) {
              if (y % 2 === 0 && cn < 0.65) vset(m, x, y, 2, by0 < 0 ? C.leaf2 : C.cabbage, 0.98);
            } else if (L <= 1) {
              if (by0 < 0) {
                if ((x === -10 || x === -6) && (y === -10 || y === -6)) {
                  vbox(m, x - 1, y - 1, 2, 2, 2, 2, C.pumpkin, 1.0);
                } else if (y % 2 === 0) {
                  vset(m, x, y, 2, C.leaf, 0.98);
                  if (L === 1 && (x & 1)) vset(m, x, y, 3, C.carrot, 1.02);
                }
              } else {
                if ((x === 5 || x === 9 || x === 11) && (y === 5 || y === 10)) {
                  vset(m, x, y, 2, C.cabbage, 1.0); vset(m, x, y, 3, C.cabbage2, 1.02);
                } else if (x & 1) {
                  vset(m, x, y, 2, cn < 0.3 ? C.red : C.leaf2, 1.0);
                }
              }
            } else {
              const innerRing = x === bx0 + 1 || x === bx1 - 1 || y === by0 + 1 || y === by1 - 1;
              if (innerRing) {
                vset(m, x, y, 2, C.hedge, 0.98);
              } else if ((x + y) % 2 === 0) {
                vset(m, x, y, 2, C.leaf2, 1.0);
                vset(m, x, y, 3, by0 < 0 ? M.ochreTile : C.red, 1.05);
              }
            }
          }
        }
      }
    }

    // Orchard Apple Tree
    const tx = -8, ty = 8;
    for (let z = 1; z <= 8; z++) {
      vset(m, tx, ty, z, C.bark, 0.95);
      if (z <= 6) vset(m, tx + 1, ty, z, C.bark, 0.93);
    }
    const rad = L === -3 ? 3.2 : L === -2 ? 4.0 : L <= 0 ? 5.0 : 5.6;
    for (let x = tx - 6; x <= tx + 6; x++) {
      for (let y = ty - 6; y <= ty + 6; y++) {
        for (let z = 7; z <= 16; z++) {
          const d = Math.hypot((x - tx - 0.3) / rad, (y - ty) / rad, (z - 11.2) / (rad * 0.78)) + h3(x, y, z, 630) * 0.2;
          if (d > 1.0) continue;
          if (L === -3 && h3(x, y, z, 631) < 0.58) {
            if (d < 0.55) vset(m, x, y, z, M.deadTwig, 0.9);
            continue;
          }
          if (L === -2 && h3(x, y, z, 632) < 0.32) continue;
          const skin = d > 0.8;
          const fruit = skin && L >= 0 && h3(x, y, z, 633) < (L >= 2 ? 0.22 : 0.14);
          const fc = fruit ? (L === 3 && ((x + z) & 1) ? M.giltHi : C.red) : (h3(x, y, z, 634) < 0.5 ? C.leaf : P.treeA);
          vset(m, x, y, z, fc, fruit ? 1.06 : J(0.04));
        }
      }
    }

    // Beehive Skeps
    if (L === -3) {
      vbox(m, -14, 13, 1, 2, 2, 2, M.rotThatch, 0.9);
    } else {
      const skeps = L >= 2 ? [[-14, 14], [-14, -14]] : [[-14, 14]];
      for (const [sx, sy] of skeps) {
        vbox(m, sx - 1, sy - 1, 1, 3, 3, 1, L >= 1 ? M.honeyStone2 : C.plank, 0.96);
        for (let z = 2; z <= 5; z++) {
          const w = z === 5 ? 0 : 1;
          for (let dx = -w; dx <= w; dx++) for (let dy = -w; dy <= w; dy++) {
            const sc = L >= 1 ? ((z & 1) ? fam : M.butterWall) : ((z & 1) ? C.straw : C.straw2);
            vset(m, sx + dx, sy + dy, z, z === 5 && L === 3 ? M.giltHi : sc, 1.0);
          }
        }
      }
      if (L >= -1) m.mark.fx.bees = { x: -13.5, y: 14.5, z: 6.5 };
    }

    // Central Crossing Feature
    if (L <= 0) {
      for (let z = 1; z <= (L === -3 ? 8 : 11); z++) vset(m, 0, 0, z, C.cane, 0.95);
      for (let x = -4; x <= 4; x++) vset(m, x, 0, L === -3 ? 6 : 8, L <= -2 ? C.board : fam, 0.96);
      vbox(m, -1, 0, L === -3 ? 5 : 6, 3, 1, 3, L <= -2 ? M.mudDaub : fam, 0.98);
      vset(m, 0, 0, L === -3 ? 8 : 9, C.sack, 1.0);
      if (L >= -1) vbox(m, -1, -1, 10, 3, 3, 1, C.straw, 1.02);
    } else if (L === 1) {
      vbox(m, -1, -1, 1, 3, 3, 1, M.honeyStone2, 0.98);
      for (let z = 2; z <= 5; z++) vset(m, 0, 0, z, M.honeyStone, 1.0);
      vbox(m, -1, -1, 6, 3, 3, 1, M.brass, 1.04);
      vset(m, 0, 0, 7, M.giltHi, 1.08);
    } else {
      const rimC = L === 3 ? M.marble : M.honeyStone;
      for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
        const d = Math.hypot(dx, dy);
        if (d > 3.4) continue;
        if (d > 2.2) { vset(m, dx, dy, 1, rimC, 1.0); vset(m, dx, dy, 2, L === 3 && (dx === 0 || dy === 0) ? M.gilt : rimC, 1.02); }
        else vset(m, dx, dy, 1, P.water, 1.0);
      }
      for (let z = 2; z <= 7; z++) vset(m, 0, 0, z, z === 7 && L === 3 ? M.giltHi : rimC, 1.04);
      m.mark.fx.spout = { x: 0.5, y: 0.5, z: 7.8 };
      m.mark.fx.land = { x: 1.8, y: 1.8, z: 2.0 };
    }

    if (L >= 1) {
      m.mark.fx.lamps = [];
      const lampPts = L === 1 ? [[13, -2]] : L === 2 ? [[13, -2], [-2, 13]] : [[13, -2], [13, 2], [-2, 13]];
      for (const [lx, ly] of lampPts) {
        for (let z = 1; z <= 6; z++) vset(m, lx, ly, z, L === 3 && z === 6 ? M.gilt : C.iron, 1.0);
        vset(m, lx, ly, 7, night ? P.glow : P.glass, night ? -1.04 : 1.0);
        vset(m, lx, ly, 8, L === 3 ? M.giltHi : C.iron2, 1.02);
        m.mark.fx.lamps.push([{ x: lx + 0.5, y: ly + 0.5, z: 7.5 }, { x: lx + 0.5, y: ly + 0.5, z: 0 }]);
      }
    }
  }

  // =========================================================================
  // COMPANION 1 — BARNABY'S SMITHY & MASTER FOUNDRY
  // =========================================================================
  function compSmithy(m, r, P, C, fam, L, night, M) {
    const J = k => 1 - k + r() * 2 * k;

    for (let x = -16; x <= 16; x++) {
      for (let y = -16; y <= 16; y++) {
        if (Math.abs(x) + Math.abs(y) > 30) continue;
        const h = h2(x >> 1, y >> 1, 701);
        let yc;
        if (L === -3) {
          yc = h < 0.35 ? P.soil : h < 0.55 ? M.soot : P.stoneDark;
          if (Math.abs(x) > 12 && y > 8 && h2(x, y, 702) < 0.35) vset(m, x, y, 1, M.weed, 0.92);
        } else if (L === -2) yc = h < 0.4 ? P.dust : P.stoneDark;
        else if (L <= 0) yc = Math.hypot(x + 1, y - 5) < 5 ? P.dust : (h < 0.5 ? P.stone : P.stone2);
        else if (L === 1) yc = ((x >> 1) + (y >> 1)) & 1 ? P.stone : M.limestone2;
        else if (L === 2) yc = ((x + y) % 4 === 0) ? P.stone2 : M.limestone2;
        else yc = (((x >> 1) + (y >> 1)) & 1) ? M.limestone : P.stone;
        vset(m, x, y, 0, yc, J(0.03));
      }
    }

    // Sleek low ashlar kerb & wrought-iron railing along yard front (+2, +3)
    if (L >= 2) {
      for (let u = -12; u <= 14; u++) {
        for (const [rx, ry] of [[15, u], [u, 15]]) {
          if (Math.abs(rx) + Math.abs(ry) > 29) continue;
          if (rx === 15 && ry >= 1 && ry <= 7) continue;
          vset(m, rx, ry, 1, M.limestone, 0.98);
          if (u & 1) {
            vset(m, rx, ry, 2, C.iron, 1);
            if (L === 3 && (u % 4 === 1)) vset(m, rx, ry, 3, M.brass, 1.04);
          }
        }
      }
    }

    // Foundry Hall
    for (let x = -15; x <= 5; x++) {
      for (let y = -15; y <= -3; y++) {
        vset(m, x, y, 0, hshade(P.dust, 0.75), 0.95);
        const backW = y === -15 || x === -15;
        const frontPost = (y === -3 && (x === -15 || x === -5 || x === 5)) || (x === 5 && y === -9);
        if (!backW && !frontPost && !(L >= 1 && x === 5 && y > -15 && y < -3)) continue;

        for (let z = 1; z <= 12; z++) {
          if (L >= 1 && x === 5 && y >= -13 && y <= -10 && z >= 4 && z <= 9) {
            const frame = y === -13 || y === -10 || z === 4 || z === 9;
            if (frame) vset(m, x, y, z, M.limestone, 1.0);
            else vset(m, x, y, z, night ? P.glow : P.glass, night ? -1.02 : 0.98);
            continue;
          }
          if (frontPost) {
            const pc = L === -3 ? C.board : L <= 0 ? P.timber : (L === 3 && z === 11 ? M.gilt : M.limestone);
            vset(m, x, y, z, pc, 0.97);
          } else {
            const n = h3(x, y, z, 710);
            let wc;
            if (L === -3) wc = n < 0.45 ? M.soot : P.stoneDark;
            else if (L <= -1) wc = n < 0.5 ? P.stone2 : P.stoneDark;
            else if (L === 0) wc = n < 0.5 ? P.stone : P.stone2;
            else if (L <= 2) wc = ((x + y) === -29 || (x === 5 && y === -15)) ? M.limestone : (z & 1 ? M.tudorBrick : M.tudorBrick2);
            else wc = (z % 4 === 0) ? M.limestone : M.tudorBrick;
            vset(m, x, y, z, backW && x < 5 && y < -3 ? hshade(wc, 0.84) : wc, 0.96);
          }
        }
      }
    }
    for (let x = -15; x <= 5; x++) vset(m, x, -3, 12, L === 3 ? M.gilt : (L >= 1 ? fam : P.timber), 0.98);
    for (let y = -15; y <= -3; y++) vset(m, 5, y, 12, L === 3 ? M.gilt : (L >= 1 ? fam : P.timber), 0.98);
    if (L >= 1) m.mark.fx.wins = [{ x: 5.2, y: -11.5, z: 6.5 }];

    // Foundry Roof & Tall Chimney
    for (let j = 0; j <= 7; j++) {
      for (let x = -16; x <= 6; x++) {
        const ys = j === 7 ? [-9] : [-16 + j, -15 + j, -3 - j, -2 - j];
        for (const y of ys) {
          if (L === -3 && x >= -3 && x <= 1 && y >= -6 && y <= -4) {
            vset(m, x, y, 12 + j, x & 1 ? P.timber : P.cold, 0.85);
            continue;
          }
          let rc;
          if (L === -3) rc = (x > 1 && y > -7) ? M.rustHi : M.soot;
          else if (L === -2) rc = (x > 0 && j < 4) ? M.rustHi : P.worksRoof2;
          else if (L === -1) rc = P.worksRoof2;
          else if (L === 0) rc = j & 1 ? P.worksRoof2 : P.worksRoof;
          else if (L === 1) rc = j & 1 ? M.welshSlate2 : M.welshSlate;
          else if (L === 2) rc = (j === 3 || j === 7) ? M.copper : M.welshSlate;
          else rc = j === 7 ? M.giltHi : (((x + j) % 4 < 2) ? M.verdigris : M.copper);
          vset(m, x, y, 13 + j, rc, 1.0);
        }
      }
      if (j <= 6) {
        for (let y = -14 + j; y <= -4 - j; y++) {
          const gc = L <= -2 ? M.soot : L <= 0 ? C.board : L <= 2 ? M.tudorBrick : M.limestone;
          vset(m, 5, y, 13 + j, gc, 0.96);
        }
      }
    }

    vbox(m, -12, -9, 1, 6, 5, 4, L >= 1 ? M.tudorBrick : P.stoneDark, 0.96);
    if (L === -3) {
      vset(m, -9, -6, 5, C.ember, -0.75);
    } else {
      for (let x = -11; x <= -8; x++) for (let y = -7; y <= -6; y++) {
        vset(m, x, y, 5, (x + y) & 1 ? C.emberHot : C.ember, -1.04);
      }
      m.mark.fx.forge = { x: -9.5, y: -5.2, z: 4.5 };
    }
    for (let z = 8; z <= 27; z++) {
      for (let x = -11; x <= -8; x++) for (let y = -8; y <= -5; y++) {
        if (z === 27 && L === -3 && (x === -8 || y === -5)) continue;
        const corner = (x === -11 || x === -8) && (y === -8 || y === -5);
        const cc = L === -3 ? M.soot : L <= 0 ? (z & 1 ? C.brick : C.brick2)
          : (corner && L >= 2 ? M.limestone : (z & 1 ? M.tudorBrick : M.tudorBrick2));
        vset(m, x, y, z, cc, 0.97);
      }
    }
    if (L >= 0) {
      for (let x = -12; x <= -7; x++) for (let y = -9; y <= -4; y++) {
        vset(m, x, y, 27, L === 3 ? M.gilt : (L >= 1 ? M.limestone : P.stoneDark), 1.0);
      }
    }
    m.mark.fx.smoke = { x: -9.5, y: -6.5, z: 28.5 };

    // Anvil, Quench Trough & Gears
    vbox(m, -3, 4, 1, 3, 3, 3, L >= 2 ? M.limestone2 : C.bark, 0.96);
    vbox(m, -4, 4, 4, 5, 2, 2, L === -3 ? M.rust : C.iron, 1.0);
    vbox(m, -5, 4, 6, 7, 2, 1, L === -3 ? M.rust : (L >= 2 ? C.ironHi : C.iron2), 1.02);
    if (L >= -1) {
      for (let x = -2; x <= 0; x++) vset(m, x, 5, 7, x === -1 ? C.emberHot : C.ember, -1.05);
      m.mark.fx.bar = { x: -0.5, y: 5.5, z: 7.5 };
    }

    for (let x = 4; x <= 7; x++) for (let y = 4; y <= 7; y++) {
      const rim = x === 4 || x === 7 || y === 4 || y === 7;
      if (rim) {
        const tc = L <= -2 ? C.board : L <= 0 ? C.plank : M.limestone2;
        vset(m, x, y, 1, tc, 0.96);
        vset(m, x, y, 2, L === 0 ? C.iron : (L === 3 ? M.brass : tc), 1.0);
      } else {
        vset(m, x, y, 1, L === -3 ? P.soil : P.water, 0.98);
      }
    }

    if (L >= -2) {
      for (const x of [9, 12]) for (let z = 1; z <= 5; z++) vset(m, x, 0, z, L >= 2 ? C.iron : P.timber, 0.96);
      for (let y = -1; y <= 2; y++) for (let z = 2; z <= 6; z++) {
        if (Math.hypot(y - 0.5, z - 4) <= 2.2) {
          vset(m, 10, y, z, L === 3 ? M.brass : C.grind, 1.0);
          vset(m, 11, y, z, L === 3 ? M.giltHi : C.grind, 1.0);
        }
      }
    }
    if (L >= 0) {
      const grR = L >= 2 ? 4.2 : 3.2;
      for (let x = -11; x <= -2; x++) for (let y = 8; y <= 14; y++) {
        const d = Math.hypot(x + 6.5, y - 11.0);
        if (d <= grR && d >= 1.2) {
          vset(m, x, y, 1, L === 3 ? M.giltHi : C.brass, 1.04);
          if (L >= 2 && d <= 2.2) vset(m, x, y, 2, M.brass, 1.02);
        }
      }
    }

    if (L >= -2) {
      for (const y of [1, 7]) for (let z = 1; z <= 7; z++) vset(m, -9, y, z, L >= 2 ? C.iron : P.timber, 0.96);
      for (let x = -15; x <= -9; x++) for (let y = 1; y <= 7; y++) {
        if (L === -2 && (x + y) % 3 === 0) continue;
        const cc = L === -2 ? M.rawBoard2 : L === -1 ? C.board : L === 0 ? fam
          : L === 1 ? ((x & 1) ? fam : M.creamHi) : L === 2 ? ((x & 1) ? fam : M.copper) : ((x & 1) ? fam : M.gilt);
        vset(m, x, y, 7 + Math.round((x + 15) / 4), cc, 1.0);
      }
      for (let x = -14; x <= -11; x++) for (let y = 2; y <= 6; y++) {
        vbox(m, x, y, 1, 1, 1, L <= -1 ? 2 : 4, y === 6 ? C.logEnd : C.bark, 0.96);
      }
    }

    if (L >= 0) {
      for (let x = 6; x <= 9; x++) vset(m, x, -3, 11, L === 3 ? M.gilt : C.iron, 1.0);
      for (let x = 6; x <= 8; x++) for (let z = 8; z <= 10; z++) {
        vset(m, x, -3, z, z === 10 && L === 3 ? M.giltHi : fam, 1.02);
      }
    }
    if (L >= 1) {
      m.mark.fx.lamps = [];
      const lps = L === 1 ? [[6, -2]] : L === 2 ? [[6, -2], [15, 0]] : [[6, -2], [15, 0], [15, 8]];
      for (const [lx, ly] of lps) {
        for (let z = 1; z <= 7; z++) vset(m, lx, ly, z, L === 3 && z === 7 ? M.gilt : C.iron, 1.0);
        vset(m, lx, ly, 8, night ? P.glow : P.glass, night ? -1.05 : 1.0);
        vset(m, lx, ly, 9, L === 3 ? M.giltHi : C.iron2, 1.02);
        m.mark.fx.lamps.push([{ x: lx + 0.5, y: ly + 0.5, z: 8.5 }, { x: lx + 0.5, y: ly + 0.5, z: 0 }]);
      }
    }
  }

  // =========================================================================
  // COMPANION 2 — COSIMA'S OBSERVATORY ROTUNDA
  // =========================================================================
  function compObservatory(m, r, P, C, fam, L, night, M) {
    const cx = -2, cy = -2, R = 8.6, SLIT = -0.32;
    const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

    for (let x = -16; x <= 16; x++) {
      for (let y = -16; y <= 16; y++) {
        const d = Math.hypot(x, y);
        if (d > 15.8) continue;
        const h = h2(x >> 1, y >> 1, 801);
        let pc;
        if (L === -3) {
          if (d > 14.5 && h < 0.45) continue;
          pc = h < 0.4 ? P.soil : h < 0.7 ? M.weed : P.stoneDark;
          if (d > 11 && h2(x, y, 802) < 0.22) vset(m, x, y, 1, M.weed, 0.94);
        } else if (L === -2) pc = d > 14.6 ? P.stoneDark : (h < 0.3 ? M.weed : P.plazaB);
        else if (L <= 0) pc = d > 14.6 ? P.stone2 : (h < 0.5 ? P.plaza : P.plazaB);
        else if (L === 1) pc = d > 14.4 ? M.limestone : ((Math.floor(d / 3) & 1) ? P.plaza : M.sandWall);
        else {
          const a = Math.atan2(y, x), ray = Math.abs(Math.sin(a * 4)) < 0.18 && d > 9.5 && d < 14.4;
          pc = d > 14.4 ? (L === 3 ? M.marble : M.limestone)
            : ray ? (L === 3 ? fam : M.indigoTile2)
              : (((x + y) & 1) ? (L === 3 ? M.creamHi : M.sandWall) : M.limestone2);
        }
        vset(m, x, y, 0, pc, 0.98);
      }
    }
    if (L === 3) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + 0.25;
        const bx = Math.round(Math.cos(a) * 14.8), by = Math.round(Math.sin(a) * 14.8);
        vset(m, bx, by, 1, M.marble, 1.0);
        vset(m, bx, by, 2, M.marble, 1.0);
        vset(m, bx, by, 3, M.giltHi, 1.08);
      }
    }

    for (let x = cx - 10; x <= cx + 10; x++) {
      for (let y = cy - 10; y <= cy + 10; y++) {
        const d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx);
        if (d <= R + 1) {
          for (let z = 1; z <= 2; z++) {
            const plc = L <= -2 ? P.stoneDark : L <= 0 ? C.ashlar2 : L <= 2 ? M.limestone : M.marble;
            vset(m, x, y, z, plc, 0.96);
          }
        }
        if (d > R || d < R - 1.8) continue;
        for (let z = 3; z <= 20; z++) {
          const course = (z - 3) >> 1;
          const h = h2(Math.floor((a + Math.PI) * R / 3), course, 810);
          const pilaster = L >= 2 && (Math.abs(Math.sin(a * 4)) < 0.14);
          let tc;
          if (L === -3) tc = (z < 6 && h < 0.45) ? M.moss : (h < 0.4 ? M.dampStain : P.stoneDark);
          else if (L === -2) tc = h < 0.35 ? P.stone2 : C.sand2;
          else if (L === -1) tc = h < 0.5 ? P.stone : C.sand2;
          else if (L === 0) tc = z === 11 ? C.ashlar2 : (h < 0.6 ? C.sand : C.sand2);
          else if (L === 1) tc = (z === 11 || z === 20) ? M.limestone : (h < 0.6 ? M.sandWall : C.sand);
          else if (L === 2) tc = (z === 11 || pilaster) ? M.limestone : M.sandWall;
          else tc = z === 20 && pilaster ? M.giltHi : (z === 11 ? M.gilt : (pilaster ? M.marble : M.sandWall));
          vset(m, x, y, z, tc, 0.98);
        }
      }
    }

    for (let x = cx - 2; x <= cx + 2; x++) {
      for (let y = cy + 5; y <= cy + 10; y++) {
        for (let z = 3; z <= 10; z++) {
          if (!m.occ.has(vkey(x, y, z))) continue;
          const dx = Math.abs(x - cx), open = dx <= 1 && z <= 8;
          if (open) {
            const dc = L === -3 ? C.board : L <= -1 ? C.plank : (L === 3 && z === 8 ? M.giltHi : fam);
            vset(m, x, y, z, Math.hypot(x - cx, y - cy) > R - 0.8 ? null : dc, 0.98);
          } else if (dx === 2 || z === 9) {
            vset(m, x, y, z, L <= -1 ? P.stone2 : (L === 3 ? M.marble : M.limestone), 1.0);
          }
        }
      }
    }
    vbox(m, cx - 2, cy + 10, 1, 5, 2, 1, L >= 2 ? M.marble : C.ashlar2, 0.98);

    m.mark.fx.wins = [];
    const winDefs = [[0.08, 5, 8], [0.85, 5, 8], [0.45, 14, 17], [1.32, 14, 17], [-0.35, 14, 17]];
    winDefs.forEach(([a0, z0, z1], wi) => {
      const boarded = (L === -3 && wi > 0) || (L === -2 && wi > 1);
      if (!boarded) {
        m.mark.fx.wins.push({ x: cx + 0.5 + Math.cos(a0) * (R - 0.5), y: cy + 0.5 + Math.sin(a0) * (R - 0.5), z: (z0 + z1 + 1) / 2 });
      }
      for (let x = cx - 10; x <= cx + 10; x++) {
        for (let y = cy - 10; y <= cy + 10; y++) {
          const d = Math.hypot(x - cx, y - cy), w = angD(Math.atan2(y - cy, x - cx), a0) * d;
          if (d < R - 1.8 || d > R || w > 1.5) continue;
          for (let z = z0 - 1; z <= z1 + 1; z++) {
            if (w > 0.85 || z === z0 - 1 || z === z1 + 1) {
              if ((z === z0 - 1 || z === z1 + 1) && L >= 0) {
                vset(m, x, y, z, L === 3 ? M.marble : M.limestone, 1.0);
              }
            } else if (d > R - 0.85) {
              vset(m, x, y, z, boarded ? M.rawBoard2 : null, 0.92);
            } else if (boarded) {
              vset(m, x, y, z, P.cold, 0.85);
            } else if (night) {
              vset(m, x, y, z, L === 3 && z === z1 ? M.ngSapphire : P.glow, L === -3 ? -0.78 : -1.02);
            } else {
              vset(m, x, y, z, L >= 2 && z === z1 ? M.sgSapphire : P.glass, 1.0);
            }
          }
        }
      }
    });

    for (let x = cx - 11; x <= cx + 11; x++) {
      for (let y = cy - 11; y <= cy + 11; y++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > R + 1.5 || d < R - 2) continue;
        vset(m, x, y, 21, L <= -2 ? P.stoneDark : (L === 3 ? M.marble : C.ashlar2), 0.98);
        if (d > R + 0.7) {
          if (L === -3 && ((x + y) % 3 === 0)) continue;
          const rc = L <= -2 ? C.board : L <= 0 ? C.iron : L === 1 ? M.limestone : L === 2 ? M.brass : M.gilt;
          if (((x + y) & 1) === 0) vset(m, x, y, 22, rc, 1.0);
          vset(m, x, y, 23, L === 3 ? M.giltHi : rc, 1.02);
        }
      }
    }

    const DR = 8.3;
    for (let z = 22; z <= 33; z++) {
      const hz = (z - 21.5) / (DR * 1.3);
      if (hz > 1) break;
      const rr = DR * Math.sqrt(1 - hz * hz);
      for (let x = cx - 10; x <= cx + 10; x++) {
        for (let y = cy - 10; y <= cy + 10; y++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d > rr + 0.4 || d < rr - 1.7) continue;
          const a = Math.atan2(y - cy, x - cx), seg = (a + Math.PI) / (Math.PI / 4);
          const slit = angD(a, SLIT) * Math.max(d, 1.5) < 1.3 && z <= 30;
          const rib = Math.abs(seg - Math.round(seg)) * d < 0.72 && !slit;
          if (slit) {
            vset(m, x, y, z, (night && L >= -1) ? hshade(P.glow, 0.85) : P.cold, (night && L >= -1) ? -0.92 : 0.88);
          } else if (L === -3) {
            const patch = h3(x, y, z, 820) < 0.35 ? M.oldCanvas : (rib ? C.board : M.tar);
            vset(m, x, y, z, patch, 0.92);
          } else if (L === -2) {
            vset(m, x, y, z, rib ? C.iron : ((x + z) % 4 === 0 ? M.rawBoard : P.worksRoof2), 0.94);
          } else if (L === -1) {
            vset(m, x, y, z, rib ? C.iron2 : C.lead, 0.96);
          } else if (L <= 1) {
            vset(m, x, y, z, rib ? C.brass : (Math.floor(seg) & 1 ? fam : hshade(fam, 0.9)), 1.0);
          } else if (L === 2) {
            vset(m, x, y, z, rib ? M.copper : (Math.floor(seg) & 1 ? M.verdigris : M.indigoTile), 1.02);
          } else {
            vset(m, x, y, z, rib ? M.giltHi : (Math.floor(seg) & 1 ? M.indigoTile : fam), rib ? 1.08 : 1.02);
          }
        }
      }
    }

    const TD = [Math.cos(SLIT) * 12, Math.sin(SLIT) * 12, 10.5];
    const qMax = L === -3 ? 46 : 70;
    for (let q = 0; q <= qMax; q++) {
      const t = q / 70;
      const x = Math.round(cx + TD[0] * t), y = Math.round(cy + TD[1] * t), z = Math.round(24 + TD[2] * t);
      const tc = L === -3 ? M.rust : L <= -1 ? C.iron2
        : (t > 0.88 || Math.abs(t - 0.58) < 0.04) ? (L === 3 ? M.giltHi : C.brass) : C.tube;
      for (const [oy, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) vset(m, x, y + oy, z + oz, tc, 1.02);
    }
    vbox(m, cx - 1, cy - 1, 33, 3, 3, 1, L === 3 ? M.giltHi : (L >= 0 ? C.brass : C.iron), 1.02);
    for (let z = 34; z <= (L === -3 ? 35 : 37); z++) vset(m, cx, cy, z, L === 3 ? M.gilt : C.iron, 1.0);
    if (L >= -2) m.mark.fx.cups = { x: cx + 0.5, y: cy + 0.5, z: 37.6 };

    const ax = 11, ay = -6;
    vbox(m, ax - 1, ay - 1, 1, 3, 3, 1, L >= 2 ? M.marble2 : C.ashlar2, 0.98);
    for (let z = 2; z <= (L === -3 ? 4 : 7); z++) vset(m, ax, ay, z, L <= -2 ? P.stoneDark : (L === 3 ? M.marble : C.ashlar), 1.0);
    if (L >= -2) {
      vbox(m, ax - 1, ay - 1, 8, 3, 3, 1, L === 3 ? M.gilt : C.ashlar2, 1.0);
      const ringC = L <= -1 ? C.iron2 : L === 3 ? M.giltHi : C.brass;
      const radA = L <= -1 ? 2.5 : 3.6;
      for (let q = 0; q < 60; q++) {
        const a = q * Math.PI / 30, c = Math.cos(a) * radA, s = Math.sin(a) * radA;
        vset(m, ax + Math.round(c), ay, 12 + Math.round(s * 0.95), ringC, 1.04);
        if (L >= 0) lmAdd(m, ax, ay + Math.round(c), 12 + Math.round(s * 0.95), hshade(ringC, 0.88), 1.0);
      }
      if (L >= 0) vset(m, ax, ay, 12, M.giltHi, 1.1);
    }

    if (L === -3) {
      lmLine(m, [-13, 8, 1], [-9, 10, 2], C.board, 0.9);
    } else {
      for (const [lx, ly] of [[-13, 7], [-10, 7], [-11, 10]]) lmLine(m, [lx, ly, 1], [-11, 8, 6], L === 3 ? M.gilt : P.timber, 0.96);
      lmLine(m, [-13, 10, 6], [-8, 6, 11], L <= -1 ? C.iron2 : (L === 3 ? M.giltHi : C.brass), 1.04);
    }

    if (L >= 0) {
      for (const [px, py] of [[-7, 9], [2, 9]]) {
        vbox(m, px - 1, py - 1, 1, 3, 3, 2, L === 3 ? M.marble : (L >= 1 ? M.limestone2 : C.pot), 0.98);
        for (let z = 3; z <= (L >= 2 ? 7 : 5); z++) {
          const w = (z === 7 || z === 3) ? 0 : 1;
          for (let dx = -w; dx <= w; dx++) for (let dy = -w; dy <= w; dy++) {
            vset(m, px + dx, py + dy, z, (z + dx) & 1 ? P.treeA : P.treeB, 0.98);
          }
        }
        if (L === 3) vset(m, px, py, 8, M.giltHi, 1.08);
      }

      m.mark.fx.lamps = [];
      const lps = L === 0 ? [[5, 7]] : L === 1 ? [[5, 7], [-9, 6]] : L === 2 ? [[5, 7], [-9, 6], [10, 4]] : [[5, 7], [-9, 6], [10, 4], [-10, -10]];
      for (const [lx, ly] of lps) {
        for (let z = 1; z <= 8; z++) vset(m, lx, ly, z, L >= 2 ? M.brass : C.iron, 1.0);
        vset(m, lx, ly, 9, night ? P.glow : P.glass, night ? -1.06 : 1.02);
        vset(m, lx, ly, 10, L === 3 ? M.giltHi : C.iron2, 1.04);
        m.mark.fx.lamps.push([{ x: lx + 0.5, y: ly + 0.5, z: 9.5 }, { x: lx + 0.5, y: ly + 0.5, z: 0 }]);
      }
    }
  }

  // =========================================================================
  // COMPANION 3 — DOTTIE'S SCULPTURE COURT & OPEN-AIR ATELIER
  // =========================================================================
  function compSculpture(m, r, P, C, fam, L, night, M) {
    const J = k => 1 - k + r() * 2 * k;
    const art = [C.art0, C.art1, C.art2, C.art3];

    // Refined Renaissance court pavement (calm ivory & warm limestone at +2..+3 so sculptures pop!)
    for (let x = -16; x <= 16; x++) {
      for (let y = -16; y <= 16; y++) {
        const band = Math.max(Math.abs(x), Math.abs(y)), h = h2(x, y, 901);
        const p = (Math.abs(x) === band ? y : x) + 40;
        let gc;
        if (L === -3) {
          if (band === 16 && h < 0.35) continue;
          gc = band === 16 ? P.stoneDark : (h < 0.4 ? P.soil : h < 0.65 ? M.weed : C.gravel2);
          if (band < 15 && h < 0.08) vset(m, x, y, 1, M.weed, 0.94);
        } else if (L === -2) gc = band === 16 ? P.stone2 : (h < 0.25 ? P.soil : C.gravel2);
        else if (L === -1) gc = band >= 15 ? P.stone2 : (h < 0.5 ? C.gravel : C.gravel2);
        else if (L === 0) {
          gc = band === 16 ? P.stone2 : band === 15 ? (p % 4 < 2 ? C.marble2 : art[(p >> 2) & 3]) : (h < 0.6 ? C.gravel : C.gravel2);
        } else if (L === 1) {
          gc = band === 16 ? M.limestone : band === 15 ? (p % 3 === 0 ? fam : art[(p >> 1) & 3]) : ((x + y) % 4 === 0 ? M.venetianStucco : C.gravel);
        } else if (L === 2) {
          const chk = ((x >> 2) + (y >> 2)) & 1;
          gc = band === 16 ? M.marble : band === 15 ? (p % 4 === 0 ? fam : M.venetianStucco2) : (chk ? M.venetianStucco : M.limestone);
        } else {
          const med = (Math.abs(x) % 6 === 0 && Math.abs(y) % 6 === 0);
          gc = band === 16 ? M.marble : band === 15 ? ((p % 4 < 2) ? fam : M.verdigris)
            : med ? M.gilt : ((((x >> 1) + (y >> 1)) & 1) ? M.marble : M.venetianStucco);
        }
        vset(m, x, y, 0, gc, 1.0);
      }
    }
    if (L === 3) {
      for (const [cx0, cy0] of [[-16, 16], [16, 16], [16, -16]]) {
        vset(m, cx0, cy0, 1, M.marble, 1.0);
        vset(m, cx0, cy0, 2, M.giltHi, 1.08);
      }
    }

    // Back Screen / Marble Colonnade
    if (L <= 1) {
      const hh = L === -3 ? 2 : 3;
      for (let x = -14; x <= 14; x++) for (let y = -14; y <= 9; y++) {
        if (!(y <= -13 || (x <= -13 && y <= 9))) continue;
        if (L === -3 && h2(x, y, 910) < 0.4) continue;
        for (let z = 1; z <= hh; z++) {
          const hc = L === -3 ? M.deadTwig : L === -2 ? M.weed : ((x + y + z) & 1 ? C.hedge : C.hedge2);
          vset(m, x, y, z, hc, J(0.03));
        }
      }
      for (const [tx, ty] of [[-13, -13], [13, -13]]) {
        const th = L === -3 ? 6 : L <= -1 ? 10 : 14;
        for (let z = 1; z <= th; z++) {
          const w = L === -3 ? 1.2 : (th - z) / 4.8;
          for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
            if (Math.hypot(dx, dy) > w + 0.3) continue;
            if (L === -3 && h3(dx, dy, z, 911) < 0.5) continue;
            const spiral = L === 1 && ((Math.round(Math.atan2(dy, dx) * 2 + z) & 3) === 0);
            vset(m, tx + dx, ty + dy, z, L === -3 ? M.deadTwig : spiral ? fam : C.hedge2, 0.98);
          }
        }
        if (L === 1) vset(m, tx, ty, 15, M.gilt, 1.06);
      }
    } else {
      const colC = L === 3 ? M.marble : M.limestone;
      const capC = L === 3 ? M.giltHi : M.limestone2;
      const posts = [[-14, -14], [-7, -14], [0, -14], [7, -14], [14, -14], [-14, -7], [-14, 0], [-14, 7]];
      for (const [px, py] of posts) {
        vbox(m, px, py, 1, 2, 2, 1, M.marble2, 0.98);
        for (let z = 2; z <= 12; z++) vset(m, px, py, z, z === 12 ? capC : colC, 1.0);
      }
      for (let x = -14; x <= 14; x++) {
        vset(m, x, -14, 13, colC, 1.0);
        vset(m, x, -14, 14, L === 3 && x % 4 === 0 ? M.gilt : colC, 1.02);
        if (x % 7 !== 0) vset(m, x, -14, 11, fam, 1.0);
      }
      for (let y = -14; y <= 7; y++) {
        vset(m, -14, y, 13, colC, 1.0);
        vset(m, -14, y, 14, L === 3 && y % 4 === 0 ? M.gilt : colC, 1.02);
        if (y % 7 !== 0) vset(m, -14, y, 11, fam, 1.0);
      }
      for (const [ux, uy] of [[-14, -14], [14, -14], [-14, 7]]) {
        vset(m, ux, uy, 15, capC, 1.05);
        vset(m, ux, uy, 16, L === 3 ? M.giltHi : fam, 1.08);
      }
    }

    // Ring Sculpture & Polychrome Totem
    vbox(m, -10, -11, 1, 15, 3, 2, L <= -1 ? P.stone2 : M.marble2, 0.98);
    for (let x = -11; x <= 5; x++) {
      for (let z = 3; z <= 20; z++) {
        const d = Math.hypot(x + 3, (z - 11.2) * 0.95);
        if (d > 8.0 || d < 5.2) continue;
        if (L === -3 && z > 13 && x > -3) continue;
        if (L === -2 && z > 17 && x > 0) continue;
        const rc = L <= -2 ? P.stone2 : L === -1 ? P.stone
          : L === 3 && ((x + z) % 4 === 0) ? M.giltHi : C.marble;
        vset(m, x, -10, z, rc, 1.02);
        vset(m, x, -9, z, rc, 1.0);
      }
    }
    if (L === -3) lmLine(m, [1, -9, 3], [-1, -9, 13], C.board, 0.92);

    vbox(m, 7, -11, 1, 5, 5, 1, P.stone2, 0.96);
    const maxBlocks = L === -3 ? 2 : L === -2 ? 3 : L === -1 ? 5 : 7;
    const cols = [C.art1, C.art2, fam, C.art3, C.art0, C.art1, M.giltHi];
    for (let k = 0; k < maxBlocks; k++) {
      const bx = 8 + (k & 1), by = -10 + ((k >> 1) & 1), bz = 2 + k * 3;
      const bc = L <= -2 ? P.stone : L === -1 ? (k & 1 ? P.stone2 : C.plank) : cols[k];
      vbox(m, bx, by, bz, 3, 3, 3, bc, 1.02);
    }
    if (L >= 1) vset(m, 9, -9, 2 + maxBlocks * 3, M.giltHi, 1.1);

    // Fountain Pool & Bronze / Gilded Figure
    const px = -6, py = 4;
    for (let x = px - 6; x <= px + 6; x++) {
      for (let y = py - 6; y <= py + 6; y++) {
        const d = Math.hypot(x - px, y - py);
        if (d > 6.2) continue;
        if (d > 5.0) {
          if (L === -3 && h2(x, y, 920) < 0.3) continue;
          const rim = L <= -2 ? P.stoneDark : L === -1 ? P.stone : L === 3 ? M.marble : C.marble2;
          vset(m, x, y, 1, rim, 0.98);
          if (L >= -1) vset(m, x, y, 2, L === 3 && (x === px || y === py) ? M.gilt : rim, 1.02);
        } else {
          const wc = L === -3 ? P.soil : L === -2 ? P.stoneDark : P.water;
          vset(m, x, y, 1, wc, 1.0);
        }
      }
    }
    const ox = -8, oy = 0;
    vbox(m, ox, oy - 1, 2, 4, 3, L <= -2 ? 3 : 6, L <= -1 ? P.stone2 : C.marble2, 1.0);
    if (L === -3) {
      vbox(m, ox + 1, oy, 5, 2, 2, 4, M.mudDaub, 0.94);
    } else if (L === -2) {
      vbox(m, ox + 1, oy, 5, 2, 2, 6, P.stone, 0.96);
    } else {
      const figC = L === -1 ? P.stone : L === 2 ? M.verdigris : L === 3 ? M.giltHi : C.bronze;
      const figC2 = L === -1 ? P.stone2 : L === 2 ? C.bronze : L === 3 ? M.gilt : C.bronze2;
      for (let z = 8; z <= 18; z++) {
        vbox(m, ox + 1, oy, z, 2, 2, 1, z & 1 ? figC : figC2, 1.02);
      }
      vbox(m, ox + 3, oy, 17, 2, 2, 2, L === 3 ? M.giltHi : C.patina, 1.05);
      m.mark.fx.spout = { x: ox + 4.2, y: oy + 2.2, z: 18.5 };
      m.mark.fx.land = { x: ox + 4.2, y: oy + 5.8, z: 2.0 };
    }

    if (L >= -1) {
      for (let x = -4; x <= 8; x++) for (let y = 7; y <= 14; y++) {
        const e = ((x - 2) / 6.0) ** 2 + ((y - 10.5) / 3.5) ** 2;
        if (e > 1 || Math.hypot(x - 5.2, y - 11) < 1.4) continue;
        vset(m, x, y, 1, L >= 2 ? M.marble2 : C.logEnd, 0.98);
      }
      for (const [fx, fy, fc] of [[-2, 9, C.red], [1, 8, C.sun], [4, 8, C.art1], [0, 12, fam], [3, 12, C.leaf2]]) {
        vset(m, fx, fy, 2, fc, 1.04);
        if (L >= 1) vset(m, fx + 1, fy, 2, fc, 1.0);
      }
    }
    if (L === -3) {
      lmLine(m, [9, 9, 1], [14, 11, 2], C.board, 0.9);
      vbox(m, 10, 9, 1, 3, 2, 1, M.oldCanvas, 0.92);
    } else {
      lmLine(m, [9, 7, 1], [10, 6, 12], L === 3 ? M.gilt : P.timber, 0.96);
      lmLine(m, [14, 7, 1], [13, 6, 12], L === 3 ? M.gilt : P.timber, 0.96);
      lmLine(m, [12, 3, 1], [12, 5, 11], P.timber, 0.92);
      for (let x = 9; x <= 14; x++) for (let z = 5; z <= 10; z++) {
        const cc = L === -2 ? M.oldCanvas : (z >= 9 ? C.sky : z === 8 ? C.sun : z >= 7 ? C.leaf : fam);
        vset(m, x, 7, z, cc, 1.02);
      }
    }

    if (L >= 1) {
      m.mark.fx.lamps = [];
      const lps = L === 1 ? [[14, 2]] : [[14, 2], [-13, 12], [14, 13]];
      for (const [lx, ly] of lps) {
        for (let z = 1; z <= 7; z++) vset(m, lx, ly, z, L === 3 ? M.gilt : C.iron, 1.0);
        vset(m, lx, ly, 8, night ? M.ngRuby : M.sgRuby, night ? -1.06 : 1.04);
        vset(m, lx, ly, 9, L === 3 ? M.giltHi : M.brass, 1.05);
        m.mark.fx.lamps.push([{ x: lx + 0.5, y: ly + 0.5, z: 8.5 }, { x: lx + 0.5, y: ly + 0.5, z: 0 }]);
      }
    }
    if (L === 3) {
      m.mark.fx.flames = [];
      for (const [bx, by] of [[-12, -12], [12, -12]]) {
        vbox(m, bx, by, 1, 2, 2, 3, M.gilt, 1.04);
        vset(m, bx, by, 4, C.flame, -1.1);
        m.mark.fx.flames.push({ x: bx + 0.5, y: by + 0.5, z: 4.6 });
      }
    }
  }

  // =========================================================================
  // COMPANION 4 — GIDEON'S WAYSIDE SHRINE & GILDED SANCTUARY
  // =========================================================================
  function compTemple(m, r, P, C, fam, L, night, M) {
    for (let k = 0; k <= 2; k++) {
      for (let x = -14 + k; x <= 14 - k; x++) {
        for (let y = -15 + k; y <= 13 - 2 * k; y++) {
          if (L === -3 && k === 2 && Math.abs(x) > 10 && y > 6) continue;
          const h = h2(x >> 1, y >> 1, 950 + k);
          let sc;
          if (L === -3) sc = h < 0.35 ? M.moss : P.stoneDark;
          else if (L === -2) sc = h < 0.25 ? M.moss : P.stone2;
          else if (L === -1) sc = P.stone;
          else if (L === 0) sc = k < 2 ? C.ashlar2 : C.ashlar;
          else if (L === 1) sc = k < 2 ? M.silverAshlar : M.marble;
          else if (L === 2) sc = (((x >> 1) + (y >> 1)) & 1) ? M.marble : M.silverAshlar;
          else sc = (((x >> 1) + (y >> 1)) & 1) ? M.marble : (k === 2 && Math.abs(x) <= 3 ? fam : M.silverAshlar);
          vset(m, x, y, k, sc, 0.99);
        }
      }
    }
    if (L <= -2) {
      for (let x = -14; x <= 14; x += 2) if (h2(x, 1, 955) < 0.5) vset(m, x, 14, 0, M.weed, 0.94);
    }

    for (let x = -11; x <= 11; x++) for (let y = -12; y <= 3; y++) {
      vset(m, x, y, 3, L <= -1 ? P.stoneDark : (L === 3 ? M.marble : C.ashlar2), 0.96);
    }
    for (let z = 4; z <= 18; z++) {
      for (let x = -10; x <= 10; x++) {
        for (let y = -11; y <= 2; y++) {
          if (Math.abs(x) !== 10 && y !== -11 && y < 0) continue;
          const quoin = Math.abs(x) === 10 && (y === 2 || y === -11);
          const h = h3(x, y, z, 960);
          let wc;
          if (L === -3) wc = h < 0.35 ? M.lichen : P.stoneDark;
          else if (L === -2) wc = h < 0.3 ? M.moss : P.stone2;
          else if (L === -1) wc = P.stone;
          else if (L <= 1) wc = quoin ? C.marble : (h < 0.6 ? C.ashlar : C.ashlar2);
          else if (L === 2) wc = quoin ? M.marble : M.silverAshlar;
          else wc = (quoin && z % 3 === 0) ? M.giltHi : M.marble;
          vset(m, x, y, z, wc, 0.99);
        }
      }
    }

    const archW = z => z <= 12 ? 5 : Math.floor(Math.sqrt(30.25 - (z - 12) ** 2));
    for (let z = 4; z <= 18; z++) {
      for (let x = -7; x <= 7; x++) {
        const w = z <= 17 ? archW(z) : -1;
        if (Math.abs(x) <= w) {
          vset(m, x, 2, z, null);
          vset(m, x, 1, z, null);
        } else if (Math.abs(x) === w + 1 || (z >= 13 && Math.hypot(x, z - 12) < 6.9)) {
          const vc = L <= -2 ? P.stone2 : L === -1 ? C.ashlar2 : L === 3 ? ((z + Math.abs(x)) & 1 ? M.giltHi : M.marble) : C.marble;
          vset(m, x, 2, z, vc, 1.02);
        }
      }
    }

    vbox(m, -4, 1, 4, 9, 1, 2, L <= -1 ? P.stone2 : (L === 3 ? M.gilt : C.marble), 1.0);
    if (L >= -2) {
      for (let x = -3; x <= 3; x++) {
        if (L === -2 && Math.abs(x) > 1) continue;
        vset(m, x, 1, 5, L === -2 ? hshade(fam, 0.7) : fam, 1.0);
      }
    }
    m.mark.fx.flames = [];
    const altarCandles = L <= -2 ? [0] : L <= 0 ? [-4, 4] : [-4, -2, 2, 4];
    for (const cx of altarCandles) {
      if (L >= 0) vset(m, cx, 1, 6, L >= 2 ? M.giltHi : C.brass, 1.02);
      vset(m, cx, 1, L >= 0 ? 7 : 6, C.wax, 1.0);
      vset(m, cx, 1, L >= 0 ? 8 : 7, C.flame, L === -3 ? -0.85 : -1.1);
      m.mark.fx.flames.push({ x: cx + 0.5, y: 1.5, z: L >= 0 ? 8.5 : 7.5 });
    }

    for (let x = -5; x <= 5; x++) {
      for (let z = 6; z <= 17; z++) {
        const d = Math.hypot(x, (z - 12) * 0.95), a = Math.atan2(z - 12, x), q = ((a / (Math.PI / 6)) % 1 + 1) % 1;
        if (d > 4.6) continue;
        if (d > 3.7) { vset(m, x, 0, z, L <= -1 ? P.stone2 : M.marble, 1.0); continue; }
        if (L === -3) {
          vset(m, x, 0, z, (x + z) % 3 === 0 ? M.rawBoard2 : P.cold, 0.85);
        } else if (L === -2) {
          vset(m, x, 0, z, P.glass, 0.9);
        } else {
          const sun = d < 1.6 || (d < 3.2 && (q < 0.2 || q > 0.8));
          const rc = night ? (sun ? P.glow : M.ngViolet) : (sun ? M.giltHi : fam);
          vset(m, x, 0, z, rc, night ? (L === -1 ? -0.9 : -1.1) : 1.04);
        }
      }
    }
    if (L >= -1) m.mark.fx.wins = [{ x: 0.5, y: 1.0, z: 12.0 }];

    if (L >= 0) {
      for (const x0 of [-9, 8]) {
        for (let x = x0; x <= x0 + 1; x++) for (let z = 6; z <= 16; z++) {
          const trim = (z === 6 || z === 12) && L >= 1;
          vset(m, x, 3, z, trim ? M.giltHi : fam, 1.02);
        }
        for (let x = x0 - 1; x <= x0 + 2; x++) vset(m, x, 3, 17, M.giltHi, 1.06);
      }
    }

    for (let j = 0; j <= 12; j++) {
      for (let y = -13; y <= 4; y++) {
        const xs = j === 12 ? [0] : [12 - j, 11 - j, j - 12, j - 11];
        for (const x of xs) {
          if (L === -3 && x >= 3 && x <= 7 && y >= -7 && y <= -3) {
            vset(m, x, y, 18 + j, y & 1 ? P.timber : P.cold, 0.85);
            continue;
          }
          const edge = y === -13 || y === 4;
          let rc;
          if (L === -3) rc = (x < -3 && y > -4) ? M.rawBoard : M.rotThatch2;
          else if (L === -2) rc = (x > 4 && y > -5) ? M.rawBoard : P.worksRoof2;
          else if (L === -1) rc = edge ? P.stone2 : P.worksRoof2;
          else if (L === 0) rc = edge ? C.ashlar : (j & 1 ? P.worksRoof2 : P.worksRoof);
          else if (L === 1) rc = edge ? M.marble : (j & 1 ? M.heatherSlate2 : M.heatherSlate);
          else if (L === 2) rc = edge ? M.marble : (((y + j) % 4 < 2) ? M.copper : M.heatherSlate);
          else rc = (j === 12 || (edge && j % 3 === 0)) ? M.giltHi : (edge ? M.marble : ((y % 4 === 0) ? M.gilt : M.copper));
          vset(m, x, y, 19 + j, rc, 1.02);
        }
      }
      if (j <= 10) {
        for (let x = j - 10; x <= 10 - j; x++) {
          for (const y of [2, -11]) {
            vset(m, x, y, 19 + j, L <= -1 ? P.stone2 : (L === 3 ? M.marble : C.ashlar), 0.98);
          }
        }
      }
    }

    if (L === -2) {
      for (let z = 32; z <= 35; z++) vset(m, 0, 4, z, C.board, 0.95);
    } else if (L === -1) {
      vbox(m, -1, 4, 32, 3, 1, 3, C.brass, 1.0);
    } else if (L >= 0) {
      const wheelR = L >= 2 ? 5.0 : 4.4;
      for (let x = -5; x <= 5; x++) for (let z = 32; z <= 42; z++) {
        const d = Math.hypot(x, (z - 37) * 0.95), q = ((Math.atan2(z - 37, x) / (Math.PI / 4)) % 1 + 1) % 1;
        if (d <= 1.6 || (d > 2.3 && d <= 3.3) || (d > 3.3 && d <= wheelR && (q < 0.18 || q > 0.82))) {
          vset(m, x, 4, z, d <= 1.6 ? M.giltHi : M.gilt, 1.08);
        }
      }
    }

    for (let x = 11; x <= 14; x++) vset(m, x, -1, 17, L === 3 ? M.gilt : C.iron, 1.0);
    if (L >= -2) {
      const bellC = L === -2 ? C.iron : L <= 0 ? C.brass : L <= 2 ? M.brass : M.giltHi;
      for (let z = 11; z <= 15; z++) {
        const w = z === 15 ? 0 : z === 11 ? 2 : 1;
        for (let dx = -w; dx <= w; dx++) for (let dy = -w; dy <= w; dy++) {
          if (w === 2 && Math.abs(dx) + Math.abs(dy) > 3) continue;
          vset(m, 14 + dx, -1 + dy, z, bellC, 1.04);
        }
      }
    }

    // Slender, unobstructed Forecourt Lantern Piers (so glowing glass faces camera cleanly!)
    m.mark.fx.lamps = [];
    for (const [idx, x0] of [-10, 9].entries()) {
      const postH = L === -3 ? 3 : 6;
      vbox(m, x0, 14, 0, 2, 2, postH, L <= -1 ? P.stone2 : (L === 3 ? M.marble : C.ashlar2), 0.98);
      if (L >= -1 && !(L === -1 && idx === 1)) {
        for (let x = x0; x <= x0 + 1; x++) for (let y = 14; y <= 15; y++) for (let z = 6; z <= 8; z++) {
          vset(m, x, y, z, night ? P.glow : P.glass, night ? -1.06 : 1.0);
        }
        vbox(m, x0, 14, 9, 2, 2, 1, L === 3 ? M.giltHi : C.ashlar, 1.04);
        vset(m, x0, 14, 10, L === 3 ? M.giltHi : C.brass, 1.06);
        m.mark.fx.lamps.push([{ x: x0 + 1, y: 15, z: 7.5 }, { x: x0 + 1, y: 16.5, z: 0 }]);
      }
    }
    if (L === 3) {
      for (const x0 of [-11, 10]) {
        for (let z = 4; z <= 8; z++) vset(m, x0, 8, z, M.gilt, 1.04);
        vset(m, x0, 8, 9, night ? P.glow : M.sgViolet, night ? -1.08 : 1.04);
        vset(m, x0, 8, 10, M.giltHi, 1.08);
        m.mark.fx.lamps.push([{ x: x0 + 0.5, y: 8.5, z: 9.5 }, { x: x0 + 0.5, y: 8.5, z: 3 }]);
      }
    }

    if (L >= 0) {
      vbox(m, 4, 5, 3, 4, 2, 2, L >= 2 ? M.gilt : C.iron2, 1.0);
      for (const cx of (L >= 2 ? [4, 5, 6, 7] : [4, 6])) {
        vset(m, cx, 5, 5, C.wax, 1.0);
        vset(m, cx, 5, 6, C.flame, -1.08);
        m.mark.fx.flames.push({ x: cx + 0.5, y: 5.5, z: 6.5 });
      }
      for (let x = -8; x <= -4; x++) {
        vset(m, x, 6, 4, L >= 2 ? M.marble : C.plank, 1.0);
        vset(m, x, 6, 5, L === 3 && x === -6 ? M.giltHi : fam, 1.02);
      }
      for (const x of [-8, -4]) vset(m, x, 6, 3, C.ashlar2, 0.96);

      for (const x0 of [-15, 12]) {
        for (let x = x0; x <= x0 + 3; x++) for (let y = 14; y <= 15; y++) {
          vset(m, x, y, 0, L >= 2 ? M.marble2 : C.ashlar2, 0.98);
          vset(m, x, y, 1, C.leaf, 0.98);
          if ((x + y) & 1) vset(m, x, y, 2, L === 3 ? fam : P.flw[3], 1.04);
        }
      }
    }
  }

  // =========================================================================
  // REGISTER DESIGN
  // =========================================================================
  return {
    id: 'fabric-and-finery',
    title: 'Fabric and Finery',
    idea: 'Each household and landmark keeps its silhouette while spending transforms every surface, material, ornament, and light. Neglect shows in raftered roof holes, rust and canvas patches, damp-cracked walls, boarded glass, and stalled works; prosperity dresses the same frame in glazed tiles, slate, verdigris copper, family-distinct brick and stone dressings, stained glass, gilt cresting, banners, lanterns, and formal parterres.',
    levels: [
      'Gaping roof holes over bare rafters, mud and soot stains, boarded windows with one dim lamp, weeds, and stalled companions.',
      'Planks, tin, and canvas patching roof and glass, blotchy peeling limewash, one crooked shutter, and threadbare yards.',
      'Weathered dull roofs, plain buff plaster, unpainted timber framing and shutters, ground lights only, and austere companions.',
      'Fresh limewash and oak framing, doors and shutters painted in the family colour, clean roofs, lit lofts, and cared-for landmarks.',
      'Upgraded slate and pantile roofs with stone copings, family-painted timbers, dressed quoins, flower troughs, and portal lamps.',
      'Patterned two-tone and copper-banded roofs, Tudor brick and ashlar walls, stone mullions, tinted transoms, silk banners, and formal courts.',
      'Harvest-glazed, lapis, and verdigris-copper roofs with gilt cresting, marble and ashlar dressings, jewel stained glass, and lit parterres.',
    ],
    house(o, PAL) {
      return buildCarbonHouse(o, PAL);
    },
    companion(m, r, PAL, C, fam, i, level) {
      const L = clamp(level | 0, -3, 3);
      const night = PAL === DUSK;
      const M = getMat(night);
      const builders = [compGarden, compSmithy, compObservatory, compSculpture, compTemple];
      (builders[i] || compGarden)(m, r, PAL, C, fam, L, night, M);
      return m;
    },
  };
})();
