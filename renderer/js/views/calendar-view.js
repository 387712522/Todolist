/* ============ 日历视图 ============ */
let calYear = new Date().getFullYear(), calMonth = new Date().getMonth() + 1;
const CAL_SHOW_MAX = 3; // 日期格内最多显示的任务数

function renderCal() {
  $('#calTitle').textContent = `${calYear} 年 ${calMonth} 月`;
  const today = new Date();
  const first = new Date(calYear, calMonth - 1, 1);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const byDate = {};
  state.tasks.forEach(t => { if (t.dueDate) (byDate[t.dueDate.slice(0, 10)] ??= []).push(t); });
  $('#noDueHint').textContent = `还有 ${state.tasks.filter(t => !t.dueDate).length} 个无截止日期任务`;
  const weeks = ['一', '二', '三', '四', '五', '六', '日'];
  let html = weeks.map(w => `<div class="cal-week">${w}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = fmtDate(d);
    const inMonth = d.getMonth() === calMonth - 1;
    const isToday = key === fmtDate(today);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const list = (byDate[key] || []).sort(sortTasks);
    html += `<div class="cal-cell ${inMonth ? '' : 'dim'} ${!isToday && isWeekend ? 'weekend' : ''} ${isToday ? 'today' : ''}"
              onclick="openModal(null, '${key}T09:00')">
      <div class="d">${d.getDate()}<span class="lunar ${lunarLabel(d).cls}">${lunarLabel(d).text}</span></div>
      <div class="cal-tasks">
        ${list.slice(0, CAL_SHOW_MAX).map(t => `
          <div class="cal-task ${t.status === '已完成' ? 'done' : ''}" onclick="event.stopPropagation();openModal(${t.id})">
            <i class="pri-${t.priority}"></i><span>${escHtml(t.title)}</span>
          </div>`).join('')}
      </div>
      ${list.length > CAL_SHOW_MAX ? `<button class="cal-more" data-day="${key}" onclick="event.stopPropagation();showDayPop('${key}', this)">查看全部 (${list.length})</button>` : ''}
    </div>`;
  }
  $('#calGrid').innerHTML = html;
  // 弹层打开中（如刚在弹层里勾选任务）：保持打开并刷新内容；否则关闭
  if (_dayPopKey && $('#dayPop').style.display !== 'none' && byDate[_dayPopKey]) {
    const btn = document.querySelector(`.cal-more[data-day="${_dayPopKey}"]`);
    if (btn) showDayPop(_dayPopKey, btn); else closeDayPop();
  } else {
    closeDayPop();
  }
}

/* ---------- 当天任务弹层（查看全部） ---------- */
let _dayPopKey = null;
function showDayPop(key, anchor) {
  _dayPopKey = key;
  const pop = $('#dayPop');
  pop.style.display = '';
  const d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));
  const list = state.tasks.filter(t => t.dueDate && t.dueDate.slice(0, 10) === key).sort(sortTasks);
  const todayKey = fmtDate(new Date());
  pop.innerHTML = `
    <div class="day-pop-head">
      <span>${d.getMonth() + 1} 月 ${d.getDate()} 日${key === todayKey ? ' · 今天' : ''} 全部任务（${list.length}）</span>
      <button class="day-pop-close" onclick="closeDayPop()">×</button>
    </div>
    <div class="day-pop-list">
      ${list.length ? list.map(t => `
        <div class="day-pop-item ${t.status === '已完成' ? 'done' : ''}" onclick="dayPopOpenTask(${t.id})">
          <div class="glass-check-slot" data-glass-check data-checked="${t.status === '已完成'}" data-fn="toggleDone" data-args='${JSON.stringify([t.id])}' data-size="sm" data-title="勾选表示已完成"></div>
          <span class="pri-badge pri-${t.priority}">${t.priority}</span>
          <span class="day-pop-title">${escHtml(t.title)}</span>
          <span class="due-time ${t.status !== '已完成' && t.dueDate < nowStr() ? 'overdue' : ''}">${t.dueDate.slice(11, 16)}</span>
        </div>`).join('') : '<div class="day-pop-empty">当天暂无任务</div>'}
    </div>`;
  window.mountGlassChecks?.();
  // 定位：覆盖当天的日期格，超界自动回缩
  const wrap = pop.parentElement.getBoundingClientRect();
  const cell = anchor.closest('.cal-cell');
  const r = cell.getBoundingClientRect();
  let left = r.left - wrap.left, top = r.top - wrap.top;
  pop.style.width = Math.max(r.width, 280) + 'px';
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  if (left + pw > wrap.width - 8) left = wrap.width - pw - 8;
  if (left < 8) left = 8;
  if (top + ph > wrap.height - 8) top = Math.max(8, wrap.height - ph - 8);
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}
function dayPopOpenTask(id) { closeDayPop(); openModal(id); }
function closeDayPop() { _dayPopKey = null; const pop = $('#dayPop'); if (pop) pop.style.display = 'none'; }

document.addEventListener('click', closeDayPop);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDayPop(); });

function calNav(d) {
  calMonth += d;
  if (calMonth > 12) { calMonth = 1; calYear++; }
  if (calMonth < 1) { calMonth = 12; calYear--; }
  renderCal();
}
function calToday() {
  const t = new Date();
  calYear = t.getFullYear(); calMonth = t.getMonth() + 1;
  renderCal();
}
