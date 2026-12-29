// The rulebook and the guide share the same dialog. Keep the current guide
// chapter intact, and let the player scroll or jump to any rule within it.
const ruleIcons = {
  ruleDay:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
  ruleStalls:'M4 10v11h16V10M2 8l2-5h16l2 5q0 5-5 2-3 3-5 0-3 3-5 0-5 3-5-2ZM7 10l1-7m4 7V3m5 7-1-7M8 21v-6h5v6',
  ruleScore:'M7 3h10v5c0 11-10 11-10 0ZM7 5H3c0 5 1 7 5 7m9-7h4c0 5-1 7-5 7m-4 4v5m-5 0h10',
  ruleNeighbours:'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM6 21v-2a6 6 0 0 1 12 0v2ZM5 6q-5 3 0 6m14-6q5 3 0 6M2 19v-2q0-2 2-2m18 4v-2q0-2-2-2',
  ruleBank:'M2 8l10-6 10 6ZM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20',
  ruleFailure:'M12 3 2 21h20ZM12 10v4m0 3v.4',
  ruleLoans:'M2 6h18l-3-3m5 15H4l3 3m10-9a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z'
};
const rulePages = $('rulePages');
const ruleTopics = [...rulePages.querySelectorAll('section')];
function toggleRuleMenu(expanded) {
  $('ruleNav').classList.toggle('expanded', expanded);
  $('ruleMenu').setAttribute('aria-expanded', expanded);
}
function markTopic() {
  if ($('helpRulesCard').hidden) return;
  const top = rulePages.getBoundingClientRect().top + Math.min(96, rulePages.clientHeight * .24);
  const links = [...$('ruleLinks').children];
  const last = rulePages.scrollTop + rulePages.clientHeight >= rulePages.scrollHeight - 2;
  const current = last ? links.at(-1) : links.filter(b => $(b.dataset.topic).getBoundingClientRect().top <= top).at(-1);
  if (!current || current.hasAttribute('aria-current')) return;
  for (const b of links) b.removeAttribute('aria-current');
  current.setAttribute('aria-current','location');
  const nav = $('ruleNav'), y = current.getBoundingClientRect(), box = nav.getBoundingClientRect();
  if (y.top < box.top) nav.scrollTop += y.top - box.top;
  else if (y.bottom > box.bottom) nav.scrollTop += y.bottom - box.bottom;
}
function jumpToRule(id) {
  toggleRuleMenu(false);
  const section = $(id);
  const target = section.getBoundingClientRect().top - rulePages.getBoundingClientRect().top;
  rulePages.scrollTop += target;
  section.focus({preventScroll:true});
  markTopic();
}
function openRulebook() {
  const close = $('helpClose');
  $('ruleClose').firstElementChild.innerHTML = close.firstElementChild.innerHTML;
  $('ruleClose').setAttribute('aria-label',close.title);
  $('ruleMenu').querySelector('span').textContent = $('ruleContents').textContent;
  $('ruleMenu').setAttribute('aria-label', $('ruleContents').textContent);
  $('helpBackGuide').setAttribute('aria-label',$('ruleReturn').textContent);
  $('ruleTop').querySelector('span').innerHTML = winHTML('help','backTop');
  $('ruleLinks').replaceChildren();
  for (const section of ruleTopics) {
    if (section.closest('[hidden]')) continue;
    section.tabIndex = -1;
    const link = document.createElement('button');
    link.type = 'button';
    link.setAttribute('aria-controls',section.id);
    link.dataset.topic = section.id;
    link.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+ruleIcons[section.id]+'"/></svg>';
    link.append(section.querySelector('h2').textContent);
    link.onclick = () => jumpToRule(section.id);
    $('ruleLinks').append(link);
  }
  $('rulePaper').href = PAPER_URL;
  $('rulePaper').lastElementChild.innerHTML = winHTML('guide','paper') + '<small>' + winHTML('guide','paperBy') + '</small>';
  townGuide.drawMarket($('ruleMarket'), YOU);
  $('ruleGoods').innerHTML = GOODS.map((_,i)=>goodSVG(i)).join('');
  $('ruleNav').scrollTop = rulePages.scrollTop = 0;
  toggleRuleMenu(false);
  markTopic();
}
$('ruleMenu').onclick = () => {
  const opening = !$('ruleNav').classList.contains('expanded');
  toggleRuleMenu(opening);
  if (opening) $('ruleLinks').querySelector('[aria-current]')?.focus();
};
$('ruleClose').onclick = () => closeHelp();
$('ruleTop').onclick = () => jumpToRule('ruleDay');
rulePages.addEventListener('scroll', markTopic, {passive:true});
rulePages.addEventListener('pointerdown', () => toggleRuleMenu(false));
$('helpOv').addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('helpRulesCard').hidden) return;
  e.preventDefault();
  if ($('ruleNav').classList.contains('expanded')) {
    toggleRuleMenu(false);
    $('ruleMenu').focus();
  } else showGuide(true);
});
window.addEventListener('resize', () => { toggleRuleMenu(false); markTopic(); });
// the help's numbers and its words on the neighbours, from the settings of the game in play
const NUMWORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function trustWords() {
  const T = TC.TRUST;
  const each = (k, f) => {
    const xs = [1, 2, 3, 4].map(s => T[k][s]), lo = Math.min(...xs), hi = Math.max(...xs);
    return hi - lo < 1e-9 ? f(lo) : `${f(lo)} to ${f(hi)} (each their own)`;
  };
  const coins = x => `${num(x)}¤`, pc = x => `${num(x * 100)}%`, part = x => Math.abs(x - 0.5) < 1e-9 ? 'half' : pc(x);
  const days = T.window === 1 ? 'the day' : T.window <= 10 ? `${NUMWORD[T.window]} days` : `${T.window} days`;

  const usual = T.window === 1 ? 'than the day before' : `than they usually do (on average over about the last ${days})`;
  const over = T.window === 1 ? 'that day' : 'over those days';
  const paid = T.gap > 0 ? `paid down at least ${num(T.gap)}¤ of their debt ${over} (takings less spending and interest)` : `borrowed no more ${over}`;

  const more = !!(S && S.copyMore);
  const last = T.window === 1 ? 'on the day' : `over about the last ${days}`;
  const watch = more
    ? `<p>They watch anyone in debt who has paid down ${T.gap > 0 ? `at least ${num(T.gap)}¤ more` : 'more'} than they have ${last} (takings less spending and interest). They also learn from their own saving.</p>
    <p>They ignore extra income from higher sales.${T.conf.slice(1).some(c => Math.abs(c) > 1e-9) ? ` They begin expecting ${each('conf', pc)}.` : ''}</p></div>` : '';
  const copies = more ? 'they copy the neighbour who has paid down the most. They cut their spending by what that neighbour pays down a day.'
    : 'they copy the neighbour whose saving worked best. They cut spending by the same amount that neighbour has cut since starting.';
  const conf = [1, 2, 3, 4].some(s => Math.abs(T.conf[s]) > 1e-9) ? ` They begin expecting ${each('conf', pc)}.` : '';

  const plain = [1, 2, 3, 4].every(s => Math.abs(T.base[s]) < 1e-9 && Math.abs(T.share[s] - 1) < 1e-9);
  const satNote = T.satisfice > 1e-9 ? `, up to at most ${num(T.satisfice)}¤ a day (keeping any extra income in the bank)` : '';
  const spends = (plain ? 'spends the income they expect, less their interest (out of debt, all of it)'
    : `spends ${each('base', coins)} plus ${each('share', part)} of the income they expect, less their interest. Out of debt, they spend all of the income they expect`) + satNote;
  return `<div><p>Each neighbour guesses what the others will spend, and ${spends}. They also learn how much of each coin saved actually pays off debt.</p>
    <h3>Who do they watch?</h3>
    ${watch || `<p>They watch anyone who hands over fewer coins ${usual} and ${paid}. They also learn from their own saving.</p>
    <p>They ignore extra income from higher sales. A refund from a sold-out stall counts as neither savings nor income.${conf}</p></div>`}
    <div><h3>When do they cut back?</h3>
    <p>Once they expect at least <b>${each('start', pc)}</b> of each coin saved to reduce their debt, ${copies}</p>
    <p>They stop when they’re out of debt or expect less than <b>${each('stop', pc)}</b> to go towards repayment.</p>`
    + (T.raise > 1e-9 ? `<h3>When do they spend more?</h3>
      <p>By watching their own purchases and other families’ purchases, they learn how much of each coin spent more comes back as income. When they expect <b>${each('start', pc)}</b> or more back, they copy the most successful increase.</p>
      <p>They copy the full increase, up to ${num(T.raise)}¤ more. Spending can grow by at most ${num(T.raiseStep)}¤ a day. They stop if they expect less than ${each('stop', pc)} back.</p>` : '') + '</div>';
}

function ruleDayWords() {
  const role = youState() ? 'state' : youBank() ? 'bank' : 'family';
  const word = key => kc(winHTML('help', key));
  for (const [r, id] of Object.entries({family:'helpFamilyDay',bank:'helpBankDay',state:'helpStateDay'})) {
    $(id).hidden = r !== role;
    if (r === role) $(id).innerHTML = [1,2,3].map(n =>
      `<li><h3>${word(r+n)}</h3><p>${word(r+'Text'+n)}</p></li>`).join('');
  }
  const hints = [youFam() && 'mapHouse', youBank() || bankerGone() ? 'mapAccounts' : 'mapBank', 'mapNeighbour'];
  $('ruleMapHints').innerHTML = hints.filter(Boolean).map(k=>'<p>'+word(k)+'</p>').join('');
}
function ruleScoreWords(s) {
  const full = FULL(), target = satMarkOn();
  const label = key => winHTML('score',key).replace(/^./, c => c.toUpperCase());
  const bars = [[label('eq'),s.usual,'#337464'],['Goal threshold',GOAL.avg,'#bb8931']];
  if (target) bars.push(['Wellbeing target',satCapNow(),'#a74d31']);
  bars.push([label('cap'),full,'#528891']);
  const highest = Math.max(...bars.map(b => b[1]));
  $('ruleBenchmarks').innerHTML = bars.map(([key,value,tint]) =>
    `<div>${key}<b>${num(value)}</b></div><i style="--amount:${100*Math.max(0,value)/highest}%;--tint:${tint}"></i>`).join('');
  $('helpBenchmark').innerHTML = `The initial equilibrium is what each family spends at the start. Full capacity is the theoretical average if every stall sells everything it can make and the banker spends the interest.`
    + (target ? ` The panel shows the wellbeing target of <b>${num(satCapNow())}</b> instead, because spending is capped.` : '');
  $('ruleGoalNote').innerHTML = `<b>To reach the goal,</b> your own purchases must average more than <b>${GOAL.avg}</b> goods per day over the last <b>${GOAL.days}</b> days. The game checks this average at the end of each day.`;
}
function ruleWords() {
  ruleDayWords();
  const s = helpSettings();
  const { income, interest, limit, room, bankMax, max, min } = townOpening(s);
  $('helpBankShopping').textContent = youBank() ? '. You choose how much the bank spends across the stalls.'
    : s.fail || s.satisfice ? `. The banker, ${BANKER.full}, splits the bank’s spending equally among the open stalls.`
    : `. The banker, ${BANKER.full}, spends the interest at the five stalls, a fifth at each.`;
  const val = { make:s.make, over:s.make+3, startDebt:s.startDebt,
    rate:num(s.rate*100)+'%', limit:limShow(limit), floor:s.floor };
  for (const el of document.querySelectorAll('#rulePages [data-r]')) el.textContent = val[el.dataset.r];
  ruleScoreWords(s);
  // Later changes to the rate or loan limit must not change the first-day example.
  const credit = limShow(Math.abs(room));
  const rows = [['Yesterday’s sales',income], ['Interest due','− '+interest],
    [room < 0 ? 'Debt above the limit' : 'Room to borrow',(room<0?'− ':'+ ')+credit]];
  $('ruleLoanLedger').innerHTML = kc(rows.map(([label,coins])=>
    `<div><dt>${label}</dt><dd>${coins}¤</dd></div>`).join(''));
  const formula = `${income}¤ − ${interest}¤ ${room < 0 ? '−' : '+'} ${credit}¤`;
  const whole = Math.abs(s.usual + room - bankMax) < 1e-8;
  $('helpDay1').innerHTML = kc(whole ? `${s.satisfice ? 'Before the spending cap' : 'On the first day'}, that is <b>${formula} = ${bankMax}¤</b>`
    : `In whole coins, that gives ${bankMax}¤ (from ${formula}).`);
  $('helpSpendingRange').innerHTML = kc((s.fail && bankMax < s.floor ? `The bank still allows ${s.floor}¤ for subsistence. ` : '')
    + (s.satisfice ? `The daily spending cap is ${s.satisficeCap}¤. ` : '')
    + `On day one a family can spend <b>${min === max ? `exactly ${max}¤` : `from ${min}¤ to ${max}¤`}</b>.`);
  $('botRule').innerHTML = kc(BOTRULE === 'trust' ? trustWords() : `<p>${BOT_WORDS[BOTRULE]}</p>`);
  bankRuleWords(s);
}

function bankRuleWords(s) {
  const B = S && S.bank, failure = B && B.canFail !== false;
  const floor = num(subsist()), rate = num(RULES.rate*100);
  const terms = termsSet() ? `Its banker has since set the interest at ${rate}% a day${B.flex ? ` and lends each family ${lendWords(-B.buffer)}` : `, with a debt limit of ${num(limitFor(0))}¤`}.` : '';
  $('ruleTerms').innerHTML = kc(failure
    ? `<b>Current terms</b> · ${rate}% daily interest, ${B.flex ? lendWords(-B.buffer) : num(limitFor(0))+'¤ debt limit'}.`
    : terms + ' Bank failure is switched off.');
  $('ruleTerms').hidden = !terms && !!failure;
  $('helpFail').hidden = !failure;
  if (!failure) {
    $('ruleBankRisk').replaceChildren();
    $('ruleLending').replaceChildren();
    return;
  }

  const capital = (B.res0 || 0)<-.05 ? ' and outside deposits' : (B.res0 || 0)>.05 ? ', plus vault reserves' : '';
  const limit = B.flex && s.rate > 0
    ? `The initial borrowing limit leaves each family ${floor}¤ after interest, with a further buffer of ${num(s.margin)}¤ of debt.`
    : `The opening debt limit is ${num(s.limit)}¤ per family.`;
  const bankMin = num(Math.min(subsist(), satCapNow() || Infinity));
  let policy;
  if (youBank()) {
    policy = S.startRole === N ? `You choose the bank’s spending. If its equity falls below zero, the bank fails and the game ends unless no family can take over and a majority votes to cover the loss together. In that case you stay on as banker.`
      : stateOn() ? 'If the bank fails, the family with the most savings takes it over and you return to your house.'
      : 'If a family can cover the loss, the one with the most savings takes over and you return to your house. Otherwise a majority vote to share the loss keeps you in charge. If the vote fails, the bank closes and you return home.';
  } else if (B.ratioTarget === false) {
    policy = `The banker spends all the interest at the five stalls, with a minimum of ${bankMin}¤${satCapNow() ? ` and a cap of ${num(satCapNow())}¤` : ''} each day.`;
  } else {
    const band = TC.bankRatioSpec(S), lo = num(band.lo*100), hi = num(band.hi*100);
    policy = `The bank aims to keep its equity between <b>${lo}% and ${hi}%</b> of its loans. Below ${lo}%, or after a write-off, it keeps up to ${num(B.keep)}¤ of daily interest and spends at least ${bankMin}¤. Above ${hi}%, it spends part of the surplus.`;
  }
  $('ruleBankRisk').innerHTML = kc(`<div><h3>When does the bank fail?</h3>
    <p>The bank starts with <b>${num(B.E0)}¤</b> of its own. This is its equity — the town’s debt minus the takings and savings the bank holds${capital}. The bank fails when equity falls below zero.</p>
    <h3>Unpaid debt</h3><p>${limit} ${terms} If a family has less than ${floor}¤ left after interest, the bank writes off the debt it cannot carry. That loss reduces the bank’s equity.</p>
    <h3>${youBank()?'Your role':'The banker’s spending'}</h3><p>${policy}</p></div>
    <div>${stateOn() && !(youBank() && S.startRole === N) ? stateFailHelp() : threeChoicesHelp(B)}</div>`);
  $('ruleLending').innerHTML = kc(lendHelp());
}
function lendHelp() {
  const r = num(TC.lendRate(S) * 100), br = num(TC.bondRate(S) * 100), floor = num(subsist());
  return `<div><h3>Who can lend?</h3>
    <p>After setting aside tomorrow’s spending and keeping at least ${floor}¤, a family may lend any spare coins to neighbours at <b>${r}% a day</b>, or to the Town Hall at <b>${br}% a day</b> (1 percentage point below the lowest bank sovereign rate).</p>
    <p>The Town Hall gets first priority when borrowing or refinancing higher-rate bank debt. Other families can then borrow to spend more or refinance their own bank loans. Computer players lend only if they expect neighbours to keep spending at least as much.</p>
    <h3>Repayment</h3>
    <p>Borrowers repay what they can spare. If their income after interest falls below ${floor}¤, lenders lose the part of the debt the borrower cannot afford to pay back.</p></div>
    <div><h3>Leaving or taking over</h3>
    <p>Families that leave lose what they lent. If a family takes over a failed bank, loans it made to neighbours become part of the bank’s equity.</p>
    <h3>Town Hall bonds</h3>
    <p>If the bank closes, its loans to the Town Hall become bonds held by depositors. They keep those bonds when a bank reopens.</p>
    <p>While the bank is closed, the Town Hall pays bondholders before spending more than ${floor}¤. If taxes after interest leave less than ${floor}¤, unaffordable bonds are written off. Families that lose at least 1¤ vote against the governor for the rest of the term.</p></div>`;
}
function stateFailHelp() {
  const floor = num(subsist()), need = num(Math.max(S.bank.need || 5, 5));
  return `<h3>Reopening the bank</h3>
    <p>While the Town Hall stands, the family with the most savings takes over the failed bank. The state issues a bond so the bank reopens with at least ${need}¤ of its own.</p>`
    + (youState() ? `<h3>As governor</h3>
    <p>You may instead let the bank close. Families whose loans were written off that night cover the loss first with their deposits. All remaining deposits, including the town’s and outside deposits, then contribute in proportion.</p>
    <p>Existing debts stay in receivership and ${BANKER.name} leaves. Only families can lend to the Town Hall, using existing coins. Its bank loans turn into bonds. Only the next governor can reopen the bank.</p>
    <p>You lose if the till falls below ${floor}¤. Any neighbour left below ${floor}¤ leaves unless you help from the till.</p>` : '');
}
function threeChoicesHelp(B) {
  const floor = num(subsist()), need = num(B.need);
  const takeover = B.need > 0 ? `cover the loss and put in ${need}¤ more` : 'put in more than the loss';
  return `<h3>A family takes over</h3>
    <p>${youBank() ? 'A family can take over if it can ' + takeover : 'If you can ' + takeover + ', you can become the banker. ' + BANKER.name + ' leaves and ' + CHAR_NAMES[castOf(YOU)] + ' Jr. runs your stall'}.</p>
    <h3>The town shares the loss</h3>
    <p>If more than half the town votes in favour, deposits cover the loss and give the bank a cushion of ${B.need>0 ? `${need}¤ or 10% of its loans, whichever is higher` : '10% of its loans'}. Existing debts stay and ${youBank() ? 'you stay' : BANKER.name+' stays'} in charge.</p>
    <p>Outside deposits and savings above ${floor}¤ go first. Affected borrowers spend less the next day. Neighbours who helped within the past ${TC.BAIL_FATIGUE_DAYS} days refuse to do it again unless closing the bank would force them to leave.</p>
    <h3>The bank closes</h3>
    <p>Deposits cover the loss. Debts still earn interest for depositors, but there are no new bank loans. ${BANKER.name} leaves. If you have less than ${floor}¤ left, you lose. Neighbours below that amount leave unless you help them.</p>`;
}
