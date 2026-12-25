/* ============ 应用入口：视图路由、任务详情抽屉 ============ */
let currentView = 'list';
let drawerTaskId = null;
let drawerMode = 'view'; // view | edit

function renderAll() {
  renderMenu();
  renderList();
  renderQuad();
  renderCal();
}

/* ---------- 视图切换 ---------- */
$('#navTabs').addEventListener('click', e => {
  const btn = e.target.closest('button'); if (!btn) return;
  currentView = btn.dataset.view;
  document.querySelectorAll('#navTabs button').forEach(b => b.classList.toggle('active', b === btn));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + currentView));
  if (currentView === 'stats') renderStats();
});

/* ---------- 任务详情抽屉 ---------- */
function remainText(t) {
  if (!t.dueDate) return { text: '—', cls: 'remain' };
  const [datePart, timePart] = t.dueDate.split(' ');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm, ss] = (timePart || '23:59:59').split(':').map(Number);
  const deadline = new Date(y, m - 1, d, hh, mm, ss || 0); // 截止时刻精确到秒
  const diff = deadline - Date.now();
  if (diff <= 0) {
    const over = -diff;
    return { text: `已逾期 ${Math.floor(over / DAY)} 天 ${Math.floor(over % DAY / 3600000)} 小时 ${Math.floor(over % 3600000 / 60000)} 分钟`, cls: 'remain over' };
  }
  const mins = Math.floor(diff / 60000);
  const parts = [];
  if (mins >= 1440) parts.push(Math.floor(mins / 1440) + ' 天');
  if (mins % 1440 >= 60) parts.push(Math.floor(mins % 1440 / 60) + ' 小时');
  parts.push(mins % 60 + ' 分钟');
  return { text: `剩余 ${parts.join(' ')}`, cls: 'remain ' + (mins < 1440 ? 'warn' : 'ok') };
}

function drawerViewHTML(t) {
  const r = remainText(t);
  return `
    <h2 class="${t.status === '已完成' ? 'done' : ''}">${escHtml(t.title)}</h2>
    <div class="chips">
      <span class="chip">${t.status}</span>
      <span class="pri-badge pri-${t.priority}">${t.priority}</span>
      ${t.tags.map(tag => `<span class="chip tag">${escHtml(tag)}</span>`).join('')}
      ${t.category ? `<span class="chip cat">${escHtml(t.category)}</span>` : ''}
    </div>
    <div class="meta-row">
      <div class="meta-item">
        <span class="meta-icon" data-tip="截止日期">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <rect x="3" y="4.5" width="18" height="17" rx="2.5"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
            <line x1="8" y1="2.5" x2="8" y2="6.5"/>
            <line x1="16" y1="2.5" x2="16" y2="6.5"/>
          </svg>
        </span>
        <div class="sec-value" style="line-height:30px">${t.dueDate || '无截止日期'}</div>
      </div>
      <div class="meta-item">
        ${t.status === '已完成' ? `
        <span class="meta-icon" data-tip="完成时间">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <polyline points="8.5 12.5 11 15 15.5 9.5"/>
          </svg>
        </span>
        <div class="sec-value" style="line-height:30px">${t.completedAt || '—'}</div>` : `
        <span class="meta-icon" data-tip="剩余时间">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <polyline points="12 7 12 12 15.5 14"/>
          </svg>
        </span>
        <div class="${r.cls}" style="line-height:30px">${r.text}</div>`}
      </div>
      <div class="meta-item">
        <span class="meta-icon" data-tip="创建时间">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4.5" width="18" height="17" rx="2.5"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
            <line x1="8" y1="2.5" x2="8" y2="6.5"/>
            <line x1="16" y1="2.5" x2="16" y2="6.5"/>
            <line x1="12" y1="13" x2="12" y2="18"/>
            <line x1="9.5" y1="15.5" x2="14.5" y2="15.5"/>
          </svg>
        </span>
        <div class="sec-value" style="line-height:30px">${t.createdAt || '—'}</div>
      </div>
    </div>
    <div class="section">
      <div class="sec-label">子任务 ${t.subtasks?.length ? `（${t.subtasks.filter(s => s.done).length}/${t.subtasks.length} 完成）` : ''}</div>
      <div id="d-subtasks" class="subtask-list">
        ${t.subtasks?.length ? t.subtasks.map(s => `
          <div class="subtask-item${s.done ? ' done' : ''}">
            <input type="checkbox" ${s.done ? 'checked' : ''} onclick="event.stopPropagation();drawerSubDone(${t.id}, ${s.id}, this.checked)">
            <span class="subtask-text">${escHtml(s.title)}</span>
          </div>`).join('') : ''}
      </div>
    </div>
    <div class="section">
      <div class="sec-label">备注</div>
      <div class="sec-value">${richRenderView(t.notes) || '无'}</div>
    </div>
    <div class="section">
      <div class="sec-label">任务进展</div>
      <div class="sec-value">${richRenderView(t.progressNote) || '暂无进展记录'}</div>
    </div>`;
}

function drawerEditHTML(t) {
  return `
    <div class="form-row">
      <label>任务标题 *</label>
      <input type="text" id="e-title" maxlength="100" value="${escHtml(t.title)}">
    </div>
    <div class="form-row">
      <label>子任务</label>
      <div id="e-subtasks" class="subtask-list"></div>
      <div class="subtask-add">
        <input type="text" id="e-subtitle" maxlength="100" placeholder="添加子任务，回车确认">
        <button type="button" class="subtask-add-btn" title="添加" onclick="drawerEditSubAdd()">＋</button>
      </div>
    </div>
    <div class="form-3col">
      <div class="form-row">
        <label>重要程度</label>
        <select id="e-priority">${['急', '高', '中', '低'].map(p =>
          `<option ${t.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
      </div>
      <div class="form-row">
        <label>截止日期</label>
        <div class="due-wrap">
          <input type="text" id="e-due" value="${toTextDT(t.dueDate)}" placeholder="YYYY/MM/DD HH:MM（可留空）" maxlength="16">
          <span class="due-ico">${calIcon}</span>
          <input type="datetime-local" class="due-pick" title="点选日期时间" onclick="duePickSync(this)" onchange="duePicked(this)">
        </div>
      </div>
      <div class="form-row">
        <label>任务状态</label>
        <select id="e-status">${['未开始', '进行中', '挂起', '已完成'].map(s =>
          `<option ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </div>
    </div>
    <div class="form-2col">
      <div class="form-row">
        <label>任务标签</label>
        <div class="msel" id="e-tags"></div>
      </div>
      <div class="form-row">
        <label>任务分类</label>
        <select id="e-category"><option value="" ${!t.category ? 'selected' : ''}>（无）</option>${catNames().map(c =>
          `<option ${c === t.category ? 'selected' : ''}>${escHtml(c)}</option>`).join('')}</select>
      </div>
    </div>
    <div class="form-row">
      <label>备注</label>
      <div class="rich-editor" id="e-notes" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="补充说明…可直接粘贴截图"></div>
    </div>
    <div class="form-row">
      <label>任务进展</label>
      <div class="rich-editor" id="e-progress" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="记录进展，Ctrl+; 插入当天日期，可直接粘贴截图"></div>
    </div>`;
}

async function openDrawer(id) {
  const t = state.tasks.find(x => x.id === id); if (!t) return;
  drawerTaskId = id;
  drawerMode = 'view';
  richDiscardPending();
  $('#drawerMask').classList.add('show');
  $('#drawer').classList.add('show');
  await renderDrawer();
}
async function renderDrawer() {
  const t = state.tasks.find(x => x.id === drawerTaskId);
  if (!t) { closeDrawer(); return; }
  const images = await richFetchImages(t.id);
  if (state.tasks.find(x => x.id === drawerTaskId) !== t) return;
  richSetImages(images);
  $('#d-body').innerHTML = drawerMode === 'view' ? drawerViewHTML(t) : drawerEditHTML(t);
  if (drawerMode === 'edit') {
    richSetValue('e-notes', t.notes || '');
    richSetValue('e-progress', t.progressNote || '');
    mselRender('e-tags', tagNames(), t.tags);
    drawerEditSubsRender();
  }
  $('#d-action').textContent = drawerMode === 'view' ? '编辑' : '保存';
}

/* ---------- 抽屉编辑态：子任务编辑（草稿随保存一并提交） ---------- */
let editSubs = []; // 进入编辑态时从任务载入
function drawerEditSubsRender() {
  const el = $('#e-subtasks');
  if (!el) return;
  el.innerHTML = editSubs.length ? editSubs.map((s, i) => `
    <div class="subtask-item${s.done ? ' done' : ''}">
      <input type="checkbox" ${s.done ? 'checked' : ''} onchange="drawerEditSubToggle(${i}, this.checked)">
      <input type="text" class="subtask-title" value="${escHtml(s.title)}"
        onchange="drawerEditSubRename(${i}, this.value)" onkeydown="if(event.key==='Enter')this.blur()">
      <button type="button" class="subtask-del" title="删除" onclick="drawerEditSubRemove(${i})">×</button>
    </div>`).join('') : '';
}
function drawerEditSubAdd() {
  const inp = $('#e-subtitle');
  const title = inp.value.trim();
  if (!title) return;
  if (editSubs.length >= 50) { toast('子任务最多 50 条'); return; }
  editSubs.push({ title, done: false });
  inp.value = '';
  drawerEditSubsRender();
  inp.focus();
}
function drawerEditSubToggle(i, done) { editSubs[i].done = done; drawerEditSubsRender(); }
function drawerEditSubRename(i, title) {
  const t = String(title || '').trim();
  if (!t) { toast('子任务标题不能为空'); drawerEditSubsRender(); return; }
  editSubs[i].title = t;
}
function drawerEditSubRemove(i) { editSubs.splice(i, 1); drawerEditSubsRender(); }
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target?.id === 'e-subtitle') { e.preventDefault(); drawerEditSubAdd(); }
});

async function drawerAction() {
  if (drawerMode === 'view') {
    drawerMode = 'edit';
    richDiscardPending();
    const t0 = state.tasks.find(x => x.id === drawerTaskId);
    editSubs = t0 ? (t0.subtasks || []).map(s => ({ ...s })) : [];
    await renderDrawer();
    return;
  }
  const title = $('#e-title').value.trim();
  if (!title) { toast('请填写任务标题'); $('#e-title').focus(); return; }
  const progressNote = richGetValue('e-progress');
  const notes = richGetValue('e-notes');
  try {
    await window.todoAPI.tasks.update(drawerTaskId, {
      title,
      priority: $('#e-priority').value,
      dueDate: parseDueText($('#e-due').value),
      category: $('#e-category').value,
      tags: mselValues('e-tags'),
      status: $('#e-status').value,
      progressNote,
      notes,
      images: richCollectImages(notes, progressNote),
      subtasks: editSubs,
    });
    drawerMode = 'view';
    richDiscardPending();
    await afterWrite();
    await renderDrawer(); // 保存后回到详情查看态（按钮变回"编辑"，界面恢复只读）
    toast('任务已保存');
  } catch (err) { toast(err.message); }
}
function closeDrawer() {
  drawerTaskId = null;
  drawerMode = 'view';
  $('#drawerMask').classList.remove('show');
  $('#drawer').classList.remove('show');
  richDiscardPending();
}
/* 遮罩点击：查看态直接关闭；编辑态不响应（须 × / Esc 关闭），防止误触丢内容 */
function drawerMaskClick() {
  if (drawerMode === 'view') closeDrawer();
}

/* ---------- 抽屉内子任务快捷操作 ---------- */
async function drawerSubDone(taskId, subId, done) {
  try {
    await window.todoAPI.subtasks.setDone(subId, done);
    await afterWrite();
    renderDrawer();
  } catch (err) { toast(err.message); }
}
/* 查看态不提供子任务删除（删除须进编辑态操作） */

/* ---------- 数据菜单 ---------- */
$('#dataMenuBtn').addEventListener('click', e => {
  e.stopPropagation();
  const dd = $('#dataDropdown');
  const open = dd.style.display === 'none';
  dd.style.display = open ? '' : 'none';
  $('#dataMenuBtn').setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', () => {
  $('#dataDropdown').style.display = 'none';
  $('#dataMenuBtn').setAttribute('aria-expanded', 'false');
});

/* ---------- 主题：默认跟随系统外观，手动切换后记住覆盖 ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('app-theme', theme); } catch (_) {}
  const btn = $('#btnTheme');
  if (btn) btn.setAttribute('title', theme === 'dark' ? '切换到浅色主题' : '切换到深色主题');
}
function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}
(function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('app-theme'); } catch (_) {}
  if (saved === 'dark' || saved === 'light') { applyTheme(saved); return; }
  /* 无手动覆盖时跟随系统，并在系统切换时联动 */
  const mq = matchMedia('(prefers-color-scheme: dark)');
  applyTheme(mq.matches ? 'dark' : 'light');
  mq.addEventListener('change', e => {
    let cur = null;
    try { cur = localStorage.getItem('app-theme'); } catch (_) {}
    if (cur !== 'dark' && cur !== 'light') applyTheme(e.matches ? 'dark' : 'light');
  });
})();

/* ---------- 全局按键 / 启动 ---------- */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeDrawer(); closeVersionInfo(); closeMarkdownSettings(); }
});

(async function init() {
  bindListView();
  bindModal();
  bindStatView();
  await reloadAll();
  renderAll();
  if (typeof scheduleAutoMarkdownSync === 'function') scheduleAutoMarkdownSync();
})();
