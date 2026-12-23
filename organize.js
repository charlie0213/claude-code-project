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
  if (h === 'facebook.com' || h === 'fb.watch') return { name: 'Facebook' };
  if (h === 'xiaohongshu.com' || h === 'xhslink.com') return { name: '小紅書' };
  if (h === 'maps.app.goo.gl' || (/(^|\.)google\./.test(h) && (p.startsWith('/maps') || h.startsWith('maps.')))) return { name: 'Google 地圖' };
  return { name: h };
}
// 抓網頁標題。抓不到就回傳空物件，由使用者自己填。
export async function preview(url) {
  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(7000) }); if (!r.ok) throw 0; return r.json(); };
  const kind = media(url)?.name;
  try {
    if (kind === 'YouTube' || kind === 'TikTok') { const j = await get('https://noembed.com/embed?url=' + encodeURIComponent(url)); if (j.title) return { title: j.title }; }
  } catch { /* 換下一個來源 */ }
  try {
    const { data } = await get('https://api.microlink.io/?url=' + encodeURIComponent(url));
    return { title: data?.title || '', text: data?.description || '', image: safeUrl(data?.image?.url || '') };
  } catch { return {}; }
}
