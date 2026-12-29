
(function (root) {
  'use strict';

  // rate, limit, startDebt, make and usual (and startIncome with them) can be
  // changed with configure(), before a new game; the rest are fixed
  const RULES = {
    seats: 5, rate: 0.10, limit: 30, startDebt: 20, startIncome: 10, make: 12,
    usual: 8, step: 1, aside: 2, names: ['You', 'Ada', 'Bo', 'Cas', 'Dee']
  };
  const EPS = 1e-9;
  const N = RULES.seats;


  const gone = (game, i) => !!(game && game.out && game.out[i]);
  const hereCount = game => { let n = 0; for (let i = 0; i < N; i++) if (!gone(game, i)) n++; return n; };
  // the largest step at or below x
  const floorStep = x => Math.floor(x / RULES.step + EPS) * RULES.step;
  // the nearest step, never below 0
  const nearStep = x => Math.max(0, Math.round(x / RULES.step) * RULES.step);
  // the most a family may spend today: the bank lends up to the limit
  const maxOf = (d, lim = RULES.limit) => Math.max(0, floorStep(lim - d));

  const RIVAL = Object.freeze({
    name: 'Clara', full: 'Clara Crown',
    interestAt: 15,    // daily interest (¤/day) of the main bank where Clara's pressure starts while its loans are cheap (rivalThresholdOf)
    interestFloor: 10.5,
    ease: 0.02,
    warn: 5,          // excess ¤-days above 8¤/day subsistence before rumours spread (~45% of enter)
    enter: 12,        // excess ¤-days above 8¤/day subsistence before the rival bank opens
    reWarn: 3,        // excess ¤-days before re-entry rumours spread
    reenter: 6,       // excess ¤-days before a repeat challenger opens
    cool: 3,          // excess ¤-days cooled per day below interestAt
    floor: 0.01,      // lowest daily rate the rival matches down to in a price war (1%)
    truce: 0.12,      // highest daily rate for a peaceful duopoly truce
    step: 0.02,       // largest upward gentle rate step a day (2 pp)
    stepDown: 0.08,   // largest downward cut a day when undercut in a price war (8 pp)
    switchGap: 0.008, // perceived rate advantage (0.8 pp) needed before a borrower moves banks
    fastGap: 0.06,    // posted rate gap (6 pp) at which up to 2 borrowers may switch in one evening
    switchCool: 2,    // days a borrower waits after switching before switching again
    saveBelow: 1.0,   // rival conserves equity (holding spending to subsistence) whenever below full starting equity or at war
    equity: 35,       // fresh outside capital brought in by the first rival bank
    reEquityStep: 10, // additional capital brought by each repeat challenger
    equityMatch: 0.85,// rival brings at least this share of a rich incumbent's equity (capped at maxEquity)
    maxEquity: 60,    // cap on incumbent-matched starting equity so patient saving still pays off
    least: 8,
  });
  // the evening limit: the most a family may spend and owe at most the limit
  // after the day, if it takes in `income`
  const capOf = (d, income, lim = RULES.limit, rate = RULES.rate) => Math.max(0, floorStep(lim - d - rate * Math.max(d, 0) + income));

  const bankOn = game => !!(game && game.bank && game.bank.on);
  const bankOpen = game => bankOn(game) && game.bank.open;

  const runoffOn = game => bankOn(game) && !game.bank.open;
  const runoffRate = game => {
    if (!runoffOn(game)) return 0;
    const B = game.bank;
    if (B.runoffRate != null) return B.runoffRate;
    return B.openRate != null ? B.openRate : (B.baseRate != null ? B.baseRate : RULES.rate);
  };
  // spendable balance (takings waiting + coins held beyond 0 debt); distinct from savingsOf (net worth = last - debt)
  const heldOf = (game, s) => gone(game, s) ? 0 : game.last[s] + Math.max(0, -game.debt[s]);
  function runoffIntOf(game, i) {
    if (!runoffOn(game) || gone(game, i)) return 0;
    const d = Math.max(0, game.debt[i]), r = runoffRate(game);
    if (!(d > EPS) || !(r > EPS)) return 0;
    return Math.min(r * d, Math.max(0, heldOf(game, i) - TRUST.floor));
  }

  const rivalOpen = game => !!(bankOpen(game) && game.bank.rival && game.bank.rival.open);
  const bankOf = (game, i) => rivalOpen(game) && game.bank.of ? (game.bank.of[i] || 0) : 0;

  const stateBankOf = game => rivalOpen(game) && game.bank.stateOf === 1 ? 1 : 0;
  function stateRateFor(game, b = 0) {
    if (!bankOn(game)) return RULES.rate;
    if (!game.bank.open) return 0;
    const B = game.bank;
    if (b === 1) {
      if (!rivalOpen(game)) return stateRateFor(game, 0);
      return B.rival.govRate != null ? B.rival.govRate : B.rival.rate;
    }
    if (B.human) return RULES.rate;
    if (!rivalOpen(game)) return B.stateRate != null ? B.stateRate : RULES.rate;
    return B.govRate != null ? B.govRate : (B.stateRate != null ? B.stateRate : RULES.rate);
  }
  const stateRateOf = game => stateRateFor(game, stateBankOf(game));

  function minBankStateRate(game) {
    if (!bankOn(game)) return RULES.rate;
    if (!game.bank.open) {
      const B = game.bank;
      if (B.closedStateRate != null) return B.closedStateRate;
      return B.stateRate != null ? B.stateRate : runoffRate(game);
    }
    return rivalOpen(game) ? Math.min(stateRateFor(game, 0), stateRateFor(game, 1)) : stateRateFor(game, 0);
  }

  const bondRate = game => Math.max(RIVAL.floor, Math.round((minBankStateRate(game) - 0.01) * 10000) / 10000);
  const rateOf = (game, i) => {
    if (runoffOn(game)) return runoffRate(game);
    return i != null && bankOf(game, i) === 1 ? game.bank.rival.rate : RULES.rate;
  };
  function ensureRivalState(game) {
    const B = game.bank;
    if (!B) return;
    if (B.res == null) B.res = 0;
    if (!Array.isArray(B.of) || B.of.length !== N) B.of = Array(N).fill(0);
    if (B.stateOf !== 1) B.stateOf = 0;
    if (B.stateSwitchCool == null) B.stateSwitchCool = 0;
    if (!Array.isArray(B.repA) || B.repA.length !== N) B.repA = Array(N).fill(RULES.rate);
    if (!Array.isArray(B.repB) || B.repB.length !== N) B.repB = Array(N).fill(B.rival ? B.rival.rate : RULES.rate);
    if (!Array.isArray(B.switchCool) || B.switchCool.length !== N) B.switchCool = Array(N).fill(0);
    if (B.heat == null) B.heat = 0;
    if (B.rumour == null) B.rumour = false;
    if (B.baseRate == null) B.baseRate = Math.max(0.10, RULES.rate);
    if (B.rivalCount == null) B.rivalCount = 0;
  }

  const flexOn = game => bankOn(game) && game.bank.open && !!game.bank.flex;
  // family i's limit: the fixed one, or (the flexible rule) what takings can carry, less the buffer (never below 0)
  function limitOf(game, i, takings = game.last[i]) {
    const r = rateOf(game, i);
    if (!flexOn(game) || !(r > 0)) return game.bank?.fixedLimit ?? RULES.limit;
    return Math.max(0, (takings - TRUST.floor) / r - game.bank.buffer);
  }
  // the interest on a balance (for seat i, at its own bank's rate; in receivership, capped so heldOf - int >= floor)
  const interestOf = (game, d, i) => (runoffOn(game) ? (i != null ? runoffIntOf(game, i) : Math.max(0, d) * runoffRate(game)) : rateOf(game, i) * Math.max(d, 0));
  // the most a family may spend today, under the game's limit; with a bank that can fail, the
  // subsistence level always, and in receivership (bank closed), only its spendable deposits less receivership interest
  // (no new bank borrowing: debt can only stay flat or be paid down, destroying deposits)
  const mayOf = (game, i) => {
    if (gone(game, i)) return 0;
    if (runoffOn(game)) return Math.max(0, floorStep(heldOf(game, i) - runoffIntOf(game, i)));

    const nb = owesNb(game, i), lim = limitOf(game, i) - nb, nbInt = lendRate(game) * nb;
    const m = game.limit === 'evening' ? capOf(game.debt[i], game.last[i] - nbInt, lim, rateOf(game, i)) : maxOf(game.debt[i], lim);
    return bankOn(game) && game.bank.canFail !== false ? Math.max(m, nearStep(TRUST.floor)) : m;
  };

  const stateOn = game => !!(game && game.state && game.state.on);
  const stateTaxRate = game => stateOn(game) ? Math.max(0, Math.min(0.5, game.state.taxRate || 0)) : 0;
  const stateInterest = game => stateOn(game) && (!bankOn(game) || bankOpen(game)) ? stateRateOf(game) * Math.max(game.state.debt || 0, 0) : 0;

  const tillOf = game => stateOn(game) ? (game.state.lastTax || 0) + Math.max(0, -(game.state.debt || 0)) : 0;

  const stateMay = game => {
    if (!(bankOn(game) && !game.bank.open)) return Infinity;
    const cash = tillOf(game) + stateTown(game);
    return Math.max(0, floorStep(Math.max(Math.min(nearStep(TRUST.floor), cash), cash - bondDue(game))));
  };

  const spendCap = () => (TRUST.satisfice > EPS ? floorStep(TRUST.satisfice) : Infinity);
  const STIM_MAX = 12;
  const stateGoodsMax = game => Math.min(stateMay(game), spendCap());
  const stateLeast = game => Math.min(nearStep(TRUST.floor), stateGoodsMax(game));
  // maximum equal stimulus check per active family (0..12 when Bank 1 is open; bounded by till + town bonds when closed)
  function stateStimMax(game, govPaid = null) {
    if (!stateOn(game)) return 0;
    const K = Math.max(1, hereCount(game));
    const cap = Math.min(STIM_MAX, spendCap());
    const may = stateMay(game);
    if (!(may < Infinity)) return cap;
    const sp = govPaid != null ? govPaid : stateLeast(game);
    return Math.max(0, Math.min(cap, Math.floor((may - sp) / K + EPS)));
  }


  const LEND = { rate: 0.09 };

  const GOV = { hold: 0.5, stop: 1 };
  const newGov = (o = {}) => ({ hold: Number.isFinite(o.hold) ? Math.max(0, o.hold) : GOV.hold, stop: Number.isFinite(o.stop) ? Math.max(0, o.stop) : GOV.stop });
  function newLend(o = {}) {
    return { rate: Number.isFinite(+o.rate) && o.rate !== null ? Math.max(0, +o.rate) : LEND.rate, owed: Array.from({ length: N }, () => Array(N).fill(0)),
      offer: Array(N).fill(0), ask: Array(N).fill(0), mine: { offer: 0, ask: 0, to: 'state' }, fcPrev: Array(N).fill(null), spentPrev: null };
  }
  function ensureLend(game) {
    if (!game.lend) game.lend = newLend();
    const L = game.lend;
    if (!Array.isArray(L.owed) || L.owed.length !== N) L.owed = Array.from({ length: N }, () => Array(N).fill(0));
    for (const k of ['offer', 'ask']) if (!Array.isArray(L[k]) || L[k].length !== N) L[k] = Array(N).fill(0);
    if (!Array.isArray(L.fcPrev) || L.fcPrev.length !== N) L.fcPrev = Array(N).fill(null);
    if (!L.mine) L.mine = { offer: 0, ask: 0, to: 'state' };
    if (stateOn(game) && (!Array.isArray(game.state.bonds) || game.state.bonds.length !== N)) game.state.bonds = Array(N).fill(0);
    return L;
  }
  const lendRate = game => game && game.lend ? game.lend.rate : LEND.rate;
  const bondsOf = game => stateOn(game) && Array.isArray(game.state.bonds) ? game.state.bonds : Array(N).fill(0);
  const bondTotal = game => bondsOf(game).reduce((a, b) => a + b, 0);
  const bondDue = game => bondRate(game) * bondTotal(game);                      // the Town Hall's interest to its bondholders
  const stateDue = game => stateInterest(game) + bondDue(game);
  const TAX_MAX = 0.5;
  function stateCanPay(game) {
    const K = hereCount(game), make = game.cap || RULES.make, least = nearStep(TRUST.floor), most = Math.min(spendCap(), make);
    const bankers = !bankOn(game) ? 0 : !game.bank.open ? 0 : rivalOpen(game) ? 2 : 1;
    return Math.max(0, TAX_MAX * Math.min(K * make, (K + bankers) * most + least) - least);
  }
  function stateBurden(game) {
    if (!stateOn(game)) return null;
    const debt = Math.max(0, game.state.debt || 0), bonds = bondTotal(game), can = stateCanPay(game), due = stateDue(game);
    const low = Math.min(RIVAL.floor, stateRateOf(game)), dueLow = low * debt + RIVAL.floor * bonds, open = !bankOn(game) || game.bank.open;
    return { debt: debt + bonds, due, can, dueLow, low: RIVAL.floor, most: can / RIVAL.floor, heavy: open && due > can + EPS, lost: open && dueLow > can + EPS };
  }
  const owesNb = (game, j) => game.lend ? game.lend.owed.reduce((a, row) => a + row[j], 0) : 0;   // what family j owes neighbours
  const lentNb = (game, i) => game.lend ? game.lend.owed[i].reduce((a, x) => a + x, 0) : 0;      // what neighbours owe family i
  // the coins family i can spare: what it holds beyond tomorrow's spending, never keeping less than the subsistence level
  const spareOf = (game, i) => gone(game, i) ? 0 : Math.max(0, savingsOf(game, i) - Math.max(game.plan[i] || 0, TRUST.floor));
  // what the families offer to lend tomorrow (each within what it can spare)
  const townOffer = game => game.lend ? game.lend.offer.reduce((a, x, i) => a + Math.min(Math.max(0, x), spareOf(game, i)), 0) : 0;
  // what the families offer to the Town Hall specifically (excluding human player if set to 'nb')
  const stateOffer = game => game.lend ? game.lend.offer.reduce((a, x, i) =>
    a + (i === 0 && game.seat0 !== 'bot' && game.lend.mine && game.lend.mine.to === 'nb' ? 0 : Math.min(Math.max(0, x), spareOf(game, i))), 0) : 0;

  function stateRoom(game) {
    if (!stateOn(game) || !(bankOn(game) && !game.bank.open)) return Infinity;
    const r = bondRate(game), buf = game.bank.buffer != null ? game.bank.buffer : 1, b = bondTotal(game);
    return Math.max(0, r > EPS ? ((game.state.lastTax || 0) - TRUST.floor) / r - buf - b : RULES.limit - b);
  }

  const stateUsesTown = game => stateOn(game) && ((bankOn(game) && !game.bank.open) || bondRate(game) < stateRateOf(game) - EPS);
  // what the Town Hall may borrow from the families tomorrow: what they offer, within stateRoom (when cheaper or bank closed)
  const stateTown = game => stateUsesTown(game) ? Math.min(stateOffer(game), stateRoom(game)) : 0;
  // the most family j may borrow from its neighbours: what its takings can carry at their rate, keeping the subsistence
  // level, after its bank interest and less the bank's buffer (the bank's rule); while the bank is open, no more than the
  // bank's limit in all (what it owes the bank and its neighbours)
  function roomOf(game, j) {
    if (gone(game, j)) return 0;
    const B = bankOn(game) ? game.bank : null, open = !B || B.open, r = lendRate(game), buf = B && B.buffer != null ? B.buffer : 1;
    const bankD = Math.max(0, game.debt[j]), bankInt = interestOf(game, game.debt[j], j), nb = owesNb(game, j);
    const carry = r > EPS ? (game.last[j] - TRUST.floor - bankInt) / r - buf - nb : RULES.limit - nb;
    const lim = open ? limitOf(game, j) - bankD - nb : Infinity;
    return Math.max(0, Math.min(carry, lim));
  }

  function refiRoomOf(game, j) {
    if (gone(game, j)) return 0;
    const B = bankOn(game) ? game.bank : null, open = !B || B.open;
    const rB = rateOf(game, j), r = lendRate(game), bankD = Math.max(0, game.debt[j]);
    if (!(bankD > EPS) || !(r < rB - EPS)) return 0;
    const nb = owesNb(game, j), buf = B && B.buffer != null ? B.buffer : 1;
    if (game.last[j] - rB * bankD - r * nb < TRUST.floor - EPS) return 0;
    const carry = r > EPS ? (game.last[j] - TRUST.floor) / r - buf - nb : RULES.limit - nb;
    const limRoom = open ? Math.max(0, limitOf(game, j) - nb) : Infinity;
    return Math.max(0, Math.min(bankD, carry, limRoom));
  }
  // coins handed from one to another ('state': the Town Hall). While Clara's bank is open the two banks settle between
  // their reserves, as for the day's trade. With cashFrom, deducts from spendable balances (-debt, then last) without
  // creating phantom bank debt; in receivership, credits spendable deposits (last) unless payDown retires a bank loan.
  function pay(game, from, to, x, opts = null) {
    if (!(x > EPS) || from === to) return 0;
    const cashFrom = !!(opts && opts.cashFrom), payDown = !!(opts && opts.payDown);
    if (from === 'state') {
      const G = game.state;
      if (cashFrom) {
        const h = Math.max(0, -(G.debt || 0)), a = Math.min(h, x);
        G.debt = (G.debt || 0) + a;
        const rem = x - a;
        if (rem > EPS) {
          const t = Math.min(G.lastTax || 0, rem);
          G.lastTax = (G.lastTax || 0) - t;
          if (rem - t > EPS) G.debt = (G.debt || 0) + (rem - t);
        }
      } else G.debt = (G.debt || 0) + x;
    } else if (cashFrom) {
      const h = Math.max(0, -game.debt[from]), a = Math.min(h, x);
      game.debt[from] += a;
      const rem = x - a;
      if (rem > EPS) {
        const t = Math.min(game.last[from], rem);
        game.last[from] -= t;
        if (rem - t > EPS) game.debt[from] += (rem - t);
      }
    } else game.debt[from] += x;
    if (to === 'state') {
      const G = game.state;
      if (runoffOn(game) && !payDown && (G.debt || 0) > EPS) G.lastTax = (G.lastTax || 0) + x;
      else G.debt = (G.debt || 0) - x;
    } else if (runoffOn(game) && !payDown && game.debt[to] > EPS) {
      game.last[to] += x;
    } else game.debt[to] -= x;
    if (rivalOpen(game)) {
      const bk = s => s === 'state' ? stateBankOf(game) : bankOf(game, s), a = bk(from), b = bk(to), B = game.bank;
      if (a === 0 && b === 1) { B.res -= x; B.rival.res += x; } else if (a === 1 && b === 0) { B.res += x; B.rival.res -= x; }
    }
    return x;
  }
  // the morning: the Town Hall borrows what it lacks today (stateNeed) from those who offer, before the bank, each in
  // proportion to its offer (bonds at bondRate); then families borrow what they explicitly asked (within roomOf); then any
  // remaining offers to the Town Hall refinance higher-rate sovereign bank debt (stateRefi) into cheaper bonds; then any
  // remaining offers automatically refinance higher-rate bank debt across all solvent indebted families (including the human
  // player), swapping bank debt for neighbour debt 1-for-1 while keeping total borrowing within limitOf. The offers and asks are used up
  function lendMorning(game, stateNeed = 0, stateRefi = 0) {
    const L = ensureLend(game), here = i => !gone(game, i);
    if (game.seat0 !== 'bot') { L.offer[0] = Math.max(0, L.mine.offer || 0); L.ask[0] = Math.max(0, L.mine.ask || 0); }   // you, a family
    const offer = L.offer.map((x, i) => here(i) && !(L.ask[i] > EPS) ? Math.min(Math.max(0, x), spareOf(game, i)) : 0);
    const ask = L.ask.map((x, j) => here(j) && !(offer[j] > EPS) ? Math.min(Math.max(0, x), roomOf(game, j)) : 0);
    const out = { bonds: Array(N).fill(0), lent: [], took: 0, give: 0, bondRate: bondRate(game) };
    let total = offer.reduce((a, x) => a + x, 0);
    // (you may lend to neighbours only: lend.mine.to 'nb')
    const takeState = want => {
      if (!stateUsesTown(game) || !(want > EPS) || !(stateRoom(game) > EPS)) return 0;
      const toState = offer.map((x, i) => i === 0 && game.seat0 !== 'bot' && L.mine.to === 'nb' ? 0 : x);
      const stTotal = toState.reduce((a, x) => a + x, 0);
      if (!(stTotal > EPS)) return 0;
      const take = Math.min(want, stTotal, stateRoom(game)), G = game.state;
      for (let i = 0; i < N; i++) if (toState[i] > EPS) { const x = take * toState[i] / stTotal; pay(game, i, 'state', x, { cashFrom: true }); G.bonds[i] += x; offer[i] -= x; out.bonds[i] += x; }
      out.took += take; total -= take;
      return take;
    };
    takeState(stateNeed);
    const moved = Array.from({ length: N }, () => Array(N).fill(0));
    const alloc = (demand, payDown = false) => {
      const want = demand.reduce((a, x) => a + x, 0);
      if (!(want > EPS) || !(total > EPS)) return;
      const give = Math.min(want, total), snap = offer.slice(), snapTotal = total;
      for (let i = 0; i < N; i++) if (snap[i] > EPS) for (let j = 0; j < N; j++) if (j !== i && demand[j] > EPS) {
        const x = give * (snap[i] / snapTotal) * (demand[j] / want);
        if (x > EPS) { pay(game, i, j, x, { cashFrom: true, payDown }); L.owed[i][j] += x; offer[i] -= x; total -= x; moved[i][j] += x; out.give += x; }
      }
    };
    alloc(ask, false);

    if (stateRefi > EPS) takeState(stateRefi);

    if (total > EPS) {
      const refi = Array.from({ length: N }, (_, j) => here(j) && !(offer[j] > EPS) ? refiRoomOf(game, j) : 0);
      alloc(refi, true);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (moved[i][j] > EPS) out.lent.push({ from: i, to: j, amount: moved[i][j] });
    L.offer = Array(N).fill(0); L.ask = Array(N).fill(0);
    return out;
  }
  // the evening, after the families have planned tomorrow: each family repays its neighbours from what it can spare (in
  // proportion to what it owes each); then each computer family says what it lends tomorrow (only while confident, and
  // once it owes its neighbours nothing: what it can spare) or would borrow (what it means to spend beyond what it may,
  // within roomOf). Confident: what it expects its neighbours to spend (the trust rule's forecasts) did not fall today;
  // under another rule, the town spent no less than the day before. Returns the events
  function lendEvening(game, result) {
    const L = ensureLend(game), events = [], here = i => !gone(game, i);
    for (let j = 0; j < N; j++) {
      const nb = owesNb(game, j);
      if (!here(j) || !(nb > EPS)) continue;
      const x = Math.min(nb, spareOf(game, j));
      if (!(x > EPS)) continue;
      for (let i = 0; i < N; i++) if (L.owed[i][j] > EPS) { const y = x * L.owed[i][j] / nb; pay(game, j, i, y, { cashFrom: true }); L.owed[i][j] -= y; }
      events.push({ type: 'lendRepay', seat: j, amount: x, owes: owesNb(game, j) });
    }
    const spent = result.seats.reduce((a, x) => a + (x.spend || 0), 0);
    for (let i = firstBot(game); i < N; i++) {
      L.offer[i] = 0; L.ask[i] = 0;
      if (!here(i)) { L.fcPrev[i] = null; continue; }
      const m = game.minds && game.minds[i];
      let conf;
      if (m && Array.isArray(m.fc)) {
        const prev = L.fcPrev[i];
        conf = !Array.isArray(prev) || m.fc.reduce((a, f, j) => j === i || !here(j) || prev[j] == null ? a : a + f - prev[j], 0) >= -EPS;
        L.fcPrev[i] = m.fc.slice();
      } else conf = L.spentPrev == null || spent >= L.spentPrev - EPS;
      const ask = Math.min(Math.max(0, (game.plan[i] || 0) - mayOf(game, i)), roomOf(game, i));
      if (ask > EPS) { L.ask[i] = ask; continue; }
      const sp = spareOf(game, i);
      if (conf && owesNb(game, i) <= EPS && game.debt[i] <= EPS && sp >= RULES.step - EPS) L.offer[i] = sp;
    }
    L.spentPrev = spent;
    return events;
  }
  const stateExpect = game => stateOn(game) ? (game.state.lastSpend || 0) : 0;
  const targetWellbeing = game => TRUST.satisfice > EPS ? TRUST.satisfice : (game && game.cap ? game.cap : RULES.make);
  // what the neighbours expect the banker(s) to spend: all the interest and the coins handed back (up to spendCap),
  // or (a bank that can fail) what the banker(s) spent the day before
  const bankerExpect = game => bankOn(game)
    ? game.bank.last + (rivalOpen(game) ? game.bank.rival.last : 0)
    : Math.min(spendCap(), RULES.rate * game.debt.reduce((a, d) => a + Math.max(d, 0), 0) + game.held);
  // a bank's equity (b = 0: main bank, b = 1: rival bank): what its customers owe less the takings waiting in their
  // accounts, plus its interbank / vault reserves (0 before any rival has entered) and the State's net balance at Bank 1
  function equity(game, b = 0) {
    if (!bankOn(game)) return game.debt.reduce((a, d) => a + d, 0) - game.last.reduce((a, x) => a + x, 0);
    if (b === 1) {
      if (!rivalOpen(game)) return 0;
      let sum = game.bank.rival.res || 0;
      for (let i = 0; i < N; i++) if (bankOf(game, i) === 1) sum += game.debt[i] - game.last[i];
      if (stateOn(game) && stateBankOf(game) === 1) sum += (game.state.debt || 0) - (game.state.lastTax || 0);
      return sum;
    }
    let sum = game.bank.res || 0;
    for (let i = 0; i < N; i++) if (bankOf(game, i) === 0) sum += game.debt[i] - game.last[i];
    if (stateOn(game) && stateBankOf(game) === 0) sum += (game.state.debt || 0) - (game.state.lastTax || 0);
    return sum;
  }
  // full balance-sheet figures for bank b (0: main bank, 1: rival bank)
  function bankBooks(game, b = 0) {
    const B = bankOn(game) ? game.bank : null, R = b === 1 && rivalOpen(game) ? B.rival : null;
    const open = b === 1 ? !!R : (!B || B.open !== false);
    const runoff = b === 0 && runoffOn(game);
    const rate = runoff ? runoffRate(game) : !open ? 0 : b === 1 ? R.rate : RULES.rate;
    let loans = 0, waiting = 0, savings = 0, interest = 0, runoffInterest = 0;
    const borrowers = [], customers = [];
    for (let i = 0; i < N; i++) {
      if (b === 1 ? bankOf(game, i) !== 1 : bankOf(game, i) !== 0) continue;
      const d = game.debt[i];
      if (!gone(game, i)) { customers.push(i); if (d > EPS) borrowers.push(i); }
      loans += Math.max(d, 0);
      waiting += game.last[i];
      savings += Math.max(-d, 0);
      if (open) interest += rate * Math.max(d, 0);
      else if (runoff) runoffInterest += runoffIntOf(game, i);
    }
    let govLoans = 0, govHeld = 0, govInterest = 0;
    const govRate = open ? stateRateFor(game, b) : 0;
    if (stateOn(game) && stateBankOf(game) === b) {
      const gd = game.state.debt || 0, gt = game.state.lastTax || 0;
      govLoans = Math.max(gd, 0);
      govHeld = gt + Math.max(-gd, 0);
      govInterest = govRate * govLoans;
      loans += govLoans;
      waiting += gt;
      savings += Math.max(-gd, 0);
      interest += govInterest;
    }
    const held = waiting + savings;
    const reserves = !B ? 0 : b === 1 ? (R ? R.res || 0 : 0) : (B.res || 0);
    const assets = loans + Math.max(0, reserves);
    const liabilities = held + Math.max(0, -reserves);
    const own = assets - liabilities;
    const due = open ? interest + (b === 1 ? (R ? R.held || 0 : 0) : game.held) : 0;
    return { open, runoff, rate, govRate, loans, waiting, savings, held, reserves, assets, liabilities, equity: own, interest, runoffInterest, due, borrowers, customers, govLoans, govHeld, govInterest };
  }
  // a chance in [0, 1), from the game's own generator (so a saved game plays on the same way)
  function rand(game) {
    const B = game.bank;
    const a = B.rng = (B.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  // a wish rounded to a step: by chance with a bank that can fail (7.6 is 8 with chance 0.6), else the nearest
  function wishStep(game, x) {
    if (!bankOn(game)) return nearStep(x);
    const q = x / RULES.step, f = Math.floor(q + 1e-7), p = q - f;
    return Math.max(0, (p < 1e-7 ? f : rand(game) < p ? f + 1 : f) * RULES.step);
  }
  // a computer player's setting k for seat i (seat 0 when you are the banker or statesman: its own, game.bank.s0 / game.s0)
  const par = (game, C, k, i) => {
    const s0 = i === 0 ? ((bankOn(game) && game.bank.s0) || game.s0 || null) : null;
    return s0 && s0[k] != null ? s0[k] : (Array.isArray(C[k]) ? C[k][i] : C[k]);
  };
  // the first seat the computer plays: 0 too when you are the banker
  const firstBot = game => game.seat0 === 'bot' ? 0 : 1;

  // The settings of the 'modes' rule, one entry per seat where they differ
  // (seat 0 is you, so its entries are unused).
  const MODES = Object.freeze({
    learn: [0, 0.5, 0.35, 0.25, 0.15],  // how far a forecast moves towards what a family spent
    base: 4, share: 0.5,                // spends 4 + half of the income it expects, less interest
    floor: 4,                           // never less than 4, unless the bank allows less
    ratio: 2,                           // comfortable owing twice the income it expects
    aside: 2,                           // a saver spends 2 less
    tolerance: [0, 1, 2, 3, 4],         // starts saving when it owes this much over comfortable
    copyRepaid: 1,                      // a family "paying down" repaid at least 1 the day before
    copyGap: 3,                         // copied if it owes at least 3 less
    patience: [0, 3, 4, 5, 6],          // market days of saving before giving up is considered
    progress: 0.5,                      // saving has worked if the debt fell by at least this
    rest: 8,                            // after giving up, spends normally for 8 market days
    tolUp: 3, tolDown: 1, tolMin: 1,    // tolerance after giving up, after success, at least
  });


  const CUTS = Object.freeze({
    learn: [0, 0.5, 0.35, 0.25, 0.15],  // how far a forecast moves towards what a family spent
    base: 4, share: 0.5,                // in debt: spends 4 + half of the income it expects, less interest
    floor: 4,                           // never less than 4, unless the bank allows less
    window: 5,                          // a cut: spending below what it spent this many market days before
    copyRepaid: 1,                      // copied if it paid down at least 1 beyond any rise in its takings
    copyGap: 3,                         //   over those days, and owes at least 3 less
    patience: [0, 3, 4, 5, 6],          // market days of cutting before giving up is considered
    progress: 0.5,                      // a cut has worked if the debt fell by at least this beyond the extra takings
    rest: 8,                            // after giving up, copies nobody for 8 market days
  });


  const TRUST = {

    learn: [0, 0.65, 0.6, 0.25, 0.15],
    base: [0, 0, 0, 0, 0],              // in debt: spends 0 + all of the income it expects, less interest
    share: [0, 1, 1, 1, 1],
    floor: 4,
    window: 5,
    gap: 3,
    conf: [0, 0, 0, 0, 0],              // its confidence at the start
    start: [0, 0.6, 0.6, 0.6, 0.6],     // copies a cut once its confidence is at least this
    stop: [0, 0.4, 0.4, 0.4, 0.4],
    raise: 2,                           // a raise copied is at most this many coins (0: no raise is ever copied)
    raiseStep: 1,
    satisfice: 0,
  };


  const ORIGINAL = Object.freeze({
    startDebt: 20, rate: 0.10, limit: 30, make: 12, usual: 8,
    window: 5, gap: 3, floor: 4,
    raise: 2, raiseStep: 1,
    satisfice: 0,
    learn: [0.65, 0.6, 0.25, 0.15], conf: [0, 0, 0, 0], start: [0.6, 0.6, 0.6, 0.6], stop: [0.4, 0.4, 0.4, 0.4],
    base: [0, 0, 0, 0], share: [1, 1, 1, 1],
  });

  function configure(settings = {}) {
    const v = {};
    for (const k of Object.keys(ORIGINAL)) {
      const o = ORIGINAL[k], x = settings[k];
      v[k] = Array.isArray(o) ? o.map((a, j) => Array.isArray(x) && Number.isFinite(+x[j]) ? +x[j] : a)
        : Number.isFinite(+x) && x !== null && x !== '' ? +x : o;
    }
    Object.assign(RULES, { startDebt: v.startDebt, rate: v.rate, limit: v.limit, make: v.make, usual: v.usual,
      startIncome: Math.round((v.usual + v.rate * v.startDebt) * 1e9) / 1e9 });
    Object.assign(TRUST, { window: Math.max(1, Math.round(v.window)), gap: v.gap, floor: v.floor,
      raise: Math.max(0, v.raise), raiseStep: Math.max(0, v.raiseStep), satisfice: Math.max(0, v.satisfice) });
    for (const k of ['learn', 'conf', 'start', 'stop', 'base', 'share']) TRUST[k] = [0, ...v[k]];
    return v;
  }
  // the settings in force
  const settings = () => ({ startDebt: RULES.startDebt, rate: RULES.rate, limit: RULES.limit, make: RULES.make, usual: RULES.usual,
    window: TRUST.window, gap: TRUST.gap, floor: TRUST.floor, raise: TRUST.raise, raiseStep: TRUST.raiseStep, satisfice: TRUST.satisfice,
    ...Object.fromEntries(['learn', 'conf', 'start', 'stop', 'base', 'share'].map(k => [k, TRUST[k].slice(1)])) });

  // ---- the computer players: what each means to spend next ----
  // Each rule gets the game after the day was played and the day's result,
  // and returns the plans of seats 1-4 plus any news.
  const BOTS = {
    // Copycats: the family that has enjoyed least, among those planning
    // something other than what the family that has enjoyed most spent,
    // switches to that amount.
    copy(game, res) {
      const plan = game.plan.slice(), events = [];
      const top = argBest(game.treats);
      const target = nearStep(res.seats[top].spend);
      let low = -1;
      for (let i = 1; i < N; i++) {
        if (gone(game, i)) continue;
        if (Math.abs(plan[i] - target) < EPS) continue;
        if (low < 0 || game.treats[i] < game.treats[low]) low = i;
      }
      if (low > 0) {
        events.push({ type: 'copy', seat: low, from: top, was: plan[low], now: target });
        plan[low] = target;
      }
      return { plan, events };
    },
    // Spending from income: each family spends what came in last market day,
    // less the interest it will owe (Keynes's propensity to consume, with
    // nothing put aside).
    income(game) {
      return byIncome(game, () => 0);
    },
    // Careful: like spending from income, but while a family owes more than
    // it did at the start it also puts 2 aside to pay the bank back.
    careful(game) {
      return byIncome(game, d => d > RULES.startDebt + 0.5 ? RULES.aside : 0);
    },
    // Saving by what a family sees. Each family forecasts what every other
    // family will spend and expects a quarter of that, plus a fifth of what
    // the banker spends. It spends 4 + half of that income less its interest;
    // a saver spends 2 less.
    // - It starts saving when it owes more than twice the income it expects
    //   plus its tolerance, or when it sees a family paying down that owes at
    //   least 3 less than it does (you too).
    // - It stops when it owes no more than twice the income it expects; its
    //   tolerance then falls by 1.
    // - It gives up when, after its patience runs out, it owes no less than
    //   half a coin below where it began; it then spends normally for 8 market
    //   days, and its tolerance rises by 3.
    // A plan that changes without a change of mind says why (event 'plan',
    // why): the biggest of the pushes behind the change, in coins: the income
    // it expects ('income'), its interest ('interest'), or the bank, which
    // had held it back the day before and now lets it spend more, or holds it
    // back now ('limit').
    modes(game, res) {
      const M = MODES, plan = game.plan.slice(), events = [];
      const banker = RULES.rate * game.debt.reduce((a, d) => a + Math.max(d, 0), 0) + game.held;
      for (let i = 1; i < N; i++) {
        if (gone(game, i)) continue;
        const m = game.minds[i], d = game.debt[i];
        for (let j = 0; j < N; j++) if (j !== i) m.fc[j] += M.learn[i] * (res.seats[j].spend - m.fc[j]);
        const expect = m.fc.reduce((a, f, j) => j === i ? a : a + f, 0) / (N - 1) + banker / N;
        const comfortable = M.ratio * expect;
        let news = null;
        if (m.saving) {
          m.days += 1;
          if (d <= comfortable) {
            m.saving = false; m.tol = Math.max(M.tolMin, m.tol - M.tolDown);
            news = { why: 'done' };
          } else if (m.days >= M.patience[i] && d >= m.since - M.progress) {
            m.saving = false; m.rest = M.rest; m.tol += M.tolUp;
            news = { why: 'gave up', days: m.days };
          }
        } else if (m.rest > 0) {
          m.rest -= 1;
        } else {
          const model = res.seats.findIndex((s, j) => j !== i && s.repaid >= M.copyRepaid && game.debt[j] <= d - M.copyGap);
          if (d > comfortable + m.tol) news = { why: 'too much' };
          else if (model >= 0) news = { why: 'copy', from: model };
          if (news) { m.saving = true; m.since = d; m.days = 0; }
        }
        const interest = RULES.rate * Math.max(d, 0);
        const want = M.base + M.share * (expect - interest) - (m.saving ? M.aside : 0);
        // held to what the bank will allow tomorrow (held: below what it wants)
        const may = mayOf(game, i), held = Math.max(M.floor, want) > may + 0.5;
        const now = nearStep(Math.min(may, Math.max(M.floor, want)));
        if (news) events.push({ type: 'mode', seat: i, saving: m.saving, ...news, was: plan[i], now, held });
        else if (Math.abs(now - plan[i]) > EPS) {
          const up = now > plan[i] ? 1 : -1;
          const rp = ratePart(game, m, d);
          const push = {
            income: M.share * (expect - m.expect) * up,
            interest: M.share * (m.interest - interest - rp.part) * up,
            limit: up > 0 && m.held ? m.wish - plan[i] : 0,
            rate: M.share * rp.part * up,   // (last: on a tie at nothing, the reason stays what it was before)
          };
          const why = held ? 'limit' : Object.keys(push).reduce((a, b) => push[b] > push[a] ? b : a);
          events.push({ type: 'plan', seat: i, was: plan[i], now, expect: true, held, why, ...(why === 'rate' ? { rates: rp.rates } : {}) });
        }
        plan[i] = now;
        m.expect = expect; m.interest = interest; m.rate = RULES.rate; m.wish = Math.max(M.floor, want); m.held = held;
      }
      return { plan, events };
    },

    cuts(game, res) {
      const C = CUTS, plan = game.plan.slice(), events = [];
      const banker = RULES.rate * game.debt.reduce((a, d) => a + Math.max(d, 0), 0) + game.held;
      // what each family spent and took in `window` market days before (before day 1: 8 and 10)
      const then = game.history.length >= C.window ? game.history[game.history.length - C.window].seats : null;
      const cutOf = j => Math.round(res.seats[j].spend - (then ? then[j].spend : RULES.usual));
      const gainOf = j => Math.max(0, res.seats[j].income - (then ? then[j].income : RULES.startIncome));
      for (let i = 1; i < N; i++) {
        if (gone(game, i)) continue;
        const m = game.minds[i], d = game.debt[i], free = d <= EPS;
        for (let j = 0; j < N; j++) if (j !== i) m.fc[j] += C.learn[i] * (res.seats[j].spend - m.fc[j]);
        const expect = m.fc.reduce((a, f, j) => j === i ? a : a + f, 0) / (N - 1) + banker / N;
        let news = null, resting = false;
        if (free && m.cut < 0) { m.cut = 0; m.spell = false; news = { why: 'out' }; }
        if (m.rest > 0) { m.rest -= 1; resting = true; }
        else if (m.spell) {
          m.days += 1;
          m.extra += Math.max(0, res.seats[i].income - m.inc0);
          if (m.days >= C.patience[i] && (m.since - d) - m.extra < C.progress) {
            news = { why: 'gave up', days: m.days, fell: m.since - d };
            m.cut = 0; m.spell = false; m.rest = C.rest; resting = true;
          }
        }
        if (!resting && !free) {
          let model = -1;
          for (let j = 0; j < N; j++) {
            if (j === i || res.seats[j].repaid < C.copyRepaid - EPS || game.debt[j] > d - C.copyGap + EPS) continue;
            const c = cutOf(j);
            if (c >= 0 || c >= m.cut) continue;
            if (res.seats[j].repaid - gainOf(j) < C.copyRepaid - EPS) continue;
            if (model < 0 || res.seats[j].repaid > res.seats[model].repaid + EPS) model = j;
          }
          if (model >= 0) {
            if (!m.spell) { m.spell = true; m.since = d; m.days = 0; m.inc0 = res.seats[i].income; m.extra = 0; }
            m.cut = cutOf(model);
            news = { why: 'copy', from: model };
          }
        }
        planWithCut(game, i, C, expect, news, plan, events);
      }
      return { plan, events };
    },

    trust(game, res) {
      const C = TRUST, plan = game.plan.slice(), events = [], more = !!game.copyMore;
      const banker = bankerExpect(game);

      const quiet = j => bankOn(game) && game.bank.quiet[j] > 0;

      ensureUsual(game);
      const U = game.usual, r = 1 / Math.max(1, C.window);
      noteCuts(game, res.seats);

      const cutOf = j => Math.round(res.seats[j].paid - U[j].paid);

      const thrift = j => thriftOf(res.seats[j], U[j]);
      const cutSeen = j => !more ? cutOf(j) : thrift(j) > EPS ? -Math.max(1, floorStep(thrift(j))) : 0;

      const fullOf = j => more ? cutSeen(j) : game.cutFrom[j] != null ? Math.min(cutOf(j), Math.round(res.seats[j].paid - game.cutFrom[j])) : cutOf(j);

      const paidDownAll = s => s.income - s.paid - s.interest;
      // how much of each coin a family cut went to paying down (null: no cut)
      const seen = res.seats.map((s, j) => {
        if (gone(game, j)) return null;
        const c = cutSeen(j);
        if (c >= 0) return null;
        if (more) return Math.min(1, thrift(j));
        const rose = s.repaid - U[j].repaid, gain = Math.max(0, s.income - U[j].income);
        return (rose - gain) / -c;
      });

      const UP = C.raise > EPS;

      const upOf = j => game.upFrom[j] != null ? Math.max(cutOf(j), Math.round(res.seats[j].paid - game.upFrom[j])) : cutOf(j);
      const back = res.seats.map((s, j) => {
        if (!UP || gone(game, j)) return null;
        const c = cutOf(j);
        if (c <= 0) return null;
        const fell = U[j].downAll - paidDownAll(s), loss = Math.max(0, U[j].income - s.income);
        return 1 - (fell - loss) / c;
      });

      const owed = j => game.debt[j] + res.seats[j].repaid > EPS;

      const paidOk = j => U[j].repaid + r * (res.seats[j].repaid - U[j].repaid) >= C.gap * r - EPS;
      const paidDay = j => (U[j].thrift || 0) + r * (thrift(j) - (U[j].thrift || 0));
      const k = hereCount(game);
      const taxNow = stateTaxRate(game), govExp = stateExpect(game);
      for (let i = firstBot(game); i < N; i++) {
        if (gone(game, i)) continue;
        const m = game.minds[i], d = game.debt[i], free = d <= EPS, learn = par(game, C, 'learn', i);
        if (m.up == null) m.up = 0;
        for (let j = 0; j < N; j++) if (j !== i && !gone(game, j)) m.fc[j] += learn * (res.seats[j].spend - m.fc[j]);
        const grossExpect = (k > 1 ? m.fc.reduce((a, f, j) => j === i || gone(game, j) ? a : a + f, 0) / (k - 1) : 0) + (banker + govExp) / k;
        const expect = grossExpect * (1 - taxNow);
        const counts = j => j !== i && seen[j] != null && owed(j)
          && (more ? paidDay(j) - paidDay(i) >= C.gap * r - EPS
            : paidOk(j) && !quiet(j));
        const countsUp = j => j !== i && back[j] != null && !quiet(j);
        let sum = 0, n = 0, sumU = 0, nU = 0;
        for (let j = 0; j < N; j++) { if (counts(j)) { sum += seen[j]; n += 1; } if (countsUp(j)) { sumU += back[j]; nU += 1; } }
        if (m.cut < 0) {
          m.days += 1;
          sum += ((res.seats[i].repaid - m.rep0) - Math.max(0, res.seats[i].income - m.inc0)) / -m.cut; n += 1;
        }
        if (m.cut > 0) {
          m.days += 1;
          sumU += 1 - ((m.rep0 - paidDownAll(res.seats[i])) - Math.max(0, m.inc0 - res.seats[i].income)) / m.cut; nU += 1;
        }
        if (n > 0) m.conf += learn * (sum / n - m.conf);
        if (nU > 0) m.up += learn * (sumU / nU - m.up);
        const start = par(game, C, 'start', i), stop = par(game, C, 'stop', i);
        let news = null;
        if (free && m.cut < 0) { m.cut = 0; news = { why: 'out' }; }
        else if (m.cut < 0 && m.conf < stop) { news = { why: 'gave up', days: m.days, fell: m.since - d, conf: m.conf }; m.cut = 0; }
        else if (m.cut > 0 && m.up < stop) { news = { why: 'gave up', up: true, days: m.days, conf: m.up }; m.cut = 0; }
        const mayCut = !free && m.conf >= start, mayUp = UP && m.up >= start;
        if (mayCut && (!mayUp || m.conf >= m.up)) {
          let model = -1;
          for (let j = 0; j < N; j++) {
            if (!counts(j) || fullOf(j) >= Math.min(m.cut, 0)) continue;
            if (model < 0 || (more ? paidDay(j) > paidDay(model) + EPS : seen[j] > seen[model] + EPS)) model = j;
          }
          if (model >= 0) {
            // a new cut: what it pays down and takes in on its last day without it
            if (m.cut >= 0) { m.rep0 = res.seats[i].repaid; m.inc0 = res.seats[i].income; m.since = d; m.days = 0; }
            m.cut = fullOf(model);
            news = { why: 'copy', from: model, conf: m.conf };
          }
        } else if (mayUp) {
          let model = -1;
          for (let j = 0; j < N; j++) {
            if (!countsUp(j) || upOf(j) <= Math.max(m.cut, 0) || m.cut >= C.raise - EPS) continue;
            if (model < 0 || back[j] > back[model] + EPS) model = j;
          }
          if (model >= 0) {
            // a new raise: what it pays down and takes in on its last day without it
            if (m.cut <= 0) { m.rep0 = paidDownAll(res.seats[i]); m.inc0 = res.seats[i].income; m.since = d; m.days = 0; }
            m.cut = Math.max(1, Math.min(upOf(model), C.raise, Math.max(m.cut, 0) + C.raiseStep));
            news = { why: 'copy', up: true, from: model, conf: m.up };
          }
        }
        planWithCut(game, i, C, expect, news, plan, events);
      }
      moveUsual(game, res.seats);
      return { plan, events };
    },
  };

  function ratePart(game, m, d, i) {
    const was = m.rate, now = rateOf(game, i);
    if (was == null || (bankOn(game) && !game.bank.open) || Math.abs(was - now) < 1e-12) return { part: 0, rates: [now, now] };
    return { part: (was - now) * Math.max(d, 0), rates: [was, now] };
  }
  // What a family means to spend under 'cuts' and 'trust', given its cut
  // (m.cut) and the income it expects, with the news of a change of mind or
  // else why the plan changed (event 'plan').
  function planWithCut(game, i, C, expect, news, plan, events) {
    const m = game.minds[i], d = game.debt[i], free = d <= EPS;
    m.saving = m.cut < 0;
    m.raising = m.cut > 0;
    const interest = interestOf(game, d, i);
    // (a setting the same for every family, or one per seat)
    const base = par(game, C, 'base', i), share = par(game, C, 'share', i);
    const satCap = C.satisfice > EPS ? C.satisfice : Infinity;

    const cashOnHand = free && owesNb(game, i) <= EPS && satCap < Infinity ? Math.min(satCap, floorStep(heldOf(game, i))) : 0;
    const effInc = free ? Math.max(expect, cashOnHand) : expect;
    const normal = free ? effInc : base + share * (expect - interest);
    const baseWant = Math.min(satCap, normal);
    const want = Math.min(satCap, baseWant + m.cut);
    // held to what the bank will allow tomorrow (held: below what it wants)
    const wishNow = Math.max(C.floor, want);
    const may = mayOf(game, i), held = wishNow > may + 0.5;
    const now = wishStep(game, Math.min(may, wishNow));
    const swTo = m._switchedTo;
    if (m._switchedTo != null) delete m._switchedTo;
    if (news) events.push({ type: 'mode', seat: i, saving: m.saving, ...(m.raising ? { raising: true } : {}), ...news, was: plan[i], now, held });
    else if (Math.abs(now - plan[i]) > EPS) {
      const up = now > plan[i] ? 1 : -1;
      let why;
      if (held) why = 'limit';
      else if (free !== m.free && (free ? up > 0 : up < 0)) why = free ? 'free' : 'owe';
      else {
        const rp = ratePart(game, m, d, i);
        const nowTax = stateTaxRate(game), wasTax = m.taxRate != null ? m.taxRate : 0;
        const grossNow = nowTax < 1 - EPS ? expect / (1 - nowTax) : expect;
        const tp = Math.abs(nowTax - wasTax) > 1e-12 ? grossNow * (wasTax - nowTax) : 0;
        const wasEff = m.effInc != null ? m.effInc : m.expect;
        const push = {
          income: (free ? 1 : share) * (effInc - wasEff - tp) * up,
          interest: free ? 0 : share * (m.interest - interest - rp.part) * up,
          limit: up > 0 && m.held ? m.wish - plan[i] : 0,
          rate: free ? 0 : share * rp.part * up,
          tax: (free ? 1 : share) * tp * up,
        };
        why = Object.keys(push).reduce((a, b) => push[b] > push[a] ? b : a);

        const two = push.income + push.interest;
        if ((why === 'income' || why === 'interest') && push.income > 0 && push.interest > 0
          && Math.min(push.income, push.interest) >= two / 3 - EPS) why = 'both';

        if (why !== 'both' && push[why] <= EPS) why = 'chance';
        else if (why !== 'limit' && (wishNow - m.wish) * up <= EPS) why = 'chance';
      }
      const nowTax = stateTaxRate(game), wasTax = m.taxRate != null ? m.taxRate : 0;
      events.push({ type: 'plan', seat: i, was: plan[i], now, expect: true, held, why,
        ...(why === 'rate' ? { rates: ratePart(game, m, d, i).rates, bank: bankOf(game, i), ...(swTo != null ? { switched: swTo } : {}) } : {}),
        ...(why === 'tax' ? { taxes: [wasTax, nowTax] } : {}) });
    }

    const pinned = !free && expect - interest < C.floor - EPS && !held && Math.abs(now - nearStep(C.floor)) < EPS;
    if (pinned && !m.pinned) events.push({ type: 'floor', seat: i, expect, interest, floor: C.floor, now });
    m.pinned = pinned;
    plan[i] = now;
    m.expect = expect; m.effInc = effInc; m.interest = interest; m.rate = rateOf(game, i); m.taxRate = stateTaxRate(game); m.wish = wishNow; m.held = held; m.free = free;
  }
  function byIncome(game, aside) {
    const plan = game.plan.slice(), events = [];
    for (let i = 1; i < N; i++) {
      if (gone(game, i)) continue;
      const d = game.debt[i], put = aside(d);
      const now = nearStep(game.last[i] - RULES.rate * Math.max(d, 0) - put);
      if (Math.abs(now - plan[i]) > EPS) events.push({ type: 'plan', seat: i, was: plan[i], now, aside: put });
      plan[i] = now;
    }
    return { plan, events };
  }


  function usualStart() { return { paid: RULES.usual, repaid: 0, income: RULES.startIncome, downAll: 0 }; }
  const inTown = s => !!s && s.state !== 'gone';

  const thriftOf = (s, u) => s.repaid - Math.max(0, s.income - u.income);
  const paidOf = s => s.paid != null ? s.paid : s.spend;
  function noteCuts(game, seats) {
    for (let j = 0; j < N; j++) {
      if (!inTown(seats[j])) continue;
      const c = Math.round(paidOf(seats[j]) - game.usual[j].paid);
      if (c <= -1) { if (game.cutFrom[j] == null) game.cutFrom[j] = game.usual[j].paid; }
      else game.cutFrom[j] = null;
      if (c >= 1) { if (game.upFrom[j] == null) game.upFrom[j] = game.usual[j].paid; }
      else game.upFrom[j] = null;
    }
  }
  // the evening's last step: the averages take in the day, 1/window of the way
  function moveUsual(game, seats) {
    const r = 1 / Math.max(1, TRUST.window);
    for (let j = 0; j < N; j++) {
      const s = seats[j], u = game.usual[j];
      if (!inTown(s)) continue;
      if (game.copyMore) u.thrift = (u.thrift || 0) + r * (thriftOf(s, u) - (u.thrift || 0));
      u.paid += r * (paidOf(s) - u.paid);
      u.repaid += r * (s.repaid - u.repaid);
      u.income += r * (s.income - u.income);
      u.downAll += r * ((s.income - paidOf(s) - s.interest) - u.downAll);
    }
  }

  function ensureUsual(game) {
    if (game.usual && game.cutFrom && game.upFrom) return;
    game.usual = Array.from({ length: N }, () => usualStart()); game.cutFrom = Array(N).fill(null); game.upFrom = Array(N).fill(null);
    for (const h of game.history || []) { noteCuts(game, h.seats); moveUsual(game, h.seats); }
  }
  function newGame(opts = {}) {
    return {
      round: 0,
      bots: BOTS[opts.bots] ? opts.bots : 'income',
      ...(opts.copy === 'paidMore' ? { copyMore: true } : {}),
      limit: opts.limit === 'evening' ? 'evening' : 'morning',
      cap: opts.cap === true ? RULES.make : Math.max(0, +opts.cap || 0),   // what a stall can make; 0: no cap
      held: 0,                                   // coins handed back to the banker, spent the next market day
      debt: Array(N).fill(RULES.startDebt),      // negative = coins held
      last: Array(N).fill(RULES.startIncome),    // last market day's income
      treats: Array(N).fill(0),                  // goods enjoyed so far
      plan: Array(N).fill(RULES.usual),          // what each means to spend next
      // what each computer player has seen and decided
      minds: Array.from({ length: N }, (_, i) => ({
        fc: Array(N).fill(RULES.usual),          // what it expects each family to spend
        saving: false, since: 0, days: 0,        // saving since owing `since`, for `days`
        rest: 0, tol: MODES.tolerance[i],        // market days left after giving up; tolerance
        // what its last plan rested on: the income it expected, its interest,
        // what it wished to spend and whether the bank held it back (the
        // first plan, 8, expects 10)
        expect: RULES.startIncome, interest: RULES.rate * RULES.startDebt, wish: RULES.usual, held: false,

        cut: 0, spell: false, inc0: 0, extra: 0, free: false, conf: TRUST.conf[i], rep0: 0, up: TRUST.conf[i], raising: false
      })),
      history: [],

      usual: Array.from({ length: N }, () => usualStart()), cutFrom: Array(N).fill(null), upFrom: Array(N).fill(null),
      seat0: 'you',
      ...(opts.bank ? { bank: newBank(opts.bank) } : {}),
      lend: newLend(opts.lend || {}),
      gov: newGov(opts.gov)
    };
  }

  function bankRatioSpec(game) {
    const B = bankOn(game) ? game.bank : null;
    const startLoans = N * RULES.startDebt;
    const E0 = B ? B.E0 : 0;
    const targetRatio = B && B.targetRatio != null ? B.targetRatio : (startLoans > EPS ? E0 / startLoans : 0);
    const lo = B && B.bandLow != null ? Math.max(0, B.bandLow / 100)
      : Math.max(0, targetRatio - (B && B.under != null ? Math.max(0, B.under / 100) : Math.min(0.02, targetRatio * 0.25)));
    const hi = B && B.bandHigh != null ? Math.max(lo, B.bandHigh / 100)
      : Math.max(lo, targetRatio + Math.max(0, (B && B.over != null ? B.over : 5) / 100));
    const saveStop = Math.min(hi, lo + Math.min(0.02, (hi - lo) * 0.5));
    const extraStop = Math.max(lo, hi - Math.min(0.03, (hi - lo) * 0.5));
    const minEq = Math.min(E0, Math.max(TRUST.floor, 6));
    const loans = bankBooks(game, 0).loans;
    const eq = equity(game, 0);
    const ratio = loans > EPS ? eq / loans : (eq > EPS ? Infinity : 0);
    return { targetRatio, lo, hi, saveStop, extraStop, lowBand: Math.max(0, saveStop - lo), band: Math.max(0, hi - saveStop), minEq, loans, eq, ratio };
  }
  function bankerPlanA(game, dueToday) {
    const B = bankOn(game) ? game.bank : null;
    const cap = spendCap();
    if (!B) return Math.min(cap, dueToday);
    if (!B.open) return 0;
    const floor = Math.min(bankerLeast(), cap);
    if (B.human) return Math.min(cap, Math.max(floor, Math.min(B.choice == null ? dueToday : B.choice, Math.max(bankMax(game), floor))));
    if (B.ratioTarget === false) return Math.min(cap, Math.max(floor, dueToday));
    const { saveStop, extraStop, hi, minEq, loans, eq } = bankRatioSpec(game);
    if (hi <= EPS && saveStop <= EPS) return Math.min(cap, Math.max(floor, dueToday));
    if (B.saving) {
      const goal = saveStop * loans;
      const keep = Math.min(B.keep, Math.max(0.5, goal - eq));
      return Math.min(cap, Math.max(floor, dueToday - keep));
    }
    if (B.extra) {
      const floorE = Math.max(minEq, extraStop * loans);
      const excess = Math.max(0, eq - floorE);
      const add = Math.min(3, 0.35 * excess, Math.max(0, eq - minEq));
      return Math.min(cap, Math.max(floor, dueToday + add));
    }
    return Math.min(cap, Math.max(floor, dueToday));
  }
  function updateBankerStance(game, written = 0) {
    const B = bankOn(game) ? game.bank : null;
    if (!B || !B.open || B.human) return;
    if (B.ratioTarget === false) { B.saving = false; B.extra = false; return; }
    const { lo, hi, saveStop, extraStop, minEq, loans, eq } = bankRatioSpec(game);
    if (hi <= EPS && lo <= EPS) { B.saving = false; B.extra = false; return; }
    const enterSave = written > 0 ? saveStop * loans - EPS : lo * loans - EPS;
    if (loans > EPS && eq < enterSave) { B.saving = true; B.extra = false; }
    else if (B.saving && (loans <= EPS || eq >= saveStop * loans - EPS)) { B.saving = false; }
    if (!B.saving) {
      const upper = Math.max(minEq + 0.5, hi * loans + 0.5);
      const stopExtra = Math.max(minEq, extraStop * loans) + 0.25;
      if (eq > upper) B.extra = true;
      else if (B.extra && eq <= stopExtra) B.extra = false;
    }
  }

  function newBank(o = {}) {
    const naturalE0 = N * (RULES.startDebt - RULES.startIncome);
    const hasStartEq = o.startEquity != null && isFinite(+o.startEquity) && o.canFail !== false;
    const E0 = hasStartEq ? Math.max(0, +o.startEquity) : naturalE0;
    const res0 = hasStartEq ? E0 - naturalE0 : 0;
    const startLoans = N * RULES.startDebt;
    const targetRatio = o.targetRatio != null && isFinite(+o.targetRatio) ? Math.max(0, +o.targetRatio) : (startLoans > EPS ? E0 / startLoans : 0);
    const seed = (o.seed != null ? +o.seed : Math.floor(Math.random() * 4294967296)) | 0;
    return {
      on: true, open: true,
      ...(o.canFail === false ? { canFail: false } : {}),
      E0,                                        // starting bank equity (where the bank began, after a takeover too)
      targetRatio,
      ...(o.bandLow != null && isFinite(+o.bandLow) ? { bandLow: Math.max(0, +o.bandLow) } : {}),
      ...(o.bandHigh != null && isFinite(+o.bandHigh) ? { bandHigh: Math.max(0, +o.bandHigh) } : {}),
      ...(o.ratioTarget === false ? { ratioTarget: false } : {}),
      saving: false,                             // computer banker retaining interest below calm band
      extra: false,
      keep: o.keep != null ? +o.keep : 5, under: o.under != null ? Math.max(0, +o.under) : 2, over: o.over != null ? Math.max(0, +o.over) : 5,
      cut: o.cut != null ? +o.cut : 6,           // a debt at the limit is written off down to the limit less this (the fixed rule)
      flex: o.flex != null ? !!o.flex : true,
      buffer: o.buffer != null ? +o.buffer : 1,
      need: o.need != null ? +o.need : 0,
      quietDays: o.quiet != null ? +o.quiet : 5, quiet: Array(N).fill(0),
      last: RULES.rate * RULES.startDebt * N,    // what the banker spent the day before (before day 1: the interest)
      human: false, choice: null, s0: null,      // you are the banker: what you spend today; seat 0's settings
      written: 0, falls: 0,                      // coins written off and defaults so far
      failed: false, cancelled: 0,               // failed tonight; loans cancelled when the bank was closed
      seed, rng: seed,                           // the chance generator: what it began from, and where it is
      rate: null,
      openRate: RULES.rate,
      ...(o.stateRate != null && isFinite(+o.stateRate) ? { stateRate: Math.max(0, +o.stateRate), govRate: Math.max(0, +o.stateRate) } : { stateRate: null, govRate: null }),

      baseRate: Math.max(0.10, RULES.rate),
      res0, res: res0, of: Array(N).fill(0), stateOf: 0, stateSwitchCool: 0,
      repA: Array(N).fill(RULES.rate), repB: Array(N).fill(RULES.rate), switchCool: Array(N).fill(0),
      heat: 0, rumour: false, rival: null, rivalCount: 0,
      ...(o.rivalMatch != null ? { rivalMatch: !!o.rivalMatch } : {}),
      ...(o.rivalEquity != null && isFinite(+o.rivalEquity) ? { rivalEquity: Math.max(1, +o.rivalEquity) } : {}),
      ...(o.rivalLeast != null && isFinite(+o.rivalLeast) ? { rivalLeast: Math.max(1, +o.rivalLeast) } : {}),
      ...(o.rivalThreshold != null && isFinite(+o.rivalThreshold) ? { rivalThreshold: Math.max(1, +o.rivalThreshold) } : {}),
      ...(o.rivalFloor != null && isFinite(+o.rivalFloor) ? { rivalFloor: Math.max(1, +o.rivalFloor) } : {}),
      ...(o.rivalEnter != null && isFinite(+o.rivalEnter) ? { rivalEnter: Math.max(1, Math.round(+o.rivalEnter)) } : {}),
      ...(o.rivalEnabled === false ? { rivalEnabled: false } : {}),
    };
  }

  // States: 'spend' as planned, 'limit' held below the plan by the bank's
  // limit, 'out' out of debt before the day.
  function playRound(game, youSpend, opts = null) {
    const B = bankOn(game) ? game.bank : null;
    if (B) ensureRivalState(game);
    const R = rivalOpen(game) ? B.rival : null;
    const G = stateOn(game) ? game.state : null;
    const startGross = G ? Math.max(0, G.debt || 0) + bondTotal(game) : 0;
    const sCap = spendCap();

    if (G && G.human) {
      if (youSpend != null) G.choice = Math.max(0, nearStep(+youSpend || 0));
      if (opts && opts.stim != null) G.stimChoice = Math.max(0, Math.min(Math.min(STIM_MAX, sCap), Math.round(+opts.stim || 0)));
    }
    else if (B && B.human) { if (youSpend != null) B.choice = nearStep(+youSpend || 0); }
    else if (youSpend != null) game.plan[0] = nearStep(+youSpend || 0);
    game.plan[0] = Math.max(game.plan[0], leastOf(game));
    ensureLend(game);
    const here = Array.from({ length: N }, (_, i) => !gone(game, i)), K = here.filter(Boolean).length, per = K > 1 ? 1 / (K - 1) : 0;
    let govWant = 0, stimWant = 0;
    if (G) {
      if (G.human) {
        govWant = Math.max(0, G.choice != null ? G.choice : floorStep(Math.max(0, (G.lastTax || 0) - stateDue(game))));
        stimWant = Math.max(0, Math.min(Math.min(STIM_MAX, sCap), Math.round(G.stimChoice || 0)));
      } else {
        const aiSt = aiStateStep(game);
        govWant = aiSt.spend; stimWant = aiSt.stim;
      }
    }
    const govPlan = !G ? 0 : Math.min(stateMay(game), sCap, Math.max(stateLeast(game), govWant));
    const stimPlan = !G ? 0 : Math.min(stateStimMax(game, govPlan), Math.max(0, Math.floor(stimWant + EPS)));
    if (G) G.stimChoice = 0;   // one-day deliberate transfer: reset to 0 after dispatching
    const govNeed = !G ? 0 : Math.max(0, govPlan + K * stimPlan + stateDue(game) - tillOf(game));
    const govRefi = !G || (B && !B.open) || !(bondRate(game) < stateRateOf(game) - EPS) ? 0
      : Math.max(0, Math.max(0, G.debt || 0) - Math.max(0, tillOf(game) - (govPlan + K * stimPlan + stateDue(game))));
    const morning = lendMorning(game, govNeed, govRefi);
    // Re-clamp against post-lendMorning till & bondDue so closed-bank bondholders are always paid before anything beyond 4¤
    const govPaid = !G ? 0 : Math.min(stateMay(game), sCap, Math.max(stateLeast(game), govWant));
    const stimEach = !G ? 0 : Math.min(stateStimMax(game, govPaid), Math.max(0, Math.floor(stimWant + EPS)));
    const stimTotal = K * stimEach;
    game.plan[0] = Math.max(game.plan[0], leastOf(game));
    const debt = game.debt, want = game.plan.map((w, i) => gone(game, i) ? 0 : w);
    const closedB = !!(B && !B.open);
    // Opening interest computed before today's stimulus checks so tax-funded checks incur zero phantom interest.
    // In receivership (closedB), borrowers pay interest capped above subsistence, distributed pro rata to depositors.
    const interest = debt.map((d, i) => interestOf(game, d, i));
    const govInt = stateInterest(game);
    let banker = closedB ? 0 : (stateBankOf(game) === 0 ? govInt : 0);
    let bankerB = closedB ? 0 : (stateBankOf(game) === 1 ? govInt : 0);
    if (!closedB) for (let i = 0; i < N; i++) { if (bankOf(game, i) === 1) bankerB += interest[i]; else banker += interest[i]; }
    const runoffTotal = closedB ? interest.reduce((a, x) => a + x, 0) : 0;
    const runoffW = closedB ? Array.from({ length: N }, (_, i) => here[i] ? heldOf(game, i) : 0) : null;
    const runoffWsum = runoffW ? runoffW.reduce((a, x) => a + x, 0) : 0;
    const runoffIn = Array.from({ length: N }, (_, i) => runoffTotal > EPS && runoffWsum > EPS ? runoffTotal * runoffW[i] / runoffWsum : 0);

    const startGovDebt = G ? (G.debt || 0) : 0;
    const preDebt = debt.slice();
    const stimSpent = Array(N).fill(0);
    if (G && stimEach > EPS) {
      const fl = nearStep(TRUST.floor), fb = firstBot(game);
      for (let i = 0; i < N; i++) {
        if (!here[i]) continue;
        if (i >= fb) {
          const baseW = want[i];
          let boost = 0;
          if (baseW <= fl + EPS) {
            pay(game, 'state', i, stimEach);
            boost = Math.min(stimEach, Math.max(0, sCap - baseW));
          } else {
            const toDebt = Math.min(stimEach, Math.max(0, preDebt[i]));
            const rem = stimEach - toDebt;
            if (closedB && toDebt > EPS) {
              pay(game, 'state', i, toDebt, { payDown: true });
              if (rem > EPS) pay(game, 'state', i, rem);
            } else {
              pay(game, 'state', i, stimEach);
            }
            if (rem > EPS) boost = Math.min(rem, Math.max(0, sCap - baseW));
          }
          stimSpent[i] = Math.max(0, floorStep(boost));
          if (stimSpent[i] > EPS) want[i] = nearStep(baseW + stimSpent[i]);
        } else {
          pay(game, 'state', i, stimEach);
        }
      }
    }
    // what each hands over at the stalls: the families as much as their bank (and wellbeing cap sCap)
    // allows, each banker their interest and coins handed back up to sCap (excess interest adds to equity)
    const paid = want.map((w, i) => here[i] ? Math.min(w, mayOf(game, i), sCap) : 0);
    const dueToday = banker + game.held;      // Bank 1's interest (families + State) and coins handed back the day before
    const bankerPaid = bankerPlanA(game, dueToday);
    const dueBToday = R ? bankerB + (R.held || 0) : 0;
    const bankerPaidB = R ? Math.min(sCap, R.saving ? Math.min(bankerLeast(), sCap) : Math.max(Math.min(bankerLeast(), sCap), dueBToday)) : 0;
    const totalBankerPaid = bankerPaid + bankerPaidB;
    const tau = stateTaxRate(game);
    // a stall asked for more than it can make gives every buyer the same
    // share of what it spent there, and the rest back
    const stalls = Array.from({ length: N }, (_, j) => {
      if (!here[j]) return { asked: 0, sold: 0, share: 1 };
      const asked = paid.reduce((a, s, i) => i === j ? a : a + s, 0) * per + (totalBankerPaid + govPaid) / K;
      const share = game.cap && asked > game.cap + EPS ? game.cap / asked : 1;
      return { asked, sold: share < 1 ? game.cap : asked, share };
    });
    const got = paid.map((s, i) => stalls.map((st, j) => i === j || !here[j] ? 0 : s * per * st.share));
    const back = paid.map((s, i) => stalls.reduce((a, st, j) => i === j || !here[j] ? a : a + s * per * (1 - st.share), 0));
    const spend = paid.map((s, i) => s - back[i]);
    game.held = stalls.reduce((a, st, j) => here[j] ? a + bankerPaid / K * (1 - st.share) : a, 0);
    if (R) R.held = stalls.reduce((a, st, j) => here[j] ? a + bankerPaidB / K * (1 - st.share) : a, 0);
    const spendA = bankerPaid - game.held, spendB = R ? bankerPaidB - R.held : 0;
    const govBack = G ? stalls.reduce((a, st, j) => here[j] ? a + govPaid / K * (1 - st.share) : a, 0) : 0;
    const govSpend = govPaid - govBack;
    const total = spend.reduce((a, b) => a + b, 0);

    const grossIncome = stalls.map(st => st.sold);
    const taxEach = grossIncome.map(g => tau * g);
    const income = grossIncome.map((g, j) => g - taxEach[j]);
    const taxTotal = taxEach.reduce((a, x) => a + x, 0);

    const LO = game.lend.owed, lr = game.lend.rate, br = bondRate(game);
    const lendIn = Array(N).fill(0), lendOut = Array(N).fill(0), bondIn = Array(N).fill(0);
    let bondPaid = 0, bondUnpaid = 0;
    for (let j = 0; j < N; j++) {
      if (!here[j]) continue;
      const due = lr * owesNb(game, j);
      if (!(due > EPS)) continue;
      const pays = closedB ? Math.min(due, Math.max(0, heldOf(game, j) - interest[j] - spend[j])) : due, ratio = pays / due;
      lendOut[j] = pays;
      for (let i = 0; i < N; i++) if (LO[i][j] > EPS) { const d = lr * LO[i][j]; lendIn[i] += d * ratio; LO[i][j] += d * (1 - ratio); }
    }
    if (G) {
      const due = bondDue(game);
      if (due > EPS) {
        bondPaid = closedB ? Math.min(due, Math.max(0, (G.lastTax || 0) + Math.max(0, -startGovDebt) - stimTotal - govSpend)) : due;
        bondUnpaid = due - bondPaid;
        const ratio = bondPaid / due;
        for (let i = 0; i < N; i++) if (G.bonds[i] > EPS) { const d = br * G.bonds[i]; bondIn[i] += d * ratio; G.bonds[i] += d * (1 - ratio); }
      }
    }
    for (let i = 0; i < N; i++) income[i] += lendIn[i] + bondIn[i] + runoffIn[i];

    const events = [];
    if (G && stimEach > EPS) events.push({ type: 'stimulus', each: stimEach, total: stimTotal, count: K });
    stalls.forEach((st, j) => { if (st.share < 1) events.push({ type: 'short', seat: j, asked: st.asked, made: game.cap, share: st.share }); });
    const seats = spend.map((s, i) => {

      if (!here[i]) return { name: RULES.names[i], spend: 0, paid: 0, back: 0, got: got[i], want: 0, income: 0, interest: 0, repaid: 0, debt: debt[i],
        treats: game.treats[i], state: 'gone', ...(B ? { paidDown: 0 } : {}) };
      const state = paid[i] < Math.min(want[i], sCap) - EPS ? 'limit' : debt[i] <= EPS ? 'out' : 'spend';
      const before = debt[i];
      // (a bank that can fail) settled against the takings waiting from the day before
      debt[i] = before + s + interest[i] + lendOut[i] - (B ? game.last[i] : income[i]);
      game.treats[i] += s;
      if (preDebt[i] > EPS && debt[i] <= EPS) events.push({ type: 'free', seat: i });
      if (preDebt[i] <= EPS && debt[i] > EPS) events.push({ type: 'owe', seat: i });
      const lim = limitOf(game, i);
      if (preDebt[i] <= lim + EPS && debt[i] > lim + EPS) events.push({ type: 'over', seat: i, debt: debt[i], limit: lim });
      if (state === 'limit') events.push({ type: 'limit', seat: i, want: want[i], spend: paid[i], limit: lim });
      return {
        name: RULES.names[i], spend: s, paid: paid[i], back: back[i], got: got[i], want: want[i], income: income[i], interest: interest[i],
        ...(G ? { grossIncome: grossIncome[i], tax: taxEach[i] } : {}),
        repaid: income[i] - s - interest[i] - lendOut[i],   // negative: the shortfall added to the debt
        ...(lendIn[i] || lendOut[i] || bondIn[i] || runoffIn[i] ? { lendIn: lendIn[i], lendOut: lendOut[i], bondIn: bondIn[i], ...(runoffIn[i] > EPS ? { runoffIn: runoffIn[i] } : {}) } : {}),
        ...(stimEach > EPS ? { stimulus: stimEach, stimSpent: stimSpent[i], stimToDebt: stimEach - stimSpent[i] } : {}),
        debt: debt[i], treats: game.treats[i], state,
        limit: lim,
        ...(B ? { paidDown: before - debt[i], ...(R ? { bank: bankOf(game, i) } : {}) } : {})
      };
    });
    game.last = income;
    let stateSummary = null;
    if (G) {
      G.debt = (G.debt || 0) + govSpend + govInt + bondPaid - (G.lastTax || 0);

      let bondRepaid = 0;
      const surplus = (G.lastTax || 0) - govSpend - stimTotal - govInt - bondPaid, b0 = bondTotal(game);
      if (surplus > EPS && b0 > EPS) {
        bondRepaid = Math.min(b0, surplus * b0 / (b0 + Math.max(0, startGovDebt)));
        for (let i = 0; i < N; i++) if (G.bonds[i] > EPS) { const x = bondRepaid * G.bonds[i] / b0; G.bonds[i] -= x; pay(game, 'state', i, x); if (seats[i]) seats[i].debt = debt[i]; }
      }
      const paidDownGov = startGovDebt - G.debt;
      G.lastTax = taxTotal;
      G.lastSpend = govSpend;
      G.lastPaid = govPaid;
      G.lastStim = stimEach;
      G.lastStimTotal = stimTotal;
      G.stimTotal = (G.stimTotal || 0) + stimTotal;
      G.treats = (G.treats || 0) + govSpend;
      stateSummary = { spend: govSpend, paid: govPaid, back: govBack, tax: taxTotal, taxRate: tau, interest: govInt, rate: stateRateOf(game),
        stimEach, stimulus: stimTotal, stimTotal: G.stimTotal,
        bonds: bondTotal(game), bondRate: br, bondPaid, bondUnpaid, bondRepaid, borrowedTown: morning.took,
        debt: G.debt, delta: G.debt - startGovDebt, start: startGross, paidDown: paidDownGov, human: !!G.human, treats: G.treats,
        why: G.human ? null : G.why || null };
    }
    game.round += 1;


    if (R) {
      let inB = 0, outB = spendB;
      for (let i = 0; i < N; i++) if (here[i] && bankOf(game, i) === 1) { inB += income[i]; outB += spend[i] + lendOut[i]; }
      if (G && stateBankOf(game) === 1) { inB += taxTotal; outB += govSpend + bondPaid; }
      const flowB = inB - outB;
      B.res -= flowB;
      R.res += flowB;
    }


    let written = 0, writtenB = 0, eq = null, rivalSummary = null;
    if (B) {
      B.last = spendA;
      if (B.open) {
        for (let i = 0; i < N; i++) {
          if (B.quiet[i] > 0) B.quiet[i] -= 1;
          if (!here[i] || B.canFail === false) continue;

          const bIdx = bankOf(game, i), rSeat = rateOf(game, i);
          const lim = limitOf(game, i);
          const carry = rSeat > 0 ? Math.max(0, (game.last[i] - TRUST.floor) / rSeat) : lim;
          const carryLim = rSeat > 0 ? Math.max(0, carry - B.buffer) : lim;
          const owes = rSeat > 0 ? debt[i] > EPS && game.last[i] - rSeat * debt[i] < TRUST.floor - EPS : debt[i] > lim - 1e-6;
          if (owes) {
            const target = rSeat > 0 ? carryLim : lim - B.cut;
            const w = Math.ceil(debt[i] - target - EPS);
            if (w <= 0) continue;
            debt[i] -= w; seats[i].debt = debt[i]; seats[i].written = w;
            B.quiet[i] = B.quietDays;
            if (bIdx === 1 && R) { writtenB += w; R.written += w; R.falls += 1; }
            else { written += w; B.written += w; B.falls += 1; }
            events.push({ type: 'default', seat: i, written: w, debt: debt[i], limit: target, carry, ...(R ? { bank: bIdx } : {}) });
          }
        }
        eq = equity(game, 0);
        updateBankerStance(game, written);
        if (B.canFail !== false && eq < -EPS && B.E0 > EPS) { B.failed = true; events.push({ type: 'bankFailed', equity: eq }); }


        if (B.canFail !== false && B.rivalEnabled !== false) {
          for (let i = 0; i < N; i++) if (B.switchCool[i] > 0) B.switchCool[i] -= 1;
          if (B.stateSwitchCool > 0) B.stateSwitchCool -= 1;
          if (R) {
            const rateBToday = R.rate;
            const rateBGovToday = stateRateFor(game, 1);
            const eqB = equity(game, 1);
            R.last = spendB; R.treats = (R.treats || 0) + spendB; R.days += 1;
            let rivalFailedTonight = false;
            if (eqB < -EPS) {
              // Clean exit + loan return: remaining loans (including Town Hall if banking at Bank 2) and deposits return
              // to Bank 1; reserves adjust so Bank 1's equity is unchanged
              const returned = [];
              let netBack = 0;
              for (let i = 0; i < N; i++) {
                if (B.of[i] === 1) {
                  netBack += debt[i] - game.last[i];
                  B.of[i] = 0;
                  if (here[i] && debt[i] > EPS) {
                    restateSeat(game, i, rateBToday, RULES.rate);
                    if (game.minds && game.minds[i]) game.minds[i]._switchedTo = 0;
                    returned.push(i);
                  }
                }
              }
              if (G && B.stateOf === 1) {
                netBack += (G.debt || 0) - (G.lastTax || 0);
                B.stateOf = 0;
              }
              B.stateSwitchCool = 0;
              B.govRate = B.stateRate != null ? B.stateRate : null;
              B.res -= netBack;
              const exitName = R.name, exitFull = R.full, exitDays = R.days;
              B.rival = null; rivalFailedTonight = true;
              B.heat = 0; B.rumour = false;
              for (let i = 0; i < N; i++) if (here[i]) {
                const lr = i === 0 && game.seat0 !== 'bot' ? 0.5 : par(game, TRUST, 'learn', i);
                B.repA[i] += lr * (RULES.rate - B.repA[i]);
              }
              events.push({ type: 'rivalFailed', name: exitName, full: exitFull, equity: eqB, days: exitDays, returned });
            } else {
              const baseR = B.baseRate ?? 0.10;
              const inWar = RULES.rate < R.rate - 1e-9 || Math.min(RULES.rate, R.rate) < baseR - 1e-9;
              if (eqB < R.E0 * RIVAL.saveBelow - EPS || writtenB > 0 || inWar) R.saving = true;
              else if (eqB >= R.E0 - EPS && !inWar) R.saving = false;
              for (let i = 0; i < N; i++) if (here[i]) {
                const lr = i === 0 && game.seat0 !== 'bot' ? 0.5 : par(game, TRUST, 'learn', i);
                B.repA[i] += lr * (RULES.rate - B.repA[i]);
                B.repB[i] += lr * (R.rate - B.repB[i]);
              }
              // Gradual borrower switching: 1 family/evening normally, up to 2 when posted gap >= fastGap;
              // AI Town Hall also switches to whichever bank offers a strictly lower rate (>= switchGap)
              if (!B.failed) {
                const maxSwitches = Math.abs(RULES.rate - R.rate) >= RIVAL.fastGap - 1e-9 ? 2 : 1;
                const cands = [];
                for (let i = firstBot(game); i < N; i++) {
                  if (!here[i] || debt[i] <= EPS || B.switchCool[i] > 0) continue;
                  const cur = B.of[i], other = 1 - cur;
                  const curRate = cur === 0 ? RULES.rate : R.rate, otherRate = other === 0 ? RULES.rate : R.rate;
                  if (otherRate >= curRate - 1e-9) continue;   // only switch into a strictly lower posted rate
                  const gap = cur === 0 ? B.repA[i] - B.repB[i] : B.repB[i] - B.repA[i];
                  if (gap < RIVAL.switchGap - 1e-9) continue;
                  const lr = par(game, TRUST, 'learn', i);
                  cands.push({ seat: i, to: other, gap, lr });
                }
                cands.sort((a, b) => (Math.abs(b.gap - a.gap) > 1e-9 ? b.gap - a.gap : b.lr - a.lr));
                for (const c of cands.slice(0, maxSwitches)) {
                  const sw = switchBank(game, c.seat, c.to, true);
                  if (sw) events.push({ type: 'bankSwitch', ...sw });
                }
                if (G && !G.human && (G.debt || 0) > EPS && !(B.stateSwitchCool > 0)) {
                  const cur = stateBankOf(game), other = 1 - cur;
                  const curRate = stateRateFor(game, cur), otherRate = stateRateFor(game, other);
                  if (otherRate < curRate - RIVAL.switchGap + 1e-9) {
                    const sw = switchStateBank(game, other);
                    if (sw) events.push({ type: 'stateBankSwitch', ...sw });
                  }
                }
                // Option B3 (Tit-for-Tat Duopolist): set Bank 2's rate for tomorrow reacting to Bank 1's rate;
                // peaceful pricing stays geared towards >= 2 * bankerLeast() (8¤/day) combined interest, while
                // price wars (rA < rB) still retaliate down to RIVAL.floor.
                const rA = RULES.rate, rB = R.rate;
                let borrowersB = 0;
                for (let i = 0; i < N; i++) if (here[i] && B.of[i] === 1 && debt[i] > EPS) borrowersB++;
                const stateAtB = G && stateBankOf(game) === 1 && (G.debt || 0) > EPS;
                const bookOK = borrowersB >= 2 || (stateAtB && (G.debt || 0) * stateRateFor(game, 1) >= bankerLeast() - EPS);
                const totalLAll = loansOf(game, 0) + loansOf(game, 1);
                const minTwo = totalLAll > EPS ? Math.ceil((2 * bankerLeast() / totalLAll) * 100) / 100 : RIVAL.floor;
                const truceNow = Math.max(RIVAL.truce, Math.min(rA, minTwo));
                const rStep = x => Math.max(RIVAL.floor, Math.min(truceNow, Math.round(x * 100) / 100));
                const rPeace = x => Math.max(Math.min(rA, minTwo), rStep(x));
                let target = rB, why = 'hold';
                if (rA < rB - 1e-9) {
                  target = rStep(rA - (bookOK ? 0.01 : 0.02));
                  why = 'undercut';
                } else if (rA > truceNow + 1e-9) {
                  if (bookOK) { target = Math.max(rB, truceNow); why = target > rB + 1e-9 ? 'truce' : 'hold'; }
                  else if (R.days % 2 === 0 && borrowersB === 0 && !stateAtB && rB > minTwo + 1e-9) { target = rPeace(rB - 0.01); why = 'attract'; }
                  else { target = Math.min(rB, truceNow); why = target < rB - 1e-9 ? 'attract' : 'hold'; }
                } else if (Math.abs(rA - rB) <= 1e-9) {
                  if (bookOK) { target = rB; why = 'truce'; }
                  else if (R.days % 2 === 0 && rB > minTwo + 1e-9) { target = rPeace(rB - 0.01); why = 'attract'; }
                } else {
                  // rB < rA <= truceNow: reward de-escalation once Clara holds a sustainable book
                  if (bookOK) { target = rStep(rA); why = 'deescalate'; }
                  else { target = rB; why = 'hold'; }
                }
                const diff = target - rB;
                let nextR = rB;
                if (Math.abs(diff) > 1e-9) {
                  const maxMove = diff < 0 && why === 'undercut' ? RIVAL.stepDown : why === 'deescalate' ? 0.05 : RIVAL.step;
                  const move = Math.sign(diff) * Math.min(Math.abs(diff), maxMove);
                  nextR = Math.round((rB + move) * 100) / 100;
                }
                if (Math.abs(nextR - rB) > 1e-9) {
                  restateUsual(game, rB, nextR, 1);
                  R.rate = nextR;
                  events.push({ type: 'rivalRate', was: rB, now: nextR, why, name: R.name });
                }

                if (!B.human) {
                  const openR = B.openRate != null ? B.openRate : (B.baseRate != null ? B.baseRate : 0.10);
                  const rBNow = R.rate;
                  let nextRA = rA, whyA = 'hold';
                  if (rA > rBNow + 1e-9) {
                    const targetA = Math.max(RIVAL.floor, Math.max(rBNow, minTwo));
                    if (targetA < rA - 1e-9) {
                      nextRA = Math.round((rA - Math.min(rA - targetA, 0.05)) * 100) / 100;
                      whyA = 'compete';
                    }
                  } else if (rA < Math.min(rBNow, openR) - 1e-9) {
                    const targetA = Math.min(rBNow, openR);
                    nextRA = Math.round((rA + Math.min(targetA - rA, RIVAL.step)) * 100) / 100;
                    whyA = 'recover';
                  }
                  if (Math.abs(nextRA - rA) > 1e-9) {
                    setTerms(game, { rate: nextRA });
                    events.push({ type: 'bank1Rate', was: rA, now: nextRA, why: whyA });
                  }
                }

                if (G && (G.debt || 0) > EPS) {
                  const rAG = stateRateFor(game, 0);
                  const rBG = stateRateFor(game, 1);
                  const govCap = Math.min(R.rate, B.human ? RIVAL.truce : Math.max(RIVAL.floor, B.stateRate != null ? B.stateRate : RIVAL.truce));
                  let targetG = rBG, whyG = 'hold';
                  if (rAG < rBG - 1e-9) {
                    targetG = Math.max(RIVAL.floor, Math.round((rAG - 0.01) * 100) / 100);
                    whyG = 'undercut';
                  } else if (!stateAtB) {
                    if (rBG > Math.max(RIVAL.floor, rAG - 0.01) + 1e-9 || (R.days % 2 === 0 && rBG > RIVAL.floor + 1e-9)) {
                      targetG = Math.max(RIVAL.floor, Math.min(govCap, Math.round((Math.min(rBG, rAG) - 0.01) * 100) / 100));
                      whyG = 'attract';
                    }
                  } else if (rBG < Math.min(rAG, govCap) - 1e-9) {
                    targetG = Math.min(rAG, govCap);
                    whyG = 'deescalate';
                  } else if (rBG > govCap + 1e-9) {
                    targetG = govCap;
                    whyG = 'truce';
                  }
                  const gDiff = targetG - rBG;
                  let nextRG = rBG;
                  if (Math.abs(gDiff) > 1e-9) {
                    const maxGMove = gDiff < 0 && whyG === 'undercut' ? RIVAL.stepDown : 0.01;
                    nextRG = Math.round((rBG + Math.sign(gDiff) * Math.min(Math.abs(gDiff), maxGMove)) * 100) / 100;
                  }
                  nextRG = Math.max(RIVAL.floor, Math.min(R.rate, nextRG));
                  if (Math.abs(nextRG - rBG) > 1e-9) {
                    R.govRate = nextRG;
                    events.push({ type: 'rivalGovRate', was: rBG, now: nextRG, why: whyG, name: R.name });
                  } else {
                    R.govRate = nextRG;
                  }
                  if (!B.human) {
                    const sovDef = B.stateRate != null ? B.stateRate : (B.openRate != null ? B.openRate : 0.10);
                    const rBGNow = stateRateFor(game, 1);
                    let nextRAG = rAG, whyAG = 'hold';
                    if (rAG > rBGNow + 1e-9) {
                      const targetAG = Math.max(RIVAL.floor, rBGNow);
                      nextRAG = Math.round((rAG - Math.min(rAG - targetAG, 0.02)) * 100) / 100;
                      whyAG = 'compete';
                    } else if (rAG < Math.min(rBGNow, sovDef) - 1e-9) {
                      const targetAG = Math.min(rBGNow, sovDef);
                      nextRAG = Math.round((rAG + Math.min(targetAG - rAG, 0.01)) * 100) / 100;
                      whyAG = 'recover';
                    }
                    if (Math.abs(nextRAG - rAG) > 1e-9) {
                      B.govRate = nextRAG;
                      events.push({ type: 'bank1GovRate', was: rAG, now: nextRAG, why: whyAG });
                    } else {
                      B.govRate = nextRAG;
                    }
                  }
                } else {
                  const baseGov = !B.human && B.stateRate != null ? Math.max(RIVAL.floor, Math.round((B.stateRate - 0.01) * 100) / 100) : R.rate;
                  R.govRate = Math.min(R.rate, R.govRate != null ? R.govRate : baseGov);
                }
              }
            }
            let bCount = 0;
            if (!rivalFailedTonight) for (let i = 0; i < N; i++) if (here[i] && B.of[i] === 1 && debt[i] > EPS) bCount++;
            rivalSummary = {
              name: R.name, rate: rateBToday, nextRate: rivalFailedTonight ? null : R.rate,
              govRate: rateBGovToday, nextGovRate: rivalFailedTonight ? null : stateRateFor(game, 1),
              interest: bankerB, banker: spendB, bankerPaid: bankerPaidB, held: rivalFailedTonight ? 0 : R.held,
              equity: eqB, written: writtenB, kept: dueBToday - bankerPaidB, saving: R.saving,
              failed: rivalFailedTonight, borrowers: bCount,
              hasState: !rivalFailedTonight && !!(G && B.stateOf === 1 && (G.debt || 0) > EPS),
            };
          } else if (!B.failed) {

            for (let i = 0; i < N; i++) if (here[i]) {
              const lr = i === 0 && game.seat0 !== 'bot' ? 0.5 : par(game, TRUST, 'learn', i);
              B.repA[i] += lr * (RULES.rate - B.repA[i]);
            }
            const govToday = stateBankOf(game) === 0 ? govInt : 0;   // what was owed when the day's interest was worked out
            const owedToday = (RULES.rate > EPS ? (banker - govToday) / RULES.rate : 0) + (govToday > EPS ? govToday / stateRateFor(game, 0) : 0);
            const minInt = rivalThresholdOf(game, owedToday > EPS ? banker / owedToday : 0);
            const subsist2 = 2 * bankerLeast();
            if (banker >= minInt - EPS) B.heat += Math.max(1, banker - subsist2);
            else { B.heat = Math.max(0, B.heat - RIVAL.cool); if (B.heat <= 1e-9) B.rumour = false; }
            const baseEnter = B.rivalEnter != null ? Math.max(1, B.rivalEnter) : RIVAL.enter;
            const prior = B.rivalCount || 0;
            const enterAt = prior > 0 ? Math.max(1, Math.round(baseEnter * 0.5)) : baseEnter;
            const warnAt = prior > 0 ? Math.max(1, Math.round(baseEnter * 0.25)) : Math.max(1, Math.round(baseEnter * 0.45));
            if (B.heat >= enterAt - 1e-9) {
              // Opening rate: strictly below incumbent (at least 1 pp undercut), geared towards sustaining >= 8¤/day
              // combined interest across the two banks (ceil(8 / totalLoans) to nearest 1%)
              const totalL = loansOf(game, 0);
              const minTwoRate = totalL > EPS ? Math.ceil((subsist2 / totalL) * 100) / 100 : RIVAL.floor;
              const stepCut = RULES.rate > RIVAL.truce + 1e-9 ? 0.03 : 0.02;
              const desired = Math.min(RIVAL.truce, Math.round((RULES.rate - stepCut) * 100) / 100);
              const maxUndercut = Math.max(RIVAL.floor, Math.round((RULES.rate - 0.01) * 100) / 100);
              const openRate = Math.max(RIVAL.floor, Math.min(maxUndercut, Math.max(minTwoRate, desired)));
              let E_B0;
              if (B.rivalMatch) {

                E_B0 = Math.max(1, B.rivalLeast != null ? B.rivalLeast : RIVAL.least, equity(game, 0));
              } else {
                const startRivalEq = B.rivalEquity != null ? B.rivalEquity : RIVAL.equity;
                const baseEq = startRivalEq + prior * RIVAL.reEquityStep;
                const matchEq = prior > 0 ? Math.min(RIVAL.maxEquity, Math.round(Math.max(0, equity(game, 0)) * RIVAL.equityMatch)) : 0;
                const townE0 = N * (RULES.startDebt - RULES.startIncome);
                const scale = B.rivalEquity != null || townE0 >= 20 ? 1 : Math.max(0.45, townE0 / 27.5);
                E_B0 = Math.max(1, Math.round(Math.max(baseEq, matchEq) * scale));
              }
              B.rivalCount = prior + 1;
              const rAGovOpen = stateRateFor(game, 0);
              const openGovRate = rAGovOpen < RULES.rate - 1e-9
                ? Math.max(RIVAL.floor, Math.min(openRate, Math.round((rAGovOpen - 0.01) * 100) / 100))
                : openRate;
              if (!B.human) B.govRate = rAGovOpen;
              B.rival = {
                open: true, name: RIVAL.name, full: RIVAL.full,
                rate: openRate, govRate: openGovRate, E0: E_B0, res: E_B0, held: 0,
                last: bankerLeast(), saving: false,
                written: 0, falls: 0, enteredDay: game.round, days: 0, treats: 0,
              };
              B.repB = Array(N).fill(openRate);
              B.switchCool = Array(N).fill(0);
              B.stateSwitchCool = 0;
              B.heat = 0; B.rumour = false;
              events.push({ type: 'rivalEnter', name: RIVAL.name, full: RIVAL.full, rate: openRate, govRate: openGovRate, equity: E_B0, count: B.rivalCount, interest: banker });
              // Opening-night switcher: fastest-learning family borrower + AI Town Hall (if carrying debt) switch when undercut
              if (RULES.rate > openRate + RIVAL.switchGap - 1e-9) {
                let best = null;
                for (let i = firstBot(game); i < N; i++) {
                  if (!here[i] || debt[i] <= EPS) continue;
                  const lr = par(game, TRUST, 'learn', i);
                  if (!best || lr > best.lr) best = { seat: i, lr };
                }
                if (best) {
                  const sw = switchBank(game, best.seat, 1, true);
                  if (sw) events.push({ type: 'bankSwitch', ...sw });
                }
              }
              if (G && !G.human && (G.debt || 0) > EPS && rAGovOpen > openGovRate + RIVAL.switchGap - 1e-9) {
                const sw = switchStateBank(game, 1);
                if (sw) events.push({ type: 'stateBankSwitch', ...sw });
              }
            } else if (!B.rumour && B.heat >= warnAt - 1e-9) {
              B.rumour = true;
              events.push({ type: 'rivalRumour', heat: B.heat, rate: RULES.rate, interest: banker });
            }
          }

          if (!B.human && !B.failed && !rivalOpen(game)) {
            B.govRate = B.stateRate != null ? B.stateRate : null;
            const openR = B.openRate != null ? B.openRate : (B.baseRate != null ? B.baseRate : 0.10);
            if (RULES.rate < openR - 1e-9) {
              const wasA = RULES.rate;
              const nextRA = Math.round((wasA + Math.min(openR - wasA, RIVAL.step)) * 100) / 100;
              if (Math.abs(nextRA - wasA) > 1e-9) {
                setTerms(game, { rate: nextRA });
                events.push({ type: 'bank1Rate', was: wasA, now: nextRA, why: 'recover' });
              }
            }
          }
        }
      }
    }

    if (lr > EPS) for (let j = 0; j < N; j++) {
      const nb = owesNb(game, j);
      if (!here[j] || !(nb > EPS)) continue;
      const bInt = B ? interestOf(game, debt[j], j) : 0, inc = game.last[j];
      if (inc - bInt - lr * nb >= TRUST.floor - EPS) continue;
      const carry = Math.max(0, (inc - TRUST.floor - bInt) / lr - (B && B.buffer != null ? B.buffer : 1));
      const w = Math.min(nb, Math.ceil(nb - carry - EPS));
      if (!(w > EPS)) continue;
      const lost = Array(N).fill(0);
      for (let i = 0; i < N; i++) if (LO[i][j] > EPS) { lost[i] = w * LO[i][j] / nb; LO[i][j] -= lost[i]; }
      if (seats[j]) seats[j].lendWritten = w;
      events.push({ type: 'lendWrite', seat: j, written: w, owes: owesNb(game, j), lost });
    }

    if (G && closedB && br > EPS) {
      const b0 = bondTotal(game), tax = G.lastTax || 0;
      if (b0 > EPS && tax - br * b0 < TRUST.floor - EPS) {
        const carry = Math.max(0, (tax - TRUST.floor) / br - (B.buffer != null ? B.buffer : 1));
        const w = Math.min(b0, Math.ceil(b0 - carry - EPS));
        if (w > EPS) {
          const lost = Array(N).fill(0);
          if (!Array.isArray(G.bondLost) || G.bondLost.length !== N) G.bondLost = Array(N).fill(0);
          for (let i = 0; i < N; i++) if (G.bonds[i] > EPS) { lost[i] = w * G.bonds[i] / b0; G.bonds[i] -= lost[i]; G.bondLost[i] += lost[i]; }
          G.bondWritten = (G.bondWritten || 0) + w;
          if (stateSummary) { stateSummary.bondWritten = w; stateSummary.bonds = bondTotal(game); }
          events.push({ type: 'bondWrite', written: w, lost, bonds: bondTotal(game), carry });
        }
      }
    }
    for (const x of morning.lent) events.push({ type: 'lend', seat: x.to, from: x.from, amount: x.amount });
    morning.bonds.forEach((x, i) => { if (x > EPS) events.push({ type: 'bondBuy', seat: i, amount: x, rate: morning.bondRate }); });
    if (bondUnpaid > EPS) events.push({ type: 'bondUnpaid', amount: bondUnpaid });
    const owed = debt.reduce((a, b) => a + b, 0);
    const result = {
      round: game.round, seats, stalls, events,
      town: {
        debt: owed,
        loans: debt.reduce((a, d) => a + Math.max(d, 0), 0),
        deposits: debt.reduce((a, d) => a + Math.max(-d, 0), 0),
        interest: banker, banker: spendA, bankerPaid, held: game.held, treats: total,
        income: income.reduce((a, b) => a + b, 0),
        // a bank that can fail: the takings waiting, the equity, what was written off tonight, what the banker
        // kept of the interest and the coins handed back (less than 0: spent beyond them), whether it failed
        ...(B ? { waiting: income.reduce((a, b) => a + b, 0) + (G ? G.lastTax : 0), equity: B.open ? eq : equity(game, 0), written, kept: B.open ? dueToday - bankerPaid : 0,
          open: B.open, runoff: !B.open, runoffInterest: runoffTotal, failed: B.failed, saving: B.saving, extra: !!B.extra, ...(rivalSummary ? { rival: rivalSummary } : {}) } : {}),
        ...(stateSummary ? { state: stateSummary } : {}),
        lend: { owed: LO.reduce((a, row) => a + row.reduce((b, x) => b + x, 0), 0), lent: morning.give, rate: lr }
      }
    };
    const next = BOTS[game.bots](game, result);
    game.plan = next.plan;
    events.push(...next.events);
    events.push(...lendEvening(game, result));
    for (let i = 0; i < N; i++) if (seats[i]) { seats[i].debt = debt[i]; if (game.lend) seats[i].net = debt[i] + owesNb(game, i) - lentNb(game, i) - (G && G.bonds ? G.bonds[i] || 0 : 0); }
    result.next = { plan: game.plan.slice() };
    game.history.push(result);
    return result;
  }

  // the seat that has enjoyed most; ties go to the lowest seat number
  function argBest(xs) {
    let best = 0;
    for (let i = 1; i < xs.length; i++) if (xs[i] > xs[best] + EPS) best = i;
    return best;
  }


  function leastOf(game) { return Math.min(nearStep(TRUST.floor), mayOf(game, 0)); }

  const bankerLeast = () => nearStep(TRUST.floor);

  function options(game) {
    const cap = spendCap();
    if (stateOn(game) && game.state.human) {
      const G = game.state, int = stateDue(game), lastTax = G.lastTax || 0;
      const netRev = lastTax - int + Math.max(0, -(G.debt || 0));

      const may = stateMay(game), closed = may < Infinity;
      const goodsMax = cap < Infinity ? Math.min(may, cap) : (closed ? may : Math.max(40, floorStep(Math.max(0, netRev) + 25)));
      const least = Math.min(nearStep(TRUST.floor), goodsMax);
      const defSpend = Math.min(goodsMax, Math.max(least, floorStep(Math.max(0, netRev))));
      const want = G.choice == null ? defSpend : Math.max(least, Math.min(goodsMax, nearStep(G.choice)));
      const max = cap < Infinity ? goodsMax : (closed ? may : Math.max(goodsMax, Math.ceil((want + 10) / 10) * 10));
      const steps = [];
      for (let s = 0; s <= max + EPS; s += RULES.step) steps.push(s);
      const stimCap = Math.min(STIM_MAX, cap);
      const stimMax = stateStimMax(game, want);
      const stimPlan = Math.min(stimMax, Math.max(0, Math.round(G.stimChoice || 0)));
      return { min: least, max, steps, plan: want, lastTax, interest: int, netRev, state: true,
        uncapped: !closed && cap === Infinity, closed, till: tillOf(game), town: stateTown(game),
        mayTotal: may, cap: cap < Infinity ? cap : null, stimCap, stimMax, stimPlan };
    }
    if (bankOn(game) && game.bank.human) {

      const bMax = bankMax(game), min = Math.min(bankerLeast(), cap), max = Math.min(Math.max(bMax, min), cap), due = bankDue(game), steps = [];
      for (let s = 0; s <= max + EPS; s += RULES.step) steps.push(s);
      const want = game.bank.choice == null ? floorStep(due) : game.bank.choice;
      return { min, max, steps, plan: Math.max(min, Math.min(want, max)), due, banker: true, bankMax: bMax, cap: cap < Infinity ? cap : null };
    }
    const bMax = mayOf(game, 0), max = Math.min(bMax, cap), min = Math.min(leastOf(game), max);
    const steps = [];
    for (let s = 0; s <= max + EPS; s += RULES.step) steps.push(s);
    return { min, max, steps, plan: Math.max(min, Math.min(game.plan[0], max)), bankMax: bMax, cap: cap < Infinity ? cap : null };
  }


  function bankDue(game) {
    if (!bankOn(game)) return game.debt.reduce((a, d) => a + interestOf(game, d), 0) + game.held;
    if (!game.bank.open) return 0;
    let sum = game.held + (stateBankOf(game) === 0 ? stateInterest(game) : 0);
    for (let i = 0; i < N; i++) if (bankOf(game, i) === 0) sum += interestOf(game, game.debt[i], i);
    return sum;
  }
  // the most the banker may spend today: the due and the equity, so that the banker never spends it below 0
  function bankMax(game) { return Math.max(0, floorStep(bankDue(game) + Math.max(0, equity(game, 0)))); }

  function switchBank(game, s, to, markMind = false) {
    if (!rivalOpen(game) || gone(game, s) || (to !== 0 && to !== 1)) return null;
    const B = game.bank;
    ensureRivalState(game);
    const cur = bankOf(game, s);
    if (cur === to) return null;
    const curRate = cur === 0 ? RULES.rate : B.rival.rate;
    const toRate = to === 0 ? RULES.rate : B.rival.rate;
    const net = game.debt[s] - game.last[s];
    if (cur === 0) { B.res += net; B.rival.res -= net; }
    else { B.res -= net; B.rival.res += net; }
    B.of[s] = to;
    B.switchCool[s] = RIVAL.switchCool;
    restateSeat(game, s, curRate, toRate);
    if (markMind && game.minds && game.minds[s]) game.minds[s]._switchedTo = to;
    return { seat: s, fromBank: cur, toBank: to, fromRate: curRate, toRate, net };
  }

  function switchStateBank(game, to) {
    if (!stateOn(game) || !rivalOpen(game) || (to !== 0 && to !== 1)) return null;
    const B = game.bank;
    ensureRivalState(game);
    const cur = stateBankOf(game);
    if (cur === to) return null;
    const curRate = stateRateFor(game, cur);
    const toRate = stateRateFor(game, to);
    const net = (game.state.debt || 0) - (game.state.lastTax || 0);
    if (cur === 0) { B.res += net; B.rival.res -= net; }
    else { B.res -= net; B.rival.res += net; }
    B.stateOf = to;
    B.stateSwitchCool = RIVAL.switchCool;
    return { fromBank: cur, toBank: to, fromRate: curRate, toRate, debt: Math.max(0, game.state.debt || 0), net };
  }

  function outsideOf(game) {
    if (!bankOn(game)) return 0;
    const B = game.bank, negRes = Math.max(0, -(B.res || 0));
    if (!(negRes > EPS)) return 0;
    const owedToRival = rivalOpen(game) ? Math.max(0, (B.rival.res || 0) - (B.rival.E0 || 0)) : 0;
    return Math.max(0, negRes - owedToRival);
  }

  function loansOf(game, b = 0) {
    let sum = 0;
    for (let i = 0; i < N; i++) if (!gone(game, i) && bankOf(game, i) === b) sum += Math.max(0, game.debt[i]);
    if (stateOn(game) && stateBankOf(game) === b) sum += Math.max(0, game.state.debt || 0);
    return sum;
  }

  function bailNeed(game) {
    const B = game.bank, need = (B && B.need) || 0;
    const loans = loansOf(game, 0);
    const ratioNeed = loans > EPS ? Math.round(loans * 0.10 * 10) / 10 : 0;
    return Math.max(need, ratioNeed);
  }
  const BAIL_FATIGUE_DAYS = 3;
  // a family's savings: the takings waiting and coins held, less what it owes
  const savingsOf = (game, s) => game.last[s] - game.debt[s];

  const takeCapitalOf = (game, s) => Math.max(0, savingsOf(game, s)) + lentNb(game, s);

  function foldPrivateLoans(game, s) {
    if (!game.lend || !Array.isArray(game.lend.owed) || !game.lend.owed[s]) return 0;
    const L = game.lend, B = game.bank, rOpen = rivalOpen(game);
    let folded = 0;
    for (let j = 0; j < N; j++) {
      if (j === s || gone(game, j)) continue;
      const x = L.owed[s][j] || 0;
      if (!(x > EPS)) continue;
      L.owed[s][j] = 0;
      game.debt[j] += x;
      if (rOpen && bankOf(game, j) === 1) {
        B.res = (B.res || 0) + x;
        B.rival.res = (B.rival.res || 0) - x;
      }
      if (game.minds && game.minds[j]) game.minds[j].free = game.debt[j] <= EPS;
      folded += x;
    }
    if (Array.isArray(L.offer)) L.offer[s] = 0;
    if (s === 0 && L.mine) { L.mine.offer = 0; L.mine.ask = 0; }
    return folded;
  }
  // the hole in a failed bank's books
  const holeOf = game => Math.max(0, -equity(game, 0));

  function canTake(game, s) {
    const need = (game.bank && game.bank.need) || 0, v = takeCapitalOf(game, s), hole = holeOf(game);
    return !gone(game, s) && (need > EPS ? v >= hole + need - EPS : v > hole + EPS);
  }
  // the family with the most takeover capital, if enough to take the bank over (among `seats`; null if none)
  function saverOf(game, seats = [0, 1, 2, 3, 4]) {
    let best = null;
    for (const s of seats) if (canTake(game, s) && (best == null || takeCapitalOf(game, s) > takeCapitalOf(game, best) + EPS)) best = s;
    return best;
  }

  function clampAiBank1Rate(game) {
    const B = game && game.bank;
    if (!B || !B.open || B.human) return false;
    const openR = B.openRate != null ? B.openRate : (B.baseRate != null ? B.baseRate : 0.10);
    if (RULES.rate < openR - EPS) {
      setTerms(game, { rate: openR });
      if (Array.isArray(B.repA)) B.repA = Array(N).fill(openR);
      return true;
    }
    return false;
  }
  function takeOver(game, s) {
    const B = game.bank, savings = Math.max(0, savingsOf(game, s)), hole = holeOf(game);

    if (rivalOpen(game) && bankOf(game, s) === 1) switchBank(game, s, 0, false);
    if (savings > EPS) game.debt[s] = game.last[s];
    const folded = foldPrivateLoans(game, s);
    if (game.minds && game.minds[s]) game.minds[s].free = game.debt[s] <= EPS;

    B.failed = false; B.saving = false; B.extra = false; B.choice = null;
    B.lastBailDay = null; B.bail = null;
    B.lossFrom = B.written || 0;
    if (!B.human && (s !== 0 || game.seat0 === 'bot')) clampAiBank1Rate(game);
    if (!B.human) updateBankerStance(game, 0);
    return { savings, folded, capital: savings + folded, hole, equity: equity(game, 0) };
  }

  function closeBank(game) {
    const B = game.bank, keptLoans = game.debt.reduce((a, d) => a + Math.max(d, 0), 0);
    const rRun = B.openRate != null ? B.openRate : (B.baseRate != null ? B.baseRate : RULES.rate);
    const closedStateRate = minBankStateRate(game);
    Object.assign(B, { open: false, runoff: true, failed: false, saving: false, extra: false, human: false, choice: null, last: 0,
      cancelled: 0, runoffLoans: keptLoans, runoffRate: rRun, closedStateRate, quiet: Array(N).fill(0),
      rate: null, of: Array(N).fill(0), stateOf: 0, stateSwitchCool: 0, heat: 0, rumour: false, rival: null, lastBailDay: null });
    game.held = 0;
    return keptLoans;
  }

  function failCut(game, first = []) {
    const c = cutHole(game, first);
    const keptLoans = closeBank(game);

    const G = stateOn(game) ? game.state : null, D = G ? Math.max(0, G.debt || 0) : 0, bonds = Array(N).fill(0);
    if (D > EPS) {
      ensureLend(game);
      const w = c.after.map((a, i) => gone(game, i) ? 0 : Math.max(0, a)), W = w.reduce((a, x) => a + x, 0);
      if (W > EPS) for (let i = 0; i < N; i++) { bonds[i] = D * w[i] / W; G.bonds[i] += bonds[i]; }
      G.debt -= D;
      game.bank.res = (game.bank.res || 0) + D;
    }
    return { ...c, keptLoans, cancelled: 0, bonds, toBonds: D };
  }

  function cutHole(game, first = [], extra = 0, among = null, opts = null) {
    const hole = holeOf(game), ex = Math.max(0, extra), isFirst = i => first.includes(i);
    const inc = i => !gone(game, i) && (!among || among(i));
    const protect = !!(opts && opts.protectFloor), floor = protect ? TRUST.floor : 0;
    const before = game.debt.map((d, i) => inc(i) ? game.last[i] + Math.max(-d, 0) : 0);

    const till = stateBankOf(game) === 0 ? tillOf(game) : 0;
    const outside = outsideOf(game);
    const rem = before.slice();
    let remTill = till, remOut = outside;
    let holeFirst = 0, holeRest = 0, extraShare = 0, dippedFloor = false;
    const F0 = before.reduce((a, c, i) => isFirst(i) ? a + c : a, 0);
    const famR0 = before.reduce((a, c, i) => isFirst(i) ? a : a + c, 0) + till;
    const Rr0 = famR0 + outside;
    if (!protect) {
      const take = Math.min(hole, F0);
      holeFirst = F0 > EPS ? take / F0 : 0;
      holeRest = Rr0 > EPS ? Math.max(0, Math.min(1, (hole - take) / Rr0)) : 0;
      for (let i = 0; i < N; i++) if (inc(i)) rem[i] *= 1 - (isFirst(i) ? holeFirst : holeRest);
      remTill *= 1 - holeRest;
      remOut *= 1 - holeRest;
      const left = rem.reduce((a, x) => a + x, 0) + remTill + remOut;
      extraShare = ex > EPS && left > EPS ? Math.min(1, ex / left) : 0;
      if (extraShare > EPS) {
        for (let i = 0; i < N; i++) if (inc(i)) rem[i] *= 1 - extraShare;
        remTill *= 1 - extraShare;
        remOut *= 1 - extraShare;
      }
    } else {
      let needH = hole, needE = ex;
      const takeFirstTier = (need, onlyExcess) => {
        if (!(need > EPS)) return 0;
        const avail = rem.map((r, i) => inc(i) && isFirst(i) ? (onlyExcess ? Math.max(0, r - floor) : r) : 0);
        const sum = avail.reduce((a, x) => a + x, 0);
        if (!(sum > EPS)) return 0;
        const t = Math.min(need, sum), s = t / sum;
        for (let i = 0; i < N; i++) if (avail[i] > EPS) rem[i] -= avail[i] * s;
        return t;
      };
      const takeRestTier = (need, onlyExcess) => {
        if (!(need > EPS)) return 0;
        const avail = rem.map((r, i) => inc(i) && !isFirst(i) ? (onlyExcess ? Math.max(0, r - floor) : r) : 0);
        const aTill = onlyExcess ? Math.max(0, remTill - floor) : remTill;
        const aOut = remOut;
        const sum = avail.reduce((a, x) => a + x, 0) + aTill + aOut;
        if (!(sum > EPS)) return 0;
        const t = Math.min(need, sum), s = t / sum;
        for (let i = 0; i < N; i++) if (avail[i] > EPS) rem[i] -= avail[i] * s;
        remTill -= aTill * s;
        remOut -= aOut * s;
        return t;
      };
      const takeAllTier = (need, onlyExcess) => {
        if (!(need > EPS)) return 0;
        const avail = rem.map((r, i) => inc(i) ? (onlyExcess ? Math.max(0, r - floor) : r) : 0);
        const aTill = onlyExcess ? Math.max(0, remTill - floor) : remTill;
        const aOut = remOut;
        const sum = avail.reduce((a, x) => a + x, 0) + aTill + aOut;
        if (!(sum > EPS)) return 0;
        const t = Math.min(need, sum), s = t / sum;
        for (let i = 0; i < N; i++) if (avail[i] > EPS) rem[i] -= avail[i] * s;
        remTill -= aTill * s;
        remOut -= aOut * s;
        return t;
      };
      // Tier 1: cover hole from excess above floor (written-off first, then everyone else + till excess + outside deposits)
      needH -= takeFirstTier(needH, true);
      needH -= takeRestTier(needH, true);
      // Tier 2: dip below floor only if Tier 1 could not cover the hole
      if (needH > EPS) {
        const d1 = takeFirstTier(needH, false); needH -= d1;
        const d2 = takeRestTier(needH, false); needH -= d2;
        if (d1 + d2 > EPS) dippedFloor = true;
      }
      const afterHFirst = rem.reduce((a, x, i) => isFirst(i) ? a + x : a, 0);
      const afterHRest = rem.reduce((a, x, i) => isFirst(i) ? a : a + x, 0) + remTill + remOut;
      holeFirst = F0 > EPS ? (F0 - afterHFirst) / F0 : 0;
      holeRest = Rr0 > EPS ? (Rr0 - afterHRest) / Rr0 : 0;
      const leftAfterH = afterHFirst + afterHRest;
      // Cover recapitalization cushion (extra) from remaining Tier 1 excess + outside deposits first, then Tier 2 if needed
      const e1 = takeAllTier(needE, true); needE -= e1;
      if (needE > EPS) {
        const e2 = takeAllTier(needE, false); needE -= e2;
        if (e2 > EPS) dippedFloor = true;
      }
      extraShare = leftAfterH > EPS ? (ex - Math.max(0, needE)) / leftAfterH : 0;
    }
    const keep = before.map((c, i) => inc(i) && c > EPS ? rem[i] / c : 1);
    const tillKeep = till > EPS ? remTill / till : 1;
    const outLost = outside - remOut;
    game.last = game.last.map((l, i) => l * keep[i]);
    game.debt = game.debt.map((d, i) => d < 0 ? d * keep[i] : d);
    if (till > EPS) { const G = game.state; G.lastTax = (G.lastTax || 0) * tillKeep; if ((G.debt || 0) < 0) G.debt *= tillKeep; }
    if (outLost > EPS) game.bank.res = (game.bank.res || 0) + outLost;
    const firstLost = before.reduce((a, c, i) => isFirst(i) ? a + (c - rem[i]) : a, 0);
    const famRestLost = before.reduce((a, c, i) => isFirst(i) ? a : a + (c - rem[i]), 0) + (till - remTill);
    const restLost = famRestLost + outLost;
    const firstShare = F0 > EPS ? firstLost / F0 : 0;
    const restShare = Rr0 > EPS ? restLost / Rr0 : 0;
    const famRestShare = famR0 > EPS ? famRestLost / famR0 : 0;
    const outShare = outside > EPS ? outLost / outside : 0;
    return { hole, extra: ex, pool: F0 + Rr0, first: first.filter(i => inc(i)), firstShare, restShare, famRestShare, outShare,
      holeFirst, holeRest, extraShare, protectedFloor: protect, floorKept: protect && !dippedFloor,
      cut: restShare, keep, before, after: rem, till: { before: till, after: remTill }, outside: { before: outside, after: remOut } };
  }

  function canRivalAbsorb(game) {
    if (!rivalOpen(game)) return false;
    const eqB = equity(game, 1);
    if (!(eqB > EPS)) return false;
    const hole = holeOf(game);
    let pool = (stateBankOf(game) === 0 ? tillOf(game) : 0) + outsideOf(game);
    for (let i = 0; i < N; i++) if (!gone(game, i) && bankOf(game, i) === 0) pool += heldOf(game, i);
    const residual = Math.max(0, hole - pool);
    return eqB > residual + EPS;
  }
  function rivalAbsorb(game, first = []) {
    if (!canRivalAbsorb(game)) return null;
    const B = game.bank, R = B.rival;
    const oldRateA = RULES.rate, rateB = R.rate, eqB = equity(game, 1);
    const rivalName = R.name, rivalFull = R.full;
    const absorbedLoans = game.debt.reduce((a, d, i) => bankOf(game, i) === 0 ? a + Math.max(d, 0) : a, 0)
      + (stateOn(game) && stateBankOf(game) === 0 ? Math.max(0, game.state.debt || 0) : 0);
    // Bank 1's own depositors (+ Town Hall till if at Bank 1 + outside deposits) absorb Bank 1's hole; Clara's customers lose nothing
    const c = cutHole(game, first, 0, i => bankOf(game, i) === 0);
    // Restate Bank 1's borrowers' usual pay-down for moving from Bank 1's rate to Clara's rate
    restateUsual(game, oldRateA, rateB, 0);
    // Merge Bank 2's books & reserves into the single surviving bank at par
    B.res = (B.res || 0) + (R.res || 0);
    game.held += R.held || 0;
    B.of = Array(N).fill(0);
    B.stateOf = 0; B.stateSwitchCool = 0;
    B.open = true; B.runoff = false; B.failed = false; B.human = false;
    B.saving = !!R.saving; B.extra = false; B.choice = null;
    B.lastBailDay = null; B.bail = null;
    B.rate = rateB; RULES.rate = rateB;
    B.baseRate = Math.max(B.baseRate || 0.10, rateB);
    B.written = (B.written || 0) + (R.written || 0);
    B.falls = (B.falls || 0) + (R.falls || 0);
    B.lossFrom = B.written;
    B.heat = 0; B.rumour = false;
    B.repA = Array(N).fill(rateB); B.repB = Array(N).fill(rateB); B.switchCool = Array(N).fill(0);
    B.rival = null;
    const eqAfter = equity(game, 0);
    B.E0 = Math.max(1, eqAfter);
    const totalLoans = game.debt.reduce((a, d) => a + Math.max(d, 0), 0) + (stateOn(game) ? Math.max(0, game.state.debt || 0) : 0);
    if (totalLoans > EPS) B.targetRatio = eqAfter / totalLoans;
    B.last = Math.max(bankerLeast(), bankDue(game));
    updateBankerStance(game, 0);
    return { ...c, absorbedLoans, rate: rateB, prevRivalEq: eqB, equity: eqAfter, rivalName, rivalFull };
  }
  function rivalAbsorbPreview(game, first = []) {
    if (!canRivalAbsorb(game)) return null;
    const g = copyGame(game), keepR = RULES.rate;
    try { return rivalAbsorb(g, first); } finally { RULES.rate = keepR; }
  }

  function bailIn(game, first = []) {
    const B = game.bank, need = bailNeed(game);
    const c = cutHole(game, first, need, rivalOpen(game) ? (i => bankOf(game, i) === 0) : null, { protectFloor: true });
    B.failed = false; B.saving = false; B.extra = false; B.choice = null;
    B.lastBailDay = game.round;
    B.bailCount = (B.bailCount || 0) + 1;
    const lr = lendRate(game);
    for (let i = firstBot(game); i < N; i++) {
      if (gone(game, i)) continue;
      const lost = c.before[i] - c.after[i];
      if (!(lost > EPS) && !c.first.includes(i)) continue;
      const intDue = interestOf(game, game.debt[i], i) + lr * owesNb(game, i);
      const safeCap = Math.min(mayOf(game, i), Math.max(nearStep(TRUST.floor), floorStep(heldOf(game, i) - intDue)));
      if (game.plan[i] > safeCap + EPS) game.plan[i] = safeCap;
      if (game.minds && game.minds[i]) {
        const m = game.minds[i];
        if (m.cut > 0) { m.cut = 0; m.raising = false; }
        if (m.wish > safeCap + EPS) m.wish = safeCap;
      }
      if (game.lend && Array.isArray(game.lend.offer)) game.lend.offer[i] = 0;
    }
    if (!B.human) updateBankerStance(game, 0);
    return { ...c, equity: equity(game, 0) };
  }
  // what bailIn would do, worked out on a copy (the game left as it was), and whether it may: the takings, coins,
  // till, and outside deposits of those it would cut cover the hole and the bail-in equity cushion (bailNeed)
  function bailInPreview(game, first = []) {
    const g = copyGame(game), c = bailIn(g, first), need = c.extra;
    return { ...c, can: need > EPS ? c.pool >= c.hole + need - EPS : c.pool > c.hole + EPS };
  }

  function bailVote(game, first = [], proposer = null) {
    const g = copyGame(game), gBail = copyGame(game);
    failCut(g, first);
    bailIn(gBail, first);
    const B = game.bank;
    const lastBail = B ? (B.lastBailDay != null ? B.lastBailDay : (B.bail && B.bail.day != null ? B.bail.day : null)) : null;
    const fatigued = lastBail != null && game.round - lastBail >= 1 && game.round - lastBail <= BAIL_FATIGUE_DAYS;
    const voters = [];
    for (let s = 0; s < N; s++) {
      if (gone(game, s)) continue;
      const owes = Math.max(0, game.debt[s]), left = heldOf(g, s);
      if (s === proposer) { voters.push({ seat: s, kind: 'fam', yes: true, reason: 'proposer', left, owes }); continue; }
      if (left < TRUST.floor - EPS) { voters.push({ seat: s, kind: 'fam', yes: true, reason: 'mustLeave', left, owes }); continue; }
      const wantS = Math.max(game.plan[s] || 0, TRUST.floor);
      const squeezed = owes > EPS && mayOf(g, s) < Math.min(wantS, mayOf(gBail, s)) - EPS;
      if (squeezed && fatigued) { voters.push({ seat: s, kind: 'fam', yes: false, reason: 'fatigue', left, owes }); continue; }
      voters.push({ seat: s, kind: 'fam', yes: squeezed, reason: squeezed ? 'needCredit' : 'cheaper', left, owes });
    }
    const yes = voters.filter(v => v.yes).length;
    return { voters, yes, total: voters.length, passed: yes * 2 > voters.length, fatigued };
  }
  // what family s lacks of the subsistence level (in spendable deposits heldOf), given from seat `from`:
  // from coins held first, then takings waiting; credits last[s] when s still owes a receivership loan so heldOf rises to floor
  function lift(game, s, from = 0) {
    const need = Math.max(0, TRUST.floor - heldOf(game, s));
    if (!(need > EPS)) return 0;
    pay(game, from, s, need, { cashFrom: true });
    return need;
  }

  function liftTill(game, s) {
    const need = Math.max(0, TRUST.floor - heldOf(game, s));
    if (!(need > EPS)) return 0;
    pay(game, 'state', s, need, { cashFrom: true });
    return need;
  }
  // family s leaves the town with its spendable deposits: it neither buys nor sells from now on; returns what it took
  function leave(game, s) {
    const took = heldOf(game, s);
    if (!game.out) game.out = Array(N).fill(false);
    game.out[s] = true;
    // Keep receivership balance sheet balanced (equity = 0) when a departing seat's balances leave the ledger
    if (runoffOn(game)) game.bank.res = (game.bank.res || 0) + (game.debt[s] - game.last[s]);
    game.debt[s] = 0; game.last[s] = 0; game.plan[s] = 0;

    if (game.lend) { const L = game.lend; for (let j = 0; j < N; j++) { L.owed[s][j] = 0; L.owed[j][s] = 0; } L.offer[s] = 0; L.ask[s] = 0; }
    if (stateOn(game) && Array.isArray(game.state.bonds)) game.state.bonds[s] = 0;
    return took;
  }

  function comeBack(game, s, coins = 0) {
    if (!gone(game, s)) return null;
    const c = Math.max(0, +coins || 0);
    game.out[s] = false;
    game.debt[s] = 0; game.last[s] = c;
    if (bankOn(game)) {
      const B = game.bank;
      if (Array.isArray(B.of)) B.of[s] = 0;
      if (Array.isArray(B.quiet)) B.quiet[s] = 0;
      if (Array.isArray(B.switchCool)) B.switchCool[s] = 0;
      B.res = (B.res || 0) + c;
    }
    if (game.lend) { game.lend.offer[s] = 0; game.lend.ask[s] = 0; }
    const rec = game.history[game.history.length - 1], k = hereCount(game);
    const fc = Array.from({ length: N }, (_, j) => rec && rec.seats[j] && j !== s && !gone(game, j) ? rec.seats[j].spend : RULES.usual);
    const m = { fc, saving: false, since: 0, days: 0, rest: 0, tol: MODES.tolerance[s], expect: 0, interest: 0, wish: 0, held: false,
      cut: 0, spell: false, inc0: 0, extra: 0, free: true, conf: TRUST.conf[s], rep0: 0, up: TRUST.conf[s], raising: false, pinned: false };
    game.minds[s] = m;
    const others = fc.reduce((a, f, j) => j === s || gone(game, j) ? a : a + f, 0);
    const grossExpect = (k > 1 ? others / (k - 1) : 0) + (bankerExpect(game) + stateExpect(game)) / k;
    const expect = grossExpect * (1 - stateTaxRate(game));
    const plan = game.plan.slice();
    if (game.bots === 'trust' || game.bots === 'cuts') planWithCut(game, s, game.bots === 'trust' ? TRUST : CUTS, expect, null, plan, []);
    else plan[s] = nearStep(Math.min(mayOf(game, s), Math.max(TRUST.floor, expect)));
    game.plan[s] = plan[s];
    m.fc[s] = plan[s];
    for (let j = 0; j < N; j++) if (j !== s && game.minds[j] && game.minds[j].fc) game.minds[j].fc[s] = plan[s];
    ensureUsual(game);
    game.usual[s] = { paid: plan[s], repaid: 0, income: grossExpect, downAll: 0 };
    game.cutFrom[s] = null; game.upFrom[s] = null;
    return { coins: c, plan: plan[s], expect };
  }
  // you become the banker (on) or a family again (off). As the banker, seat 0 plays itself under the
  // 'trust' rule with settings s0 ({ learn, start, stop, base, share }) and starts from what it has seen
  function setBanker(game, on, s0) {
    const B = game.bank;
    B.human = !!on; B.choice = null; game.seat0 = on ? 'bot' : 'you';
    B.s0 = on ? { ...s0 } : null;
    if (on) {
      const m = game.minds[0], last = game.history[game.history.length - 1];
      if (last) m.fc = last.seats.map(x => x.spend);
      Object.assign(m, { expect: game.last[0], interest: interestOf(game, game.debt[0], 0), rate: rateOf(game, 0), cut: 0, conf: TRUST.conf[0] || 0,
        up: TRUST.conf[0] || 0, raising: false,
        saving: false, free: game.debt[0] <= EPS, held: false, wish: game.plan[0], pinned: false });
      if (game.lend && game.lend.mine) { game.lend.mine.offer = 0; game.lend.mine.ask = 0; }
    }
  }

  function setTerms(game, { rate, buffer, fixedLimit } = {}) {
    if (!bankOn(game)) return;
    if (rate != null && Number.isFinite(+rate) && +rate >= 0) {
      const was = RULES.rate;
      game.bank.rate = +rate; RULES.rate = +rate;
      restateUsual(game, was, +rate, 0);
    }
    if (!game.bank.flex && fixedLimit != null && Number.isFinite(+fixedLimit)) game.bank.fixedLimit = Math.max(0, +fixedLimit);
    if (buffer != null && Number.isFinite(+buffer)) game.bank.buffer = +buffer;
  }

  function restateSeat(game, j, was, now) {
    const dr = now - was;
    if (Math.abs(dr) < 1e-12 || !game.bank.open) return;
    ensureUsual(game);
    const extra = dr * Math.max(game.debt[j], 0), m = game.minds && game.minds[j];
    game.usual[j].repaid -= extra; game.usual[j].downAll -= extra;
    if (m && Number.isFinite(m.rep0)) m.rep0 -= extra;
  }

  function restateUsual(game, was, now, bankIdx = 0) {
    const dr = now - was;
    if (Math.abs(dr) < 1e-12 || !game.bank.open) return;
    ensureUsual(game);   // (built from the history, at the rates its days had, when it was not kept yet)
    for (let j = 0; j < N; j++) if (bankOf(game, j) === bankIdx) restateSeat(game, j, was, now);
  }

  function useTerms(game) { if (bankOn(game) && game.bank.open && game.bank.rate != null) RULES.rate = game.bank.rate; }
  // the seats in a new order (perm[new seat] = old seat), with everything that is kept by seat
  function permuteSeats(game, perm) {
    const by = a => perm.map(o => a[o]);
    game.debt = by(game.debt); game.last = by(game.last); game.treats = by(game.treats); game.plan = by(game.plan);
    game.minds = by(game.minds).map(m => ({ ...m, fc: by(m.fc) }));
    if (bankOn(game)) {
      game.bank.quiet = by(game.bank.quiet);
      if (game.bank.of) game.bank.of = by(game.bank.of);
      if (game.bank.repA) game.bank.repA = by(game.bank.repA);
      if (game.bank.repB) game.bank.repB = by(game.bank.repB);
      if (game.bank.switchCool) game.bank.switchCool = by(game.bank.switchCool);
    }
    if (game.out) game.out = by(game.out);
    for (const r of game.history) {
      r.seats = by(r.seats); r.stalls = by(r.stalls);
      if (r.next && r.next.plan) r.next.plan = by(r.next.plan);
      const at = s => perm.indexOf(s);
      r.events = r.events.map(e => {
        if (e.seat != null) return { ...e, seat: at(e.seat), ...(e.from != null ? { from: at(e.from) } : {}) };
        if (e.returned) return { ...e, returned: e.returned.map(at) };
        return e;
      });
    }
  }


  const STATE_TEMP = [-0.4, 0.6, 0.3, -0.2, 0.0, 0.8, 0.8];
  function initSeat0Bot(game, s0) {
    if (s0) {
      game.s0 = { ...s0 };
      if (bankOn(game)) game.bank.s0 = { ...s0 };
    }
    if (game.seat0 === 'bot') return;
    game.seat0 = 'bot';
    const m = game.minds[0], last = game.history[game.history.length - 1];
    if (last) m.fc = last.seats.map(x => x.spend);
    Object.assign(m, { expect: game.last[0], interest: interestOf(game, game.debt[0], 0), rate: rateOf(game, 0),
      taxRate: stateTaxRate(game), cut: 0, conf: TRUST.conf[0] || 0, up: TRUST.conf[0] || 0, raising: false,
      saving: false, free: game.debt[0] <= EPS, held: false, wish: game.plan[0], pinned: false });
  }
  // Restate usual moving averages when sales tax rate changes so neighbours don't mistake tax shifts for thrift/raises
  function restateForTax(game, was, now) {
    const dt = now - was;
    if (Math.abs(dt) < 1e-12) return;
    ensureUsual(game);
    for (let j = 0; j < N; j++) {
      if (gone(game, j)) continue;
      const gross = was < 1 - EPS ? game.last[j] / (1 - was) : game.last[j];
      const delta = dt * gross;
      game.usual[j].income -= delta;
      game.usual[j].repaid -= delta;
      game.usual[j].downAll -= delta;
      const m = game.minds && game.minds[j];
      if (m && Number.isFinite(m.rep0)) m.rep0 -= delta;
    }
  }
  function setStateTax(game, taxRate) {
    if (!stateOn(game) || taxRate == null || !Number.isFinite(+taxRate)) return;
    const was = game.state.taxRate || 0;
    const now = Math.max(0, Math.min(0.5, Math.round(+taxRate * 100) / 100));
    if (Math.abs(now - was) < 1e-12) return;
    game.state.taxRate = now;
    restateForTax(game, was, now);
  }
  function foundState(game, { human = true, grace = 5, s0 = null } = {}) {
    game.state = {
      on: true, human: !!human, since: game.round, founded: game.round,
      grace: Math.max(1, Math.round(+grace || 5)),
      taxRate: 0, debt: 0, lastSpend: 0, lastPaid: 0, lastTax: 0,
      choice: null, stimChoice: 0, lastStim: 0, lastStimTotal: 0, stimTotal: 0, treats: 0,
    };
    if (human) {
      if (bankOn(game)) { game.bank.human = false; game.bank.choice = null; clampAiBank1Rate(game); updateBankerStance(game, 0); }
      initSeat0Bot(game, s0);
    }
    return game.state;
  }
  // Transfer Town Hall office between human and AI; when human leaves office, returns to home (`backToBank` for Mortimer start)
  function setStateLeader(game, human, { s0 = null, backToBank = false } = {}) {
    if (!stateOn(game)) return;
    game.state.human = !!human;
    game.state.since = game.round;
    game.state.choice = null;
    game.state.stimChoice = 0;
    game.state.bondLost = Array(N).fill(0);
    game.state.lift = null;
    if (human) {
      if (bankOn(game)) { game.bank.human = false; game.bank.choice = null; clampAiBank1Rate(game); updateBankerStance(game, 0); }
      initSeat0Bot(game, s0);
    } else if (backToBank && bankOn(game) && bankOpen(game)) {
      game.bank.human = true; game.bank.choice = null;
      initSeat0Bot(game, s0);
    } else {
      if (bankOn(game)) { game.bank.human = false; game.bank.choice = null; game.bank.s0 = null; }
      game.s0 = null;
      game.seat0 = 'you';
    }
  }
  // Richest active family (highest net bank savings + private loans lent to neighbours) among `seats`
  function richestSaver(game, seats = [0, 1, 2, 3, 4]) {
    let best = null;
    const wealth = s => savingsOf(game, s) + lentNb(game, s);
    for (const s of seats) {
      if (gone(game, s)) continue;
      if (best == null || wealth(s) > wealth(best) + EPS) best = s;
    }
    return best;
  }
  // Reinstate a closed or failed Bank 1 under the State: richest eligible villager contributes their personal savings
  // and folds their private loans to neighbours into Bank 1 (State bonds stay with the families),
  // and if equity is still below targetEq (need or 10), the State issues a recapitalization bond (state.debt += bond)
  // so Bank 1 opens immediately with positive equity and earns interest on government loans.
  function reinstateBank(game, seat, minEquity = null) {
    if (!bankOn(game)) return null;
    const B = game.bank;
    const wasClosed = !B.open;
    B.open = true; B.runoff = false; B.failed = false; B.human = false; B.saving = false; B.extra = false; B.choice = null;
    B.closedStateRate = null;
    B.lastBailDay = null; B.bail = null;
    B.lossFrom = B.written || 0;
    const wasRate = RULES.rate;
    B.rate = null; B.heat = 0; B.rumour = false;
    if (B.openRate != null) RULES.rate = B.openRate;
    else if (B.baseRate != null) RULES.rate = B.baseRate;
    if (!wasClosed) restateUsual(game, wasRate, RULES.rate, 0);
    if (Array.isArray(B.repA)) B.repA = Array(N).fill(RULES.rate);
    // When reopening a closed cash-only bank, the physical coins held by villagers enter the bank's vault as reserves
    // (assets = vault cash, liabilities = deposits -> equity starts cleanly at 0 before the new banker's equity & bond)
    if (wasClosed) {
      let netCash = 0;
      for (let i = 0; i < N; i++) netCash += game.last[i] - game.debt[i];
      if (stateOn(game)) netCash += (game.state.lastTax || 0) - (game.state.debt || 0);
      B.res = netCash;
    }
    let contrib = 0, folded = 0;
    if (seat != null && !gone(game, seat)) {
      if (rivalOpen(game) && bankOf(game, seat) === 1) switchBank(game, seat, 0, false);
      const sav = Math.max(0, savingsOf(game, seat));
      if (sav > EPS) { game.debt[seat] = game.last[seat]; contrib = sav; }
      folded = foldPrivateLoans(game, seat);
      contrib += folded;
      if (game.minds && game.minds[seat]) game.minds[seat].free = game.debt[seat] <= EPS;
    }
    const eqAfter = equity(game, 0);
    const targetEq = minEquity != null ? Math.max(1, +minEquity) : Math.max(B.need || 5, wasClosed ? 10 : 5);
    let bond = 0;
    if (eqAfter < targetEq - EPS && stateOn(game)) {
      bond = targetEq - eqAfter;
      game.state.debt = (game.state.debt || 0) + bond;
      if (rivalOpen(game) && stateBankOf(game) === 1) { B.res = (B.res || 0) + bond; B.rival.res = (B.rival.res || 0) - bond; }
    }
    B.last = Math.max(bankerLeast(), bankDue(game));
    updateBankerStance(game, 0);
    return { seat, contrib, folded, bond, equity: equity(game, 0), wasClosed };
  }

  function aiStateStep(game) {
    const active = [], bots = [];
    for (let i = 0; i < N; i++) {
      if (gone(game, i)) continue;
      active.push(i);
      if (i >= firstBot(game)) bots.push(i);
    }
    const K = Math.max(1, active.length);
    const meas = bots.length ? bots : active;
    const cap = game.cap || RULES.make;
    const goal = targetWellbeing(game);
    const G = game.state;
    const B_exp = bankerExpect(game);
    const govInt = stateDue(game);
    const last = game.history.length ? game.history[game.history.length - 1] : null;
    const paidArr = meas.map(i => last ? last.seats[i].paid : game.plan[i]);
    const avgPaid = paidArr.reduce((a, x) => a + x, 0) / meas.length;
    const allPaidAvg = active.reduce((a, i) => a + (last ? last.seats[i].paid : game.plan[i]), 0) / K;
    const soldOut = !!(last && last.stalls.some(st => st.share < 1 - EPS));
    const headroom = K * (cap - goal) - B_exp;
    const avgPrivInt = meas.reduce((a, i) => a + interestOf(game, game.debt[i], i), 0) / meas.length;
    const sCap = spendCap(), least = stateLeast(game);
    const care = game.gov || GOV, load = govInt / Math.max(1, Math.min(sCap, cap));
    const room = load <= care.hold + EPS ? 1 : load >= care.stop - EPS ? 0 : (care.stop - load) / (care.stop - care.hold);
    const low = (Math.min(TRUST.floor, goal - 2) + goal) / 2, keep = low + (goal - 1 - low) * room, top = low + 1 + (goal - 0.35 - low - 1) * room;
    if (soldOut || headroom < 1) {
      // Overheating / banker interest squeezing capacity: cut G to 0 (clamped to least) and tax enough to retire govDebt without crashing below goal
      const grossPer = Math.min(cap, Math.max(allPaidAvg, goal) + B_exp / K);
      const tauSafe = Math.max(0, 1 - (goal + avgPrivInt + 0.1) / Math.max(1, grossPer));
      const tauNeed = (govInt + Math.max(3, 2 - headroom)) / Math.max(1, K * grossPer);
      const tau = Math.round(Math.min(0.45, Math.max(tauSafe, Math.min(tauNeed, tauSafe + 0.08))) * 100) / 100;
      setStateTax(game, tau);
      G.lift = false;
      G.why = { k: 'cool', room, tax: tau };
      return { spend: 0, stim: 0 };
    }
    if (G.lift == null) G.lift = avgPaid < top - EPS;                    // on taking office: anything under the lift's end
    else if (G.lift ? avgPaid >= top - EPS : avgPaid < keep - EPS) G.lift = !G.lift;
    const grossFor = g => allPaidAvg + (B_exp + g) / K;
    const balTau = (least + govInt) / Math.max(1, K * grossFor(least));
    const own = (spend0, tau0) => {
      const s0 = Math.max(least, spend0), g0 = K * grossFor(s0), busy = last ? Math.max(...last.stalls.map(q => q.asked)) - ((last.town.state && last.town.state.spend) || 0) / K : 0,
        full = Math.floor(Math.min(K * (cap - 0.2 - allPaidAvg) - B_exp, K * (cap - 0.2 - busy)) + EPS);
      const more = Math.max(0, Math.floor(Math.min(Math.min(sCap, goal, full, stateMay(game)) - s0, (0.45 * g0 - tau0 * g0) / 0.55) + EPS));
      if (more > 0) setStateTax(game, Math.ceil((tau0 * g0 + more) / (g0 + more) * 100 - 1e-6) / 100);
      return s0 + more;
    };
    if (G.lift) {
      const tau0 = Math.round(Math.min(0.45, balTau * (1 - room)) * 100) / 100;
      setStateTax(game, tau0);
      G.why = { k: 'lift', room, tax: tau0 };
      const maxSafe = Math.max(0, Math.floor(K * (cap - 0.6 - allPaidAvg) - B_exp));
      const wantPerStall = Math.max(0, (goal + 1.5 + avgPrivInt) - (allPaidAvg + B_exp / K));
      const spend = nearStep(Math.min(sCap, maxSafe, Math.max(3, Math.min(12, K * wantPerStall))) * Math.max(0.34, room));
      const paidEff = Math.min(stateMay(game), sCap, Math.max(least, spend));
      const stimRoom = stateStimMax(game, paidEff);
      const fl = nearStep(TRUST.floor);
      const atFloor = active.filter(i => (game.plan[i] || 0) <= fl + EPS).length;
      const avgDebt = active.reduce((a, i) => a + Math.max(0, game.debt[i]), 0) / K;
      let stim = 0;
      if (stimRoom > 0) {
        if (atFloor > 0) stim = Math.min(stimRoom, Math.max(2, Math.min(6, Math.ceil(goal - avgPaid))));
        else if (avgPaid < goal - 1.0 && avgDebt > 6) stim = Math.min(stimRoom, Math.max(1, Math.min(4, Math.floor(avgDebt / 5))));
      }
      return { spend: own(spend, tau0), stim: Math.floor(stim * room + EPS) };
    }
    // holding: the least spending and the balancing tax, rounded up, as long as that leaves the town above what it defends
    const safe = Math.max(0, 1 - keep / Math.max(1, grossFor(least)));
    const tau0 = Math.ceil(Math.min(0.45, balTau, safe) * 100 - 1e-6) / 100;
    setStateTax(game, tau0);
    G.why = { k: 'hold', room, tax: tau0, eased: safe < Math.min(0.45, balTau) - EPS };
    return { spend: own(least, tau0), stim: 0 };
  }
  // Helper: rolling wellbeing series for a family seat (`kind === 'fam'`) or banker (`kind === 'bank1' | 'bank2'`)
  function wellbeingSeries(game, kind, seat) {
    const out = [];
    for (const h of game.history) {
      if (kind === 'fam') {
        if (h.seats[seat] && h.seats[seat].state !== 'gone') out.push(h.seats[seat].spend);
      } else if (kind === 'bank1') {
        out.push(h.town.banker != null ? h.town.banker : 0);
      } else if (kind === 'bank2') {
        if (h.town.rival) out.push(h.town.rival.banker != null ? h.town.rival.banker : 0);
      }
    }
    return out;
  }
  const avgArr = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;

  function foundVote(game, { proposerKind = 'fam', proposerSeat = 0, cast = [0, 1, 2, 3, 4, 5], famOf = s => s, stagDays = 10, slumpGoods = 6, slumpDays = 2, bankLoss = 40 } = {}) {
    const goal = targetWellbeing(game);
    const eqFam = RULES.usual;
    const eqBank = Math.max(TRUST.floor + 1, RULES.rate * RULES.startDebt * N);
    const closedBank = bankOn(game) && !bankOpen(game);
    const sGoods = Math.max(0, +slumpGoods || 0);
    const sDays = Math.max(1, Math.round(+slumpDays || 2));
    const minRound = Math.min(2, sDays);
    const lossShare = Math.max(0, +bankLoss || 0) / 100;
    const lossOf = kind => {
      const B = bankOn(game) ? game.bank : null, b = kind === 'bank1' ? B : kind === 'bank2' && B ? B.rival : null;
      return b ? { lost: Math.max(0, (b.written || 0) - (b.lossFrom || 0)), start: b.E0 || 0 } : null;
    };
    const voters = [];
    const evalVoter = (kind, seat, charIdx) => {
      const eq = kind === 'fam' ? eqFam : eqBank;
      const ser = wellbeingSeries(game, kind, seat);
      const fallback = kind === 'fam' ? eqFam : kind === 'bank1' ? bankDue(game) : (rivalOpen(game) ? bankBooks(game, 1).due : eqBank);
      const recent = ser.length ? avgArr(ser.slice(-4)) : fallback;
      const last2 = ser.length >= 2 ? avgArr(ser.slice(-2)) : recent;
      const prev2 = ser.length >= 4 ? avgArr(ser.slice(-4, -2)) : recent;
      const rising = ser.length >= 4 && last2 > prev2 + 0.6 && recent > eq + 0.25;
      // Consecutive recent days below (goal - 1) and below the dissatisfaction threshold (sGoods)
      let stuck = 0, slumpStreak = 0;
      for (let k = ser.length - 1; k >= 0; k--) {
        if (ser[k] >= goal - 1 - EPS) break;
        stuck++;
      }
      for (let k = ser.length - 1; k >= 0; k--) {
        if (ser[k] >= sGoods - EPS) break;
        slumpStreak++;
      }
      const temp = STATE_TEMP[charIdx] != null ? STATE_TEMP[charIdx] : 0;
      let needSlump = Math.max(1, Math.round(sDays + temp * 1.5));
      if (closedBank && kind === 'fam') needSlump = Math.min(needSlump, 2);
      const low = Math.min(eq - 0.5, sGoods);
      let needDays;
      if (recent <= low) needDays = sDays;
      else if (recent < eq) needDays = sDays + (recent - low) / Math.max(0.5, eq - low) * Math.max(0, stagDays - sDays);
      else needDays = stagDays + (recent - eq) * 2.0;
      needDays = Math.max(1, Math.round(needDays + temp * 3));
      if (closedBank && kind === 'fam') needDays = Math.min(needDays, 2);
      const loss = kind === 'fam' ? null : lossOf(kind), lossAt = loss ? lossShare * loss.start : 0;
      const lostEnough = !!loss && lossShare > EPS && loss.start > EPS && loss.lost >= lossAt - EPS;
      let yes = false, reason = 'wait';
      if (game.round < minRound) { yes = false; reason = 'early'; }
      else if (lostEnough) { yes = true; reason = 'bankLoss'; }
      else if (recent >= goal - 1 - EPS && recent >= sGoods - EPS) { yes = false; reason = 'happy'; }
      else if (rising && slumpStreak === 0) { yes = false; reason = 'rising'; }
      else if (slumpStreak >= needSlump) {
        yes = true;
        reason = closedBank && kind === 'fam' ? 'noBank' : 'slump';
      } else if (stuck >= needDays) {
        yes = true;
        reason = closedBank && kind === 'fam' ? 'noBank' : recent < eq - 0.75 ? 'slump' : 'stagnant';
      } else {
        yes = false;
        if (slumpStreak > 0) reason = 'waitSlump';
        else reason = kind !== 'fam' && recent >= eq - 0.5 ? 'bankerVeto' : recent < eq - 0.75 ? 'waitSlump' : 'waitStag';
      }
      voters.push({ kind, seat, charIdx, yes, recent, stuck, needDays, slumpStreak, needSlump, slumpGoods: sGoods, reason,
        ...(loss ? { lost: loss.lost, lossAt, lossShare, startEquity: loss.start } : {}) });
    };
    for (let s = 0; s < N; s++) {
      if (gone(game, s)) continue;
      if (proposerKind === 'fam' && s === proposerSeat) continue;
      const fam = famOf(s);
      evalVoter('fam', s, cast[fam] != null ? cast[fam] : fam);
    }
    if ((!bankOn(game) || bankOpen(game)) && proposerKind !== 'bank1') {
      evalVoter('bank1', null, cast[N] != null ? cast[N] : N);
    }
    if (rivalOpen(game)) {
      evalVoter('bank2', null, N + 1);
    }
    const yesCount = voters.filter(v => v.yes).length;
    return {
      target: goal, voters, yes: yesCount, no: voters.length - yesCount, total: voters.length,
      unanimous: voters.length > 0 && yesCount === voters.length,
    };
  }
  // Approval / removal / challenge vote on the sitting statesman.
  // Voters support the sitting leader if their smoothed recent wellbeing (3-day avg) is >= target - 1 (11-12)
  // OR increasing compared to the preceding 3-day window. Strict majority against removes/replaces the leader.
  function approvalVote(game, { cast = [0, 1, 2, 3, 4, 5], famOf = s => s, challengerKind = null, challengerSeat = null } = {}) {
    if (!stateOn(game)) return null;
    const G = game.state, goal = targetWellbeing(game);
    const daysInOffice = Math.max(0, game.round - (G.since || 0));
    const graceLeft = Math.max(0, (G.grace || 5) - daysInOffice);
    const voters = [];
    const evalSupporter = (kind, seat, charIdx) => {
      const isChallenger = challengerKind === kind && (kind !== 'fam' || seat === challengerSeat);
      const ser = wellbeingSeries(game, kind, seat);
      const win = Math.min(3, Math.max(1, Math.floor(Math.max(2, ser.length) / 2)));
      const recentArr = ser.slice(-win);
      const prevArr = ser.slice(-(win * 2), -win);
      const recent = recentArr.length ? avgArr(recentArr) : (kind === 'fam' ? RULES.usual : bankDue(game));
      const prev = prevArr.length ? avgArr(prevArr) : recent;
      let support, reason;

      const lostB = kind === 'fam' && Array.isArray(G.bondLost) ? G.bondLost[seat] || 0 : 0;
      if (isChallenger) {
        support = false; reason = 'challenger';
      } else if (lostB >= 1 - EPS) {
        support = false; reason = 'bondsLost';
      } else if (recent >= goal - 1 - EPS) {
        support = true; reason = 'thriving';
      } else if (prevArr.length && recent > prev + 0.08) {
        support = true; reason = 'improving';
      } else if (!prevArr.length && ser.length >= 2 && ser[ser.length - 1] > ser[ser.length - 2] + 0.08) {
        support = true; reason = 'improving';
      } else {
        support = false;
        reason = recent < prev - 0.08 ? 'falling' : 'stalled';
      }
      voters.push({ kind, seat, charIdx, support, recent, prev, reason, ...(lostB > EPS ? { lost: lostB } : {}) });
    };
    for (let s = 0; s < N; s++) {
      if (gone(game, s)) continue;
      const fam = famOf(s);
      evalSupporter('fam', s, cast[fam] != null ? cast[fam] : fam);
    }
    if (!bankOn(game) || bankOpen(game)) {
      evalSupporter('bank1', null, cast[N] != null ? cast[N] : N);
    }
    if (rivalOpen(game)) {
      evalSupporter('bank2', null, N + 1);
    }
    const support = voters.filter(v => v.support).length;
    const oppose = voters.length - support;
    return {
      target: goal, daysInOffice, grace: G.grace || 5, graceLeft,
      voters, support, oppose, total: voters.length,
      ousted: graceLeft === 0 && oppose > voters.length / 2,
      challengeWins: oppose > voters.length / 2,
    };
  }


  const bankEarns = game => {
    if (!bankOn(game) || !bankOpen(game)) return 0;
    let loans = 0, due = 0;
    for (let i = 0; i < N; i++) if (!gone(game, i) && bankOf(game, i) === 0 && game.debt[i] > EPS) { loans += game.debt[i]; due += interestOf(game, game.debt[i], i); }
    if (stateOn(game) && stateBankOf(game) === 0 && (game.state.debt || 0) > EPS) { loans += game.state.debt; due += game.state.debt * stateRateFor(game, 0); }
    return loans > EPS ? due / loans : 0;
  };
  function rivalThresholdOf(game, earns = bankEarns(game)) {
    const B = game && game.bank;
    const base = B && B.rivalThreshold != null ? Math.max(1, +B.rivalThreshold) : RIVAL.interestAt;
    const floor = Math.min(base, B && B.rivalFloor != null ? Math.max(1, +B.rivalFloor) : RIVAL.interestFloor);
    const openR = B && B.openRate != null ? B.openRate : (B && B.baseRate != null ? B.baseRate : 0.10);
    const dear = Math.max(0, Math.min(1, (earns - (openR - RIVAL.ease)) / RIVAL.ease));
    return Math.round((base - (base - floor) * dear) * 1e6) / 1e6;
  }

  // a copy of everything but the history, the computer players' minds too
  function copyGame(game) {
    ensureUsual(game);
    const { history, ...rest } = game;
    return { ...JSON.parse(JSON.stringify(rest)), history: [] };
  }
  // the day's result if you spent `amount`, with the game left as it was
  function peek(game, amount) { return playRound(copyGame(game), amount); }

  const api = { RULES, MODES, CUTS, TRUST, ORIGINAL, RIVAL, configure, settings, BOTS: Object.keys(BOTS), newGame, playRound, options, peek, copyGame, maxOf, capOf, mayOf, limitOf, flexOn,

    equity, interestOf, bankDue, bankMax, savingsOf, takeCapitalOf, heldOf, runoffOn, runoffRate, runoffIntOf, holeOf, saverOf, takeOver, closeBank, setBanker, setTerms, useTerms, permuteSeats,

    canTake, failCut, lift, leave, gone, hereCount, comeBack,
    bailIn, bailInPreview, bailVote, outsideOf, loansOf, bailNeed, BAIL_FATIGUE_DAYS,

    rivalOpen, rivalThresholdOf, bankOf, stateBankOf, stateRateFor, stateRateOf, minBankStateRate, rateOf, bankBooks, switchBank, switchStateBank, bankRatioSpec, canRivalAbsorb, rivalAbsorb, rivalAbsorbPreview,

    stateOn, stateTaxRate, stateInterest, tillOf, stateMay, stateGoodsMax, stateLeast, stateStimMax, spendCap, STIM_MAX, liftTill, LEND, newLend, ensureLend, lendMorning, lendEvening, lendRate, bondRate, bondTotal, bondDue, stateDue, stateUsesTown, stateCanPay, stateBurden,
    GOV, owesNb, lentNb, spareOf, townOffer, roomOf, refiRoomOf, stateRoom, stateTown, targetWellbeing, foundState, setStateLeader, setStateTax, reinstateBank, richestSaver, foundVote, approvalVote };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThriftAmounts = api;
})(typeof window !== 'undefined' ? window : globalThis);
