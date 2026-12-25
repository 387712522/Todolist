/* 数据层冒烟测试：electron test/smoke.js */
const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const db = require('../main/db');
const excel = require('../main/excel');
const markdown = require('../main/markdown');

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`  PASS ${name}`);
  else { failures++; console.error(`  FAIL ${name}`); }
}

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), `todo-smoke-${Date.now()}.db`);
  let mdDir = null, mdCfg = null;
  try {
    db.init(tmp);

    // 基础种子
    check('默认无内置分类', db.listCategories().length === 0);
    const t0 = db.createTask({ title: '无分类任务', status: '未开始', priority: '中', tags: [] });
    check('无分类任务 category 为空', db.getTask(t0.id).category === '');
    check('内置标签 3 个', db.listTags().length === 3);

    // 创建任务（自动建标签/分类）
    const t1 = db.createTask({
      title: '写周报', priority: '急', dueDate: '2026-11-30',
      category: '工作', tags: ['工作', '紧急'], status: '进行中',
      progressNote: '11-26 开始', notes: 'n1',
    });
    check('创建任务返回 id', !!t1.id);
    check('自动创建标签', db.listTags().some(t => t.name === '紧急'));
    check('自动创建分类', db.listCategories().some(c => c.name === '工作'));
    check('任务含标签', t1.tags.join(',') === '工作,紧急');
    check('任务分类', t1.category === '工作');

    // completed_at 状态转换
    const t2 = db.updateTask(t1.id, { ...t1, status: '已完成' });
    check('状态→已完成 写入 completed_at', !!t2.completedAt);
    const t3 = db.updateTask(t1.id, { ...t1, status: '未开始' });
    check('离开已完成 清空 completed_at', t3.completedAt === null);
    check('更新进展记录', db.updateTask(t1.id, { ...t1, progressNote: '11-26 完成' }).progressNote === '11-26 完成');

    // 新建即为已完成
    const t4 = db.createTask({ title: '立即完成', status: '已完成', category: '', tags: [], priority: '低' });
    check('新建即已完成 写入 completed_at', !!t4.completedAt);

    // 列表过滤
    check('按状态过滤', db.listTasks({ status: '已完成' }).length === 1);
    check('按重要程度过滤', db.listTasks({ priority: '急' }).length === 1);
    check('关键字过滤', db.listTasks({ keyword: '周报' }).length === 1);
    check('全部 3 条', db.listTasks().length === 3);

    // 统计
    const o = db.statsOverview();
    check('overview.total=3', o.total === 3);
    check('overview.doing=1', o.doing === 1);
    check('overview.done=1', o.done === 1);
    check('overview.completedToday>=1', o.completedToday >= 1);
    const daily = db.statsDaily(14);
    check('daily 补齐 14 天', daily.created.length === 14 && daily.completed.length === 14);
    check('daily 今日新增>=2', daily.created.at(-1).count >= 2);

    // 回收站
    db.trashTask(t4.id);
    check('回收站 1 条', db.listTasks({ trash: true }).length === 1);
    check('列表不含已删除', db.listTasks().length === 2);
    db.restoreTask(t4.id);
    check('恢复', db.listTasks().length === 3);
    db.trashTask(t4.id);
    db.emptyTrash();
    check('清空回收站', db.listTasks({ trash: true }).length === 0);

    // 标签/分类删除
    const t5 = db.createTask({ title: '标签级联', category: '项目A', tags: ['紧急'], status: '未开始', priority: '中' });
    const tag = db.listTags().find(t => t.name === '紧急');
    db.deleteTag(tag.id);
    check('删除标签后任务保留且解除关联', db.getTask(t5.id).tags.length === 0);
    const cat = db.listCategories().find(c => c.name === '项目A');
    db.deleteCategory(cat.id);
    check('删除分类后任务分类为空', db.getTask(t5.id).category === '');

    // Excel 导出→导入往返
    const xlsx = path.join(os.tmpdir(), `todo-smoke-${Date.now()}.xlsx`);
    const snapshot = db.getTask(t1.id); // 导出时的写周报（注意：此前的标签删除测试已移除"紧急"标签）
    await excel.exportExcel(db, xlsx);
    const before = db.listTasks().length;
    db.purgeAllTasks();
    const r = await excel.importExcel(db, xlsx, '追加导入');
    check('Excel 导入全部成功', r.success === before && r.skipped === 0);
    const back = db.listTasks();
    const orig = back.find(t => t.title === '写周报');
    check('Excel 往返：标题还原', back.some(t => t.title === '写周报'));
    check('Excel 往返：标签还原', orig.tags.join(',') === snapshot.tags.join(','));
    check('Excel 往返：日期还原（归一化为日期+时间）', orig.dueDate === '2026-11-30 23:59:59');
    const t6 = db.createTask({ title: '日期时间格式', dueDate: '2026-11-26 09:30', category: '', tags: [], status: '未开始', priority: '低' });
    check('仅分钟输入补齐秒', db.getTask(t6.id).dueDate === '2026-11-26 09:30:00');
    check('Excel 往返：进展还原', orig.progressNote === '11-26 完成');

    // JSON 导出→导入
    const json = db.exportJSON();
    const jsonCount = json.tasks.length;
    db.purgeAllTasks();
    const rj = db.importJSON(json);
    check('JSON 导入', rj.success === jsonCount);
    check('JSON 往返：任务数一致', db.listTasks().length === jsonCount);

    // 任务图片：创建、JSON/Excel 兼容、移除清理与非法校验
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFgAI/6+yB7AAAAABJRU5ErkJggg==';
    const imgId = 'img_test_0001';
    const token = `[[img:${imgId}|120x80]]`;
    const tImg = db.createTask({
      title: '图片任务', notes: '备注' + token, progressNote: '进展' + token,
      images: [{ id: imgId, mime: 'image/png', width: 1, height: 1, dataUrl: png }],
    });
    check('图片写入 task_images', db.getTaskImages(tImg.id)[imgId]?.dataUrl === png);
    const backup = db.exportJSON();
    check('JSON 备份包含图片数据', backup.images.some(i => i.taskId === tImg.id && i.id === imgId));
    db.purgeAllTasks();
    db.importJSON(backup);
    const imgBackTask = db.listTasks().find(t => t.title === '图片任务');
    check('JSON 恢复图片可读取', !!imgBackTask && db.getTaskImages(imgBackTask.id)[imgId]?.dataUrl === png);
    const xlsx2 = path.join(os.tmpdir(), `todo-img-${Date.now()}.xlsx`);
    await excel.exportExcel(db, xlsx2);
    db.purgeAllTasks();
    await excel.importExcel(db, xlsx2, '追加导入');
    const excelImgTask = db.listTasks().find(t => t.title === '图片任务');
    check('Excel 导出用 [图片] 占位', excelImgTask?.notes.includes('[图片]') && excelImgTask?.progressNote.includes('[图片]'));
    const curImgTask = excelImgTask;
    if (curImgTask) {
      db.updateTask(curImgTask.id, { ...curImgTask, notes: '已移除图片', progressNote: '', images: [] });
      check('移除图片标记后清理图片', !db.getTaskImages(curImgTask.id)[imgId]);
    } else {
      check('移除图片标记后清理图片', false);
    }
    let rejected = false;
    try {
      db.createTask({
        title: '非法图片', notes: token,
        images: [{ id: imgId, mime: 'image/png', width: 1, height: 1, dataUrl: 'data:image/png;base64,AAAA' }],
      });
    } catch (err) { rejected = /图片内容无效/.test(err.message); }
    check('非法图片内容被拒绝', rejected);

    // Markdown 只读镜像：任务文件、图片、索引、年度汇总、排除标签与清理
    mdDir = path.join(os.tmpdir(), `todo-md-${Date.now()}`);
    mdCfg = path.join(os.tmpdir(), `todo-md-cfg-${Date.now()}.json`);
    markdown.init(mdCfg);
    markdown.setConfig({ enabled: true, dir: mdDir, includeImages: true, excludeTags: ['私密'] });
    const mdImgId = 'img_md_test_0001';
    const mdTask = db.createTask({
      title: 'Markdown 图片任务', notes: '说明\n[[img:img_md_test_0001|120x80]]',
      progressNote: '2026/12/11 完成', tags: ['工作'],
      images: [{ id: mdImgId, mime: 'image/png', width: 1, height: 1, dataUrl: png }],
    });
    db.createTask({ title: '私密任务', notes: '不应导出', tags: ['私密'] });
    const mdRes = markdown.sync(db);
    const taskFile = path.join(mdDir, markdown.fileForTask(mdTask));
    const taskMd = fs.existsSync(taskFile) ? fs.readFileSync(taskFile, 'utf8') : '';
    check('Markdown 同步返回任务数', mdRes.taskCount >= 2);
    check('Markdown 任务文件含 YAML 与图片链接', taskMd.includes('title: "Markdown 图片任务"') && taskMd.includes('![截图|120x80](images/img_md_test_0001.png)'));
    check('Markdown 图片已导出', fs.existsSync(path.join(mdDir, 'images', mdImgId + '.png')));
    check('Markdown 索引与年度汇总生成', fs.existsSync(path.join(mdDir, 'INDEX.md')) && fs.readdirSync(mdDir).some(n => /^\d{4}-年度汇总\.md$/.test(n)));
    check('Markdown 排除标签生效', !fs.readdirSync(path.join(mdDir, 'tasks')).some(n => n.includes('私密任务')));
    fs.writeFileSync(path.join(mdDir, '用户笔记.txt'), 'keep');
    markdown.setConfig({ includeImages: false });
    markdown.sync(db);
    check('关闭图片导出后清理图片并改占位', !fs.existsSync(path.join(mdDir, 'images', mdImgId + '.png')) && fs.readFileSync(taskFile, 'utf8').includes('[图片]'));
    db.purgeTask(mdTask.id);
    markdown.sync(db);
    check('删除任务后清理其 Markdown 文件', !fs.existsSync(taskFile));
    check('Markdown 不误删用户文件', fs.existsSync(path.join(mdDir, '用户笔记.txt')));

    console.log(failures === 0 ? '\n=== SMOKE OK ===' : `\n=== ${failures} FAILURES ===`);
  } catch (err) {
    console.error('SMOKE ERROR:', err);
    failures++;
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
    try { if (mdDir) fs.rmSync(mdDir, { recursive: true, force: true }); } catch {}
    try { if (mdCfg) fs.unlinkSync(mdCfg); } catch {}
    app.exit(failures ? 1 : 0);
  }
});
