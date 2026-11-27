/* ============ 统计视图 ============ */
const chartRange = { created: 14, completed: 14 };
let dailyCache = null;

async function renderStats() {
  const o = await window.todoAPI.stats.overview();
  const cards = [
    ['任务总数', o.total, ''], ['未完成', o.todo, 'c-red'],
    ['进行中', o.doing, 'c-accent'], ['已完成', o.done, 'c-green'],
    ['今日新增', o.createdToday, 'c-accent'], ['今日完成', o.completedToday, 'c-green'],
  ];
  $('#statCards').innerHTML = cards.map(([l, v, c]) =>
    `<div class="stat-card"><div class="label">${l}</div><div class="num ${c}">${v}</div></div>`).join('');
  await refreshDaily();
  drawChart('created'); drawChart('completed');
}
async function refreshDaily() {
  dailyCache = await window.todoAPI.stats.daily(Math.max(chartRange.created, chartRange.completed));
}
function dailyCounts(kind, days) {
  const all = kind === 'created' ? dailyCache.created : dailyCache.completed;
  return all.slice(-days);
}
function drawChart(kind) {
  const days = chartRange[kind];
  const data = dailyCounts(kind, days);
  const W = 460, H = 200, padB = 28, padT = 20, max = Math.max(3, ...data.map(d => d.count));
  const bw = (W - 20) / days, chartH = H - padB - padT;
  const labelEvery = days <= 14 ? 1 : 3;
  const bars = data.map((d, i) => {
    const h = d.count / max * chartH;
    const x = 10 + i * bw + bw * 0.15, w = bw * 0.7, y = padT + chartH - h;
    return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"
            fill="${kind === 'created' ? '#3e63dd' : '#30a46c'}" opacity="${d.count ? .9 : .25}">
        <title>${d.date}：${d.count} 条</title></rect>
      ${d.count ? `<text x="${x + w / 2}" y="${y - 4}" font-size="10" text-anchor="middle" fill="#8b8f98">${d.count}</text>` : ''}
      ${i % labelEvery === 0 ? `<text x="${x + w / 2}" y="${H - 8}" font-size="10" text-anchor="middle" fill="#8b8f98">${d.date.slice(5)}</text>` : ''}`;
  }).join('');
  $('#chart-' + kind).innerHTML =
    `<svg width="100%" viewBox="0 0 ${W} ${H}">${bars}
       <line x1="10" y1="${padT + chartH}" x2="${W - 10}" y2="${padT + chartH}" stroke="#e6e8eb"/></svg>`;
}
function bindStatView() {
  document.querySelectorAll('.range-switch').forEach(el => {
    el.addEventListener('click', async e => {
      const btn = e.target.closest('button[data-days]'); if (!btn) return;
      chartRange[el.dataset.chart] = +btn.dataset.days;
      el.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
      await refreshDaily();
      drawChart(el.dataset.chart);
    });
  });
}
