
/* Workshop Chatter: each villager "speaks" through small, pitched sounds
   of their own trade, phrased and inflected like speech (no bells, no coin clinks). */
(function (root) {
  'use strict';

  const ID = 'workshop-chatter';
  // loudness trims, one per villager: check-design.cjs --trim sets them; keep this line's form
  const TRIM = { aggie: 0.79, barnaby: 0.917, cosima: 1.125, dottie: 0.623, gideon: 0.97, mortimer: 1.003 };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Six distinct pitch registers and trade kits:
  //   mortimer (175 Hz) < barnaby (240 Hz) < gideon (315 Hz) < aggie (385 Hz) < dottie (465 Hz) < cosima (555 Hz)
  const TRADE = {
    aggie: {
      name: 'Dough pats, whisk & pot-lid',
      desc: 'Plump dough pats on a floured board, a three-stroke whisk swirl in an earthenware bowl on stressed words, and a hollow pot-lid pop at exclamations and questions.',
      f0: 385, rate: 5.6, range: 5.6, habit: 'bounce',
    },
    barnaby: {
      name: 'Joiner’s mallet, rasp & bench-screw',
      desc: 'Crisp hardwood mallet taps, a rhythmic five-tooth wood rasp on longer words, and a squeaky wooden bench-screw that twists up on a question or cinches down at a full stop.',
      f0: 240, rate: 4.3, range: 3.6, habit: 'flat',
    },
    cosima: {
      name: 'Goose quill, parchment & ink-stopper',
      desc: 'Rapid calligraphy nib scratches and ticks across vellum, a crisp parchment page-turn at commas and long words, and a tiny glass ink-stopper pop on exclamations.',
      f0: 555, rate: 6.5, range: 3.4, habit: 'steps',
    },
    dottie: {
      name: 'Wet brush swish, paint dab & palette knife',
      desc: 'Singing wet bristle strokes gliding across stretched canvas, plump liquid paint dabs on short words, and a playful paint-dab splatter on exclamations.',
      f0: 465, rate: 5.0, range: 6.4, habit: 'swoop',
    },
    gideon: {
      name: 'Olive-wood prayer beads, broom & match',
      desc: 'Warm hollow wooden prayer beads clicking in pairs, a gentle chapel straw-broom sweep on stressed words and closes, and a small match-strike flare when glad.',
      f0: 315, rate: 4.4, range: 4.0, habit: 'arch',
    },
    mortimer: {
      name: 'Pocket-watch, abacus & rubber stamp',
      desc: 'A crisp pocket-watch tick-tock on short words, sliding wooden abacus beads on longer words, and a heavy inked rubber stamp thudding onto the ledger at stresses and stops.',
      f0: 175, rate: 4.2, range: 4.4, habit: 'pomp',
    },
  };

  function fit(units, total) {
    const k = clamp(Voices.LONGEST / total, 0.78, 1);
    for (const u of units) { u.t *= k; u.d *= k; u.gap *= k; }
    const kept = units.filter(u => u.t + u.d <= Voices.LONGEST + 0.02);
    return { units: kept, total: Math.min(total * k, Voices.LONGEST), cut: kept.length < units.length };
  }

  function chooseKind(who, w, isBrief, r) {
    const syls = w.syl.length, stressed = w.syl[0] && w.syl[0].stress;
    if (who === 'aggie') {
      if (w.last && (w.end === '?' || w.end === '!')) return 'lid';
      if (stressed || syls >= 2) return r() < 0.55 ? 'whisk' : 'pat2';
      return 'pat';
    }
    if (who === 'barnaby') {
      if (w.last || w.after === ',') return 'screw';
      if (syls >= 2 || w.letters >= 5) return 'rasp';
      return 'mallet';
    }
    if (who === 'cosima') {
      if (w.last && (w.end === '!' || w.end === '?')) return 'ink';
      if (w.after === ',' || syls >= 3) return 'page';
      return syls >= 2 ? 'quill2' : 'quill';
    }
    if (who === 'dottie') {
      if (w.last && w.end === '!') return 'splatter';
      if (syls >= 2 || w.last || stressed) return 'brush';
      return 'dab';
    }
    if (who === 'gideon') {
      if (w.first && w.end === '!') return 'match';
      if (w.last || (stressed && syls >= 2)) return 'sweep';
      return syls >= 2 ? 'beads2' : 'beads';
    }
    // mortimer
    if (w.last || w.first || (stressed && syls >= 2 && r() < 0.45)) return 'stamp';
    if (syls >= 2 || w.letters >= 5) return 'abacus';
    return 'watch';
  }

  function plan(o) {
    const who = o.who || 'aggie', V = TRADE[who] || TRADE.aggie;
    const mood = o.mood | 0, text = String(o.text || '');
    const words = Voices.read(text, o.lang), r = Voices.rng(ID + ' ' + who + ' ' + text + ' ' + mood);
    if (!words.length) return { total: 0.1, lead: 0, cut: false, units: [] };

    const rateScale = mood > 0 ? 1.12 : mood < 0 ? 0.88 : 1;
    const W = 1 / (V.rate * rateScale);
    const range = V.range * (mood > 0 ? 1.2 : mood < 0 ? 0.78 : 1);
    const f0 = V.f0 * Math.pow(2, mood * 1.4 / 12);
    const units = [];
    let t = 0.02, walk = 0, sIdx = 0;

    for (const w of words) {
      if (w.first) { walk = 0; sIdx = 0; }
      const pos = w.n > 1 ? w.k / (w.n - 1) : 1;
      const top = (w.end === '!' ? 3.0 : 1.5) + mood * 0.6;
      const bot = (w.end === '?' ? 0.8 : -1.6) - (mood < 0 ? 1.0 : 0);
      let st = top + (bot - top) * pos;
      const stressed = w.syl[0] && w.syl[0].stress;

      if (V.habit === 'bounce') st += (sIdx % 2 ? -1.5 : 1.7) + (stressed ? 1.4 : 0);
      else if (V.habit === 'flat') st += (r() - 0.5) * 1.3 + (stressed ? 1.0 : 0);
      else if (V.habit === 'steps') { walk = clamp(walk + (sIdx % 3 === 0 ? 1.5 : -1.0), -3.2, 3.2); st += walk; }
      else if (V.habit === 'swoop') st += Math.sin(sIdx * 1.35) * range * 0.42 + (stressed ? 2.0 : -0.8);
      else if (V.habit === 'arch') st += Math.sin(pos * Math.PI) * 2.8 + (stressed ? 1.0 : 0);
      else if (V.habit === 'pomp') st = top - Math.floor(pos * 3.99) * 1.2 + (stressed ? 1.3 : 0);

      let glide = (stressed ? 1.1 : -0.5) * (mood < 0 ? 0.75 : 1);
      if (w.last) {
        if (w.end === '?') {
          st = Math.max(st, 1.6) + range * 0.32;
          glide = range * 0.80 + 3.0;
        } else if (w.end === '!') {
          st = top + range * 0.45;
          glide = 2.6;
        } else {
          st = bot - range * 0.30;
          glide = -range * 0.40 - 1.2;
        }
      } else if (w.after === ',') {
        glide = 1.8;
      }

      const kind = chooseKind(who, w, !!o.brief, r);
      const sylScale = clamp(0.75 + w.syl.length * 0.20, 0.82, 1.45);
      let d = W * 0.72 * sylScale * (w.last ? 1.28 : 1) * (0.95 + 0.10 * r());
      if (o.brief) d = clamp(d, 0.14, 0.24);

      const gap = w.last
        ? (o.brief ? 0.04 : Math.max(0.18, W * 0.95))
        : w.after === ','
          ? Math.max(0.10, W * 0.55)
          : Math.max(0.025, W * 0.22);

      const fStart = f0 * Math.pow(2, clamp(st, -7, 10) / 12);
      const fEnd = f0 * Math.pow(2, clamp(st + glide, -8, 12) / 12);
      const vel = (stressed || w.last ? 1.0 : 0.84) * (w.end === '!' ? 1.14 : 1) * (mood < 0 ? 0.94 : 1);

      units.push({
        t, d, gap, wi: w.wi, kind, fStart, fEnd, vel,
        syls: w.syl.length, final: w.last, end: w.end, idx: units.length,
      });
      t += d + gap;
      sIdx++;
    }

    const lastGap = units.length ? units[units.length - 1].gap : 0;
    const fitted = fit(units, Math.max(0.12, t - lastGap));
    return { total: fitted.total, lead: 0.03, cut: fitted.cut, units: fitted.units };
  }

  // Shared deterministic noise buffer per AudioContext
  const ctxNoise = new WeakMap();
  function getNoise(ac) {
    let b = ctxNoise.get(ac);
    if (b) return b;
    b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = b.getChannelData(0), r = Voices.rng(1760899446);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    ctxNoise.set(ac, b);
    return b;
  }

  // Helper: pure modal strike / resonator partial
  function modeHit(ac, to, t, f1, f2, amp, tau, attack = 0.002) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(clamp(f1, 45, 7200), t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(clamp(f2, 45, 7200), t + Math.max(0.02, tau * 2.2));
    const stopAt = t + attack + tau * 6.0 + 0.012;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + attack);
    g.gain.setTargetAtTime(0, t + attack, tau);
    g.gain.setValueAtTime(0, stopAt - 0.002);
    o.connect(g); g.connect(to);
    o.start(t); o.stop(stopAt);
  }

  // Helper: filtered noise burst / swish with frequency glide
  function noiseStroke(ac, to, t, d, f1, f2, q, amp, idx = 0, attack = 0.004) {
    const src = ac.createBufferSource();
    src.buffer = getNoise(ac); src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(clamp(f1, 140, 6200), t);
    if (f2 !== f1) bp.frequency.exponentialRampToValueAtTime(clamp(f2, 140, 6200), t + d);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + Math.min(attack, d * 0.35));
    g.gain.linearRampToValueAtTime(amp * 0.55, t + d * 0.7);
    g.gain.linearRampToValueAtTime(0, t + d);
    src.connect(bp); bp.connect(g); g.connect(to);
    src.start(t, ((idx + 1) * 0.19) % 0.85);
    src.stop(t + d + 0.01);
  }

  // Six trade sound synthesizers, each using harmonic modal series [1, 2, 3, 4] for musical pitch clarity
  // paired with characteristic craft micro-rhythms and friction textures.
  const WORK = {
    // 1. Aggie (~420 Hz): Plump dough pats, rotary ceramic-bowl whisk, earthenware pot-lid pop
    aggie(ac, to, t, u) {
      const v = u.vel, f1 = u.fStart, f2 = u.fEnd;
      if (u.kind === 'whisk') {
        // 3 rapid rotary whisk strokes around an earthenware bowl
        for (let k = 0; k < 3; k++) {
          const at = t + k * 0.026;
          const fk = (f1 + (f2 - f1) * (k / 2)) * (1 + k * 0.05);
          modeHit(ac, to, at, fk * 1.04, fk, 0.44 * v, 0.026, 0.002);
          modeHit(ac, to, at, fk * 2.0, fk * 1.98, 0.30 * v, 0.018, 0.0015);
          modeHit(ac, to, at, fk * 3.0, fk * 2.96, 0.14 * v, 0.012, 0.001);
          noiseStroke(ac, to, at, 0.024, fk * 2.2, fk * 2.8, 4.8, 0.18 * v, u.idx + k, 0.003);
        }
      } else if (u.kind === 'lid') {
        // Hollow earthenware pot-lid clop-pop (upward scoop)
        modeHit(ac, to, t, f1 * 0.86, f2 * 1.12, 0.56 * v, 0.042, 0.002);
        modeHit(ac, to, t, f1 * 1.72, f2 * 2.24, 0.34 * v, 0.028, 0.002);
        modeHit(ac, to, t, f1 * 2.58, f2 * 3.36, 0.15 * v, 0.016, 0.0015);
        noiseStroke(ac, to, t, 0.022, f1 * 1.8, f2 * 2.2, 3.8, 0.15 * v, u.idx, 0.002);
        if (u.end === '!') {
          modeHit(ac, to, t + 0.055, f2 * 1.15, f2 * 1.28, 0.46 * v, 0.036, 0.002);
          modeHit(ac, to, t + 0.055, f2 * 2.30, f2 * 2.56, 0.25 * v, 0.022, 0.002);
        }
      } else {
        // Plump dough pat (single or double pat on floured board)
        const nPats = u.kind === 'pat2' ? 2 : 1;
        for (let k = 0; k < nPats; k++) {
          const at = t + k * 0.044;
          const fk = k === 0 ? f1 : f2;
          modeHit(ac, to, at, fk * 1.22, fk * 0.94, 0.54 * v, 0.034, 0.003);
          modeHit(ac, to, at, fk * 2.44, fk * 1.88, 0.28 * v, 0.022, 0.002);
          modeHit(ac, to, at, fk * 3.66, fk * 2.82, 0.12 * v, 0.014, 0.002);
          noiseStroke(ac, to, at, 0.026, fk * 1.8, fk * 1.3, 2.5, 0.16 * v, u.idx + k, 0.003);
        }
      }
    },

    // 2. Barnaby (~240 Hz): Hardwood mallet tap, 5-tooth wood rasp stroke, squeaky wooden bench-screw
    barnaby(ac, to, t, u) {
      const v = u.vel, f1 = u.fStart, f2 = u.fEnd;
      if (u.kind === 'rasp') {
        // 5-tooth wood rasp / small saw stroke gliding across a pine board
        const teeth = 5, step = Math.min(0.019, (u.d * 0.78) / teeth);
        for (let k = 0; k < teeth; k++) {
          const at = t + k * step;
          const fk = f1 + (f2 - f1) * (k / (teeth - 1));
          modeHit(ac, to, at, fk, fk * 0.98, 0.26 * v, 0.016, 0.0015);
          modeHit(ac, to, at, fk * 2.0, fk * 1.96, 0.44 * v, 0.015, 0.001);
          modeHit(ac, to, at, fk * 3.0, fk * 2.94, 0.34 * v, 0.012, 0.001);
          modeHit(ac, to, at, fk * 4.0, fk * 3.92, 0.22 * v, 0.010, 0.001);
          noiseStroke(ac, to, at, step * 0.9, fk * 3.5, fk * 4.0, 4.2, 0.22 * v, u.idx + k, 0.002);
        }
      } else if (u.kind === 'screw') {
        // Squeaky wooden bench-screw twist (two warm wooden-thread friction chirps following f1 -> f2)
        const d1 = Math.min(0.052, u.d * 0.45);
        for (let k = 0; k < 2; k++) {
          const at = t + k * (d1 + 0.012);
          const fa = k === 0 ? f1 * 1.05 : (f1 + f2) * 0.55;
          const fb = k === 0 ? (f1 + f2) * 0.58 : f2 * 1.12;
          modeHit(ac, to, at, fa, fb, 0.30 * v, 0.028, 0.004);
          modeHit(ac, to, at, fa * 2.0, fb * 2.0, 0.46 * v, 0.024, 0.003);
          modeHit(ac, to, at, fa * 3.0, fb * 3.0, 0.34 * v, 0.019, 0.003);
          modeHit(ac, to, at, fa * 4.0, fb * 4.0, 0.20 * v, 0.015, 0.003);
        }
      } else {
        // Crisp joiner's wooden mallet tap on workbench
        modeHit(ac, to, t, f1 * 1.04, f2, 0.34 * v, 0.028, 0.0015);
        modeHit(ac, to, t, f1 * 2.08, f2 * 2.0, 0.50 * v, 0.022, 0.001);
        modeHit(ac, to, t, f1 * 3.12, f2 * 3.0, 0.36 * v, 0.016, 0.001);
        modeHit(ac, to, t, f1 * 4.16, f2 * 4.0, 0.22 * v, 0.012, 0.001);
        noiseStroke(ac, to, t, 0.014, 1350, 1050, 2.2, 0.20 * v, u.idx, 0.001);
      }
    },

    // 3. Cosima (~640 Hz): Goose-quill nib scratch & tick, parchment page turn, glass ink-stopper pop
    cosima(ac, to, t, u) {
      const v = u.vel, f1 = u.fStart, f2 = u.fEnd;
      if (u.kind === 'page') {
        // Crisp parchment page turn: sweeping paper arch + spine creak
        const d = clamp(u.d * 0.85, 0.055, 0.11);
        noiseStroke(ac, to, t, d, f1 * 1.3, f2 * 2.1, 4.5, 0.36 * v, u.idx, 0.008);
        modeHit(ac, to, t + 0.005, f1, f2 * 1.08, 0.42 * v, 0.030, 0.004);
        modeHit(ac, to, t + 0.005, f1 * 2.0, f2 * 2.16, 0.24 * v, 0.022, 0.004);
        modeHit(ac, to, t + d * 0.48, f2 * 1.12, f2, 0.32 * v, 0.022, 0.003);
      } else if (u.kind === 'ink') {
        // Glass ink-bottle cork stopper pop (upward hollow bloop)
        modeHit(ac, to, t, f1 * 0.82, f2 * 1.18, 0.54 * v, 0.032, 0.002);
        modeHit(ac, to, t + 0.012, f2 * 1.18, f2 * 1.35, 0.36 * v, 0.022, 0.002);
        modeHit(ac, to, t + 0.012, f2 * 2.36, f2 * 2.70, 0.18 * v, 0.015, 0.002);
        noiseStroke(ac, to, t, 0.014, f2 * 2.0, f2 * 2.5, 5.2, 0.14 * v, u.idx, 0.002);
      } else {
        // Quill nib scratching across vellum (2 or 3 crisp calligraphy strokes)
        const n = u.kind === 'quill2' ? 3 : 2;
        const step = Math.min(0.026, (u.d * 0.78) / n);
        for (let k = 0; k < n; k++) {
          const at = t + k * step;
          const fk = f1 + (f2 - f1) * (k / Math.max(1, n - 1));
          modeHit(ac, to, at, fk, fk * 1.05, 0.42 * v, 0.018, 0.0015);
          modeHit(ac, to, at, fk * 2.0, fk * 2.10, 0.26 * v, 0.012, 0.001);
          noiseStroke(ac, to, at, step * 0.92, fk * 2.4, fk * 3.0, 6.8, 0.24 * v, u.idx + k, 0.002);
        }
      }
    },

    // 4. Dottie (~530 Hz): Singing wet bristle brush swish on canvas, plump paint dab, 3-dab splatter flourish
    dottie(ac, to, t, u) {
      const v = u.vel, f1 = u.fStart, f2 = u.fEnd;
      if (u.kind === 'brush') {
        // Wet bristle brush gliding continuously across stretched canvas (harmonic partials + bristle swish)
        const d = clamp(u.d * 0.92, 0.075, 0.22);
        for (const [ratio, amp] of [[1, 0.46], [2, 0.26], [3, 0.14], [4, 0.07]]) {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(clamp(f1 * ratio, 80, 6200), t);
          o.frequency.exponentialRampToValueAtTime(clamp(f2 * ratio, 80, 6200), t + d);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(amp * v, t + d * 0.22);
          g.gain.linearRampToValueAtTime(amp * 0.75 * v, t + d * 0.75);
          g.gain.linearRampToValueAtTime(0, t + d + 0.015);
          o.connect(g); g.connect(to);
          o.start(t); o.stop(t + d + 0.02);
        }
        noiseStroke(ac, to, t, d, f1 * 2.0, f2 * 2.2, 5.8, 0.26 * v, u.idx, 0.010);
      } else if (u.kind === 'splatter') {
        // Playful 3-dab paint splatter arpeggio on "!"
        for (let k = 0; k < 3; k++) {
          const at = t + k * 0.032;
          const fk = f1 * Math.pow(1.15, k);
          modeHit(ac, to, at, fk * 0.88, fk * 1.15, 0.48 * v, 0.028, 0.002);
          modeHit(ac, to, at, fk * 1.76, fk * 2.30, 0.26 * v, 0.018, 0.0015);
          noiseStroke(ac, to, at, 0.024, fk * 2.0, fk * 2.6, 4.8, 0.18 * v, u.idx + k, 0.002);
        }
      } else {
        // Plump wet paint dab on palette
        modeHit(ac, to, t, f1 * 0.86, f2 * 1.12, 0.52 * v, 0.032, 0.003);
        modeHit(ac, to, t + 0.008, f2 * 2.0, f2 * 2.15, 0.30 * v, 0.022, 0.002);
        noiseStroke(ac, to, t, 0.025, f1 * 1.8, f2 * 2.2, 4.5, 0.16 * v, u.idx, 0.003);
      }
    },

    // 5. Gideon (~320 Hz): Olive-wood prayer beads (double click), chapel straw-broom sweep, match strike
    gideon(ac, to, t, u) {
      const v = u.vel, f1 = u.fStart, f2 = u.fEnd;
      if (u.kind === 'sweep') {
        // Gentle straw-broom sweep across flagstones: warm resonant wood + breathy straw chord
        const d = clamp(u.d * 0.90, 0.085, 0.19);
        modeHit(ac, to, t, f1, f2, 0.34 * v, d * 0.44, 0.010);
        modeHit(ac, to, t + 0.008, f1 * 2.0, f2 * 2.0, 0.44 * v, d * 0.40, 0.010);
        modeHit(ac, to, t + 0.012, f1 * 3.0, f2 * 3.0, 0.28 * v, d * 0.35, 0.010);
        noiseStroke(ac, to, t, d, f1 * 2.0, f2 * 2.4, 5.0, 0.32 * v, u.idx, 0.014);
        noiseStroke(ac, to, t + 0.01, d * 0.9, f1 * 3.0, f2 * 3.4, 5.8, 0.20 * v, u.idx + 3, 0.014);
      } else if (u.kind === 'match') {
        // Wooden match strike & warm flare
        noiseStroke(ac, to, t, 0.022, f1 * 3.2, f1 * 4.2, 4.5, 0.28 * v, u.idx, 0.002);
        modeHit(ac, to, t + 0.018, f1 * 0.95, f2 * 1.15, 0.36 * v, 0.045, 0.005);
        modeHit(ac, to, t + 0.018, f1 * 1.90, f2 * 2.30, 0.44 * v, 0.035, 0.005);
        noiseStroke(ac, to, t + 0.018, 0.070, f1 * 1.8, f2 * 2.3, 4.0, 0.24 * v, u.idx + 1, 0.008);
      } else {
        // Olive-wood prayer beads clicking together on a cord
        const n = u.kind === 'beads2' ? 2 : 1;
        modeHit(ac, to, t, f1 * 0.94, f1 * 0.92, 0.22 * v, 0.016, 0.0015);
        modeHit(ac, to, t, f1 * 1.88, f1 * 1.84, 0.26 * v, 0.012, 0.001);
        for (let k = 0; k < n; k++) {
          const at = t + 0.020 + k * 0.040;
          const fk = k === 0 ? f1 : f2;
          modeHit(ac, to, at, fk, fk * 0.98, 0.36 * v, 0.030, 0.0015);
          modeHit(ac, to, at, fk * 2.0, fk * 1.96, 0.46 * v, 0.024, 0.001);
          modeHit(ac, to, at, fk * 3.0, fk * 2.94, 0.28 * v, 0.016, 0.001);
        }
      }
    },

    // 6. Mortimer (~175 Hz): Pocket-watch tick-tock, wooden abacus bead slide, heavy inked rubber stamp
    mortimer(ac, to, t, u) {
      const v = u.vel, f1 = u.fStart, f2 = u.fEnd;
      if (u.kind === 'stamp') {
        // Two-part inked rubber stamp: spring handle click ("ka-") then heavy ledger thump ("-THUMP")
        modeHit(ac, to, t, f1 * 2.0, f1 * 1.95, 0.28 * v, 0.014, 0.001);
        modeHit(ac, to, t, f1 * 4.0, f1 * 3.90, 0.32 * v, 0.012, 0.001);
        noiseStroke(ac, to, t, 0.012, f1 * 4.2, f1 * 3.6, 4.5, 0.18 * v, u.idx, 0.001);
        const at = t + 0.024;
        modeHit(ac, to, at, f1 * 1.04, f2 * 0.90, 0.24 * v, 0.045, 0.003);
        modeHit(ac, to, at + 0.001, f1 * 2.08, f2 * 1.80, 0.34 * v, 0.036, 0.003);
        modeHit(ac, to, at + 0.002, f1 * 3.12, f2 * 2.70, 0.42 * v, 0.032, 0.0025);
        modeHit(ac, to, at + 0.003, f1 * 4.16, f2 * 3.60, 0.32 * v, 0.026, 0.002);
        modeHit(ac, to, at + 0.004, f1 * 5.20, f2 * 4.50, 0.20 * v, 0.020, 0.002);
        noiseStroke(ac, to, at, 0.030, 960, 720, 2.4, 0.22 * v, u.idx + 1, 0.003);
      } else if (u.kind === 'abacus') {
        // 3 wooden abacus beads sliding along a rod and clicking home
        for (let k = 0; k < 3; k++) {
          const at = t + k * 0.025;
          const fk = f1 + (f2 - f1) * (k / 2);
          modeHit(ac, to, at, fk, fk * 1.02, 0.20 * v, 0.022, 0.002);
          modeHit(ac, to, at + 0.001, fk * 2.0, fk * 2.04, 0.32 * v, 0.019, 0.002);
          modeHit(ac, to, at + 0.002, fk * 3.0, fk * 3.06, 0.38 * v, 0.018, 0.0015);
          modeHit(ac, to, at + 0.003, fk * 4.0, fk * 4.08, 0.30 * v, 0.015, 0.0015);
          modeHit(ac, to, at + 0.004, fk * 5.0, fk * 5.10, 0.18 * v, 0.012, 0.0015);
          noiseStroke(ac, to, at, 0.016, fk * 3.8, fk * 4.2, 5.0, 0.16 * v, u.idx + k, 0.002);
        }
      } else {
        // Pocket-watch escapement double-tick ("tick-tock", warm brass case)
        for (let k = 0; k < 2; k++) {
          const at = t + k * 0.036;
          const fk = k === 0 ? f1 * 1.06 : f2 * 0.96;
          modeHit(ac, to, at, fk, fk * 0.99, 0.20 * v, 0.020, 0.0015);
          modeHit(ac, to, at + 0.001, fk * 2.0, fk * 1.98, 0.32 * v, 0.018, 0.0015);
          modeHit(ac, to, at + 0.002, fk * 3.0, fk * 2.97, 0.38 * v, 0.016, 0.0015);
          modeHit(ac, to, at + 0.003, fk * 4.0, fk * 3.96, 0.30 * v, 0.014, 0.0015);
          modeHit(ac, to, at + 0.004, fk * 5.0, fk * 4.95, 0.18 * v, 0.012, 0.0015);
          noiseStroke(ac, to, at, 0.012, fk * 4.2, fk * 4.0, 6.0, 0.16 * v, u.idx + k, 0.0015);
        }
      }
    },
  };

  function speak(ac, to, o) {
    const who = o.who || 'aggie';
    const P = plan(o), U = P.units;
    if (!U.length) return { duration: 0, plan: P, stop() {} };

    const t0 = (o.when != null ? o.when : ac.currentTime + 0.03) + P.lead;
    const tail = 0.26;
    const end = t0 + P.total + tail;
    const duration = P.lead + P.total + tail;

    const stopGain = ac.createGain();
    stopGain.gain.value = 1;
    const out = ac.createGain();
    out.gain.value = 0.55 * (TRIM[who] || 1);
    stopGain.connect(to);
    out.connect(stopGain);

    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90; hp.Q.value = 0.6;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6200; lp.Q.value = 0.6;
    const bus = ac.createGain(); bus.gain.value = 1;
    bus.connect(hp); hp.connect(lp); lp.connect(out);

    const fn = WORK[who] || WORK.aggie;
    for (const u of U) fn(ac, bus, t0 + u.t, u);

    if (P.cut) {
      out.gain.setValueAtTime(out.gain.value, t0 + P.total - 0.22);
      out.gain.linearRampToValueAtTime(0, t0 + P.total + 0.05);
    } else {
      out.gain.setValueAtTime(out.gain.value, end - 0.04);
      out.gain.linearRampToValueAtTime(0, end - 0.005);
    }

    let off = false;
    const timer = ac.constructor.name.startsWith('Offline') ? 0 : setTimeout(() => {
      if (!off) { off = true; stopGain.disconnect(); }
    }, (duration + 0.3) * 1000);

    return {
      duration, plan: P,
      stop(fade = 0.07) {
        if (off) return;
        off = true; clearTimeout(timer);
        const now = ac.currentTime, g = stopGain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(0, now + fade);
        if (!ac.constructor.name.startsWith('Offline')) {
          setTimeout(() => stopGain.disconnect(), (fade + 0.05) * 1000);
        }
      },
    };
  }

  const CAST = Object.fromEntries(Object.entries(TRADE).map(([k, v]) => [k, [v.name, v.desc]]));

  (root.VoiceDesigns = root.VoiceDesigns || {})[ID] = {
    id: ID,
    title: 'Workshop Chatter',
    tagline: 'Small sounds of each villager’s trade, tuned and phrased like speech.',
    cast: CAST,
    plan,
    speak,
  };
})(typeof window !== 'undefined' ? window : globalThis);
