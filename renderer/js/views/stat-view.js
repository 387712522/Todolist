/* ============ 统计视图 ============ */
const chartRange = { created: 14, completed: 14 };
let dailyCache = null;

async function renderStats() {
  const o = await window.todoAPI.stats.overview();
  const cards = [
    ['任务总数', o.total, ''], ['未开始', o.todo, 'c-red'],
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
      <rect class="stat-bar" data-kind="${kind}" data-key="${d.date}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"
            fill="${kind === 'created' ? '#0A6DA5' : '#30a46c'}" opacity="${d.count ? .9 : .25}"
            onclick="event.stopPropagation();showStatPop('${kind}', '${d.date}', this)">
        <title>${d.date}：${d.count} 条 · 点击查看当天任务</title></rect>
      ${d.count ? `<text x="${x + w / 2}" y="${y - 4}" font-size="11" text-anchor="middle" fill="#666b73">${d.count}</text>` : ''}
      ${i % labelEvery === 0 ? `<text x="${x + w / 2}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#666b73">${d.date.slice(5)}</text>` : ''}`;
  }).join('');
  $('#chart-' + kind).innerHTML =
    `<svg width="100%" viewBox="0 0 ${W} ${H}">${bars}
       <line x1="10" y1="${padT + chartH}" x2="${W - 10}" y2="${padT + chartH}" stroke="#e6e8eb"/></svg>`;
}

/* ---------- 柱条点击：当天新增/完成任务弹层 ---------- */
function showStatPop(kind, dateKey, anchor) {
  const pop = $('#statPop');
  pop.style.display = '';
  const d = new Date(+dateKey.slice(0, 4), +dateKey.slice(5, 7) - 1, +dateKey.slice(8, 10));
  const field = kind === 'created' ? 'createdAt' : 'completedAt';
  const list = state.tasks
    .filter(t => t[field] && t[field].slice(0, 10) === dateKey)
    .sort((a, b) => (a[field] || '').localeCompare(b[field] || ''));
  const label = kind === 'created' ? '新增' : '完成';
  const emptyText = `当天暂无${label}任务`;
  pop.innerHTML = `
    <div class="day-pop-head">
      <span>${d.getMonth() + 1} 月 ${d.getDate()} 日${dateKey === fmtDate(new Date()) ? ' · 今天' : ''} ${label}任务（${list.length}）</span>
      <button class="day-pop-close" onclick="closeStatPop()">×</button>
    </div>
    <div class="day-pop-list">
      ${list.length ? list.map(t => `
        <div class="day-pop-item ${t.status === '已完成' ? 'done' : ''}" onclick="statOpenTask(${t.id})">
          <div class="glass-check-slot" data-glass-check data-checked="${t.status === '已完成'}" data-fn="statToggleDone" data-args='${JSON.stringify([kind, dateKey, t.id])}' data-size="sm" data-title="勾选表示已完成"></div>
          <span class="pri-badge pri-${t.priority}">${t.priority}</span>
          <span class="day-pop-title">${escHtml(t.title)}</span>
          <span class="due-time">${(t[field] || '').slice(11, 16)}</span>
        </div>`).join('') : `<div class="day-pop-empty">${emptyText}</div>`}
    </div>`;
  window.mountGlassChecks?.();
  // 定位：柱条水平居中、弹层顶部贴柱条下方，超界自动回缩
  const wrap = pop.parentElement.getBoundingClientRect();
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth || 340, ph = pop.offsetHeight || 200;
  let left = r.left + r.width / 2 - wrap.left - pw / 2;
  let top = r.bottom - wrap.top + 6;
  if (top + ph > wrap.height - 8) top = Math.max(8, r.top - wrap.top - ph - 6); // 下方放不下则弹到柱条上方
  left = Math.max(8, Math.min(left, wrap.width - pw - 8));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}
function statOpenTask(id) { closeStatPop(); openModal(id); }
async function statToggleDone(kind, dateKey, id, checked) {
  await toggleDone(id, checked);
  await refreshDaily();
  drawChart('created'); drawChart('completed');
  const rect = document.querySelector(`.stat-bar[data-kind="${kind}"][data-key="${dateKey}"]`);
  if (rect) showStatPop(kind, dateKey, rect); else closeStatPop();
}
function closeStatPop() { const pop = $('#statPop'); if (pop) pop.style.display = 'none'; }
document.addEventListener('click', closeStatPop);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeStatPop(); });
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
