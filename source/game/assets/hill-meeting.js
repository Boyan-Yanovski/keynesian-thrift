
const HILL_MEET = (() => {
  let phase = null, mode = null, t = 0, rnd = mulberry32(2311), people = [], groups = [], nextMove = 0, nextSit = 0, show = null;
  const R = (a, b) => a + rnd() * (b - a);
  const pick = a => a[Math.floor(rnd() * a.length)];
  // walking up at 80 units a second, as to a chat, faster on a long way (to arrive within about 6.5 s, at most 115);
  // the longest ways set off first, a quarter to nearly half a second apart; once everyone has arrived (or after 10 s),
  // they stay convened on the hill until the player taps "View results" (tapping during the walk skips straight to it)
  const GATHER = { stride: MEET.stride, fast: 115, within: 6500, stagger: [250, 450], most: 10000 };
  const lenOf = (a, pts) => { let l = 0, q = a; for (const r of pts) { l += Math.hypot(r.x - q.x, r.y - q.y); q = r; } return l; };
  const founded = () => stateOn();
  // a point on the hilltop -> its exact cube on the hall's grid (handles h = 14..15)
  const cubeOf = p => p && p._c ? p._c : RV.cubeAt(p);
  const inBox = (i, j, r) => i > r.i0 && i < r.i1 && j > r.j0 && j < r.j1;
  const inHall = (i, j, m = 2.5) => founded() && i > -m && i < RV.HW + m && j > -m && j < RV.HD + m;

  let BENCHES = [], SEATS = [], NAV_PTS = [];
  function buildBenches() {
    const bs = [], seats = [], nav = [], ds = RV.DS || 0.85, scale = ds / RV.S, top = founded() ? RV.H - 1 : RV.H;
    const raw = RV.benches();
    for (let idx = 0; idx < raw.length; idx++) {
      const b = raw[idx];
      if (!RV.benchKept(b, founded())) continue;
      const [al, i0, j0] = b, h = RV.hAt(i0, j0), p0 = RV.SC(i0, j0, h);
      const len = 15 * scale, dep = 4 * scale;
      // standing keep-out: keeps visual body & depth cleanly clear of the bench
      const standBox = al === 'i'
        ? { i0: i0 - 3.0, j0: j0 - 3.0, i1: i0 + len + 3.0, j1: j0 + dep + 3.6 }
        : { i0: i0 - 3.0, j0: j0 - 3.0, i1: i0 + dep + 3.6, j1: j0 + len + 3.0 };
      // walking obstacle box: keeps paths clear of the bench while keeping path top (27.8, 39.2) & front approach open
      const walkBox = al === 'i'
        ? { i0: i0 - 1.9, j0: j0 - 1.9, i1: i0 + len + 1.9, j1: j0 + dep + 1.45 }
        : { i0: i0 - 1.9, j0: j0 - 1.9, i1: i0 + dep + 1.45, j1: j0 + len + 1.9 };
      const benchObj = { idx, al, i0, j0, h, p0, standBox, walkBox, seats: [], nextTalk: 0, off: 0.19 + idx * 0.23 };
      for (const [siIdx, a] of [[0, 3.6], [1, 11.2]]) {
        const ac = a * scale, bc = 1.55 * scale;
        const si = al === 'i' ? i0 + ac : i0 + bc, sj = al === 'i' ? j0 + bc : j0 + ac;
        // The feet stay here for the whole movement. The hips travel back the length of a bent leg.
        const footDepth = bc + MP.benchReach * MP.s / RV.S;
        const fi = al === 'i' ? i0 + ac : i0 + footDepth, fj = al === 'i' ? j0 + footDepth : j0 + ac;
        const pos = Object.assign(RV.SC(si, sj, h), { _c: { i: si, j: sj } });
        const front = Object.assign(RV.SC(fi, fj, h), { _c: { i: fi, j: fj } });
        const sliceMid = siIdx === 0 ? 7.5 : 12.5;
        const sortY = p0.y + (sliceMid + 2.6) * EXV.y * ds + 0.35 + siIdx * 0.05;
        const seat = {
          id: `${idx}:${siIdx}`, bench: benchObj, benchIdx: idx, siIdx, al, a,
          ci: si, cj: sj, fi, fj, pos, front,
          face: al === 'i' ? -1 : 1,
          sortY,
          who: null,
        };
        benchObj.seats.push(seat);
        seats.push(seat);
      }
      bs.push(benchObj);
    }
    const pad = 0.55;
    const pushNav = (i, j) => {
      if (RV.hAt(i, j) < top - 1) return;
      if (inHall(i, j, 1.5)) return;
      if (bs.some(b => inBox(i, j, b.walkBox))) return;
      nav.push({ i, j });
    };
    for (const b of bs) {
      const w = b.walkBox;
      pushNav(w.i0 - pad, w.j0 - pad);
      pushNav(w.i1 + pad, w.j0 - pad);
      pushNav(w.i0 - pad, w.j1 + pad);
      pushNav(w.i1 + pad, w.j1 + pad);
      for (const s of b.seats) pushNav(s.fi, s.fj);
    }
    if (founded()) {
      // A walker headed for the side bench has to round the front corner of the
      // hall before turning along its wall. No bench corner marks this turn.
      pushNav(RV.HW + 2, RV.HD + 2);
      pushNav(27.0, 38.2);
      pushNav(14.0, 39.2);
      pushNav(43.5, 39.2);
      pushNav(55.5, 38.5);
    } else {
      pushNav(27.0, 36.8);
      pushNav(RV.CEN.i, RV.CEN.j + 8);
    }
    BENCHES = bs; SEATS = seats; NAV_PTS = nav;
  }
  function segHitsBox(a, b, r) {
    let t0 = 0, t1 = 1;
    const di = b.i - a.i, dj = b.j - a.j;
    for (const [p, q] of [[-di, a.i - r.i0], [di, r.i1 - a.i], [-dj, a.j - r.j0], [dj, r.j1 - a.j]]) {
      if (Math.abs(p) < 1e-9) { if (q < 0) return false; }
      else {
        const u = q / p;
        if (p < 0) { if (u > t1) return false; if (u > t0) t0 = u; }
        else { if (u < t0) return false; if (u < t1) t1 = u; }
      }
    }
    return t0 < t1 - 1e-5;
  }
  function segClear(a, b) {
    for (const bn of BENCHES) if (segHitsBox(a, b, bn.walkBox)) return false;
    if (founded() && segHitsBox(a, b, { i0: -1.5, j0: -1.5, i1: RV.HW + 1.5, j1: RV.HD + 1.5 })) return false;
    const top = founded() ? RV.H - 1 : RV.H;
    const steps = Math.max(2, Math.ceil(Math.hypot(b.i - a.i, b.j - a.j) / 4));
    for (let s = 1; s < steps; s++) {
      const u = s / steps;
      if (RV.hAt(a.i + (b.i - a.i) * u, a.j + (b.j - a.j) * u) < top - 1) return false;
    }
    return true;
  }
  // shortest polyline on the hilltop from fromPt to toPt that never crosses any bench (or hall footprint)
  function routeHill(fromPt, toPt) {
    let a = cubeOf(fromPt);
    const b = cubeOf(toPt);
    if (Math.hypot(a.i - b.i, a.j - b.j) < 0.5) return [toPt];
    const prefix = [];
    // if starting inside a walkBox (e.g. interrupted mid-step), step to nearest clear nav point first
    if (BENCHES.some(bn => inBox(a.i, a.j, bn.walkBox)) && NAV_PTS.length) {
      let best = NAV_PTS[0], bd = 1e9;
      for (const q of NAV_PTS) { const d = Math.hypot(q.i - a.i, q.j - a.j); if (d < bd) { bd = d; best = q; } }
      a = best;
      prefix.push(RV.top(a.i, a.j));
    }
    if (segClear(a, b)) return [...prefix, toPt];
    const nodes = [a, b, ...NAV_PTS], n = nodes.length;
    const dist = new Float64Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), vis = new Uint8Array(n);
    dist[0] = 0;
    for (let iter = 0; iter < n; iter++) {
      let u = -1, best = 1e9;
      for (let i = 0; i < n; i++) if (!vis[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0 || u === 1) break;
      vis[u] = 1;
      for (let v = 0; v < n; v++) {
        if (vis[v]) continue;
        const d = Math.hypot(nodes[u].i - nodes[v].i, nodes[u].j - nodes[v].j);
        if (dist[u] + d >= dist[v]) continue;
        if (!segClear(nodes[u], nodes[v])) continue;
        dist[v] = dist[u] + d;
        prev[v] = u;
      }
    }
    if (prev[1] < 0) return [...prefix, toPt];
    const chain = [];
    for (let cur = 1; cur !== 0 && cur >= 0; cur = prev[cur]) chain.push(cur);
    chain.reverse();
    return [...prefix, ...chain.map((idx, k) => k === chain.length - 1 ? toPt : RV.top(nodes[idx].i, nodes[idx].j))];
  }
  function fits(p, me, loose) {
    const c = cubeOf(p), top = founded() ? RV.H - 1 : RV.H, edge = founded() ? 2 : 3;
    if (RV.hAt(c.i, c.j) < top) return false;
    for (const [di, dj] of [[edge, 0], [-edge, 0], [0, edge], [0, -edge]]) if (RV.hAt(c.i + di, c.j + dj) < top) return false;   // off the edge
    if ((c.i - RV.CEN.i) + (c.j - RV.CEN.j) < -4) return false;    // keep to the front half, towards the river
    if (inHall(c.i, c.j, 2.5)) return false;   // where the hall stands
    if (BENCHES.some(bn => inBox(c.i, c.j, bn.standBox))) return false;   // never stand in or right against a bench
    if (loose) return people.every(o => o === me || !o.to || Math.hypot(o.to.x - p.x, (o.to.y - p.y) * 2) > 6);
    // nobody stands right in front of another: apart sideways, or well apart up and down
    return people.every(o => o === me || !o.to || ((Math.abs(o.to.x - p.x) >= 9 || Math.abs(o.to.y - p.y) >= 10) && Math.hypot(o.to.x - p.x, (o.to.y - p.y) * 2) > 11));
  }
  // a free place round a group's middle
  function placeIn(g, me, tries = 24, loose = false) {
    const r0 = founded() ? [4, 9] : [6, 12];
    for (let k = 0; k < tries; k++) {
      const a = R(0, Math.PI * 2), r = R(...r0);
      const p = { x: g.c.x + Math.cos(a) * r, y: g.c.y + Math.sin(a) * r / 2 };
      if (fits(p, me, loose)) return p;
    }
    return null;
  }
  // guaranteed bench-free fallback anywhere on the valid hilltop (shuffled so folk spread naturally)
  function fallbackSpot(me) {
    const iMin = founded() ? 10 : 6, iMax = founded() ? 54 : 52;
    const jMin = founded() ? 39 : 14, jMax = founded() ? 47 : 38;
    const pts = [];
    for (let j = jMin; j <= jMax; j += 2) for (let i = iMin; i <= iMax; i += 2) pts.push([i, j]);
    pts.sort(() => rnd() - 0.5);
    for (const loose of [false, true]) {
      for (const [i, j] of pts) {
        const p = RV.top(i, j);
        if (fits(p, me, loose)) return p;
      }
    }
    return RV.top(founded() ? 22 : 28, founded() ? 41 : 25);
  }
  function face(p, at) {
    if (p.seat) { p.v.face = p.seat.face; p.v.back = false; return; }
    const v = p.v, dx = at.x - v.x, dy = at.y - v.y;
    if (Math.abs(dx) > 0.8) v.face = dx > 0 ? 1 : -1;
    v.back = dy < -1.5;
  }
  const riverSide = v => { const c = RV.top(RV.CEN.i, RV.CEN.j); return { x: v.x + (v.x - c.x) * 0.8, y: v.y + 25 }; };   // the water lies all round below
  function setTalk(g) {
    const m = g.members.filter(p => p.state === 'there' && !p.seat && !p.v.mv);
    for (const p of g.members) if (!p.answering && !p.seat) p.v.talk = 0;
    g.talkers = null;
    if (m.length < 2) return;
    const a = pick(m), b = pick(m.filter(x => x !== a));
    a.v.talk = g.off + 1; b.v.talk = g.off + 2;
    g.talkers = [a, b];
    g.nextTalk = t + R(3200, 6200);
  }
  function updateBenchTalk(bn) {
    if (!bn) return;
    const sitters = bn.seats.map(s => s.who).filter(p => p && p.state === 'there' && p.seat && p.seat.bench === bn && p.v.benchSit.progress === 1 && !p.afterRise);
    for (const s of bn.seats) if (s.who && s.who.seat === s) s.who.v.talk = 0;
    if (sitters.length >= 2) {
      sitters[0].v.talk = bn.off + 1;
      sitters[1].v.talk = bn.off + 2;
      bn.nextTalk = t + R(3400, 6600);
    }
  }
  function sitOn(p, seat, instant = REDUCED) {
    p.seat = seat;
    p.toSeat = null;
    p.to = seat.front;
    seat.who = p;
    p.v.x = seat.front.x; p.v.y = seat.front.y;
    p.v.benchSit = { hip: seat.pos, sortY: seat.sortY, progress: instant ? 1 : 0 };
    p.v.face = seat.face; p.v.back = false;
    p.v.talk = 0;
    p.standAt = t + R(9000, 17000);
    updateBenchTalk(seat.bench);
  }
  function leaveSeat(p) {
    const seat = p.seat || p.toSeat;
    if (seat && seat.who === p) seat.who = null;
    p.seat = null;
    p.toSeat = null;
    p.v.benchSit = null;
    p.v.talk = 0;
    if (seat) updateBenchTalk(seat.bench);
  }
  // Keep the seat reserved until the hips are above the planted feet again.
  function standUp(p, then) {
    p.v.talk = 0;
    p.afterRise = then;
    if (REDUCED || p.v.benchSit.progress === 0) finishRise(p);
  }
  function finishRise(p) {
    const then = p.afterRise;
    p.afterRise = null;
    leaveSeat(p);
    then();
  }
  function tickSeat(p, dt) {
    const pose = p.v.benchSit;
    if (p.afterRise) {
      pose.progress = Math.max(0, pose.progress - dt / 800);
      if (pose.progress === 0) finishRise(p);
    } else if (pose.progress < 1) {
      pose.progress = Math.min(1, pose.progress + dt / 850);
      if (pose.progress === 1) updateBenchTalk(p.seat.bench);
    }
  }
  function pickFreeSeat(preferShared = false) {
    const freeSeats = SEATS.filter(s => !s.who);
    if (!freeSeats.length) return null;
    if (preferShared) {
      const shared = freeSeats.filter(s => s.bench.seats.some(o => o !== s && o.who));
      if (shared.length && rnd() < 0.45) return pick(shared);
    }
    return pick(freeSeats);
  }
  function spiritCalls() {           // the spirit, while he shows himself: everyone turns to look at him
    const f = RIVER_SPIRIT.focus();
    return f && f.all ? f : null;
  }
  function lookAtGroup(p) {
    if (p.seat) { p.v.face = p.seat.face; p.v.back = false; return; }
    const g = p.g;
    if (!g) return;
    const f = spiritCalls();
    if (f) { face(p, f); return; }
    const sp = g.talkers && g.talkers.includes(p) ? g.talkers.find(x => x !== p) : g.talkers && g.talkers[0];
    face(p, sp && sp !== p ? sp.v : g.c);
  }
  // ------------------------------------------------------------------ the ways up and down
  const upFrom = v => v.who < N ? (atCounter(v) ? outOf(v.who) : []) : v.who === N ? bankToGreen(v) : v.who === RIVAL_ROLE ? bank2ToGreen(v) : [];
  const roadUp = () => [GATES[3], ...LAY.hallRoad.slice().reverse()];
  function wayHome(p) {              // from the hilltop (or from partway up) back to where they were, or to their place
    const v = p.v, h = p.held, at = GATES[3];
    let down;
    if (p.state === 'there' || (v.y < 145 && RV.cubeAt(v).z >= RV.H - 1)) {
      down = [...routeHill(v, LAY.hallStep), ...LAY.hallRoad.slice(1), GATES[3]];
    } else {
      down = [...LAY.hallRoad.filter(q => q.y > v.y + 2), GATES[3]];
    }
    if (h.rest && h.rest.length) return [...down, ...h.rest];
    if (v.who < N) return h.counter ? [...down, ...stallIn(v.who)] : down;
    if (v.who === N) return [...down, ...bankToStep(at, homeSpot(N))];
    if (v.who === RIVAL_ROLE) return [...down, ...bank2ToStep(at, homeSpot(RIVAL_ROLE))];
    return down;
  }
  // ------------------------------------------------------------------ the meeting
  function who() {
    return folk.filter(v => !v.hidden && !v.gone && !v.leaving && !v.sit && v.who >= 0 && (v.who < N || v.who === N || v.who === RIVAL_ROLE)
      && (v.who < N ? !famGone(v.who) : v.who === N ? !bankerGone() : rivalOpen()));
  }

  function camBox(base) {
    if (phase !== 'gather' || !people.length) return base;
    let x0 = base.x0, y0 = base.y0, x1 = base.x1, y1 = base.y1, moving = false;
    for (const p of people) {
      if (p.state === 'there') continue;
      moving = true;
      const v = p.v;
      x0 = Math.min(x0, v.x - 56);
      y0 = Math.min(y0, v.y - 52);
      x1 = Math.max(x1, v.x + 56);
      y1 = Math.max(y1, v.y + 72);
    }
    if (!moving) return base;
    return {
      x0: Math.max(CONT.x0, x0), y0: Math.max(CONT.y0, y0),
      x1: Math.min(CONT.x1, x1), y1: Math.min(CONT.y1, y1),
    };
  }
  function start(m, then) {
    endMeet(true); hidePop();
    rnd = mulberry32(2311 + S.round * 17); t = 0; mode = m; show = then; phase = 'gather';
    buildBenches();
    people = who().map(v => ({ v, g: null, to: null, seat: null, toSeat: null, state: 'wait', held: null, wait: 0, standAt: 0, nextBench: 0 }));
    // open-grass group centers well clear of every bench (two on the hall terrace once founded)
    const C = founded() ? [[18, 41], [45, 40]] : [[17, 25], [32, 27], [44, 21]];
    groups = C.map(([i, j], k) => ({ c: RV.top(i, j), members: [], off: [0, 0.37, 0.71][k], nextTalk: 0, talkers: null }));
    const order = people.slice().sort(() => rnd() - 0.5);
    // have 2 characters head to sit on benches right away; the rest gather in lively standing groups of >= 2
    const wantSit = Math.min(SEATS.length, people.length >= 4 ? 2 : 0);
    const sitters = order.slice(0, wantSit), standers = order.slice(wantSit);
    for (let k = 0; k < sitters.length; k++) {
      const seat = pickFreeSeat(!founded() && k > 0);
      if (seat) {
        seat.who = sitters[k];
        sitters[k].toSeat = seat;
        sitters[k].to = seat.front;
      } else standers.push(sitters[k]);
    }
    const activeGroups = Math.max(1, Math.min(groups.length, Math.floor(standers.length / 2)));
    standers.forEach((p, k) => { const g = groups[k % activeGroups]; g.members.push(p); p.g = g; });
    for (const p of standers) {
      p.to = placeIn(p.g, p) || placeIn(p.g, p, 80) || placeIn(p.g, p, 80, true) || fallbackSpot(p);
    }
    people.forEach(p => {
      const hillLeg = routeHill(LAY.hallStep, p.to);
      p.len = lenOf(p.v, [...upFrom(p.v), ...roadUp(), ...hillLeg]);
      p.nextShift = R(5000, 14000); p.nextGlance = R(3000, 11000); p.glance = 0;
    });
    people.slice().sort((a, b) => b.len - a.len).forEach((p, k) => { p.wait = k * R(...GATHER.stagger); });
    nextMove = R(9000, 15000);
    nextSit = R(5500, 10500);
    autoCam = true; camGoal = 'hill';
    overlay(true);
    if (REDUCED) arriveAll(true);
    lastViewKey = '';
  }
  // they stop what they are doing and come; it is kept for afterwards (as for a chat: pullAside)
  function setOff(p) {
    const v = p.v;
    for (const h of folk) if (h.talk && (h === v || (v.who < N && spots.get('lane' + h.who) === v))) h.talk = 0;
    let rest = null;
    if (v.mv) { rest = restOfWalk(v); v.mv = null; }
    if (rest && v.who < N) rest = leaving(v.who, rest);
    if (rest && v.who === N && rest.some(q => q.y < GATES[1].y - 10)) rest = [...bankToStep(GATES[1], rest[rest.length - 1])];
    if (rest && v.who === RIVAL_ROLE && rest.some(q => q.y < GATES[2].y - 10)) rest = [...bank2ToStep(GATES[2], rest[rest.length - 1])];
    const counter = v.who < N && atCounter(v);
    p.held = {
      steps: v.who < N ? v.steps.map(q => q.to ? { ...q, to: leaving(v.who, q.to) } : q).filter(q => !q.to || q.to.length) : v.steps,
      wait: v.wait, brain: v.brain, mode: v.mode, stride: v.stride, rest, counter, face: v.face, back: v.back,
    };
    const hillLeg = routeHill(LAY.hallStep, p.to);
    const route = [...upFrom(v), ...roadUp(), ...hillLeg];
    v.steps = []; v.brain = null; v.mode = 'hill'; v.wait = 0; v.talk = 0; v.says = false; v.benchSit = null;
    v.stride = Math.min(GATHER.fast, Math.max(GATHER.stride, lenOf(v, route) / (GATHER.within / 1000))) * R(0.95, 1.05);
    go(v, route);
    v.then = () => { if (p.state === 'up') arrived(p); };
    p.state = 'up';
  }
  // done waiting at a counter? (paying at a counter, they finish first; anything else can wait)
  const free = v => v.mv || !v.buying || (v.wait <= 0 && !v.awaiting);
  function arrived(p, instant = REDUCED) {
    p.state = 'there';
    p.nextShift = t + R(5000, 13000);
    if (p.toSeat) {
      sitOn(p, p.toSeat, instant);
      return;
    }
    if (p.g && (!p.g.talkers || p.g.talkers.includes(p))) setTalk(p.g);
    lookAtGroup(p);
  }
  function arriveAll(snapCam = false, instant = REDUCED) {  // everyone placed on the hilltop, conversing while waiting for "View results"
    for (const p of people) {
      if (p.state === 'wait') { if (!free(p.v)) { p.v.awaiting = false; p.v.buying = false; } setOff(p); }
      if (p.state === 'up') {
        const dest = p.to;
        p.v.mv = null; p.v.then = null; p.v.x = dest.x; p.v.y = dest.y; p.v.hidden = false;
        arrived(p, instant);
      }
      if (instant && p.seat && !p.afterRise) p.v.benchSit.progress = 1;
    }
    for (const g of groups) setTalk(g);
    for (const bn of BENCHES) updateBenchTalk(bn);
    for (const p of people) lookAtGroup(p);
    phase = 'ready';
    if (snapCam || REDUCED) {
      const g = shotView(SHOTS.hill);
      view.z = g.z; view.cx = g.cx; view.cy = g.cy;
      clampView();
      autoCam = false;
    }
    lastViewKey = '';
  }
  function openVote() {                  // "View results" tapped: skip any remaining gather walk, then open the vote results
    if (phase !== 'gather' && phase !== 'ready') return;
    if (phase === 'gather') arriveAll(autoCam, true);
    phase = 'vote'; overlay(false);
    const fn = show; show = null;
    if (fn) fn();
  }
  function skip() { openVote(); }
  // the vote's window has closed: back down to what they were doing
  function end() {
    if (!phase || phase === 'home') return;
    overlay(false);
    phase = 'home';
    for (const p of people) {
      const v = p.v;
      v.talk = 0; p.answering = false;
      if (p.state === 'wait') { leaveSeat(p); p.state = 'done'; continue; }        // never set off
      v.mv = null; v.then = null; v.stride = GATHER.stride * R(0.92, 1.08);
      const way = wayHome(p);
      p.state = 'down';
      const startWalk = () => {
        if (REDUCED) {
          const last = way[way.length - 1]; v.x = last.x; v.y = last.y; restore(p);
        } else {
          go(v, way);
          v.then = () => restore(p);
        }
      };
      if (p.seat) standUp(p, startWalk);
      else { leaveSeat(p); startWalk(); }
    }
    if (autoCam) camGoal = 'valley'; else { autoCam = true; camGoal = 'valley'; }
    lastViewKey = '';
    settle();
  }
  function restore(p) {
    const v = p.v, h = p.held;
    p.state = 'done';
    v.benchSit = null;
    if (!h) return;
    v.steps = h.steps; v.wait = h.wait; v.brain = h.brain; v.mode = h.mode; v.stride = h.stride;
    if (h.counter && !h.rest) lookOut(v);
    else if (v.who === N && !h.rest) { v.face = 1; v.back = false; }
    else if (v.who === RIVAL_ROLE && !h.rest) { v.face = 1; v.back = false; }
    settle();
  }
  function settle() { if (phase === 'home' && people.every(p => p.state === 'done')) stop(); }
  // a day begins while some are still on their way down: they are where they were going, and take up their morning
  function finishNow() {
    if (!phase) return;
    if (phase !== 'home') { $('stateOv').hidden = true; end(); }
    for (const p of people) {
      if (p.state !== 'down') continue;
      if (p.afterRise) finishRise(p);
      const v = p.v, mv = v.mv;
      if (mv) { const last = mv.pts[mv.pts.length - 1]; v.x = last.x; v.y = last.y; v.mv = null; }
      v.then = null; restore(p);
    }
    stop();
  }
  function stop() {
    phase = null; mode = null; show = null; overlay(false);
    for (const p of people) {
      p.v.benchSit = null;
      if (p.v.mode === 'hill') p.v.talk = 0;
    }
    people = []; groups = []; BENCHES = []; SEATS = []; NAV_PTS = [];
  }
  function tick(dt) {
    if (!phase || !dt) return;
    t += dt;
    if (phase === 'gather') {
      for (const p of people) {
        if (p.state !== 'wait') continue;
        p.wait -= dt;
        if (p.wait <= 0 && free(p.v)) setOff(p);
      }
    }
    for (const p of people) if (p.seat) tickSeat(p, dt);
    if (phase === 'home') return;
    for (const p of people) {
      const v = p.v;
      if (p.state === 'up') { if (!v.mv) arrived(p); continue; }
      if (p.state !== 'there') continue;
      if (p.walking) {
        if (v.mv) continue;
        p.walking = false;
        if (p.toSeat) sitOn(p, p.toSeat);
        else {
          if (p.g && (!p.g.talkers || p.g.talkers.length < 2)) setTalk(p.g);
          lookAtGroup(p);
        }
        continue;
      }
      if (p.seat) {
        v.face = p.seat.face; v.back = false;
        // after sitting for a while, stand up and walk around benches back to a standing group
        if (!p.afterRise && v.benchSit.progress === 1 && t > p.standAt && groups.length) {
          // join an active standing group (preferring a small non-empty group so pairs form cleanly)
          const nonEmpty = groups.filter(g => g.members.length > 0).sort((a, b) => a.members.length - b.members.length);
          const g = nonEmpty[0] || groups[0];
          const pt = placeIn(g, p, 32) || placeIn(g, p, 48, true);
          if (pt) {
            g.members.push(p); p.g = g;
            p.to = pt; p.nextBench = t + R(12000, 22000); p.nextShift = t + R(6000, 14000);
            v.stride = 26 + R(0, 6);
            standUp(p, () => {
              go(v, routeHill(v, pt));
              p.walking = true;
            });
          } else {
            p.standAt = t + R(4000, 7000);
          }
        }
        continue;
      }
      if (spiritCalls()) { p.glance = 0; lookAtGroup(p); continue; }
      if (p.glance) {                                // looking out at the river
        if (t > p.glance) { p.glance = 0; lookAtGroup(p); }
        continue;
      }
      const talking = p.g && p.g.talkers && p.g.talkers.includes(p);
      if (!talking && t > p.nextGlance) {
        p.glance = t + R(1800, 3800); p.nextGlance = t + R(7000, 15000);
        face(p, riverSide(v)); v.back = false;
        continue;
      }
      if (t > p.nextShift && p.g) {                  // a step or two to another place in the group (routed clear of benches)
        p.nextShift = t + R(7000, 15000);
        const pt = placeIn(p.g, p, 12);
        if (pt && Math.hypot(pt.x - v.x, pt.y - v.y) > 3) {
          p.to = pt; v.talk = 0; v.stride = 18 + R(0, 6);
          go(v, routeHill(v, pt)); p.walking = true;
        }
        continue;
      }
      lookAtGroup(p);
    }
    if (phase === 'gather' && (people.every(p => p.state === 'there') || t > GATHER.most)) arriveAll(false);
    for (const g of groups) if (t > g.nextTalk) { setTalk(g); for (const p of g.members) if (p.state === 'there' && !p.seat && !p.walking && !p.glance) lookAtGroup(p); }
    for (const bn of BENCHES) if (bn.nextTalk && t > bn.nextTalk) updateBenchTalk(bn);
    // from time to time, a standing villager walks over around the benches and sits on a free bench seat
    if (t > nextSit && SEATS.length) {
      nextSit = t + R(6500, 12500);
      const maxSit = founded() ? 2 : 3;
      const seatedOrGoing = people.filter(p => p.seat || p.toSeat).length;
      if (seatedOrGoing < maxSit) {
        const allCand = people.filter(p => p.state === 'there' && !p.seat && !p.toSeat && !p.walking && t > (p.nextBench || 0));
        // prefer someone whose group won't be left with a lone stander (size >= 3 or size === 1)
        const goodCand = allCand.filter(p => !p.g || p.g.members.length !== 2);
        const cand = goodCand.length ? goodCand : allCand;
        const seat = cand.length ? pickFreeSeat(true) : null;
        if (seat) {
          const p = pick(cand), old = p.g;
          if (old) {
            old.members = old.members.filter(x => x !== p);
            if (old.talkers && old.talkers.includes(p)) setTalk(old);
          }
          p.g = null; p.glance = 0; p.v.talk = 0;
          seat.who = p; p.toSeat = seat; p.to = seat.front;
          p.v.stride = 26 + R(0, 6);
          go(p.v, routeHill(p.v, seat.front));
          p.v.then = () => { p.walking = false; if (p.toSeat) sitOn(p, p.toSeat); };
          p.walking = true;
        }
      }
    }
    if (t > nextMove && groups.length > 1) {         // someone wanders over to another group (routed clear of benches)
      nextMove = t + R(11000, 19000);
      const cand = people.filter(p => p.state === 'there' && !p.seat && !p.toSeat && !p.walking && p.g && p.g.members.length > 1);
      if (cand.length) {
        const p = pick(cand), others = groups.filter(g => g !== p.g);
        const g = others.sort((a, b) => a.members.length - b.members.length)[0];
        const pt = placeIn(g, p, 40);
        if (pt) {
          const old = p.g;
          old.members = old.members.filter(x => x !== p); g.members.push(p); p.g = g;
          p.to = pt; p.v.talk = 0; p.v.stride = 26 + R(0, 6);
          go(p.v, routeHill(p.v, pt)); p.walking = true;
          if (old.talkers && old.talkers.includes(p)) setTalk(old);
          const nc = { x: g.c.x + (pt.x - g.c.x) * 0.15, y: g.c.y + (pt.y - g.c.y) * 0.15 };
          const ncc = cubeOf(nc);
          if (!BENCHES.some(bn => inBox(ncc.i, ncc.j, bn.standBox))) g.c = nc;
        }
      }
    }
  }

  function overlay(on) {
    let el = $('meetOv');
    if (!el && on) {
      el = document.createElement('div'); el.id = 'meetOv';
      el.innerHTML = `<button type="button" class="bigbtn meet-btn" id="meetResultsBtn"></button>`;
      el.querySelector('#meetResultsBtn').addEventListener('click', e => {
        e.stopPropagation();
        openVote();
      });
      $('stateOv').parentNode.appendChild(el);
    }
    if (el) {
      if (on) {
        const btn = el.querySelector('#meetResultsBtn');
        if (btn) btn.innerHTML = `<span>${winHTML('state', 'meetResultsBtn') || 'View results'}</span>`;
      }
      el.hidden = !on;
    }
  }
  return {
    start, end, finishNow, stop, tick, camBox, openVote,
    get on() { return !!phase; }, get phase() { return phase; }, get mode() { return mode; },
    // the spirit is wanted from the call until the vote's window closes
    get calling() { return phase === 'gather' || phase === 'ready' || phase === 'vote'; },
    get people() { return people.map(p => ({ who: p.v.who, state: p.state, x: p.v.x, y: p.v.y, to: p.to, talk: p.v.talk, sitting: !!p.seat, bench: p.seat ? p.seat.benchIdx : -1 })); },
    get groups() { return groups.map(g => ({ c: g.c, n: g.members.length })); },
    get benches() { return BENCHES.map(b => ({ idx: b.idx, al: b.al, i0: b.i0, j0: b.j0, walkBox: b.walkBox, standBox: b.standBox, sitters: b.seats.filter(s => s.who && s.who.seat === s).length })); },
    skip: () => { if (phase === 'gather' || phase === 'ready') openVote(); },
  };
})();
