// 貼上連結後的自動整理：認平台、猜分類、猜地區、抓標題。
export const CATS = { eat: '吃', play: '玩', shop: '買', ski: '雪', stay: '住', move: '交通', other: '其他' };

const AREAS = [
  ['湯澤', /湯[沢澤]|汤泽|yuzawa|gala|ガーラ|苗場|naeba|kagura|かぐら|神立/i],
  ['新宿', /新宿|shinjuku|歌舞伎町/i], ['澀谷・原宿', /[渋澀]谷|涩谷|shibuya|原宿|harajuku|表參道|表参道|omotesando/i],
  ['淺草・晴空塔', /[浅淺]草|asakusa|晴空塔|スカイツリー|skytree|押上/i], ['上野・秋葉原', /上野|ueno|秋葉原|秋叶原|akihabara|阿美橫/i],
  ['銀座・東京車站', /[銀银]座|ginza|東京駅|東京車站|东京站|tokyo station|丸之內|丸の内|日本橋/i],
  ['築地・豐洲・台場', /築地|筑地|tsukiji|豊洲|豐洲|丰洲|toyosu|台場|台场|odaiba|teamlab/i],
  ['池袋', /池袋|ikebukuro/i], ['六本木・東京鐵塔', /六本木|roppongi|東京鐵塔|東京タワー|东京塔|tokyo tower|麻布/i],
  ['迪士尼', /迪士尼|ディズニー|disney|舞浜|舞濱/i], ['橫濱・鎌倉', /[横橫]濱|横浜|横滨|yokohama|鎌倉|镰仓|kamakura/i],
  ['成田', /成田|narita/i], ['東京其他', /東京|东京|tokyo/i],
];
const RULES = [
  ['ski', /滑雪|雪場|雪场|雪票|スキー|ゲレンデ|スノボ|snowboard|\bski|玩雪|gala/i],
  ['stay', /飯店|酒店|旅館|旅馆|民宿|住宿|ホテル|旅館|hotel|airbnb|booking\.com|agoda|溫泉旅|温泉旅/i],
  ['eat', /餐廳|餐厅|美食|好吃|必吃|拉麵|拉面|ラーメン|ramen|壽司|寿司|sushi|燒肉|焼肉|烤肉|咖啡|カフェ|cafe|coffee|甜點|甜点|居酒屋|鰻|鳗|丼|天婦羅|天ぷら|烏龍|うどん|蕎麥|そば|壽喜燒|早餐|宵夜|tabelog|食べログ|gurunavi|hotpepper|restaurant|food/i],
  ['shop', /必買|必买|購物|购物|藥妝|药妆|伴手禮|伴手礼|お土産|唐吉|donki|outlet|百貨|百货|商場|uniqlo|shopping|買い物/i],
  ['move', /新幹線|新干线|shinkansen|skyliner|周遊券|周游券|jr ?pass|suica|西瓜卡|交通/i],
  ['play', /景點|景点|觀光|观光|神社|寺|公園|公园|博物館|美術館|展望|夜景|樂園|乐园|迪士尼|disney|teamlab|溫泉|温泉|onsen|klook|kkday|一日遊|點燈/i],
];
export const guessArea = s => AREAS.find(([, r]) => r.test(s))?.[0] || '';
export const guessCat = s => RULES.find(([, r]) => r.test(s))?.[0] || 'other';
export const areaNames = AREAS.map(a => a[0]);

export function safeUrl(s) {
  try { const u = new URL(String(s).trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; }
}
// 分享出來的文字常是「標題 + 連結」混在一起，把兩者拆開
export function splitText(text) {
  const m = String(text).match(/https?:\/\/[^\s<>"「」，。]+/i);
  return { url: m ? safeUrl(m[0]) : '', rest: (m ? text.replace(m[0], ' ') : text).replace(/\s+/g, ' ').trim() };
}
export function media(url) {
  const safe = safeUrl(url); if (!safe) return null;
  const u = new URL(safe), h = u.hostname.replace(/^(www|m|vm|vt)\./, ''), p = u.pathname; let m;
  if (h === 'youtu.be' || h === 'youtube.com') {
    const id = h === 'youtu.be' ? p.slice(1) : u.searchParams.get('v') || p.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    if (/^[\w-]{11}$/.test(id || '')) return { name: 'YouTube', tall: p.startsWith('/shorts'), thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, embed: `https://www.youtube.com/embed/${id}?playsinline=1` };
    return { name: 'YouTube' };
  }
  if (h === 'instagram.com') { m = p.match(/\/(p|reel|reels|tv)\/([\w-]+)/); return { name: 'Instagram', tall: true, embed: m && `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed` }; }
  if (h === 'tiktok.com') { m = p.match(/\/video\/(\d+)/); return { name: 'TikTok', tall: true, embed: m && `https://www.tiktok.com/embed/v2/${m[1]}` }; }
  if (/^threads\.(net|com)$/.test(h)) return { name: 'Threads' };
  if (h === 'facebook.com' || h === 'fb.watch') return { name: 'Facebook', tall: /reel|\/share\/r\//.test(p), embed: (h === 'fb.watch' || /\/(videos|reel|watch|share\/[vr])\b/.test(p)) && 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(safe) };
  if (h === 'xiaohongshu.com' || h === 'xhslink.com') return { name: '小紅書' };
  if (h === 'maps.app.goo.gl' || (/(^|\.)google\./.test(h) && (p.startsWith('/maps') || h.startsWith('maps.')))) return { name: 'Google 地圖' };
  return { name: h };
}
// 讀連結的標題和整段說明文字（IG、TikTok、臉書的貼文內容都在說明裡）。讀不到就回傳空物件。
const ask = async (api, url) => { const r = await fetch(api + encodeURIComponent(url), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const plain = html => String(html || '').replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<(br|\/p|\/div)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return m; } }).replace(/&(\w+);/g, (m, n) => entities[n] ?? m)
  .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const wall = /^(instagram|facebook|threads|tiktok( - make your day)?|log ?in.*|登入.*|.*login.*instagram)$/i;
async function page(url) {
  const { data = {} } = await ask('https://api.microlink.io/?url=', url);
  let text = data.description || '';
  const ig = text.match(/: [“"]([\s\S]*)[”"]\.?\s*$/); if (data.publisher === 'Instagram' && ig) text = ig[1];
  if (!text && wall.test((data.title || '').trim())) throw new Error('login wall');
  return { title: data.title || '', text, image: safeUrl(data.image?.url || '') };
}
async function meta(api, url) {
  const j = await ask(api, url), text = plain(j.html).replace(/View this post on Instagram/i, '').trim();
  if (!text && !j.title) throw new Error('empty');
  return { title: j.title || '', text };
}
const G = 'https://graph.facebook.com/v26.0/';
export async function preview(url) {
  const kind = media(url)?.name;
  const ways = { Facebook: [u => meta(G + 'oembed_video?url=', u), u => meta(G + 'oembed_post?url=', u), page], Instagram: [page, u => meta(G + 'instagram_oembed?url=', u)],
    Threads: [u => meta('https://graph.threads.net/v1.0/oembed?url=', u), page] }[kind] || [page];
  let got = {};
  for (const way of ways) { try { got = await way(url); break; } catch { /* 換下一個來源 */ } }
  if (kind === 'YouTube') { try { const j = await ask('https://noembed.com/embed?url=', url); if (j.title) got.title = j.title; } catch { /* 用原本的標題 */ } }
  // 社群貼文的標題通常只有帳號名稱，改用說明的第一行
  if (['Instagram', 'TikTok', 'Facebook', 'Threads'].includes(kind) && got.text) { got.account = got.title; got.title = got.text.split('\n')[0].slice(0, 60); }
  return got;
}
// 給 AI 看的文字：標題＋完整說明
export async function readLinks(text) {
  const got = await Promise.all(urlsOf(text).slice(0, 5).map(async u => { const p = await preview(u); const t = [...new Set([p.account, p.title, p.text].filter(Boolean))].join('\n'); return t && `【${media(u).name}】${t}`.slice(0, 3000); }));
  return got.filter(Boolean).join('\n\n').slice(0, 9000);
}
export const urlsOf = s => [...new Set((String(s).match(/https?:\/\/[^\s<>"「」，。]+/gi) || []).map(safeUrl).filter(Boolean))];
