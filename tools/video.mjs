// 下載貼文裡的公開短影片，每秒取一張、每 15 張拼成一大張，給 AI 看。讀不到就回傳空陣列。
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const run = promisify(execFile);

export async function videoSheets(url, dir, name) {
  try {
    const q = 'https://api.microlink.io/?video=true&url=' + encodeURIComponent(url);
    const { data } = await (await fetch(q, { signal: AbortSignal.timeout(40000) })).json();
    if (!/^https:\/\//.test(data?.video?.url || '')) return [];
    const r = await fetch(data.video.url, { signal: AbortSignal.timeout(90000) });
    if (!r.ok || +r.headers.get('content-length') > 80e6) return [];
    mkdirSync(dir, { recursive: true });
    const file = join(dir, name + '.mp4');
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    // 最多看前 3 分鐘
    await run('ffmpeg', ['-v', 'error', '-y', '-t', '180', '-i', file, '-vf', 'fps=1,scale=360:-2,tile=5x3', '-q:v', '3', join(dir, name + '-v%02d.jpg')], { timeout: 120000 });
    rmSync(file);
    return readdirSync(dir).filter(f => f.startsWith(name + '-v')).sort().map(f => join(dir, f));
  } catch (e) { console.error('影片讀取失敗：' + (e.cause?.message || e.message)); return []; }
}
