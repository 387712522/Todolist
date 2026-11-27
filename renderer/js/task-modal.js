/* ============ 新增 / 编辑任务弹窗 ============ */
let editingId = null;

function renderFormOptions(selTags, selCat) {
  $('#f-category').innerHTML = `<option value="" ${!selCat ? 'selected' : ''}>（无）</option>` +
    catNames().map(c => `<option ${c === selCat ? 'selected' : ''}>${escHtml(c)}</option>`).join('');
  mselRender('f-tags', tagNames(), selTags);
}

function openModal(id = null, presetDate = null) {
  editingId = id;
  const t = id ? state.tasks.find(x => x.id === id) : null;
  $('#modalTitle').textContent = t ? '编辑任务' : '新增任务';
  $('#f-title').value = t ? t.title : '';
  $('#f-priority').value = t ? t.priority : '中';
  $('#f-due').value = t ? toTextDT(t.dueDate) : (presetDate ? presetDate.replace('T', ' ').replace(/-/g, '/') : defaultDue());
  renderFormOptions(t ? t.tags : [], t ? t.category : '');
  $('#f-status').value = t ? t.status : '未开始';
  $('#f-progress').value = t ? t.progressNote || '' : '';
  $('#f-notes').value = t ? t.notes : '';
  $('#btnDelete').style.display = t ? '' : 'none';
  $('#modalMask').classList.add('show');
  if (!t) $('#f-title').focus();
}
function closeModal() { $('#modalMask').classList.remove('show'); }
/* 遮罩点击不关闭：仅"取消/保存/×"按钮可关闭弹窗 */

function modalData() {
  return {
    title: $('#f-title').value.trim(),
    priority: $('#f-priority').value,
    dueDate: parseDueText($('#f-due').value),
    category: $('#f-category').value,
    tags: mselValues('f-tags'),
    status: $('#f-status').value,
    progressNote: $('#f-progress').value,
    notes: $('#f-notes').value,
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
  /* 遮罩点击不关闭弹窗（仅取消/保存/× 关闭） */
}
