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
/* 新增任务默认截止时间：当天 18:00（文本框格式 年/月/日 时:分） */
const defaultDue = () => `${fmtDate(new Date()).replace(/-/g, '/')} 18:00`;
const fromInputDT = v => v ? v.replace('T', ' ') + ':00' : null;
/* 截止日期文本框（年/月/日 时:分，可鼠标选中复制）↔ 存储格式（年-月-日 时:分:秒） */
const toTextDT = v => v ? String(v).slice(0, 16).replace(/-/g, '/') : '';
function parseDueText(v) {
  const s = String(v || '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if (!m) throw new Error('截止日期格式应为 YYYY/MM/DD HH:MM');
  const [, Y, Mo, D, H, Mi, Se] = m;
  const dt = new Date(+Y, +Mo - 1, +D, +H, +Mi, +(Se || 0));
  if (dt.getDate() !== +D || dt.getMonth() !== +Mo - 1) throw new Error('截止日期无效');
  const p = n => String(n).padStart(2, '0');
  return `${Y}-${p(Mo)}-${p(D)} ${p(H)}:${p(Mi)}:${Se ? p(Se) : '00'}`;
}
/* 隐藏的原生日期选择器选中后回填文本框 */
function duePicked(picker) {
  picker.parentElement.querySelector('input[type=text]').value =
    picker.value ? picker.value.replace('T', ' ').replace(/-/g, '/') : '';
}
/* 点击隐藏日期选择器前，把文本框当前值（年/月/日 时:分）同步为选择器初始值，避免弹出的面板从空白/当前时间开始 */
function duePickSync(picker) {
  const m = String(picker.parentElement.querySelector('input[type=text]').value || '').trim()
    .match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T](\d{1,2}):(\d{1,2})/);
  picker.value = m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}T${pad(m[4])}:${pad(m[5])}` : '';
}
/* 任务行日期显示格式：年/月/日 时:分（如 2026/11/30 23:59） */
const fmtDue = v => {
  if (!v) return '';
  const [d, t] = String(v).split(' ');
  return d.replace(/-/g, '/') + (t ? ' ' + t.slice(0, 5) : '');
};

/* ---------- 标签多选下拉组件（弹窗 / 抽屉通用） ---------- */
const _msel = {};
const _mselOptions = {};
function mselRender(id, options, selected) {
  _msel[id] = [...selected];
  _mselOptions[id] = [...options];
  if (window.mountTagSelect) { window.mountTagSelect(id); window.refreshTagSelect?.(id); return; }
  const el = document.getElementById(id);
  el.classList.add('msel');
  el.innerHTML = `
    <button type="button" class="msel-btn" onclick="event.stopPropagation();mselToggle('${id}')">
      <span class="msel-tags" id="${id}-label"></span><i>▾</i>
    </button>
    <div class="msel-list" id="${id}-list" style="display:none" onclick="event.stopPropagation()">
      ${options.length ? options.map(o => `
        <div class="msel-opt${selected.includes(o) ? ' on' : ''}" data-v="${escHtml(o)}"
          onclick="mselPick('${id}', this.dataset.v)">${escHtml(o)}</div>`).join('')
      : '<div class="msel-empty">暂无标签，可在侧栏新建</div>'}
    </div>`;
  mselLabel(id);
}
/* 按钮内显示已选标签胶囊，胶囊尾部小 × 可移除该标签 */
function mselLabel(id) {
  const v = _msel[id];
  const lbl = document.getElementById(id + '-label');
  if (lbl) lbl.innerHTML = v.length
    ? v.map(t => `<span class="msel-chip">${escHtml(t)}<i class="msel-x" data-v="${escHtml(t)}"
        onclick="event.stopPropagation();mselRemove('${id}', this.dataset.v)">×</i></span>`).join('')
    : '<span class="msel-none">未选择</span>';
}
function mselToggle(id) {
  const list = document.getElementById(id + '-list');
  const open = list.style.display === 'none';
  document.querySelectorAll('.msel-list').forEach(l => (l.style.display = 'none'));
  list.style.display = open ? '' : 'none';
}
/* 选项切换：React 玻璃下拉通过 tagSelectAPI.add/remove 调用，走同一份 _msel 状态 */
function mselPick(id, v) {
  const arr = _msel[id];
  const i = arr.indexOf(v);
  if (i >= 0) arr.splice(i, 1); else arr.push(v);
  if (window.refreshTagSelect) { window.refreshTagSelect(id); return; }
  document.querySelectorAll(`#${id}-list .msel-opt`).forEach(o =>
    o.classList.toggle('on', arr.includes(o.dataset.v)));
  mselLabel(id);
}
/* 点击胶囊尾部 × 移除该标签 */
function mselRemove(id, v) {
  _msel[id] = _msel[id].filter(x => x !== v);
  if (window.refreshTagSelect) { window.refreshTagSelect(id); return; }
  document.querySelectorAll(`#${id}-list .msel-opt`).forEach(o =>
    o.classList.toggle('on', _msel[id].includes(o.dataset.v)));
  mselLabel(id);
}
function mselValues(id) { return [...(_msel[id] || [])]; }
/* 标签多选 API：供 React GlassTagSelect 读取与操作 */
window.tagSelectAPI = {
  data: (id) => ({ options: _mselOptions[id] || [], selected: [...(_msel[id] || [])] }),
  add: (id, v) => { if (!_msel[id]) _msel[id] = []; if (!_msel[id].includes(v)) _msel[id].push(v); window.refreshTagSelect?.(id); },
  remove: (id, v) => { _msel[id] = (_msel[id] || []).filter(x => x !== v); window.refreshTagSelect?.(id); },
};
if (!window.mountTagSelect) document.addEventListener('click', () =>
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
