/* ============ 备注 / 进展富文本编辑：截图粘贴、等比缩放、查看态渲染 ============
   文本字段只保存轻量标记 [[img:<id>|<宽>x<高>]]，图片二进制由主进程存在 task_images 表。 */

const RICH_TOKEN_RE = /\[\[img:([A-Za-z0-9_-]{8,64})\|(\d{1,4})x(\d{1,4})\]\]/g;
const RICH_ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
const RICH_MAX_BYTES = 10 * 1024 * 1024;
const RICH_DATA_URL_RE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i;

let richImages = {};            // 当前任务已保存图片：id -> { mime, width, height, dataUrl }
const richPending = new Map();  // 本次编辑新粘贴、尚未落库的图片
let richDrag = null;

function richClamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function richSafeSrc(src) { return RICH_DATA_URL_RE.test(String(src || '')) ? src : ''; }

async function richFetchImages(taskId) {
  if (!taskId || !window.todoAPI?.images?.forTask) return {};
  try { return await window.todoAPI.images.forTask(taskId) || {}; }
  catch (err) { toast('图片加载失败：' + err.message); return {}; }
}
function richSetImages(map) { richImages = { ...(map || {}) }; }
function richDiscardPending() {
  for (const id of richPending.keys()) delete richImages[id];
  richPending.clear();
}
function richCollectImages(...texts) {
  const ids = new Set();
  for (const text of texts) {
    for (const m of String(text || '').matchAll(RICH_TOKEN_RE)) ids.add(m[1]);
  }
  const out = [];
  for (const id of ids) if (richPending.has(id)) out.push(richPending.get(id));
  return out;
}

function richImageBlockHtml(id, w, h, src) {
  const safe = richSafeSrc(src);
  if (!safe) return '';
  return `<span class="rich-img" contenteditable="false" data-img-id="${id}" data-w="${w}" data-h="${h}">` +
    `<img src="${safe}" alt="任务截图" style="width:${w}px;height:${h}px">` +
    `<span class="rich-img-tools">` +
    `<button type="button" class="rich-img-del" title="删除图片" aria-label="删除图片">×</button>` +
    `<span class="rich-img-resize" title="拖动调整图片大小" role="button" aria-label="拖动调整图片大小"></span>` +
    `</span></span>`;
}

function richTextToHtml(text) {
  const s = String(text || '');
  let out = '', last = 0, m;
  RICH_TOKEN_RE.lastIndex = 0;
  while ((m = RICH_TOKEN_RE.exec(s))) {
    out += escHtml(s.slice(last, m.index)).replace(/\n/g, '<br>');
    const id = m[1], w = richClamp(Number(m[2]), 80, 1600), h = richClamp(Number(m[3]), 1, 1600);
    const rec = richImages[id];
    if (rec) out += richImageBlockHtml(id, w, h, rec.dataUrl);
    else out += escHtml(m[0]);
    last = RICH_TOKEN_RE.lastIndex;
  }
  return out + escHtml(s.slice(last)).replace(/\n/g, '<br>');
}
function richRenderView(text) {
  const s = String(text || '');
  let out = '', last = 0, m;
  RICH_TOKEN_RE.lastIndex = 0;
  while ((m = RICH_TOKEN_RE.exec(s))) {
    out += escHtml(s.slice(last, m.index)).replace(/\n/g, '<br>');
    const id = m[1], w = richClamp(Number(m[2]), 80, 1600), h = richClamp(Number(m[3]), 1, 1600);
    const rec = richImages[id];
    if (rec) out += `<img class="rich-view-img" src="${richSafeSrc(rec.dataUrl)}" alt="任务截图" style="width:${w}px;height:${h}px" data-img-id="${id}">`;
    else out += escHtml(m[0]);
    last = RICH_TOKEN_RE.lastIndex;
  }
  return out + escHtml(s.slice(last)).replace(/\n/g, '<br>');
}
function richSetValue(id, text) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = richTextToHtml(text || '');
}
function richNodeToText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  if (node.dataset?.imgId) {
    const w = richClamp(Number(node.dataset.w) || 320, 80, 1600);
    const h = richClamp(Number(node.dataset.h) || 200, 1, 1600);
    return `[[img:${node.dataset.imgId}|${w}x${h}]]`;
  }
  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return '\n';
  const inner = [...node.childNodes].map(richNodeToText).join('');
  if (tag === 'div' || tag === 'p') return inner.endsWith('\n') ? inner : inner + '\n';
  return inner;
}
function richGetValue(id) {
  const el = document.getElementById(id);
  if (!el) return '';
  return [...el.childNodes].map(richNodeToText).join('').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
}

function richInsertHtml(el, html) {
  if (!el) return;
  const sel = window.getSelection();
  if (!sel) return;
  let range = sel.rangeCount ? sel.getRangeAt(0) : null;
  if (!range || !el.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  range.deleteContents();
  const frag = range.createContextualFragment(html);
  const last = frag.lastChild;
  range.insertNode(frag);
  if (last) {
    if (last.nodeType === Node.ELEMENT_NODE && last.classList.contains('rich-img')) {
      const br = document.createElement('br');
      last.after(br);
      range.setStartAfter(br);
    } else {
      range.setStartAfter(last);
    }
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  el.focus();
}
function richInsertTodayDate(el) {
  const d = new Date();
  const text = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
  richInsertHtml(el, escHtml(text));
}

function richLoadDimensions(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 600, height: img.naturalHeight || 400 });
    img.onerror = () => reject(new Error('图片读取失败'));
    img.src = dataUrl;
  });
}
function richDefaultDisplay(width, height) {
  let w = Math.min(560, width);
  let h = Math.max(1, Math.round(height * w / width));
  if (h > 560) { h = 560; w = Math.max(1, Math.round(width * h / height)); }
  w = Math.max(80, w);
  h = Math.max(1, Math.round(height * w / width));
  return { w, h };
}

document.addEventListener('paste', async e => {
  const el = e.target?.closest?.('.rich-editor');
  if (!el) return;
  const dt = e.clipboardData;
  const imgItem = dt ? [...dt.items].find(i => String(i.type || '').startsWith('image/')) : null;
  if (imgItem) {
    e.preventDefault();
    const file = imgItem.getAsFile();
    if (!file) return;
    if (!RICH_ALLOWED_MIME.has(file.type)) { toast('仅支持 PNG / JPEG / GIF / WebP 截图'); return; }
    if (file.size > RICH_MAX_BYTES) { toast('单张截图不能超过 10MB'); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result;
        const dim = await richLoadDimensions(dataUrl);
        const { w, h } = richDefaultDisplay(dim.width, dim.height);
        const id = 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        const rec = { id, mime: file.type, width: dim.width, height: dim.height, dataUrl };
        richPending.set(id, rec);
        richImages[id] = rec;
        richInsertHtml(el, richImageBlockHtml(id, w, h, dataUrl));
        toast('已粘贴截图，可拖动右下角调整大小');
      } catch (err) { toast(err.message); }
    };
    reader.onerror = () => toast('图片读取失败');
    reader.readAsDataURL(file);
  } else {
    const text = dt?.getData('text/plain');
    if (text) {
      e.preventDefault();
      richInsertHtml(el, escHtml(text.replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>'));
    }
  }
});

document.addEventListener('pointerdown', e => {
  const handle = e.target.closest?.('.rich-img-resize');
  if (!handle) {
    const wrap = e.target.closest?.('.rich-img');
    document.querySelectorAll('.rich-img.selected').forEach(x => { if (x !== wrap) x.classList.remove('selected'); });
    if (wrap) wrap.classList.add('selected');
    return;
  }
  const wrap = handle.closest('.rich-img');
  const img = wrap?.querySelector('img');
  const editor = wrap?.closest('.rich-editor');
  if (!wrap || !img || !editor) return;
  e.preventDefault();
  e.stopPropagation();
  const startW = Number(wrap.dataset.w) || parseInt(img.style.width, 10) || 320;
  const startH = Number(wrap.dataset.h) || parseInt(img.style.height, 10) || 200;
  richDrag = {
    wrap, img, handle, startX: e.clientX, startY: e.clientY,
    startW, ratio: startH / startW,
    maxW: Math.max(240, editor.clientWidth - 8),
  };
  try { handle.setPointerCapture(e.pointerId); } catch (_) {}
});
document.addEventListener('pointermove', e => {
  if (!richDrag) return;
  const dx = e.clientX - richDrag.startX;
  const dy = e.clientY - richDrag.startY;
  const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy / richDrag.ratio;
  const w = richClamp(Math.round(richDrag.startW + delta), 80, richDrag.maxW);
  const h = Math.max(1, Math.round(w * richDrag.ratio));
  richDrag.wrap.dataset.w = w;
  richDrag.wrap.dataset.h = h;
  richDrag.img.style.width = w + 'px';
  richDrag.img.style.height = h + 'px';
});
document.addEventListener('pointerup', () => { richDrag = null; });
document.addEventListener('pointercancel', () => { richDrag = null; });

document.addEventListener('click', e => {
  const btn = e.target.closest?.('.rich-img-del');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  const wrap = btn.closest('.rich-img');
  const editor = wrap?.closest('.rich-editor');
  wrap?.remove();
  if (editor && !editor.querySelector('.rich-img') && !editor.textContent.trim()) editor.innerHTML = '';
});
