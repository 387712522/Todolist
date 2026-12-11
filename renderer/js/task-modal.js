/* ============ 新增 / 编辑任务弹窗 ============ */
let editingId = null;
let modalSubs = []; // 弹窗内子任务草稿 [{id?, title, done}]

function renderFormOptions(selTags, selCat) {
  const catOpts = [{ value: '', label: '（无）' }, ...catNames().map(c => ({ value: c, label: c }))];
  if (window.glassSelectAPI) window.glassSelectAPI.setOptions('f-category', catOpts, selCat || '');
  mselRender('f-tags', tagNames(), selTags);
}

/* ---------- 弹窗内子任务编辑 ---------- */
function renderModalSubs() {
  $('#f-subtasks').innerHTML = modalSubs.length ? modalSubs.map((s, i) => `
    <div class="subtask-item${s.done ? ' done' : ''}">
      <div class="glass-check-slot" data-glass-check data-checked="${s.done}" data-fn="modalToggleSub" data-args='${JSON.stringify([i])}' data-size="sm" data-title="勾选表示子任务已完成"></div>
      <input type="text" class="subtask-title" value="${escHtml(s.title)}"
        onchange="modalRenameSub(${i}, this.value)" onkeydown="if(event.key==='Enter')this.blur()">
      <button type="button" class="subtask-del" title="删除" onclick="modalRemoveSub(${i})">×</button>
    </div>`).join('') : '';
  window.mountGlassChecks?.();
}
function modalAddSubtask() {
  const inp = $('#f-subtitle');
  const title = inp.value.trim();
  if (!title) return;
  if (modalSubs.length >= 50) { toast('子任务最多 50 条'); return; }
  modalSubs.push({ title, done: false });
  inp.value = '';
  renderModalSubs();
  inp.focus();
}
function modalToggleSub(i, done) { modalSubs[i].done = done; renderModalSubs(); }
function modalRenameSub(i, title) {
  const t = String(title || '').trim();
  if (!t) { toast('子任务标题不能为空'); renderModalSubs(); return; }
  modalSubs[i].title = t;
}
function modalRemoveSub(i) { modalSubs.splice(i, 1); renderModalSubs(); }

function openModal(id = null, presetDate = null) {
  editingId = id;
  const t = id ? state.tasks.find(x => x.id === id) : null;
  $('#modalTitle').textContent = t ? '编辑任务' : '新增任务';
  $('#f-title').value = t ? t.title : '';
  if (window.glassSelectAPI) window.glassSelectAPI.setValue('f-priority', t ? t.priority : '中');
  $('#f-due').value = t ? toTextDT(t.dueDate) : (presetDate ? presetDate.replace('T', ' ').replace(/-/g, '/') : defaultDue());
  renderFormOptions(t ? t.tags : [], t ? t.category : '');
  if (window.glassSelectAPI) window.glassSelectAPI.setValue('f-status', t ? t.status : '未开始');
  $('#f-progress').value = t ? t.progressNote || '' : '';
  $('#f-notes').value = t ? t.notes : '';
  modalSubs = t ? (t.subtasks || []).map(s => ({ ...s })) : [];
  renderModalSubs();
  $('#btnDelete').style.display = t ? '' : 'none';
  $('#modalMask').classList.add('show');
  if (!t) $('#f-title').focus();
}
function closeModal() { $('#modalMask').classList.remove('show'); }
/* 遮罩点击不关闭：仅"取消/保存/×"按钮可关闭弹窗 */

function modalData() {
  const g = window.glassSelectValues || {};
  return {
    title: $('#f-title').value.trim(),
    priority: g['f-priority'] ?? '中',
    dueDate: parseDueText($('#f-due').value),
    category: g['f-category'] ?? '',
    tags: mselValues('f-tags'),
    status: g['f-status'] ?? '未开始',
    progressNote: $('#f-progress').value,
    notes: $('#f-notes').value,
    subtasks: modalSubs,
  };
}
async function saveTask() {
  const data = modalData();
  if (!data.title) { toast('请填写任务标题'); $('#f-title').focus(); return; }
  try {
    if (editingId) await window.todoAPI.tasks.update(editingId, data);
    else await window.todoAPI.tasks.create(data);
    closeModal();
    await afterWrite();
    toast(editingId ? '任务已保存' : '任务已创建');
  } catch (err) { toast(err.message); }
}
async function deleteTask() {
  if (!editingId) return;
  const t = state.tasks.find(x => x.id === editingId);
  if (!await uiConfirm('删除任务', `确定删除「${t ? t.title : ''}」吗？删除后可在回收站恢复。`)) return;
  await window.todoAPI.tasks.trash(editingId);
  closeModal();
  await afterWrite();
  toast('任务已移入回收站');
}

function bindModal() {
  /* 子任务输入框回车即添加 */
  $('#f-subtitle').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); modalAddSubtask(); }
  });
}
