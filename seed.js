// 第一次建立旅程時的預設內容。只放你已經確定的安排，其他由家人自己加。
export function seed() {
  const items = {}; let n = 0;
  const task = (id, group, title, note = '', extra = {}) => { items[id] = { t: 'task', group, title, note, order: ++n, by: '預設', at: n, ...extra }; };
  const plan = (id, day, time, title, place, cat, taskId) => { items[id] = { t: 'plan', day, time, title, place, cat, by: '預設', at: ++n, ...(taskId ? { task: taskId } : {}) }; };

  task('t-fly-out', '機票', '去程機票', '1/14（四）出發', { done: true });
  task('t-fly-back', '機票', '回程機票', '1/20（三）回家', { done: true });
  task('t-nrt-tyo', '交通', '成田機場 → 東京', '1/14，Skyliner 或 N’EX 擇一', { url: 'https://www.keisei.co.jp/' });
  task('t-tyo-yzw', '交通', '東京 → 越後湯澤 新幹線', '1/18（一）', { url: 'https://www.eki-net.com/' });
  task('t-yzw-tyo', '交通', '越後湯澤 → 東京 新幹線', '1/19（二）', { url: 'https://www.eki-net.com/' });
  task('t-tyo-nrt', '交通', '東京 → 成田機場', '1/20（三），Skyliner 或 N’EX 擇一', { url: 'https://www.keisei.co.jp/' });
  task('t-hotel-1', '住宿', '東京住宿 1/14–1/18', '4 晚', { done: true });
  task('t-hotel-2', '住宿', '湯澤住宿 1/18–1/19', '1 晚', { done: true });
  task('t-hotel-3', '住宿', '東京住宿 1/19–1/20', '1 晚', { done: true });
  task('t-lift', '滑雪', '雪票', '決定要滑再買', { url: 'https://gala.co.jp/' });
  task('t-gear', '滑雪', '雪具、雪衣租借', '先收集每個人的身高、鞋號');
  task('t-lesson', '滑雪', '滑雪課程', '有初學者再訂');
  task('t-onsen', '滑雪', '泡溫泉', '先確認飯店有沒有溫泉，沒有再找日歸溫泉');
  task('t-passport', '出發前', '檢查每個人的護照效期');
  task('t-vjw', '出發前', 'Visit Japan Web 填寫', '入境與海關資料', { url: 'https://www.vjw.digital.go.jp/' });
  task('t-insure', '出發前', '旅遊保險', '確認滑雪受傷有沒有理賠');
  task('t-sim', '出發前', '網路／eSIM');
  task('t-cash', '出發前', '日幣與交通卡');

  plan('p-1', '2027-01-14', '', '抵達日本', '成田機場', 'move', 't-fly-out');
  plan('p-2', '2027-01-14', '', '前往東京市區', '東京', 'move', 't-nrt-tyo');
  plan('p-3', '2027-01-18', '', '搭新幹線到湯澤', '越後湯沢駅', 'move', 't-tyo-yzw');
  plan('p-4', '2027-01-18', '', '湯澤住宿', '越後湯澤', 'stay', 't-hotel-2');
  plan('p-5', '2027-01-19', '', '搭新幹線回東京', '東京駅', 'move', 't-yzw-tyo');
  plan('p-6', '2027-01-20', '', '前往成田機場', '成田機場', 'move', 't-tyo-nrt');
  plan('p-7', '2027-01-20', '', '搭機回家', '成田機場', 'move', 't-fly-back');
  return items;
}
