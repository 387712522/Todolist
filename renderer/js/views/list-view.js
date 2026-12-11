/* ============ 列表视图：侧栏菜单、任务列表、排序筛选、快速创建 ============ */
let currentStatus = '未开始';
let menuOpen = { tags: false, cats: false };
let sortField = '';
let sortAsc = true;
let priFilter = ''; // '' = 全部；'急'/'高'/'中'/'低' = 单选筛选
const PRI_RANK = { '急': 0, '高': 1, '中': 2, '低': 3 };
/* 搜索匹配：任务标题 + 子任务标题 + 备注 + 进展记录（不区分大小写） */
function matchTask(t, kw) {
  if (!kw) return true;
  const hay = [t.title, t.notes, t.progressNote, ...(t.subtasks || []).map(s => s.title)]
    .join(' ').toLowerCase();
  return hay.includes(kw);
}

function sortTasks(a, b) {
  const p = PRI_RANK[a.priority] - PRI_RANK[b.priority];
  if (p) return p;
  if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
  if (a.dueDate) return -1;
  if (b.dueDate) return 1;
  return b.id - a.id;
}
function activeCmp(a, b) {
  if (sortField === 'createdAt') {
    return (String(a.createdAt || '').localeCompare(String(b.createdAt || ''))) * (sortAsc ? 1 : -1);
  }
  if (sortField === 'dueDate') {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate) * (sortAsc ? 1 : -1);
  }
  if (sortField === 'priority') return (PRI_RANK[a.priority] - PRI_RANK[b.priority]) * (sortAsc ? 1 : -1);
  return sortTasks(a, b);
}

/* ---------- 左侧菜单 ---------- */
function toggleMenu(key) { menuOpen[key] = !menuOpen[key]; renderMenu(); }
function renderMenu() {
  if (typeof window.refreshSideMenu === 'function') { window.refreshSideMenu(); return; }
  const stBtn = (v, label, n) => `
    <button data-st="${v}" class="${currentStatus === v ? 'active' : ''}">${label}<span class="cnt">${n}</span></button>`;
  const subBtn = (v, label, n, id, delFn) => `
    <div class="menu-row">
      <button data-st="${v}" class="${currentStatus === v ? 'active' : ''}">${escHtml(label)}<span class="cnt">${n}</span></button>
      <button class="del-sub" title="删除" onclick="event.stopPropagation();${delFn}(${id})">×</button>
    </div>`;
  const cntStatus = s => state.tasks.filter(t => t.status === s).length;
  const cntTag = g => state.tasks.filter(t => t.tags.includes(g)).length;
  const cntCat = c => state.tasks.filter(t => t.category === c).length;

  $('#sideMenu').innerHTML = `
    <div class="menu-title">任务状态</div>
    ${stBtn('未开始', '待完成', cntStatus('未开始') + cntStatus('进行中'))}
    ${stBtn('进行中', '进行中', cntStatus('进行中'))}
    ${stBtn('挂起', '挂起', cntStatus('挂起'))}
    ${stBtn('已完成', '已完成', cntStatus('已完成'))}
    ${stBtn('全部', '全部', state.tasks.length)}
    <div class="menu-title toggle" style="margin-top:10px;" onclick="toggleMenu('tags')">
      <span class="arrow">${chevron(menuOpen.tags)}</span><span>标签</span>
      <button class="add-btn" title="新建标签" onclick="event.stopPropagation();createTag()">＋</button></div>
    ${menuOpen.tags ? state.tags.map(t => subBtn('tag:' + t.name, t.name, cntTag(t.name), t.id, 'deleteTag')).join('') : ''}
    <div class="menu-title toggle" style="margin-top:10px;" onclick="toggleMenu('cats')">
      <span class="arrow">${chevron(menuOpen.cats)}</span><span>分类</span>
      <button class="add-btn" title="新建分类" onclick="event.stopPropagation();createCategory()">＋</button></div>
    ${menuOpen.cats ? state.categories.map(c => subBtn('cat:' + c.name, c.name, cntCat(c.name), c.id, 'deleteCategory')).join('') : ''}
    <div class="menu-title" style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px;">回收站</div>
    ${stBtn('回收站', '回收站', state.deletedTasks.length)}`;
}

/* ---------- 折叠箭头图标（V 形折线，展开时旋转 90°） ---------- */
const chevron = open => `<svg viewBox="0 0 12 12" class="chev${open ? ' rot' : ''}">
  <polyline points="4.5 2.5 8 6 4.5 9.5" fill="none" stroke="currentColor" stroke-width="1.6"
    stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- 任务行渲染（含子任务折叠） ---------- */
const expandedSub = new Set(); // 本会话内展开的父任务 id
function toggleSub(id) {
  expandedSub.has(id) ? expandedSub.delete(id) : expandedSub.add(id);
  renderList();
}
function subRowsHTML(t) {
  const subs = t.subtasks || [];
  if (!expandedSub.has(t.id) || !subs.length) return '';
  return subs.map(s => `
      <div class="task-row subtask-row${s.done ? ' sub-done' : ''}">
        <span class="sub-guide"></span>
        <div class="glass-check-slot" data-glass-check data-checked="${s.done}" data-fn="toggleSubDone" data-args='${JSON.stringify([t.id, s.id])}' data-size="sm" data-title="勾选表示子任务已完成"></div>
        <span class="task-title ${s.done ? 'done' : ''}">${escHtml(s.title)}</span>
        <button class="icon-btn sub-del" data-tip="删除子任务" onclick="event.stopPropagation();delSubtask(${t.id}, ${s.id})">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>
          </svg>
        </button>
      </div>`).join('');
}
function renderTaskRows(arr, sorted = false) {
  const list = sorted ? [...arr].sort(sortTasks) : arr;
  if (!list.length) return `<div class="empty">暂无任务</div>`;
  return list.map(t => {
    const subs = t.subtasks || [];
    const doneN = subs.filter(s => s.done).length;
    const arrow = subs.length
      ? `<span class="sub-arrow ${expandedSub.has(t.id) ? 'open' : ''}" title="展开/折叠子任务"
           onclick="event.stopPropagation();toggleSub(${t.id})">${chevron(false)}</span>`
      : '<span class="sub-arrow none"></span>';
    const count = subs.length
      ? `<span class="sub-count" title="子任务完成进度">${doneN}/${subs.length}</span>` : '';
    return `
      <div class="task-row bg-${t.priority}" onclick="openDrawer(${t.id})">
        ${arrow}
        <div class="glass-check-slot" data-glass-check data-checked="${t.status === '已完成'}" data-fn="toggleDone" data-args='${JSON.stringify([t.id])}' data-size="sm" data-title="勾选表示已完成"></div>
        <span class="status-dot st-${t.status}" title="${t.status}"></span>
        <span class="task-title ${t.status === '已完成' ? 'done' : ''}">${escHtml(t.title)}</span>
        ${count}
        ${t.status !== '已完成' && t.dueDate && t.dueDate < nowStr() ? '<span class="overdue-badge">逾期</span>' : ''}
        <span class="pri-badge pri-${t.priority}" title="重要程度：${t.priority}">${t.priority}</span>
        ${t.dueDate ? `<span class="task-meta ${t.status !== '已完成' && t.dueDate < nowStr() ? 'overdue' : ''}">📅 ${fmtDue(t.dueDate)}</span>` : ''}
        <span class="row-chips">${t.tags.map(tag => `<span class="chip tag">${escHtml(tag)}</span>`).join('')}${t.category ? `<span class="chip cat">${escHtml(t.category)}</span>` : ''}</span>
        <div class="row-icons">
          <button class="icon-btn" data-tip="编辑" onclick="event.stopPropagation();openModal(${t.id})">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
            </svg>
          </button>
          <button class="icon-btn del" data-tip="删除" onclick="event.stopPropagation();trashTask(${t.id})">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
            </svg>
          </button>
        </div>
      </div>${subRowsHTML(t)}`;
  }).join('');
}

/* ---------- 子任务行快捷操作 ---------- */
async function toggleSubDone(taskId, subId, done) {
  try { await window.todoAPI.subtasks.setDone(subId, done); await afterWrite(); }
  catch (err) { toast(err.message); }
}
async function delSubtask(taskId, subId) {
  try { await window.todoAPI.subtasks.delete(subId); await afterWrite(); toast('子任务已删除'); }
  catch (err) { toast(err.message); }
}

async function renderList() {
  const kw = $('#searchBox').value.trim().toLowerCase();
  const showQuick = ['未开始', '进行中', '挂起', '已完成', '全部'].includes(currentStatus);
  $('#quickAdd').style.display = showQuick ? '' : 'none';
  $('#listToolbar').style.display = showQuick ? '' : 'none';

  if (currentStatus.startsWith('tag:')) {
    const g = currentStatus.slice(4);
    let arr = state.tasks.filter(t => t.tags.includes(g));
    if (kw) arr = arr.filter(t => matchTask(t, kw));
    $('#listCount').textContent = `标签「${g}」 · 共 ${arr.length} 条`;
    $('#taskList').innerHTML = renderTaskRows(arr, true);
    window.mountGlassChecks?.();
    return;
  }
  if (currentStatus.startsWith('cat:')) {
    const c = currentStatus.slice(4);
    let arr = state.tasks.filter(t => t.category === c);
    if (kw) arr = arr.filter(t => matchTask(t, kw));
    $('#listCount').textContent = `分类「${c}」 · 共 ${arr.length} 条`;
    $('#taskList').innerHTML = renderTaskRows(arr, true);
    window.mountGlassChecks?.();
    return;
  }
  $('#emptyTrashBtn').style.display = currentStatus === '回收站' && state.deletedTasks.length ? '' : 'none';

  if (currentStatus === '回收站') {
    let arr = state.deletedTasks;
    if (kw) arr = arr.filter(t => matchTask(t, kw));
    arr = [...arr].sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));
    $('#listCount').textContent = `回收站 · 共 ${arr.length} 条`;
    $('#taskList').innerHTML = arr.length ? arr.map(t => `
      <div class="task-row" style="cursor:default">
        <span class="status-dot st-${t.status}" title="${t.status}"></span>
        <span class="task-title">${escHtml(t.title)}</span>
        <span class="pri-badge pri-${t.priority}">${t.priority}</span>
        ${t.dueDate ? `<span class="task-meta">📅 ${fmtDue(t.dueDate)}</span>` : ''}
        <span class="chip cat">${escHtml(t.category)}</span>
        <span class="task-meta">删除于 ${t.deletedAt || '-'}</span>
        <div class="row-actions">
          <button onclick="restoreTask(${t.id})">恢复</button>
          <button class="purge" onclick="purgeTask(${t.id})">彻底删除</button>
        </div>
      </div>`).join('') : `<div class="empty">回收站为空</div>`;
    return;
  }

  // 待完成清单包含「未开始 + 进行中」；进行中/已完成/全部按各自状态过滤
  const stList = currentStatus === '未开始' ? ['未开始', '进行中'] : [currentStatus];
  let arr = state.tasks.filter(t => currentStatus === '全部' || stList.includes(t.status));
  if (kw) arr = arr.filter(t => matchTask(t, kw));
  if (priFilter) arr = arr.filter(t => t.priority === priFilter);
  const groups = currentStatus === '全部' ? ['未开始', '进行中', '挂起', '已完成'] : stList;
  let html = '';
  for (const st of groups) {
    const sub = arr.filter(t => t.status === st).sort(activeCmp);
    if (!sub.length && groups.length === 1) { html = `<div class="empty">暂无任务</div>`; break; }
    if (!sub.length) continue;
    html += renderTaskRows(sub);
  }
  $('#taskList').innerHTML = html || `<div class="empty">暂无任务</div>`;
  $('#listCount').textContent = `共 ${arr.length} 条`;
  window.mountGlassChecks?.();
}

/* ---------- 快速创建 ---------- */
async function quickCreate() {
  const title = $('#quickAdd').value.trim();
  if (!title) { toast('请输入任务标题'); $('#quickAdd').focus(); return; }
  const t = await window.todoAPI.tasks.create({
    title, priority: '急', dueDate: `${fmtDate(new Date())} 18:00:00`,
    category: '', tags: [], status: '未开始', progressNote: '', notes: '',
  });
  $('#quickAdd').value = '';
  await afterWrite();
  toast(`任务「${t.title}」已创建（急 · 截止今天）`);
}

/* ---------- 勾选 / 回收站操作 ---------- */
async function toggleDone(id, checked) {
  const t = state.tasks.find(x => x.id === id); if (!t) return;
  await window.todoAPI.tasks.update(id, {
    ...t, tags: t.tags, category: t.category,
    status: checked ? '已完成' : '未开始',
  });
  await afterWrite();
  if (checked) toast(`「${t.title}」已完成`);
}
async function trashTask(id) {
  const t = state.tasks.find(x => x.id === id); if (!t) return;
  if (!await uiConfirm('删除任务', `确定删除「${t.title}」吗？删除后可在回收站恢复。`)) return;
  await window.todoAPI.tasks.trash(id);
  await afterWrite();
  toast('任务已移入回收站');
}
async function restoreTask(id) {
  const t = state.deletedTasks.find(x => x.id === id); if (!t) return;
  await window.todoAPI.tasks.restore(id);
  await afterWrite();
  toast(`「${t.title}」已恢复`);
}
async function purgeTask(id) {
  const t = state.deletedTasks.find(x => x.id === id);
  if (!await uiConfirm('彻底删除', '彻底删除后无法恢复，确定吗？')) return;
  await window.todoAPI.tasks.purge(id);
  await afterWrite();
  toast(`「${t ? t.title : ''}」已彻底删除`);
}
async function emptyTrash() {
  if (!state.deletedTasks.length) return;
  if (!await uiConfirm('清空回收站', `将清空回收站 ${state.deletedTasks.length} 条任务，且无法恢复，确定吗？`)) return;
  await window.todoAPI.tasks.emptyTrash();
  await afterWrite();
  toast('回收站已清空');
}

/* ---------- 标签 / 分类管理 ---------- */
async function createTag() {
  const name = await uiPrompt('新建标签');
  if (name === null || !name) { if (name === '') toast('名称不能为空'); return; }
  try {
    await window.todoAPI.tags.create(name);
    menuOpen.tags = true;
    await afterWrite();
    toast(`标签「${name}」已创建`);
  } catch (err) { toast(err.message); }
}
async function createCategory() {
  const name = await uiPrompt('新建分类');
  if (name === null || !name) { if (name === '') toast('名称不能为空'); return; }
  try {
    await window.todoAPI.categories.create(name);
    menuOpen.cats = true;
    await afterWrite();
    toast(`分类「${name}」已创建`);
  } catch (err) { toast(err.message); }
}
async function deleteTag(id) {
  const t = state.tags.find(x => x.id === id); if (!t) return;
  if (!await uiConfirm('删除标签', `删除标签「${t.name}」？将自动从所有任务上解除关联（不删除任务）。`)) return;
  try {
    await window.todoAPI.tags.delete(id);
    if (currentStatus === 'tag:' + t.name) currentStatus = '全部';
    await afterWrite();
    toast(`标签「${t.name}」已删除`);
  } catch (err) { toast(err.message); }
}
async function deleteCategory(id) {
  const c = state.categories.find(x => x.id === id); if (!c) return;
  if (!await uiConfirm('删除分类', `删除分类「${c.name}」？该分类下任务将变为「未分类」（不删除任务）。`)) return;
  try {
    await window.todoAPI.categories.delete(id);
    if (currentStatus === 'cat:' + c.name) currentStatus = '全部';
    await afterWrite();
    toast(`分类「${c.name}」已删除`);
  } catch (err) { toast(err.message); }
}

/* ---------- 列表视图事件绑定 ---------- */
function bindListView() {
  $('#sideMenu').addEventListener('click', e => {
    if (window.sideMenuAPI) return; // React 玻璃菜单自行处理点击
    const btn = e.target.closest('button[data-st]'); if (!btn) return;
    currentStatus = btn.dataset.st;
    renderMenu(); renderList();
  });
  $('#searchBox').addEventListener('input', renderList);
  $('#quickAdd').addEventListener('keydown', e => { if (e.key === 'Enter') quickCreate(); });
  window.glassSelectChange = window.glassSelectChange || {};
  window.glassSelectChange['sortField'] = (v) => { sortField = v; renderList(); };
  $('#sortDir').addEventListener('click', () => {
    sortAsc = !sortAsc;
    $('#sortDir').textContent = sortAsc ? '↑ 升序' : '↓ 降序';
    renderList();
  });
  function syncPriChips() {
    document.querySelectorAll('.glass-chip').forEach(chip => {
      const p = chip.dataset.pri;
      chip.classList.toggle('active', p === 'all' ? priFilter === '' : priFilter === p);
    });
  }
  /* 重要程度筛选由 React 玻璃按钮调用 window.setPriFilter；保留 syncPriChips 供外部同步 */
  window.setPriFilter = (p) => {
    priFilter = p === 'all' ? '' : (priFilter === p ? '' : p);
    syncPriChips(); renderList();
    return priFilter;
  };
}

/* 侧栏菜单数据/操作 API：供 React GlassMenu 读取与调用，切换效果由 LiquidGlass GlassLens 承载 */
window.sideMenuAPI = {
  data: () => ({
    currentStatus,
    menuOpen: { tags: menuOpen.tags, cats: menuOpen.cats },
    status: [
      { v: '未开始', label: '待完成', n: state.tasks.filter(t => t.status === '未开始' || t.status === '进行中').length },
      { v: '进行中', label: '进行中', n: state.tasks.filter(t => t.status === '进行中').length },
      { v: '挂起', label: '挂起', n: state.tasks.filter(t => t.status === '挂起').length },
      { v: '已完成', label: '已完成', n: state.tasks.filter(t => t.status === '已完成').length },
      { v: '全部', label: '全部', n: state.tasks.length },
    ],
    tags: state.tags.map(t => ({ id: t.id, name: t.name, n: state.tasks.filter(x => x.tags.includes(t.name)).length })),
    categories: state.categories.map(c => ({ id: c.id, name: c.name, n: state.tasks.filter(x => x.category === c.name).length })),
    trash: state.deletedTasks.length,
  }),
  select: (v) => { currentStatus = v; renderMenu(); renderList(); },
  toggle: (key) => toggleMenu(key),
  createTag: () => createTag(),
  createCategory: () => createCategory(),
  deleteTag: (id) => deleteTag(id),
  deleteCategory: (id) => deleteCategory(id),
};
