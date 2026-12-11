/* ============ 四象限视图 ============ */
function renderQuad() {
  const open = state.tasks.filter(t => t.status !== '已完成');
  const doneCount = state.tasks.length - open.length;
  const quads = ['急', '高', '中', '低'];
  /* 象限标题/边框色用"文字变体"令牌：小号非加粗标题需 4.5:1（accessibility.md） */
  const colorVar = { '急': 'danger-text', '高': 'high-text', '中': 'accent', '低': 'text-2' };
  $('#quadGrid').innerHTML = quads.map(q => {
    const items = open.filter(t => t.priority === q).sort(sortTasks);
    return `
    <div class="quad" style="--qc: var(--${colorVar[q]})"
         data-pri="${q}" ondragover="quadDragOver(event,this)" ondragleave="this.classList.remove('dragover')"
         ondrop="quadDrop(event,this)">
      <div class="quad-head"><h3>${q}</h3>
        <span class="quad-badge">${items.length}${doneCount ? ` · 已完成 ${doneCount}` : ''}</span></div>
      ${items.length ? items.map(t => `
        <div class="quad-item" draggable="true" ondragstart="quadDragStart(event,${t.id})" onclick="openModal(${t.id})">
          <div class="glass-check-slot" data-glass-check data-checked="${t.status === '已完成'}" data-fn="toggleDone" data-args='${JSON.stringify([t.id])}' data-size="sm" data-title="勾选表示已完成"></div>
          <span class="status-dot st-${t.status}" style="height:16px;width:3px"></span>
          <span>${escHtml(t.title)}</span>
          ${t.dueDate ? `<span class="due">📅 ${fmtDue(t.dueDate)}</span>` : ''}
        </div>`).join('') : `<div class="quad-empty">拖拽任务到这里</div>`}
    </div>`;
  }).join('');
  window.mountGlassChecks?.();
}
function quadDragStart(e, id) { e.dataTransfer.setData('text/plain', id); }
function quadDragOver(e, el) { e.preventDefault(); el.classList.add('dragover'); }
async function quadDrop(e, el) {
  e.preventDefault(); el.classList.remove('dragover');
  const id = +e.dataTransfer.getData('text/plain');
  const t = state.tasks.find(x => x.id === id);
  if (t && t.priority !== el.dataset.pri) {
    await window.todoAPI.tasks.setPriority(id, el.dataset.pri);
    await afterWrite();
    toast(`已将「${t.title}」调整为【${el.dataset.pri}】`);
  }
}
