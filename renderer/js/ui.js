/* ============ 通用 UI 工具：toast、esc、迷你对话框（替代 prompt/confirm） ============ */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const fmtDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAY = 86400000;

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800);
}
function escHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/* 兼容旧渲染函数中的 esc 调用 */
const esc = escHtml;

/* 当前时间字符串 'YYYY-MM-DD HH:MM:SS'（用于逾期比较） */
function nowStr() {
  const d = new Date();
  return `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
/* 截止日期存储格式 ↔ datetime-local 输入框格式 */
const toInputDT = v => v ? String(v).slice(0, 16).replace(' ', 'T') : '';
const fromInputDT = v => v ? v.replace('T', ' ') + ':00' : null;
/* 任务行日期显示格式：年/月/日 时:分（如 2026/11/30 23:59） */
const fmtDue = v => {
  if (!v) return '';
  const [d, t] = String(v).split(' ');
  return d.replace(/-/g, '/') + (t ? ' ' + t.slice(0, 5) : '');
};

/* ---------- 标签多选下拉组件（弹窗 / 抽屉通用） ---------- */
const _msel = {};
function mselRender(id, options, selected) {
  _msel[id] = [...selected];
  const el = document.getElementById(id);
  el.classList.add('msel');
  el.innerHTML = `
    <button type="button" class="msel-btn" onclick="event.stopPropagation();mselToggle('${id}')">
      <span id="${id}-label"></span><i>▾</i>
    </button>
    <div class="msel-list" id="${id}-list" style="display:none" onclick="event.stopPropagation()">
      ${options.length ? options.map(o => `
        <label class="msel-opt"><input type="checkbox" value="${escHtml(o)}"
          ${selected.includes(o) ? 'checked' : ''} onchange="mselChange('${id}', this)"><span>${escHtml(o)}</span></label>`).join('')
      : '<div class="msel-empty">暂无标签，可在侧栏新建</div>'}
    </div>`;
  mselLabel(id);
}
function mselLabel(id) {
  const v = _msel[id];
  document.getElementById(id + '-label').textContent = v.length ? v.join('、') : '未选择';
}
function mselToggle(id) {
  const list = document.getElementById(id + '-list');
  const open = list.style.display === 'none';
  document.querySelectorAll('.msel-list').forEach(l => (l.style.display = 'none'));
  list.style.display = open ? '' : 'none';
}
function mselChange(id, cb) {
  const v = _msel[id];
  if (cb.checked) { if (!v.includes(cb.value)) v.push(cb.value); }
  else _msel[id] = v.filter(x => x !== cb.value);
  mselLabel(id);
}
function mselValues(id) { return [...(_msel[id] || [])]; }
document.addEventListener('click', () =>
  document.querySelectorAll('.msel-list').forEach(l => (l.style.display = 'none')));

/* ---------- Ctrl+; 快捷输入当天日期（进展/备注框，格式 年/月/日） ---------- */
function insertTodayDate(el) {
  const d = new Date();
  const text = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
  const s = el.selectionStart ?? el.value.length, e2 = el.selectionEnd ?? el.value.length;
  el.value = el.value.slice(0, s) + text + el.value.slice(e2);
  const pos = s + text.length;
  el.setSelectionRange(pos, pos);
  el.focus();
}
const DATE_HOT_FIELDS = new Set(['f-progress', 'f-notes', 'e-progress', 'e-notes']);
document.addEventListener('keydown', e => {
  if (e.ctrlKey && (e.code === 'Semicolon' || e.key === ';') && DATE_HOT_FIELDS.has(e.target?.id)) {
    e.preventDefault();
    insertTodayDate(e.target);
  }
});

/* 迷你对话框：confirm → Promise<boolean>；prompt → Promise<string|null> */
function _mini({ title, message = '', withInput = false, value = '', okText = '确定' }) {
  return new Promise(resolve => {
    $('#miniTitle').textContent = title;
    $('#miniMsg').textContent = message;
    $('#miniMsg').style.display = message ? '' : 'none';
    $('#miniInputRow').style.display = withInput ? '' : 'none';
    const input = $('#miniInput');
    input.value = value;
    $('#miniOk').textContent = okText;
    $('#miniMask').classList.add('show');
    if (withInput) { input.focus(); input.select(); }
    const done = val => {
      $('#miniMask').classList.remove('show');
      $('#miniOk').onclick = null; $('#miniCancel').onclick = null;
      input.onkeydown = null;
      resolve(val);
    };
    $('#miniOk').onclick = () => done(withInput ? input.value.trim() : true);
    $('#miniCancel').onclick = () => done(withInput ? null : false);
    input.onkeydown = e => { if (e.key === 'Enter') $('#miniOk').click(); };
  });
}
const uiConfirm = (title, message = '') => _mini({ title, message, okText: '确定' });
const uiPrompt = (title, value = '') => _mini({ title, withInput: true, value });
