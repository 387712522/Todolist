/* ============ 数据管理：JSON / Excel 导入导出 ============ */

/* ---------- 版本记录（发布迭代说明，新版本在数组头部追加） ---------- */
const APP_VERSIONS = [
  {
    v: 'V1.0.10', date: '2026-12-26', notes: [
      '新增 Markdown 只读镜像导出：在「数据」菜单指定导出目录，支持保存后自动同步、手动同步与打开目录；SQLite 仍是唯一数据源，不回写 Markdown',
      'AI 年终总结友好结构：一任务一 Markdown 文件（YAML frontmatter + 子任务/备注/进展），自动生成 INDEX.md 与 YYYY-年度汇总.md，按月份汇总完成任务与进展摘要',
      '图片与兼容：图片导出到 images/ 并保留显示尺寸，可关闭图片改用 [图片] 占位；支持排除标签与增量同步，仅清理本应用生成的文件，不影响现有搜索、统计与 JSON/Excel 备份',
    ],
  },
  {
    v: 'V1.0.9', date: '2026-12-11', notes: [
      '界面控件精修：统一按钮、下拉、输入框、复选框及悬停/按下/禁用/键盘聚焦态，中性文字与优先级徽标改为更柔和且达标的高对比配色',
      '主按钮改为同色相更深蓝配白字，对比度达到 WCAG AA；亮蓝继续用于图标、选中与进度，图表颜色统一为语义令牌',
      '修复日历/统计视图中侧栏导航文字提示被内容区遮挡的问题，四个视图均完整显示提示',
      '备注/任务进展支持直接粘贴截图：粘贴 PNG/JPEG/GIF/WebP 截图即可在编辑区显示，拖动右下角可等比缩放或删除，详情查看态按保存尺寸呈现',
      '图片存储与兼容：图片二进制存独立 task_images 表，文本仅保留轻量引用，搜索不受影响；JSON 备份完整还原图片，Excel 导出以 [图片] 占位',
    ],
  },
  {
    v: 'V1.0.8', date: '2026-12-04', notes: [
      '全新应用图标：安装包/卸载器/应用 exe/任务栏/快捷方式统一使用新的 Todo 清单图标（青绿到蓝渐变），应用内标题栏与侧栏 logo 同步换用',
      '按钮与选中态贴合启动图标：主按钮实色改图标亮蓝 #1DAADD（配深青字），「中」徽标同亮蓝底深字，选中/激活态底色改同源蓝调，浅色主色 #0A6DA5；中性暖纸背景保持不变',
      '无障碍修复：侧栏导航按钮补屏幕阅读器名称（键盘聚焦也显示提示），徽标/逾期/今日/节日等小字与徽标对比度全部校准至 4.5:1 以上，主题默认跟随系统外观（手动切换仍记忆），搜索框随窗口加宽伸展',
    ],
  },
  {
    v: 'V1.0.7', date: '2026-12-04', notes: [
      '新增单实例锁：应用已在运行时再次双击 exe / 开始菜单图标，不再打开重复窗口，而是自动唤起已有窗口（最小化还原、置前聚焦）',
    ],
  },
  {
    v: 'V1.0.6', date: '2026-12-04', notes: [
      '修复浅色主题优先级底色消失：主题令牌化时误伤令牌定义产生循环引用（急/高着色底、焦点环共 6 个令牌），恢复浅色原始值',
      '界面减线优化：标题栏/搜索行/侧栏的冗余分隔线移除，顶部融为一体，区域分隔改为背景材质差异（macOS 统一工具栏风格）',
    ],
  },
  {
    v: 'V1.0.5', date: '2026-12-04', notes: [
      '新增主题选择：标题栏一键切换浅色/深色主题，选择自动记住（重启恢复）；深色主题柔和护眼，全部文字对比度达 WCAG AA 标准',
      '浅色主题焕新：中性色改暖石灰系（页面暖纸底 + 纯白卡片分层），主色改天蓝 #419AD9 同色相达标版；细滚动条、分段开关、日历今日/节日色全部随主题联动',
      '任务详情抽屉底部按钮「删除」改为「取消」（仅收回抽屉，删除保留在编辑弹窗与列表行操作中）',
    ],
  },
  {
    v: 'V1.0.4', date: '2026-12-03', notes: [
      '统计界面柱状图支持点击下钻：点击每日新增/完成任务柱条，弹出当天任务清单（加宽弹层），可直接勾选完成并同步刷新图表计数',
      '界面无障碍优化：次要文字与红/橙警示文字对比度提升至 WCAG AA 标准，键盘焦点环、控件命中区加大、最小字号提升，并支持系统"减弱动态效果"设置',
    ],
  },
  {
    v: 'V1.0.3', date: '2026-12-01', notes: [
      '新增「挂起」任务状态：挂起任务不出现在待完成清单，仅在侧栏「挂起」分类（及全部视图）中显示',
      '修复重装/覆盖安装后数据变空的问题：卸载与覆盖安装阶段自动备份并还原 data 目录，配合数据选项页完整保留原有数据',
      'Excel 导入支持创建时间、完成时间、更新时间列，历史数据时间原值还原，统计按原始时间计入',
    ],
  },
  {
    v: 'V1.0.2', date: '2026-12-01', notes: [
      '日历日期格显示农历：二十四节气（天文算法实时计算）、节日（春节/元宵/端午/中秋/除夕等）与农历日名',
      '日历「今天」按钮文字溢出修复',
      '已完成任务详情不再显示剩余/逾期时间，改显完成时间（点击完成的时刻）',
      '安装向导「数据选项」页持续提供：安装时可选择保留或清空原有任务数据',
    ],
  },
  {
    v: 'V1.0.1', date: '2026-11-30', notes: [
      '安装向导新增"数据选项"页：安装时可选择保留或清空原有任务数据（选择清空时安装后首次启动重建空库，选择保留时原有数据完整沿用）',
      '顶部搜索框匹配范围扩展至任务标题、子任务、备注与进展记录',
      '日期时间选择器打开时自动定位到当前截止时间',
      '新增/编辑任务弹窗默认加大（640px）并支持拖拽调整大小',
      '新增任务弹窗、编辑任务弹窗与任务详情抽屉中备注调整到进展上方',
      '子任务数量上限 50 条（界面提示、数据库与导入导入三重防护）',
    ],
  },
  {
    v: 'V1.0.0', date: '2026-11-27', notes: [
      '首个正式发布版本',
      '任务管理：列表 / 四象限 / 日历 / 统计四视图',
      '标签与分类管理、回收站',
      '子任务：弹窗/抽屉编辑、列表折叠展开、主任务完成自动同步',
      'JSON / Excel 备份与导入导出（含子任务）',
      '自定义标题栏与窗口记忆',
    ],
  },
];
function showVersionInfo() {
  $('#verList').innerHTML = APP_VERSIONS.map(ver => `
    <div class="ver-item">
      <div class="ver-head"><span class="ver-badge">${ver.v}</span><span class="ver-date">${ver.date}</span></div>
      <ul>${ver.notes.map(n => `<li>${n}</li>`).join('')}</ul>
    </div>`).join('');
  $('#verMask').classList.add('show');
}
function closeVersionInfo() { $('#verMask').classList.remove('show'); }
/* 启动时用主进程实际版本号刷新标题栏徽标 */
(async () => {
  try {
    const v = await window.todoAPI.app.version();
    $('#tbVersion').textContent = `V${v}`;
  } catch { /* 保持静态默认值 */ }
})();

const settings = {
  async exportExcel() {
    try {
      const r = await window.todoAPI.data.exportExcel();
      if (!r.canceled) toast(`Excel 已导出：${r.filePath}`);
    } catch (err) { toast('导出失败：' + err.message); }
  },
  async importExcel() {
    const mode = await uiConfirmSelect();
    if (!mode) return;
    try {
      const r = await window.todoAPI.data.importExcel(mode);
      if (!r.canceled) {
        await afterWrite();
        toast(`导入完成：成功 ${r.success} 条，跳过 ${r.skipped} 行`);
      }
    } catch (err) { toast('导入失败：' + err.message); }
  },
  async exportJSON() {
    try {
      const r = await window.todoAPI.data.exportJSON();
      if (!r.canceled) toast(`备份已导出：${r.filePath}`);
    } catch (err) { toast('导出失败：' + err.message); }
  },
  async importJSON() {
    if (!await uiConfirm('导入 JSON 备份', '导入将覆盖现有全部数据（标签/分类/任务），确定继续吗？')) return;
    try {
      const r = await window.todoAPI.data.importJSON();
      if (!r.canceled) {
        await afterWrite();
        toast(`恢复完成：共 ${r.success} 条任务`);
      }
    } catch (err) { toast('导入失败：' + err.message); }
  },
  async markdownSettings() {
    try {
      const cfg = await window.todoAPI.markdown.getConfig();
      $('#mdEnabled').checked = !!cfg.enabled;
      $('#mdDir').value = cfg.dir || '';
      $('#mdImages').checked = cfg.includeImages !== false;
      $('#mdExcludeTags').value = (cfg.excludeTags || []).join(', ');
      $('#mdStatus').textContent = cfg.lastSyncAt ? `上次同步：${cfg.lastSyncAt}` : '尚未同步';
      $('#mdMask').classList.add('show');
    } catch (err) { toast('读取设置失败：' + err.message); }
  },
  async markdownPickDir() {
    try {
      const r = await window.todoAPI.markdown.pickDir();
      if (!r.canceled && r.dir) {
        $('#mdDir').value = r.dir;
        $('#mdStatus').textContent = '目录已选择，保存或点击「立即同步」后生效';
      }
    } catch (err) { toast('选择目录失败：' + err.message); }
  },
  async markdownSave() {
    try {
      const r = await window.todoAPI.markdown.setConfig({
        enabled: $('#mdEnabled').checked,
        dir: $('#mdDir').value.trim(),
        includeImages: $('#mdImages').checked,
        excludeTags: $('#mdExcludeTags').value,
      });
      if (r.dir) {
        const syncRes = await window.todoAPI.markdown.sync();
        if (!syncRes.disabled) $('#mdStatus').textContent = `上次同步：${syncRes.syncedAt}（${syncRes.taskCount} 条任务）`;
      }
      closeMarkdownSettings();
      toast(r.enabled ? 'Markdown 自动同步已开启' : 'Markdown 设置已保存');
    } catch (err) { toast('保存设置失败：' + err.message); }
  },
  async markdownSync() {
    try {
      const cfg = await window.todoAPI.markdown.getConfig();
      if (!cfg.dir) { toast('请先选择 Markdown 导出目录'); return settings.markdownSettings(); }
      const r = await window.todoAPI.markdown.sync();
      if (!r.disabled) {
        $('#mdStatus').textContent = `上次同步：${r.syncedAt}（${r.taskCount} 条任务）`;
        toast(`Markdown 已同步：${r.taskCount} 条任务`);
      }
    } catch (err) { toast('同步失败：' + err.message); }
  },
  async markdownOpenDir() {
    try { await window.todoAPI.markdown.openDir(); }
    catch (err) { toast(err.message); }
  },
};
function closeMarkdownSettings() { $('#mdMask').classList.remove('show'); }
let _mdSyncTimer = null;
function scheduleAutoMarkdownSync() {
  clearTimeout(_mdSyncTimer);
  _mdSyncTimer = setTimeout(async () => {
    try {
      const cfg = await window.todoAPI.markdown.getConfig();
      if (!cfg.enabled || !cfg.dir) return;
      await window.todoAPI.markdown.sync();
    } catch (err) { console.warn('[Markdown] 自动同步失败', err); }
  }, 800);
}

/* Excel 导入模式选择（基于迷你对话框的轻量选择） */
async function uiConfirmSelect() {
  const mode = await _miniSelect();
  return mode;
}
function _miniSelect() {
  return new Promise(resolve => {
    $('#miniTitle').textContent = '导入 Excel';
    $('#miniMsg').textContent = '请选择导入方式：';
    $('#miniMsg').style.display = '';
    $('#miniInputRow').style.display = 'none';
    $('#miniOk').textContent = '追加导入';
    const cancel = $('#miniCancel');
    cancel.textContent = '覆盖导入';
    $('#miniMask').classList.add('show');
    const done = val => {
      $('#miniMask').classList.remove('show');
      $('#miniOk').onclick = null; cancel.onclick = null;
      cancel.textContent = '取消';
      resolve(val);
    };
    $('#miniOk').onclick = () => done('追加导入');
    cancel.onclick = () => done('覆盖导入');
  });
}
