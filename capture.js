// 把截圖縮小；把影片截成多張畫面。都在手機上處理，原始影片不會上傳。
export const MAX_PICS = 60;
const FRAMES = 36; // 一支影片最多幾張，大約每秒一張
function draw(src, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}
const once = (el, ok, ms = 15000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout')), ms);
  el.addEventListener(ok, () => { clearTimeout(t); res(); }, { once: true });
  el.addEventListener('error', () => { clearTimeout(t); rej(new Error('decode')); }, { once: true });
});
async function image(url) { const i = new Image(); const p = once(i, 'load'); i.src = url; await p; return [draw(i, i.naturalWidth, i.naturalHeight, 1400)]; }
async function video(url, say) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
  let p = once(v, 'loadeddata'); v.src = url; v.load(); await p;
  if (!Number.isFinite(v.duration)) { p = once(v, 'seeked'); v.currentTime = 1e7; await p; } // 有些錄影檔沒寫長度，跳到結尾才知道
  const len = Number.isFinite(v.duration) ? v.duration : v.currentTime, n = Math.max(1, Math.min(FRAMES, Math.ceil(len))), out = [];
  for (let i = 0; i < n; i++) {
    say(`正在讀影片畫面 ${i + 1}／${n}`);
    p = once(v, 'seeked'); v.currentTime = len * (i + 0.5) / n; await p;
    out.push(draw(v, v.videoWidth, v.videoHeight, 1280));
  }
  v.removeAttribute('src'); v.load();
  return out;
}
export async function capture(files, say) {
  const out = [];
  for (const f of files) {
    const url = URL.createObjectURL(f);
    try { out.push(...await (f.type.startsWith('video/') ? video(url, say) : image(url))); } finally { URL.revokeObjectURL(url); }
  }
  return out;
}
