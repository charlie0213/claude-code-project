// 雪況：氣象廳測站實測（湯沢）＋ Open-Meteo 模型預報。兩邊都不需要金鑰。
const STATION = '54841';
export const SPOTS = {
  town: { name: '湯澤鎮上', lat: 36.936, lon: 138.809, elev: 340 },
  slope: { name: '滑雪場 800m', lat: 36.944, lon: 138.776, elev: 800 },
};
const get = async (u, text) => { const r = await fetch(u, { signal: AbortSignal.timeout(12000), cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return text ? r.text() : r.json(); };
const ok = a => (Array.isArray(a) && a[0] !== null && a[1] === 0 ? a[0] : null);

export async function observed() {
  const latest = (await get('https://www.jma.go.jp/bosai/amedas/data/latest_time.txt', true)).trim();
  const [, y, mo, d, h] = latest.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d)/);
  // 積雪以整點資料為準；剛過整點可能還沒進來，所以往前找
  const hour0 = Date.UTC(+y, mo - 1, +d, +h);
  for (let i = 0; i < 3; i++) {
    const s = new Date(hour0 - i * 3600e3).toISOString();
    const stamp = s.slice(0, 13).replace(/\D/g, '') + '0000';
    const row = (await get(`https://www.jma.go.jp/bosai/amedas/data/map/${stamp}.json`))[STATION];
    if (row && ok(row.snow) !== null) return { depth: ok(row.snow), temp: ok(row.temp), h24: ok(row.snow24h), at: `${+s.slice(5, 7)}/${+s.slice(8, 10)} ${s.slice(11, 13)}:00` };
  }
  throw new Error('no snow data');
}
export async function forecast(spot) {
  const s = SPOTS[spot];
  const q = new URLSearchParams({ latitude: s.lat, longitude: s.lon, elevation: s.elev, timezone: 'Asia/Tokyo', forecast_days: 16,
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,precipitation_probability_max,wind_speed_10m_max' });
  const { daily: d } = await get('https://api.open-meteo.com/v1/forecast?' + q);
  return d.time.map((day, i) => ({ day, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], snow: d.snowfall_sum[i], pop: d.precipitation_probability_max[i], wind: d.wind_speed_10m_max[i] }));
}
export function weather(c) {
  if (c === null || c === undefined) return '—';
  if (c === 0) return '晴'; if (c <= 2) return '晴時多雲'; if (c === 3) return '陰'; if (c <= 48) return '霧';
  if (c <= 57) return '毛毛雨'; if (c <= 67) return '雨'; if (c <= 77) return '雪'; if (c <= 82) return '陣雨'; if (c <= 86) return '陣雪'; return '雷雨';
}
