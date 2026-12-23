// 資料層：先寫進手機，再同步到 Firebase（REST + EventSource，不需要 SDK）。
import { DATABASE_URL } from './config.js';
import { seed } from './seed.js';

const base = DATABASE_URL.trim().replace(/\/+$/, '');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 空間不足時仍可用 */ } };

export const store = {
  shared: !!base, key: null, items: {},
  status: 'local', // local | connecting | online | offline | denied
  onchange: () => {}, onerror: () => {},
};
let queue = [], source = null, flushing = false, retry = null, hiddenAt = 0;
const cacheKey = () => 'trip:' + (store.key || 'local');
const persist = () => { save(cacheKey(), store.items); save(cacheKey() + ':queue', queue); };
const url = path => `${base}/trips/${store.key}${path}.json`;

function setPath(root, parts, value) {
  let o = root;
  for (const p of parts.slice(0, -1)) o = (o[p] && typeof o[p] === 'object') ? o[p] : (o[p] = {});
  const last = parts.at(-1);
  if (value === null || value === undefined) delete o[last]; else o[last] = value;
}
function applyOp(op) {
  if (op.data === null) delete store.items[op.id];
  else for (const [k, v] of Object.entries(op.data)) setPath(store.items, [op.id, ...k.split('/')], v);
}
function setStatus(s) { if (store.status !== s) { store.status = s; store.onchange(); } }

export function newKey() {
  const abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), b => abc[b % abc.length]).join('');
}
export const validKey = k => /^[A-Za-z0-9_-]{20,64}$/.test(k || '');

export function open(key) {
  store.key = store.shared ? key : null;
  store.items = load(cacheKey(), null) || (store.shared ? {} : seed());
  queue = load(cacheKey() + ':queue', []);
  if (store.shared) { store.status = 'connecting'; connect(); flush(); }
  else persist();
  store.onchange();
}

// 建立共用旅程：把這台手機原本的資料（或預設清單）帶上去
export async function create() {
  const key = newKey();
  const items = load('trip:local', null) || seed();
  const res = await fetch(`${base}/trips/${key}.json`, { method: 'PUT', body: JSON.stringify({ items, created: Date.now() }) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return key;
}

function connect() {
  source?.close();
  source = new EventSource(url('/items'));
  const handle = patch => e => {
    const { path, data } = JSON.parse(e.data);
    const parts = path.split('/').filter(Boolean);
    if (patch) for (const [k, v] of Object.entries(data)) setPath(store.items, [...parts, ...k.split('/')], v);
    else if (!parts.length) store.items = data || {};
    else setPath(store.items, parts, data);
    queue.forEach(applyOp); // 還沒送出的修改疊回去
    store.status = 'online';
    persist(); store.onchange(); flush();
  };
  source.addEventListener('put', handle(false));
  source.addEventListener('patch', handle(true));
  source.addEventListener('cancel', () => { source.close(); setStatus('denied'); });
  source.onerror = () => {
    setStatus('offline');
    if (source.readyState === EventSource.CLOSED) { clearTimeout(retry); retry = setTimeout(connect, 8000); }
  };
}

async function flush() {
  if (!store.shared || flushing) return;
  flushing = true;
  try {
    while (queue.length) {
      const op = queue[0];
      const res = await fetch(url('/items/' + op.id), op.data === null
        ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify(op.data) });
      if (res.status >= 500 || res.status === 429) throw new Error('retry');
      queue.shift(); persist();
      if (!res.ok) { store.onerror('這筆修改沒有存到雲端（錯誤 ' + res.status + '）'); connect(); }
    }
  } catch { setTimeout(flush, 5000); }
  finally { flushing = false; }
}
function push(op) { applyOp(op); if (store.shared) queue.push(op); persist(); store.onchange(); flush(); }

// 截圖另外存放，要看的時候才下載，平常打開網站不會變慢
const mediaUrl = id => url('/media/' + id);
export async function saveMedia(id, pics) {
  const r = await fetch(mediaUrl(id), { method: 'PUT', body: JSON.stringify(pics) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
}
export async function loadMedia(id) { const r = await fetch(mediaUrl(id)); if (!r.ok) throw new Error('HTTP ' + r.status); return Object.values((await r.json()) || {}); }
export function dropMedia(id) { if (store.shared) fetch(mediaUrl(id), { method: 'DELETE' }).catch(() => {}); }

export const uid = () => Date.now().toString(36) + newKey().slice(0, 6);
export const pending = () => queue.length;
export function put(id, data) { push({ id, data }); }
export function remove(id) { push({ id, data: null }); }

addEventListener('online', () => { if (store.key) { connect(); flush(); } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (store.key && Date.now() - hiddenAt > 30000) { connect(); flush(); } // 手機喚醒後重新連線
});
