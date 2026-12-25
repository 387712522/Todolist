/* ============ 新增 / 编辑任务弹窗 ============ */
let editingId = null;
let modalSubs = []; // 弹窗内子任务草稿 [{id?, title, done}]

function renderFormOptions(selTags, selCat) {
  $('#f-category').innerHTML = `<option value="" ${!selCat ? 'selected' : ''}>（无）</option>` +
    catNames().map(c => `<option ${c === selCat ? 'selected' : ''}>${escHtml(c)}</option>`).join('');
  mselRender('f-tags', tagNames(), selTags);
}

/* ---------- 弹窗内子任务编辑 ---------- */
function renderModalSubs() {
  $('#f-subtasks').innerHTML = modalSubs.length ? modalSubs.map((s, i) => `
    <div class="subtask-item${s.done ? ' done' : ''}">
      <input type="checkbox" ${s.done ? 'checked' : ''} aria-label="标记子任务「${escHtml(s.title)}」已完成"
        onchange="modalToggleSub(${i}, this.checked)">
      <input type="text" class="subtask-title" value="${escHtml(s.title)}" aria-label="子任务标题"
        onchange="modalRenameSub(${i}, this.value)" onkeydown="if(event.key==='Enter')this.blur()">
      <button type="button" class="subtask-del" title="删除" aria-label="删除子任务「${escHtml(s.title)}」" onclick="modalRemoveSub(${i})">×</button>
    </div>`).join('') : '';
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

async function openModal(id = null, presetDate = null) {
  editingId = id;
  const t = id ? state.tasks.find(x => x.id === id) : null;
  richDiscardPending();
  richSetImages({});
  $('#modalTitle').textContent = t ? '编辑任务' : '新增任务';
  $('#f-title').value = t ? t.title : '';
  $('#f-priority').value = t ? t.priority : '中';
  $('#f-due').value = t ? toTextDT(t.dueDate) : (presetDate ? presetDate.replace('T', ' ').replace(/-/g, '/') : defaultDue());
  renderFormOptions(t ? t.tags : [], t ? t.category : '');
  $('#f-status').value = t ? t.status : '未开始';
  $('#f-progress').innerHTML = '';
  $('#f-notes').innerHTML = '';
  modalSubs = t ? (t.subtasks || []).map(s => ({ ...s })) : [];
  renderModalSubs();
  $('#btnDelete').style.display = t ? '' : 'none';
  $('#modalMask').classList.add('show');
  if (t) {
    const images = await richFetchImages(t.id);
    if (editingId !== id || !$('#modalMask').classList.contains('show')) return;
    richSetImages(images);
    richSetValue('f-progress', t.progressNote || '');
    richSetValue('f-notes', t.notes || '');
  } else {
    $('#f-title').focus();
  }
}
function closeModal() {
  $('#modalMask').classList.remove('show');
  richDiscardPending();
}
/* 遮罩点击不关闭：仅"取消/保存/×"按钮可关闭弹窗 */

function modalData() {
  const progressNote = richGetValue('f-progress');
  const notes = richGetValue('f-notes');
  return {
    title: $('#f-title').value.trim(),
    priority: $('#f-priority').value,
    dueDate: parseDueText($('#f-due').value),
    category: $('#f-category').value,
    tags: mselValues('f-tags'),
    status: $('#f-status').value,
    progressNote,
    notes,
    images: richCollectImages(notes, progressNote),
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
