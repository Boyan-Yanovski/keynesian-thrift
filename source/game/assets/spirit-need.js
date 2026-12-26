
const spiritNeed = (() => {
  const clamp01 = v => Math.max(0, Math.min(1, +v || 0));
  const set = (k, def) => {
    try { const v = (setInPlay ? JSON.parse(setInPlay) : setNow)[k]; return Number.isFinite(+v) ? +v : def; } catch (e) { return def; }
  };
  const under = (share, thr) => thr > 0 && share < thr ? clamp01((thr - share) / thr) : 0;
  let apKey = '', apShare = null;
  function approvalShare() {        // counted once a day, as the Town Hall card counts it
    const key = `${S.round}|${S.history.length}|${S.state && S.state.since}`;
    if (key !== apKey) { apKey = key; const ap = currentApproval(); apShare = ap && ap.total ? ap.support / ap.total : null; }
    return apShare;
  }
  function combine(river, you, approval, meeting, founded) {
    let all = founded ? approval : 1 - (1 - river) * (1 - you);
    if (meeting) all = Math.max(all, 0.8);
    const parts = founded ? [['approval', approval]] : [['river', river], ['you', you]];
    const top = parts.reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
    return { river, you, approval, meeting: !!meeting, all, why: meeting ? 'meeting' : all > 0 ? top[0] : null };
  }
  return function spiritNeed() {
    const T = typeof window !== 'undefined' && window.SPIRIT_TEST;
    if (T) return combine(clamp01(T.river), clamp01(T.you), clamp01(T.approval), !!T.meeting, !!T.approval && !T.river && !T.you);
    if (!S || !started || (typeof preparing !== 'undefined' && preparing)) return combine(0, 0, 0, false, false);
    const meeting = !!(typeof HILL_MEET !== 'undefined' && HILL_MEET.calling);
    if (stateOn()) {
      const sh = youState() ? approvalShare() : null;
      return combine(0, 0, sh == null ? 0 : under(sh, set('spiritSupport', 70) / 100), meeting, true);
    }
    const lv = RV.level, usual = RV.usualHere();
    const river = lv.shown != null && usual > 0 ? under(lv.shown / usual, set('spiritRiver', 90) / 100) : 0;
    let you = 0;
    const last = S.history && S.history.length ? S.history[S.history.length - 1] : null;
    if (last && !youState()) {
      const thr = set('spiritYou', 90) / 100;
      if (youBank()) {
        const here = S.out ? N - S.out.filter(Boolean).length : N;
        const u = bankOn() && (S.bank.open || rivalOpen()) ? here * set('rate', RULES.rate) * set('startDebt', RULES.startDebt) : 0;
        if (u > 0) you = under((last.town.banker || 0) / u, thr);
      } else { const x = last.seats[seatOf(YOU)], u = set('usual', RULES.usual); if (x && u > 0) you = under(x.spend / u, thr); }
    }
    return combine(river, you, 0, meeting, false);
  };
})();
