// Use the opening terms even if the banker has changed them since. The bank's
// headroom and the spending slider are different when a floor or cap binds.
function townOpening(s) {
  const interest = Math.round(s.startDebt * s.rate * 1e9) / 1e9;
  const income = Math.round((s.usual + interest) * 1e9) / 1e9;
  const flexible = s.fail && s.flexLimit && s.rate > 0;
  const limit = flexible ? Math.max(0, (income - s.floor) / s.rate - s.margin) : s.limit;
  const room = limit - s.startDebt;
  const bankMax = Math.max(0, Math.floor(s.usual + room + 1e-9));
  const allowed = s.fail ? Math.max(s.floor, bankMax) : bankMax;
  const max = s.satisfice ? Math.min(s.satisficeCap, allowed) : allowed;
  return { interest, income, limit, room, bankMax, max, min: Math.min(s.floor, max) };
}

// Compare the same saver with a day when nobody cuts back. A family never
// buys from itself, so only the other savers' cuts affect its sales.
function townCutbacks(s, {usual, cut, bankOrder, income, interest, sold}) {
  const {startDebt, make, rate} = s;
  const orders = usual + bankOrder;
  const fill = demand => demand > make ? make / demand : 1;
  // As in the market, refunded coins stay with the buyer. With same-day
  // settlement, a fall in the stall's sales also reduces today's repayment.
  const debt = (spent, sales) => Math.max(0, startDebt + spent + interest - (s.fail ? income : sales));
  const original = debt(usual * fill(orders), sold);
  const before = sold - original * rate;
  const round = n => Math.round(n * 1e9) / 1e9;
  return [1,3,5].map(count => {
    const ownOrders = orders - (count - 1) * cut / 4;
    const otherOrders = count < 5 ? orders - count * cut / 4 : 0;
    const sales = Math.min(make, ownOrders);
    const spent = (usual - cut) * ((count - 1) * fill(ownOrders) + (5 - count) * fill(otherOrders)) / 4;
    const repaid = round(original - debt(spent, sales));
    const saved = round(repaid * rate);
    const lost = round(sold - sales);
    const after = round(before - lost + saved);
    // Keep a bank write-off separate from interest saved by spending less.
    const writeOff = s.fail && rate > 0 && Math.min(round(before), after) < s.floor;
    return {count, lost, otherLost:count===5 ? 0 : round(sold - Math.min(make, otherOrders)),
      repaid, saved, before:round(before), after, change:round(saved - lost), writeOff};
  });
}

// The two-coin change is an illustration. Keep it within the available range,
// hold bank purchases constant and count sales only up to the stall's capacity.
function townFigures(s, goal) {
  const { startDebt, usual, make, rate } = s;
  const { interest, income, min, max } = townOpening(s);
  const required = Math.max(0, min - usual);
  const extra = required || Math.max(0, Math.min(2, max - usual));
  // Follow the previous loan, or illustrate a separate small loan if the
  // opening limits preclude one. Both lenders advance the same amount.
  const loanSize = extra === 1 ? 1 : 2;
  const less = Math.min(max, Math.max(min, usual - 2));
  const cut = Math.max(0, usual - less);
  const paid = Math.min(startDebt, cut), remaining = startDebt - paid;
  // For the comparisons, let the banker spend the interest subject to the
  // same spending floor and cap. Actual bank policy can change during play.
  const cap = s.satisfice ? s.satisficeCap : Infinity;
  const bankOrder = Math.min(cap, Math.max(s.fail ? s.floor : 0, interest * 5)) / 5;
  const orders = usual + bankOrder;
  const sold = Math.min(make, orders), soldMore = Math.min(make, orders + extra);
  const afterCuts = Math.min(make, orders - cut);
  const loss = sold - afterCuts, neighbour = sold - Math.min(make, orders - cut / 4);
  const townBuy = Math.min(cap, cut * 5);
  const restored = Math.min(sold, afterCuts + townBuy / 5);
  // The final map isolates orders from families and Town Hall. Leave the
  // banker's unchanged purchases in the sales totals used by earlier pages.
  const familyOrders = usual - cut, townShare = townBuy / 5;
  const numbers = { goal: goal.avg, days: goal.days, startDebt, rate: rate * 100, interest, income,
    usual, required, own: Math.min(max, usual), share: usual / 4, make, bankOrder, sold, spare: make - sold, extra, more: usual + extra,
    soldMore, gain: soldMore - sold, loanSize, less, cut, paid, remaining, saved: cut - paid,
    neighbour, oneLoss: neighbour * 4, loss, townLoss: loss * 5, afterCuts, min, max,
    townBuy, restored, recovered: restored - afterCuts,
    familyOrders, townShare, combinedOrders: familyOrders + townShare };
  const display = n => String(Number(n.toFixed(3)));
  const values = Object.fromEntries(Object.entries(numbers).map(([k,n]) => [k, display(n)]));
  values.interestNow = townCoins(startDebt * rate);
  values.tomorrow = townCoins(remaining * rate);
  const cutbacks = townCutbacks(s, numbers);
  cutbacks.forEach(({repaid,change},i) => {
    const prefix = ['solo','group','all'][i];
    values[prefix+'Repaid'] = display(repaid);
    values[prefix+'Change'] = townCoins(Math.abs(change));
  });
  values.groupLoss = display(cutbacks[1].lost);
  values.groupOtherLoss = display(cutbacks[1].otherLost);
  return { numbers, values, cutbacks };
}

function townCoins(n) {
  return Math.abs(n*100 - Math.round(n*100)) < 1e-8 ? n.toFixed(2) : String(Number(n.toFixed(3)));
}

// The standalone guide and Talk Editor use this illustration when they have
// no game running. The in-game dialog always supplies its own settings.
const townSample = { startDebt:20, rate:.1, usual:8, floor:4, make:17, limit:70, fail:1,
  flexLimit:0, satisfice:1, satisficeCap:12 };

function townChapters(lines, goal, settings) {
  const { numbers, values, cutbacks } = townFigures(settings, goal);
  const { usual, required, max, paid, saved, cut, extra, spare, loss, townShare, rate } = numbers;
  const variants = {};
  if (!usual) variants.sale_paragraph2 = 'sale_noOrders';
  // The opening town has no banker placing orders yet.
  if (usual >= numbers.make) variants.town_paragraph3 = 'town_full';
  if (!spare) variants.capacity_paragraph2 = 'capacity_full';
  if (!extra) {
    variants.capacity_thought = 'capacity_limited';
    variants.credit_title = 'credit_limitedTitle';
    variants.credit_paragraph2 = 'credit_limited';
  }
  if (extra === 1) variants.credit_title = 'credit_oneTitle';
  if (!rate) {
    variants.funds_loan4 = 'funds_noFee';
    variants.credit_thought = 'credit_noFee';
  }
  if (required || usual > max) variants.saving_thought = 'saving_range';
  if (required) {
    variants.credit_title = 'credit_limitedTitle';
    variants.credit_paragraph2 = 'credit_required';
    variants.saving_caption1 = 'saving_shortfall';
    variants.saving_description1 = 'saving_shortfall';
    variants.saving_diagramSpendEight = 'saving_available';
  }
  if (!cut) variants.saving_paragraph2 = 'saving_minimum';
  else if (saved) variants.saving_paragraph2 = paid ? 'saving_partial' : 'saving_debtFree';
  else if (!rate) variants.saving_paragraph2 = 'saving_noFee';
  cutbacks.forEach(({saved, lost},i) => {
    const caption = 'thrift_caption' + (i + 1);
    if (saved === lost) variants[caption] = 'thrift_even';
    else if (!saved) variants[caption] = 'thrift_noSaving';
    else if (i && saved > lost) variants[caption] = 'thrift_ahead';
  });
  if (!cut) {
    variants.thrift_paragraph1 = 'thrift_minimum';
    variants.thrift_paragraph2 = 'thrift_later';
    variants.thrift_caption1 = variants.thrift_description1 = 'thrift_noChange';
    variants.state_paragraph3 = 'state_later';
    variants.state_caption1 = variants.state_description1 = 'state_noChange';
  } else if (loss < cut - 1e-8) {
    variants.thrift_thought = 'thrift_refunds';
    variants.state_thought = 'state_refunds';
  }
  if (townShare < cut) variants.state_thought = 'state_limited';
  const raw = key => lines[variants[key] || key].replace(/\{(\w+)\}/g, (m,k) => {
    const name = k[0].toLowerCase() + k.slice(1);
    return Object.hasOwn(values, name) ? values[name] : m;
  }).replace(/(^|[^\d.])1 (new )?(coins|goods|sales)\b/g, (_,before,adj,noun) =>
    before+'1 '+(adj || '')+noun.slice(0,-1));
  const plain = key => raw(key).replace(/\*\*/g, '');
  const html = key => raw(key).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(\d[\d.]*[¼½¾]?|[¼½¾])¤/g, '<span class="amount">$1<i aria-hidden="true"></i></span>');
  const chapters = ['town','funds','sale','capacity','credit','lending','saving','thrift','state'].map(key => {
    const field = name => key + '_' + name;
    const many = (name, read = html) => [1,2,3,4].map(i => field(name + i)).filter(k => k in lines).map(read);
    const comparison = !extra && ['capacity','credit'].includes(key) ? 0
      : required && key === 'credit' ? 1
      : !cut && ['saving','thrift','state'].includes(key) ? 0
      : key === 'saving' && usual > max ? 1 : null;
    return {
      key, comparison, initial: comparison ?? (key==='thrift' ? cutbacks.length-1 : Number(['credit','saving'].includes(key))),
      secondStep: key==='funds' || key==='lending' ? html(field('addBank')) : key==='state' && cut ? html('state_addOrders') : null,
      cutbacks: key==='thrift' ? cutbacks : null,
      topic: html(field('topic')), menuLabel: plain(field('topic')), title: html(field('title')),
      paragraphs: many('paragraph'), thought: html(field('thought')), next: html(field('next')),
      loan: key === 'funds' ? { paragraphs: many('loan'), thought:html('funds_loanThought') } : null,
      choices: many('choice'), caption: many('caption'), descriptions: many('description', plain)
    };
  });
  return { chapters, plain, html, numbers, values };
}
