// Captain's orders, ranks and the daily chest. The rules are in math.js, the pages in the captain's log.
save.orders ??= { list: [], done: 0 };
const orders = save.orders, orderKind = id => ORDERS.find(o => o[0] === id);
const orderText = o => orderKind(o.id)[2](o.need);
// drops an order this version does not know, and keeps three on the list
function fillList() {
  orders.list = orders.list.filter(o => orderKind(o.id));
  while (orders.list.length < 3) orders.list.push(newOrder(Math.random, orders.list.map(o => o.id), orders.done));
}
fillList();
const dailyDue = () => dailyStreak(save.daily, new Date());
const ordersReady = () => orders.list.some(o => o.have >= o.need) || !!dailyDue() || trophiesReady();

/* ---------- counting ---------- */
const finished = []; // orders to tell the player about once the round is over
function count(happened) { finished.push(...countOrders(orders.list, happened)); }
function countScreen(caught, lines) {
  const landed = caught.catchWin ? caught.fish : [];
  count({ otter: caught.otters.length, fish: landed.length, koi: landed.filter(f => f.v >= 2).length, line: lines.wins.filter(w => w.count >= 4).length });
}
let toastTimer = 0;
function announce() {
  const o = finished.pop(), t = o ? null : newTrophy();
  finished.length = 0;
  if (!o && !t) return;
  const [art, lead, text, prize] = o ? [orderKind(o.id)[1], 'Order done', orderText(o), o.prize] : [t[1], 'Trophy won', t[2], t[3]];
  $('toast').innerHTML = `${pic(art)}<span><small>${lead}</small>${text}</span><b>${fmt(prize)}</b>`;
  $('toast').onclick = () => { $('toast').hidden = true; openTab(tabs[o ? 0 : 3]); openLog(); };
  $('toast').hidden = false;
  restart($('toast'), 'in');
  sfx.pearl();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}
// for the message bar: the order closest to done
function nextOrder() {
  const o = orders.list.toSorted((a, b) => b.have / b.need - a.have / a.need)[0];
  return o.have >= o.need ? 'An order is done. Open the log.' : `${orderText(o)}: ${o.have}/${o.need}`;
}

/* ---------- the page in the log ---------- */
// Coins from outside a spin go to the saved balance and the meter alike, even while the reels turn.
function gift(coins) {
  save.bal += coins;
  bal += coins;
  commit();
  sfx.loot(8);
  ui();
}
const meter = (have, need) => `<span class="track"><i style="width:${Math.min(100, have / need * 100)}%"></i></span>`;
function fillOrders() {
  const at = rankOf(orders.done), next = RANKS[at + 1], from = RANKS[at][1];
  $('rank').innerHTML = `${pic('medal')}<div><small>Your rank</small><h3>${RANKS[at][0]}</h3>${next
    ? `${meter(orders.done - from, next[1] - from)}<p>${next[1] - orders.done} more ${next[1] - orders.done === 1 ? 'order' : 'orders'} to ${next[0]}</p>` : '<p>The highest rank there is.</p>'}</div>`;
  $('orders').replaceChildren(...orders.list.map(o => {
    const ready = o.have >= o.need, li = el('li', ready ? 'ready' : '', `${pic(orderKind(o.id)[1])}<div><b>${orderText(o)}</b>${meter(o.have, o.need)}</div>`);
    const end = el(ready ? 'button' : 'span', ready ? 'claim' : 'left', ready ? `Collect<br>${fmt(o.prize)}` : `${o.have}/${o.need}<small>${fmt(o.prize)} coins</small>`);
    if (ready) end.onclick = () => collect(o);
    li.append(end);
    return li;
  }));
  const due = dailyDue();
  $('dailyRow').innerHTML = `${pic(due ? 'gold' : 'shut')}<span><b>Daily chest</b>${due ? 'Ready to open' : `Day ${save.daily.streak} of your streak. Come back tomorrow.`}</span>`;
  $('dailyRow').disabled = !due;
}
function collect(order) {
  const spot = orders.list.indexOf(order), before = rankOf(orders.done);
  if (spot < 0) return;
  orders.done++;
  orders.list[spot] = newOrder(Math.random, orders.list.map(o => o.id), orders.done);
  const rank = rankOf(orders.done), prize = rank > before ? rank * RANK_PRIZE : 0;
  gift(order.prize + prize);
  fillOrders();
  if (!prize) return;
  sfx.fanfare();
  const now = new Date(), opened = PLACES.find(([id]) => placeOpen(id, orders.done, now) && !placeOpen(id, orders.done - 1, now));
  ask({ title: 'Promoted!', text: `You are now ${RANKS[rank][0]}. That comes with ${fmt(prize)} coins${opened ? `, and you can now fish in ${placeName(opened[0])}` : ''}.`, yes: 'Aye aye!', art: 'medal', onYes: () => {} });
}

/* ---------- the daily chest ---------- */
$('dailyRow').onclick = () => openDaily();
function openDaily() {
  const streak = dailyDue();
  if (!streak) return;
  const today = (streak - 1) % DAILY.length, prize = DAILY[today];
  $('dailyArt').innerHTML = actor('chest');
  alive.add($('dailyArt'));
  $('days').innerHTML = DAILY.map((coins, i) => `<li class="${i < today ? 'past' : i === today ? 'today' : ''}"><small>Day ${i + 1}</small>${short(coins)}</li>`).join('');
  $('dailyText').textContent = streak > 1 ? `${streak} days in a row. Keep it going tomorrow.` : 'Free coins every day. They grow for seven days in a row.';
  $('dailyGo').textContent = `Take ${fmt(prize)} coins`;
  $('dailyGo').onclick = () => {
    if (!dailyDue()) return $('daily').close();
    save.daily = { day: dayName(new Date()), streak };
    gift(prize);
    $('daily').close();
    if ($('log').open) fillOrders(); else shower(40);
  };
  $('daily').showModal();
}
