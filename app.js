import { store, open, create, put, remove, uid, validKey, pending, saveMedia, loadMedia, dropMedia } from './store.js';
import { CATS, areaNames, guessArea, guessCat, safeUrl, splitText, media, preview, readLinks, urlsOf } from './organize.js';
import { capture, MAX_PICS } from './capture.js';
import { SPOTS, observed, forecast, weather } from './snow.js';

const DAYS = ['2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17', '2027-01-18', '2027-01-19', '2027-01-20'];
const SNOW_DAYS = ['2027-01-18', '2027-01-19'];
const GROUPS = ['機票', '交通', '住宿', '餐廳訂位', '滑雪', '出發前', '其他'];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 無痕模式 */ } } };
const all = t => Object.entries(store.items).filter(([, x]) => x && x.t === t && x.title).map(([id, x]) => ({ ...x, id }));
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const wd = d => '日一二三四五六'[new Date(d + 'T00:00Z').getUTCDay()];
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本日期
const mapUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const ext = (u, text) => `<a href="${esc(u)}" target="_blank" rel="noopener">${text}</a>`;

const ui = { tab: 'home', day: DAYS.includes(today()) ? today() : DAYS[0], by: 'cat', filter: '', leg: 0, list: 'trip', box: 'info', who: '', spot: 'slope', hit: '' };
let me = ls.get('me') || '';
// 用名字認人：同一個人換手機或從主畫面打開，行李和投票都還在
const nameKey = n => n.trim().replace(/[.#$[\]\/\x00-\x1f\x7f]/g, '_') || '_';
const PACK_IDEAS = ['護照', '手套', '毛帽', '圍巾', '發熱衣', '厚襪子', '防水的鞋子', '護目鏡', '防曬', '暖暖包', '行動電源', '充電線', '個人藥品', '盥洗用品'];

/* ---------- 版面 ---------- */
const ICON = {
  home: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>', plan: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><path d="M6 7v10M12 5h8M12 12h8M12 19h8"/>',
  idea: '<path d="M6 3h12v18l-6-5-6 5z"/>', list: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', msg: '<path d="M4 5h16v11H9l-5 4z"/>', snow: '<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10"/>',
};
const TABS = { home: '首頁', plan: '行程', idea: '資訊', list: '清單', msg: '留言', snow: '雪況' };
const STATUS = { local: '只存在這台手機', connecting: '連線中', online: '全家同步中', offline: '離線，連上後補傳', denied: '沒有讀取權限' };

function render() {
  if (store.shared && !store.key) return welcome();
  $('#top').innerHTML = `<b>日本家族旅行</b><button data-a="settings"><i class="dot ${store.status}"></i>${STATUS[store.status]}</button>`;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${v}${k === 'msg' && unread().length ? `<b style="color:var(--stamp)"> ●${unread().length}</b>` : ''}</button>`).join('');
  const add = { home: '丟資訊', plan: '加行程', idea: '丟資訊', list: ui.list === 'trip' && '加項目' }[ui.tab];
  $('#fab').hidden = !add; $('#fab').textContent = '＋ ' + add;
  const scroll = $('.chips')?.scrollLeft, old = $('#packin'), typed = old?.value, focused = old && document.activeElement === old;
  const opened = [...document.querySelectorAll('#view details[open][data-k]')].map(d => d.dataset.k);
  $('#view').innerHTML = VIEWS[ui.tab]();
  for (const d of document.querySelectorAll('#view details[data-k]')) d.open = opened.includes(d.dataset.k);
  if (scroll && $('.chips')) $('.chips').scrollLeft = scroll;
  if (typed && $('#packin')) $('#packin').value = typed; // 家人更新畫面時，不要清掉正在打的字
  if (focused) $('#packin')?.focus({ preventScroll: true });
  ui.hit = '';
}

function welcome() {
  $('#top').innerHTML = '<b>日本家族旅行</b>'; $('#tabs').innerHTML = ''; $('#fab').hidden = true;
  $('#view').innerHTML = `<div class="card"><h2 style="margin-top:0">打開家人傳來的連結</h2><p class="sub">收到邀請連結的話，貼在這裡就能加入同一個旅程。</p>
    <form data-f="join" style="margin-top:12px"><label>邀請連結<input name="link" required autocomplete="off"></label><button class="btn main">加入旅程</button></form></div>
    <div class="card"><h2 style="margin-top:0">第一次使用</h2><p class="sub" style="margin-bottom:12px">全家只需要一個人建立，再把連結傳給大家。</p><button class="btn" data-a="create">建立旅程</button></div>`;
}

const box = (id, on, label, act = 'check') => `<button class="box ${ui.hit === id ? 'hit' : ''}" role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}" data-a="${act}" data-id="${esc(id)}"><i>済</i></button>`;

function taskRow(x, brief) {
  const u = safeUrl(x.url);
  return `<div class="check ${x.done ? 'done' : ''}">${box(x.id, x.done, x.title)}<div class="grow"><button class="title" data-a="edit" data-id="${esc(x.id)}">${esc(x.title)}</button>
    ${x.note ? `<p class="sub ${brief ? 'clamp' : ''}">${esc(x.note)}</p>` : ''}${x.done && x.doneBy ? `<p class="sub">${esc(x.doneBy)} 已完成</p>` : ''}${u && !brief ? `<div class="links">${ext(u, '開啟網站')}</div>` : ''}</div></div>`;
}
const mealRow = x => `<div class="check ${x.booked ? 'done' : ''}">${box(x.id, x.booked, x.title + ' 已訂位', 'book')}<div class="grow"><button class="title" data-a="edit" data-id="${esc(x.id)}">${esc(x.title)}</button><p class="sub">${x.booked ? '已訂好' + (x.bookedBy ? '，' + esc(x.bookedBy) : '') : '還沒訂'}</p></div></div>`;
const needBook = () => all('idea').filter(x => x.need || x.booked);
const byOrder = (a, b) => (a.order ?? 1e15) - (b.order ?? 1e15) || a.at - b.at;
const votes = x => Object.keys(x.votes || {}).length;
// 成員：填過名字、打開過網站的人
function register() {
  if (!me || store.status !== 'online') return;
  const id = 'mem-' + nameKey(me), x = store.items[id];
  if (!x || Date.now() - x.at > 36e5) put(id, { t: 'member', title: me, at: Date.now() });
}
const ago = t => { const h = (Date.now() - t) / 36e5; return h < 1 ? '1 小時內看過' : h < 24 ? Math.floor(h) + ' 小時前看過' : Math.floor(h / 24) + ' 天前看過'; };
function members() {
  const seen = Object.fromEntries(all('member').map(x => [x.title, x.at]));
  return [...new Set([me, ...people()].filter(Boolean))].map(n => ({ name: n, note: n === me ? '你' : seen[n] ? ago(seen[n]) : '' }));
}
// 留言提醒
const forMe = x => !me || x.to === '大家' || x.to === me;
const unread = () => all('msg').filter(x => forMe(x) && x.by !== me && !(me && x.read?.[nameKey(me)]));
const people = () => [...new Set(Object.values(store.items).flatMap(x => [x?.by, x?.doneBy, x?.owner, x?.t === 'member' && x.title]).filter(n => n && !['預設', 'AI', '家人', me].includes(n)))];
function msgCard(x) {
  const mine = me && x.by === me, seen = Object.values(x.read || {}), fresh = !mine && forMe(x) && !(me && x.read?.[nameKey(me)]);
  return `<div class="${fresh ? 'notice' : 'card'}"><p class="tag">${esc(x.by)} 給 ${esc(x.to)}</p>${x.text.length > 80 ? `<details class="msg" data-k="${esc(x.id)}"><summary><span class="clamp">${esc(x.text)}</span></summary><p class="pre">${esc(x.text)}</p></details>` : `<p class="pre">${esc(x.text)}</p>`}${seen.length ? `<p class="tag">${seen.map(esc).join('、')} 看過了</p>` : ''}
    <div class="links">${fresh ? `<button data-a="ack" data-id="${esc(x.id)}">知道了</button>` : ''}${mine ? '' : `<button data-a="reply" data-id="${esc(x.id)}">回覆</button>`}<button data-a="relay" data-id="${esc(x.id)}">傳到 LINE</button>${mine ? `<button data-a="del" data-id="${esc(x.id)}">刪除</button>` : ''}</div></div>`;
}
// 留言自己一頁；首頁只提示有幾則沒看
function msgView() {
  const list = all('msg').sort((a, b) => b.at - a.at), fresh = unread().length;
  return `<div class="two" style="margin-bottom:14px"><button class="btn main" data-a="msg">提醒家人</button><button class="btn" data-a="ask">問 AI 助理</button></div>
    ${fresh && me ? `<button class="btn wide" data-a="ackall" style="margin-bottom:14px">${fresh} 則新留言，全部標成看過</button>` : ''}
    ${list.map(msgCard).join('') || '<div class="card sub">還沒有留言。</div>'}`;
}
// 整趟旅程一眼看完
function overview() {
  return `<ol class="trip">${DAYS.map(d => {
    const rows = all('plan').filter(x => x.day === d).sort(byTime);
    return `<li><button data-a="goday" data-v="${d}" class="${d === today() ? 'now' : ''} ${SNOW_DAYS.includes(d) ? 'snowy' : ''}"><span class="d"><b>${md(d)}</b>${wd(d)}</span><span class="what">${rows.length ? rows.map(x => `<span>${x.time ? `<em>${esc(x.time)}</em>` : ''}${esc(x.title)}</span>`).join('') : '<span class="sub">自由活動</span>'}</span></button></li>`;
  }).join('')}</ol>`;
}
const byTime = (a, b) => (a.time || '') && (b.time || '') ? a.time.localeCompare(b.time) : (a.time ? 0 : 1) - (b.time ? 0 : 1) || a.at - b.at;

// 首頁插圖：雪山、梅花色的太陽、開往湯澤的新幹線
const SCENE = '<svg viewBox="0 0 360 190" aria-hidden="true"><rect width="360" height="190" fill="#d6eef4"/><circle cx="300" cy="58" r="24" fill="#f4a9b4"/><path d="M0 152L78 88l34 28 66-58 74 66 34-26 74 56v36H0z" fill="#9fcdd3"/><path d="M178 58l-27 24 12-2 8 9 9-8 9 10 15-7zM78 88l-19 16 10-1 7 7 8-6 10 3z" fill="#fff"/><path d="M0 158c60-22 118 8 190-6s120-14 170 2v36H0z" fill="#fff"/><path d="M118 147h150c22 0 40 9 52 19H118z" fill="#fff" stroke="#2f3e48" stroke-width="2" stroke-linejoin="round"/><path d="M119 159h194" stroke="#f6cf6b" stroke-width="4"/><g fill="#1f7a82"><rect x="128" y="150" width="14" height="6" rx="2"/><rect x="149" y="150" width="14" height="6" rx="2"/><rect x="170" y="150" width="14" height="6" rx="2"/><rect x="191" y="150" width="14" height="6" rx="2"/><rect x="212" y="150" width="14" height="6" rx="2"/><rect x="233" y="150" width="14" height="6" rx="2"/><path d="M262 150h10l12 6h-22z"/></g><path d="M0 170h360" stroke="#c5dfe2" stroke-width="3"/><g fill="#fff"><circle cx="232" cy="28" r="2.5"/><circle cx="262" cy="92" r="2"/><circle cx="334" cy="108" r="2.5"/><circle cx="40" cy="96" r="2"/><circle cx="118" cy="78" r="2.5"/><circle cx="212" cy="100" r="2"/></g></svg>';

const VIEWS = {
  home() {
    const left = Math.round((Date.parse(DAYS[0]) - Date.parse(today())) / 864e5), idx = DAYS.indexOf(today());
    const tasks = all('task').sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || byOrder(a, b)), todo = tasks.filter(x => !x.done);
    const wait = all('raw').filter(x => !x.sorted).length;
    return `${store.shared ? '' : '<div class="notice">目前是單機模式，家人還看不到你加的東西。接上資料庫後就會同步。</div>'}
      ${me ? '' : '<div class="notice">先填你的名字，家人才知道是誰加的。 <button data-a="settings">填名字</button></div>'}
      <div class="hero">${SCENE}<div class="txt"><p class="count">${left > 0 ? `還有 ${left} 天` : idx >= 0 ? `第 ${idx + 1} 天` : '旅程結束'}</p><p>1/14（四）到 1/20（三）</p></div></div>
      ${unread().length ? `<button class="btn wide newmsg" data-a="tab" data-v="msg">${unread().length} 則新留言，打開看</button>` : ''}
      <h2>行程</h2>${overview()}
      <h2>還沒辦好 <small>${todo.length} 項</small></h2>
      ${todo.length ? `<div class="card list">${todo.slice(0, 3).map(x => taskRow(x, true)).join('')}</div>${todo.length > 3 ? '<button class="btn wide" data-a="tab" data-v="list">看全部清單</button>' : ''}` : '<div class="card">都辦好了。</div>'}
      ${wait ? `<button class="btn wide" data-a="inbox" style="margin-top:14px">還有 ${wait} 則資訊待整理</button>` : ''}
      ${store.shared ? `<p class="sub foot">成員：${members().map(m => esc(m.name)).join('、') || '還沒有人'}</p>` : ''}`;
  },
  plan() {
    const d = ui.day, rows = all('plan').filter(x => x.day === d).sort(byTime);
    return `<div class="days strip">${DAYS.map(x => `<button data-a="day" data-v="${x}" aria-pressed="${x === d}" class="${SNOW_DAYS.includes(x) ? 'snowy' : ''}"><b>${+x.slice(8)}</b>${wd(x)}</button>`).join('')}</div>
      <h1>${md(d)}（${wd(d)}）<span>第 ${DAYS.indexOf(d) + 1} 天，${SNOW_DAYS.includes(d) ? '越後湯澤' : '東京'}</span></h1>
      ${rows.length ? `<ol class="line">${rows.map(planRow).join('')}</ol>` : '<div class="card sub">這天還沒有安排。可以直接加，或從「資訊」裡的影片網站排進來。</div>'}${dayMap(d, rows)}`;
  },
  idea() {
    const raws = all('raw'), wait = raws.filter(x => !x.sorted).length;
    const seg = `<div class="days">${[['info', '實用資訊'], ['sorted', `影片網站 ${all('idea').length}`], ['raw', `待整理 ${wait}`]].map(([k, n]) => `<button data-a="box" data-v="${k}" aria-pressed="${ui.box === k}" style="font-size:1rem;font-weight:600">${n}</button>`).join('')}</div>`;
    if (ui.box === 'raw') return seg + rawView(raws);
    if (ui.box === 'info') return seg + infoView();
    const list = all('idea'), field = ui.by === 'cat' ? 'cat' : 'area';
    const name = x => field === 'cat' ? (CATS[x.cat] || '其他') : (x.area || '未分區');
    const order = field === 'cat' ? Object.values(CATS) : [...areaNames, '未分區'];
    const groups = [...new Set(list.map(name))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    if (ui.filter && !groups.includes(ui.filter)) ui.filter = '';
    if (!list.length) return seg + '<div class="card"><p style="font-weight:600">還沒有整理好的內容</p><p class="sub">大家丟的資訊整理完會放在這裡，投票決定後再排進行程。</p></div>';
    return `${seg}<div class="chips"><button data-a="by">依${field === 'cat' ? '類型' : '地區'}分 ⇄</button><button data-a="filter" data-v="" aria-pressed="${!ui.filter}">全部</button>${groups.map(g => `<button data-a="filter" data-v="${esc(g)}" aria-pressed="${ui.filter === g}">${esc(g)}</button>`).join('')}</div>
      ${groups.filter(g => !ui.filter || g === ui.filter).map(g => { const xs = list.filter(x => name(x) === g).sort((a, b) => votes(b) - votes(a) || b.at - a.at); return `<h2>${esc(g)} <small>${xs.length}</small></h2>${xs.map(ideaCard).join('')}`; }).join('')}`;
  },
  list() {
    const seg = `<div class="days">${[['trip', '全家訂票'], ['pack', '每人行李']].map(([k, n]) => `<button data-a="seg" data-v="${k}" aria-pressed="${ui.list === k}" style="font-size:1rem;font-weight:600">${n}</button>`).join('')}</div>`;
    if (ui.list === 'pack') return seg + packView();
    const tasks = all('task').sort(byOrder), meals = needBook();
    const names = [...new Set([...GROUPS, ...tasks.map(x => x.group || '其他')])];
    const total = tasks.length + meals.length, done = tasks.filter(x => x.done).length + meals.filter(x => x.booked).length;
    const todo = names.map(g => {
      const xs = tasks.filter(x => (x.group || '其他') === g && !x.done), ms = g === '餐廳訂位' ? meals.filter(x => !x.booked) : [];
      return xs.length || ms.length ? `<h2>${esc(g)} <small>${xs.length + ms.length}</small></h2><div class="card list">${ms.map(mealRow).join('')}${xs.map(x => taskRow(x)).join('')}</div>` : '';
    }).join('');
    const finished = [...meals.filter(x => x.booked).map(mealRow), ...names.flatMap(g => tasks.filter(x => (x.group || '其他') === g && x.done)).map(x => taskRow(x))];
    return `${seg}<div class="progress"><p><b>${total - done}</b> 項還沒辦，${done} 項完成</p><div class="meter"><i style="width:${total ? done / total * 100 : 0}%"></i></div></div>
      ${todo || '<div class="card">都辦好了。</div>'}
      ${finished.length ? `<details data-k="done"><summary>已完成（${finished.length}）</summary><div class="card list">${finished.join('')}</div></details>` : ''}`;
  },
  msg: msgView,
  snow: snowView,
};

function rawView(raws) {
  const wait = raws.filter(x => !x.sorted).sort((a, b) => b.at - a.at), old = raws.filter(x => x.sorted).sort((a, b) => b.at - a.at);
  return `<div class="card sub">什麼都可以丟，不用分類，重複也沒關係。這裡的東西不會自動排進行程。</div>
    ${wait.map(rawCard).join('') || '<div class="card">目前沒有待整理的資訊。</div>'}
    ${old.length ? `<details><summary class="sub" style="min-height:44px;cursor:pointer">已整理過的原始資訊（${old.length}）</summary>${old.map(rawCard).join('')}</details>` : ''}`;
}
function rawCard(x) {
  const urls = urlsOf(x.text);
  return `<article class="card"><p style="white-space:pre-wrap">${esc(x.text)}</p>${x.hint ? `<details style="margin-top:8px"><summary class="sub" style="min-height:32px;cursor:pointer">✓ 已讀到連結內容</summary><p class="sub" style="white-space:pre-wrap">${esc(x.hint)}</p></details>` : reading.has(x.id) ? '<p class="sub">正在讀連結內容</p>' : urls.length && !x.pics && !x.sorted ? '<p class="sub">讀不到這個連結的內容。按「修改」補上截圖、影片或幾句說明，AI 才看得懂。</p>' : ''}<p class="tag">${esc(x.by)} 丟的${x.sorted ? '・已整理' : ''}${x.why ? '・' + esc(x.why) : ''}</p>
    <div class="links">${urls.slice(0, 5).map(u => ext(u, '開啟 ' + esc(media(u).name))).join('')}${x.sorted ? '' : `<button data-a="self" data-id="${esc(x.id)}">自己整理</button>`}${x.pics ? `<button data-a="pics" data-id="${esc(x.id)}">看 ${+x.pics} 張畫面</button>` : ''}<button data-a="edit" data-id="${esc(x.id)}">修改</button></div></article>`;
}
const INFO_GROUPS = ['交通', '住宿', '吃喝玩樂', '滑雪', '入境購物', '其他'];
function infoView() {
  const list = all('info').sort(byOrder), names = [...new Set([...INFO_GROUPS, ...list.map(x => x.group || '其他')])];
  if (!list.length) return '<div class="card sub">查到的車班、住宿、票價等資訊會放在這裡。</div>';
  return names.map(g => { const xs = list.filter(x => (x.group || '其他') === g); return xs.length ? `<h2>${esc(g)}</h2><div class="card list">${xs.map(x => { const u = safeUrl(x.url); return `<details class="fold" data-k="${esc(x.id)}"><summary>${esc(x.title)}</summary><p class="pre">${esc(x.note)}</p><div class="links">${u ? ext(u, '資料來源') : ''}<button data-a="edit" data-id="${esc(x.id)}">修改</button></div></details>`; }).join('')}</div>` : ''; }).join('');
}
function packView() {
  if (!me) return '<div class="card"><p>先填你的名字，才能有自己的行李清單。</p><button class="btn main" style="margin-top:12px" data-a="settings">填名字</button></div>';
  const packs = all('pack'), people = [me, ...new Set(packs.map(x => x.owner).filter(o => o && o !== me))];
  const who = people.includes(ui.who) ? ui.who : me, mine = who === me;
  const xs = packs.filter(x => x.owner === who).sort((a, b) => !!a.done - !!b.done || a.at - b.at), left = PACK_IDEAS.filter(n => !xs.some(x => x.title === n));
  return `${people.length > 1 ? `<div class="chips">${people.map(p => `<button data-a="who" data-v="${esc(p)}" aria-pressed="${p === who}">${p === me ? '我的' : esc(p)}</button>`).join('')}</div>` : ''}
    <h2>${mine ? '我的行李' : esc(who) + ' 的行李'} <small>${xs.filter(x => x.done).length}／${xs.length} 已收好</small></h2>
    ${mine ? '<form data-f="pack" class="row" style="flex-wrap:nowrap;margin-bottom:12px"><input id="packin" name="title" class="grow" style="margin:0" placeholder="我要帶的東西" aria-label="我要帶的東西" required maxlength="80" autocomplete="off"><button class="btn main" style="flex:none">加入</button></form>' : ''}
    ${xs.length ? `<div class="card list">${xs.map(x => `<div class="check ${x.done ? 'done' : ''}">${mine ? box(x.id, x.done, x.title) : `<span class="tag" style="width:44px">${x.done ? '已收' : '未收'}</span>`}<span class="title grow">${esc(x.title)}</span>${mine ? `<button class="box sub" data-a="unpack" data-id="${esc(x.id)}" aria-label="移除 ${esc(x.title)}">✕</button>` : ''}</div>`).join('')}</div>` : ''}
    ${mine && left.length ? `<p class="sub" style="margin:16px 0 8px">常見的東西，點一下就加入</p><div class="chips" style="flex-wrap:wrap">${left.map(n => `<button data-a="quick" data-v="${n}">＋ ${n}</button>`).join('')}</div>` : ''}`;
}
// 地圖：前一晚的住宿 → 當天每個有地點的行程，一段一段看
const isAirport = s => /成田|羽田|機場|空港/.test(s);
function dayMap(d, rows) {
  // 住宿只算到退房那天（1/14 住到 1/18，其他住一晚），不知道前一晚住哪就不硬接
  const until = x => x.day === DAYS[0] ? DAYS[4] : DAYS[DAYS.indexOf(x.day) + 1];
  const before = all('plan').filter(x => x.cat === 'stay' && x.place && x.day < d && d <= until(x)).sort((a, b) => a.day.localeCompare(b.day) || a.at - b.at).at(-1);
  const stops = [before, ...rows].filter(x => x?.place).map(x => x.place).filter((p, i, a) => p !== a[i - 1]);
  if (!stops.length) return '';
  const legs = stops.slice(1).map((to, i) => [stops[i], to]);
  const n = ui.leg < legs.length ? ui.leg : 0, [from, to] = legs[n] || [null, stops[0]];
  const q = encodeURIComponent, src = 'https://maps.google.com/maps?hl=zh-TW&output=embed&' + (from ? `saddr=${q(from)}&daddr=${q(to)}&dirflg=r` : `q=${q(to)}`);
  const nav = from ? `https://www.google.com/maps/dir/?api=1&origin=${q(from)}&destination=${q(to)}&travelmode=${isAirport(from + to) || /駅|東京都|湯沢/.test(from + to) ? 'transit' : 'walking'}` : mapUrl(to);
  return `<h2>這天的地圖</h2>${legs.length ? `<div class="card list">${legs.map(([a, b], i) => `<div class="check"><button class="grow ${i === n ? 'title' : ''}" data-a="leg" data-v="${i}" aria-pressed="${i === n}">${i === n ? '▶ ' : ''}${esc(a)} → ${esc(b)}</button></div>`).join('')}</div>` : ''}
    <iframe class="map" src="${esc(src)}" title="地圖" loading="lazy"></iframe><div class="links">${ext(nav, from ? '用 Google 地圖看路線' : '用 Google 地圖打開')}</div>`;
}
function planRow(x) {
  const task = x.task && store.items[x.task], idea = x.idea && store.items[x.idea], u = safeUrl(x.url || idea?.url);
  return `<li class="${x.cat || ''}"><div class="card">${x.time ? `<span class="time">${esc(x.time)}</span>` : ''}<button class="title" data-a="edit" data-id="${esc(x.id)}">${esc(x.title)}</button>
    ${!x.note ? '' : x.note.length > 40 ? `<details class="note" data-k="${esc(x.id)}"><summary>詳細說明</summary><p class="sub pre">${esc(x.note)}</p></details>` : `<p class="sub">${esc(x.note)}</p>`}
    <div class="links">${task?.title ? `<button data-a="tab" data-v="list">${task.done ? '✓ 已訂好' : '還沒訂'}</button>` : ''}${idea?.booked ? '<span class="tag" style="align-self:center">✓ 已訂位</span>' : idea?.need ? '<span class="tag" style="align-self:center">還沒訂位</span>' : ''}${x.place ? ext(mapUrl(x.place), '地圖') : ''}${u ? ext(u, '看介紹') : ''}</div></div></li>`;
}
function ideaCard(x) {
  const u = safeUrl(x.url), m = media(u), img = m?.thumb || safeUrl(x.image), voted = me && x.votes?.[nameKey(me)], planned = all('plan').filter(p => p.idea === x.id).map(p => md(p.day));
  const label = m?.embed ? '▶ 播放' : m?.name;
  return `<article class="card idea">${img ? `<button class="thumb" data-a="play" data-id="${esc(x.id)}" aria-label="${esc((m?.embed ? '播放 ' : '開啟 ') + x.title)}"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(label)}</span></button>` : ''}
    <div class="in"><button class="title" data-a="edit" data-id="${esc(x.id)}">${esc(x.title)}</button>
    <p class="tag">${[CATS[x.cat] || '其他', x.area, x.ai ? 'AI 整理' : x.by && x.by + ' 加的', planned.length && '已排 ' + planned.join('、'), x.booked ? '已訂好' : x.need && '還沒訂位'].filter(Boolean).map(esc).join('・')}</p>
    ${x.note ? `<p style="margin-top:4px">${esc(x.note)}</p>` : ''}
    <div class="links"><button class="vote" data-a="vote" data-id="${esc(x.id)}" aria-pressed="${!!voted}">${voted ? '♥' : '♡'} 想去${votes(x) ? ' ' + votes(x) : ''}</button><button data-a="toplan" data-id="${esc(x.id)}">排進行程</button>
    ${m?.embed && !img ? `<button data-a="play" data-id="${esc(x.id)}">播放</button>` : ''}${u ? ext(u, '開啟原文') : ''}${ext(mapUrl(x.title + ' ' + (x.area || '')), '找地圖')}${x.from ? `<button data-a="src" data-id="${esc(x.id)}">原始資訊</button>` : ''}</div>
    ${votes(x) ? `<p class="tag">${Object.values(x.votes).map(esc).join('、')} 想去</p>` : ''}</div></article>`;
}

/* ---------- 雪況 ---------- */
const snow = { obs: null, obsErr: false, fc: {}, fcErr: false, at: 0, busy: false };
async function loadSnow(force) {
  if (snow.busy || (!force && Date.now() - snow.at < 6e5)) return;
  snow.busy = true; if (ui.tab === 'snow') render();
  const [o, a, b] = await Promise.allSettled([observed(), forecast('slope'), forecast('town')]);
  if (o.status === 'fulfilled') snow.obs = o.value;
  if (a.status === 'fulfilled') snow.fc.slope = a.value;
  if (b.status === 'fulfilled') snow.fc.town = b.value;
  snow.obsErr = o.status === 'rejected'; snow.fcErr = a.status === 'rejected' || b.status === 'rejected';
  snow.at = Date.now(); snow.busy = false; if (ui.tab === 'snow') render();
}
function snowView() {
  const o = snow.obs, f = snow.fc[ui.spot], n = v => v === null || v === undefined ? '—' : Math.round(v);
  const t = snow.at ? new Date(snow.at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) : '';
  const missing = f && !SNOW_DAYS.every(d => f.some(x => x.day === d));
  return `<div class="sign"><div class="mid"><p class="sub">越後湯澤 目前積雪</p><p class="count">${o ? n(o.depth) + ' cm' : snow.busy ? '讀取中' : '—'}</p>
      <p class="sub">${o ? `氣溫 ${o.temp ?? '—'}°C・過去 24 小時降雪 ${o.h24 ?? '—'} cm<br>氣象廳測站，${o.at}（日本時間）` : snow.obsErr ? '讀不到氣象廳資料，請稍後再試' : ''}</p></div><div class="band"></div>
      <div class="ends"><span>${t ? t + ' 更新' : ''}</span><button data-a="snow">${snow.busy ? '更新中' : '重新整理'}</button></div></div>
    ${o && snow.obsErr ? '<div class="notice">這次更新失敗，上面是先前讀到的數字。</div>' : ''}
    <p class="sub">測站在山下的鎮上，滑雪場的積雪通常會更深。實際開放的雪道和纜車以雪場公告為準。</p>
    <h2>16 天預報</h2><div class="chips">${Object.entries(SPOTS).map(([k, s]) => `<button data-a="spot" data-v="${k}" aria-pressed="${ui.spot === k}">${s.name}</button>`).join('')}</div>
    ${missing ? '<div class="notice">預報最多看 16 天，還看不到 1/18–19，1/4 起會出現。</div>' : ''}
    ${f ? `<div class="card" style="overflow-x:auto"><table><thead><tr><th>日期</th><th>天氣</th><th>降雪 cm</th><th>溫度 °C</th><th>風 km/h</th></tr></thead><tbody>${f.map(x => `<tr class="${SNOW_DAYS.includes(x.day) ? 'trip' : ''}"><td>${md(x.day)}（${wd(x.day)}）</td><td>${weather(x.code)}</td><td>${x.snow === null ? '—' : +x.snow.toFixed(1)}</td><td>${n(x.min)}／${n(x.max)}</td><td>${n(x.wind)}</td></tr>`).join('')}</tbody></table></div><p class="sub">Open-Meteo 模型預報，超過一週僅供參考。</p>` : `<div class="card sub">${snow.fcErr ? '讀不到預報，請稍後再試。' : '讀取中'}</div>`}
    <h2>官方資訊</h2><div class="card links">${ext('https://gala.co.jp/', 'GALA 湯澤官網')}${ext('https://www.jma.go.jp/bosai/snow/', '氣象廳雪況圖')}${ext('https://traininfo.jreast.co.jp/', 'JR 東日本運行狀況')}</div>`;
}

/* ---------- 對話框 ---------- */
const sheet = $('#sheet');
const show = html => { sheet.innerHTML = `<div class="pad">${html}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; };
sheet.addEventListener('close', () => { sheet.innerHTML = ''; });
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
let toastT; function toast(s) { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), 2800); }
const opt = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('');
const dayOpts = v => opt(DAYS.map(d => [d, `${md(d)}（${wd(d)}）${SNOW_DAYS.includes(d) ? ' 湯澤' : ''}`]), v);
const foot = id => `<div class="row end" style="margin-top:6px">${id ? `<button type="button" class="btn bad" data-a="del" data-id="${esc(id)}">刪除</button><span class="grow"></span>` : ''}<button type="button" class="btn" data-a="close">取消</button><button class="btn main">儲存</button></div>`;

const FORMS = {
  info: (x = {}, id = '') => `<h3>修改資訊</h3><form data-f="info" data-id="${esc(id)}"><label>標題<input name="title" value="${esc(x.title)}" required maxlength="160"></label><label>分類<select name="group">${opt(INFO_GROUPS.map(g => [g, g]), x.group || '其他')}</select></label><label>內容<textarea name="note" maxlength="1000" style="min-height:160px">${esc(x.note)}</textarea></label><label>來源連結<input name="url" inputmode="url" value="${esc(x.url)}"></label>${foot(id)}</form>`,
  msg: (x = {}) => `<h3>留言</h3><form data-f="msg"><label>給誰<select name="to">${opt([...new Set(['大家', 'AI', ...people(), x.to || '大家'])].map(n => [n, n === 'AI' ? 'AI 助理' : n]), x.to || '大家')}</select></label><label>要說什麼<textarea name="text" required maxlength="500"></textarea></label><p class="sub" style="margin-bottom:10px">給家人：對方打開網站會看到，手機不會跳通知，急的話按「傳到 LINE」。給 AI 助理：大約每小時處理一次。</p>${foot('')}</form>`,
  raw: (x = {}, id = '') => `<h3>${id ? '修改資訊' : '丟資訊'}</h3><form data-f="raw" data-id="${esc(id)}"><label>連結、店名、想法，一次貼很多也可以<textarea name="text" maxlength="5000" style="min-height:140px">${esc(x.text)}</textarea></label>
    ${store.shared ? `<label>截圖或影片${x.pics ? `（已有 ${+x.pics} 張，重新選會取代）` : ''}<input type="file" name="files" accept="image/*,video/*" multiple></label><p class="sub" style="margin:-4px 0 12px">想讓 AI 看懂影片內容，就把影片存下來或螢幕錄影再選進來，會自動截成畫面。AI 看得到畫面和字幕，聽不到聲音。</p>` : ''}<p class="sub" id="busy" role="status"></p>${foot(id)}</form>`,
  plan: (x = {}, id = '') => `<h3>${id ? '修改行程' : '加行程'}</h3><form data-f="plan" data-id="${esc(id)}" data-idea="${esc(x.idea || '')}">
    <label>要做什麼<input name="title" value="${esc(x.title)}" required maxlength="120"></label><div class="two"><label>哪一天<select name="day">${dayOpts(x.day || ui.day)}</select></label><label>時間（可不填）<input type="time" name="time" value="${esc(x.time)}"></label></div>
    <label>地點（用來開地圖）<input name="place" value="${esc(x.place)}" maxlength="120"></label><label>備註<textarea name="note" maxlength="1000">${esc(x.note)}</textarea></label><label>連結（可不填）<input name="url" inputmode="url" value="${esc(x.url)}"></label>${foot(id)}</form>`,
  task: (x = {}, id = '') => `<h3>${id ? '修改項目' : '加項目'}</h3><form data-f="task" data-id="${esc(id)}"><label>項目<input name="title" value="${esc(x.title)}" required maxlength="120"></label>
    <label>分類<select name="group">${opt([...new Set([...GROUPS, x.group || '其他'])].map(g => [g, g]), x.group || '其他')}</select></label><label>備註（班次、時間、價格）<textarea name="note" maxlength="1000">${esc(x.note)}</textarea></label><label>連結（可不填）<input name="url" inputmode="url" value="${esc(x.url)}"></label>${foot(id)}</form>`,
  idea: (x = {}, id = '', raw = '') => `<h3>${id ? '修改內容' : '自己整理'}</h3><form data-f="idea" data-id="${esc(id)}" data-raw="${esc(raw)}">
    <label>連結或分享文字<textarea name="url" placeholder="貼上短影片、餐廳或網站的連結">${esc(x.url)}</textarea></label><p class="sub" id="fetching" style="margin:-6px 0 10px" role="status"></p>
    <label>名稱<input name="title" value="${esc(x.title)}" required maxlength="160"></label>
    <div class="two"><label>類型<select name="cat">${opt(Object.entries(CATS), x.cat || 'other')}</select></label><label>地區<input name="area" list="areas" value="${esc(x.area)}" maxlength="30"></label></div><datalist id="areas">${areaNames.map(a => `<option value="${a}">`).join('')}</datalist>
    <label>備註（為什麼想去）<textarea name="note" maxlength="1000">${esc(x.note)}</textarea></label><input type="hidden" name="image" value="${esc(x.image)}">
    <label class="inline"><input type="checkbox" name="need" ${x.need ? 'checked' : ''}>需要訂位或買票</label>${foot(id)}</form>`,
};
function settings() {
  const link = store.key ? shareLink() : '';
  show(`<h3>設定</h3><form data-f="me"><label>你的名字（每個人要不一樣）<input name="name" value="${esc(me)}" required maxlength="20" autocomplete="nickname"></label><button class="btn main">儲存名字</button></form>
    ${store.key ? `<h2>成員 <small>${members().length} 人</small></h2><div class="card list">${members().map(m => `<div class="check"><span class="grow">${esc(m.name)}</span><span class="tag">${m.note}</span></div>`).join('')}</div>` : ''}
    <h2>邀請家人</h2>${store.key ? `<p class="sub" style="margin-bottom:10px">拿到連結的人都能看和修改，只傳給家人。護照號碼、信用卡和訂位密碼不要放上來。</p><div class="row"><button class="btn main" data-a="share">分享連結</button><button class="btn" data-a="copy">複製連結</button></div><p class="sub" style="margin-top:10px">${esc(link)}</p>${pending() ? `<p class="sub">還有 ${pending()} 筆修改等待上傳</p>` : ''}` : '<p class="sub">接上資料庫後才能邀請家人，步驟寫在專案的 README。</p>'}
    <div class="row end" style="margin-top:14px"><button class="btn" data-a="close">關閉</button></div>`);
}
const shareLink = () => location.origin + location.pathname + '#k=' + store.key;

// 貼連結後自動整理；使用者自己改過的欄位不會被蓋掉
function wireIdea() {
  const f = sheet.querySelector('form'), el = f.elements, touched = new Set(), isNew = !f.dataset.id; let last = el.url.value.trim(), timer, turn = 0;
  if (!isNew) ['title', 'cat', 'area'].forEach(k => touched.add(k));
  f.addEventListener('input', e => { if (e.target !== el.url) { touched.add(e.target.name); if (e.target.name === 'title') guess(); } else { clearTimeout(timer); timer = setTimeout(run, 450); } });
  const guess = (more = '') => { const s = [el.title.value, el.url.value, more].join(' '); if (!touched.has('cat')) el.cat.value = guessCat(s); if (!touched.has('area')) el.area.value = guessArea(s); };
  const run = async () => {
    const raw = el.url.value.trim(); if (raw === last) return; last = raw;
    const { url, rest } = splitText(raw), n = ++turn;
    if (rest && !touched.has('title')) el.title.value = rest.slice(0, 160);
    guess(); el.image.value = '';
    if (!url) { $('#fetching').textContent = ''; return; }
    $('#fetching').textContent = '正在讀取標題';
    const p = await preview(url); if (n !== turn || !f.isConnected) return;
    if (p.title && !touched.has('title') && !rest) el.title.value = p.title.slice(0, 160);
    if (p.image) el.image.value = p.image;
    guess(p.text); $('#fetching').textContent = p.title ? '已自動整理，猜錯可以改' : '讀不到標題，請自己填名稱';
  };
  if (isNew && last) { last = ''; run(); }
}
// 先存原文，再在背景讀連結的內容，之後 AI 比較好判斷
const reading = new Set();
async function saveRaw(id, text) {
  put(id, { text, title: text.slice(0, 80), hint: null });
  if (!urlsOf(text).length) return;
  reading.add(id); render();
  const hint = await readLinks(text).catch(() => ''); reading.delete(id);
  if (hint && store.items[id]?.text === text) put(id, { hint }); else render();
}

/* ---------- 動作 ---------- */
const stamp = () => ({ by: me || '家人', at: Date.now() });
const ACT = {
  tab(v) { ui.tab = v; sheet.close(); render(); scrollTo(0, 0); if (v === 'snow') loadSnow(); },
  day(v) { ui.day = v; ui.leg = 0; render(); }, leg(v) { ui.leg = +v; render(); }, by() { ui.by = ui.by === 'cat' ? 'area' : 'cat'; ui.filter = ''; render(); }, filter(v) { ui.filter = v; render(); }, spot(v) { ui.spot = v; render(); },
  snow() { loadSnow(true); }, settings, close() { sheet.close(); },
  check(_, id) { const on = !store.items[id].done; ui.hit = on ? id : ''; put(id, { done: on || null, doneBy: on ? me || '家人' : null }); },
  book(_, id) { const on = !store.items[id].booked; ui.hit = on ? id : ''; put(id, { booked: on || null, need: true, bookedBy: on ? me || '家人' : null }); },
  vote(_, id) { if (!me) { toast('先填名字，家人才知道誰想去'); return settings(); } const k = nameKey(me); put(id, { ['votes/' + k]: store.items[id].votes?.[k] ? null : me }); },
  msg() { if (!me) return settings(); show(FORMS.msg()); },
  ackall() { for (const x of unread()) put(x.id, { ['read/' + nameKey(me)]: me }); }, goday(v) { ui.day = v; ui.leg = 0; ACT.tab('plan'); },
  reply(_, id) { if (!me) return settings(); const by = store.items[id].by; show(FORMS.msg({ to: by })); },
  ask() { if (!me) return settings(); show(FORMS.msg({ to: 'AI' })); },
  ack(_, id) { if (!me) return settings(); put(id, { ['read/' + nameKey(me)]: me }); },
  async relay(_, id) { const x = store.items[id], text = `${x.to === '大家' ? '' : x.to + '，'}${x.text}\n${store.key ? shareLink() : location.href}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('已複製，貼到 LINE 傳出去'); } } catch { /* 使用者取消 */ } },
  box(v) { ui.box = v; ui.filter = ''; render(); }, inbox() { ui.box = 'raw'; ACT.tab('idea'); },
  async pics(_, id) {
    show('<h3>附上的畫面</h3><p class="sub" id="busy">讀取中</p>');
    try { const xs = (await loadMedia(id)).filter(s => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)); if (sheet.open) show(`<h3>附上的畫面</h3><div class="two">${xs.map((s, i) => `<img src="${s}" alt="畫面 ${i + 1}" style="width:100%;border-radius:8px">`).join('')}</div><div class="row end" style="margin-top:12px"><button class="btn" data-a="close">關閉</button></div>`); }
    catch { const el = $('#busy'); if (el) el.textContent = '讀不到畫面，請稍後再試。'; }
  },
  self(_, id) { show(FORMS.idea({ url: store.items[id].text }, '', id)); wireIdea(); },
  src(_, id) { const xs = Object.keys(store.items[id].from || {}).map(k => store.items[k]).filter(r => r?.text); show(`<h3>原始資訊</h3>${xs.map(r => `<div class="card"><p style="white-space:pre-wrap">${esc(r.text)}</p><p class="tag">${esc(r.by)} 丟的</p></div>`).join('') || '<p class="sub">原始資訊已經被刪除。</p>'}<div class="row end"><button class="btn" data-a="close">關閉</button></div>`); },
  seg(v) { ui.list = v; ui.who = ''; render(); }, who(v) { ui.who = v; render(); }, unpack(_, id) { remove(id); },
  quick(v) { put(uid(), { t: 'pack', title: v, owner: me, ...stamp() }); },
  edit(_, id) { const x = store.items[id]; show(FORMS[x.t](x, id)); if (x.t === 'idea') wireIdea(); },
  toplan(_, id) { const x = store.items[id]; show(FORMS.plan({ title: x.title, place: x.title + (x.area ? ' ' + x.area : ''), note: x.note, idea: id, day: x.area === '湯澤' ? SNOW_DAYS[0] : SNOW_DAYS.includes(ui.day) ? DAYS[1] : ui.day })); },
  play(_, id) {
    const x = store.items[id], u = safeUrl(x.url), m = media(u);
    if (!m?.embed) return void window.open(u, '_blank', 'noopener');
    show(`<h3>${esc(x.title)}</h3><iframe class="${m.tall ? 'tall' : ''}" src="${esc(m.embed)}" title="${esc(x.title)}" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe><div class="row end" style="margin-top:12px">${ext(u, '到 ' + esc(m.name) + ' 看')}<span class="grow"></span><button class="btn" data-a="close">關閉</button></div>`);
  },
  del(_, id) { if (confirm(`要刪除「${store.items[id]?.title || '這個項目'}」嗎？家人那邊也會一起刪除。`)) { sheet.close(); if (store.items[id]?.pics) dropMedia(id); remove(id); toast('已刪除'); } },
  async copy() { try { await navigator.clipboard.writeText(shareLink()); toast('已複製連結'); } catch { toast('複製失敗，請長按下方連結'); } },
  async share() { if (!navigator.share) return ACT.copy(); try { await navigator.share({ title: '日本家族旅行', url: shareLink() }); } catch { /* 使用者取消 */ } },
  async create(_, __, btn) { btn.disabled = true; btn.textContent = '建立中'; try { enter(await create()); settings(); } catch { btn.disabled = false; btn.textContent = '建立旅程'; toast('建立失敗，請檢查網路與資料庫規則'); } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a](b.dataset.v, b.dataset.id, b); });
$('#fab').addEventListener('click', () => { if (ui.tab === 'plan') show(FORMS.plan()); else if (ui.tab === 'list') show(FORMS.task()); else show(FORMS.raw()); });

document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), id = f.dataset.id, kind = f.dataset.f;
  if (kind === 'me') { const was = me, now = v.name.trim(); if (!now) return toast('請填名字'); me = now; ls.set('me', me); if (was && was !== me) rename(was); register(); sheet.close(); render(); return toast('名字存好了'); }
  if (kind === 'pack') { const s = v.title.trim(); f.reset(); if (s) ACT.quick(s); return; }
  if (kind === 'join') { const k = keyFrom(v.link); return k ? enter(k) : toast('這個連結裡沒有旅程代碼，請家人重新複製一次'); }
  if (kind === 'msg') { const text = v.text.trim(); if (!text) return toast('請填內容'); put(uid(), { t: 'msg', to: v.to, text, title: text.slice(0, 80), ...stamp() }); ui.tab = 'msg'; sheet.close(); render(); scrollTo(0, 0); return toast('已留言'); }
  if (kind === 'raw') {
    const files = [...(f.elements.files?.files || [])], text = v.text.trim() || (files.length || store.items[id]?.pics ? '（看附上的畫面）' : '');
    if (!text) return toast('請貼上內容，或選截圖、影片');
    const rid = id || uid(), save = f.querySelector('.btn.main'); let pics = [];
    if (files.length) {
      const say = s => { const el = f.querySelector('#busy'); if (el) el.textContent = s; };
      save.disabled = true;
      try { say('正在處理'); pics = (await capture(files, say)).slice(0, MAX_PICS); say('正在上傳'); await saveMedia(rid, pics); }
      catch (err) { save.disabled = false; say(/decode|timeout/.test(err.message) ? '這個檔案打不開，請改用截圖。' : '上傳失敗，請確認網路後再按一次儲存。'); return; }
    }
    if (!id) put(rid, { t: 'raw', text, title: text.slice(0, 80), ...stamp() });
    if (pics.length) put(rid, { pics: pics.length, sorted: null });
    saveRaw(rid, text); ui.box = 'raw'; ui.tab = 'idea'; sheet.close(); render(); return toast('收到了，等待整理');
  }
  const title = v.title.trim(); if (!title) return toast('請填名稱');
  const link = v.url ? splitText(v.url).url || safeUrl('https://' + v.url.trim()) : '';
  if (kind !== 'idea' && v.url && !link) return toast('連結格式不對');
  const nul = s => (s || '').trim() || null;
  const data = kind === 'plan' ? { title, day: v.day, time: nul(v.time), place: nul(v.place), note: nul(v.note), url: link || null }
    : kind === 'info' ? { title, group: v.group, note: nul(v.note), url: link || null }
    : kind === 'task' ? { title, group: v.group, note: nul(v.note), url: link || null }
    : { title, url: splitText(v.url).url || null, cat: v.cat, area: nul(v.area), note: nul(v.note), image: safeUrl(v.image) || null, need: v.need ? true : null, ...(v.need ? {} : { booked: null, bookedBy: null }) };
  if (id) put(id, data); else put(uid(), { t: kind, ...data, ...(f.dataset.idea ? { idea: f.dataset.idea } : {}), ...(f.dataset.raw ? { from: { [f.dataset.raw]: true } } : {}), ...stamp() });
  if (f.dataset.raw && store.items[f.dataset.raw]) put(f.dataset.raw, { sorted: true });
  if (kind === 'plan') ui.day = v.day;
  if (f.dataset.idea) ui.tab = 'plan'; else if (kind === 'idea' && !id) { ui.tab = 'idea'; ui.box = 'sorted'; ui.filter = ''; }
  sheet.close(); render(); toast('已儲存');
});

// 改名時，把自己的行李和投票一起帶過去
function rename(was) {
  if (nameKey(was) !== nameKey(me) && store.items['mem-' + nameKey(was)]) remove('mem-' + nameKey(was));
  for (const x of all('pack')) if (x.owner === was) put(x.id, { owner: me });
  const a = nameKey(was), b = nameKey(me);
  for (const x of all('idea')) if (x.votes?.[a]) put(x.id, a === b ? { ['votes/' + b]: me } : { ['votes/' + a]: null, ['votes/' + b]: me });
}

/* ---------- 啟動 ---------- */
function keyFrom(s) { const m = String(s).match(/[#&?]k=([A-Za-z0-9_-]+)/); const k = m ? m[1] : String(s).trim(); return validKey(k) ? k : ''; }
function enter(key) { ls.set('tripKey', key); if (location.hash !== '#k=' + key) history.replaceState(null, '', '#k=' + key); open(key); if (!me) settings(); }
store.onchange = () => { try { register(); render(); } catch (err) { console.error(err); } };
store.onerror = toast;

const q = new URLSearchParams(location.search), shared = [q.get('s_title'), q.get('s_text'), q.get('s_url')].filter(Boolean);
if (shared.length) history.replaceState(null, '', location.pathname + location.hash);
const key = keyFrom(location.hash) || ls.get('tripKey');
if (!store.shared) open(null); else if (validKey(key)) enter(key); else render();
if (shared.length && (store.key || !store.shared)) show(FORMS.raw({ text: [...new Set(shared)].join('\n') }));
addEventListener('hashchange', () => { const k = keyFrom(location.hash); if (store.shared && k && k !== store.key) enter(k); });
setInterval(() => { if (ui.tab === 'snow' && !document.hidden) loadSnow(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.tab === 'snow') loadSnow(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
// 縮圖讀不到時改顯示純色底，不露出破圖
document.addEventListener('error', e => { if (e.target.matches?.('.thumb img')) e.target.remove(); }, true);
