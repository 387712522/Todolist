/* 数据层冒烟测试：electron test/smoke.js */
const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const db = require('../main/db');
const excel = require('../main/excel');

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`  PASS ${name}`);
  else { failures++; console.error(`  FAIL ${name}`); }
}

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), `todo-smoke-${Date.now()}.db`);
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

    console.log(failures === 0 ? '\n=== SMOKE OK ===' : `\n=== ${failures} FAILURES ===`);
  } catch (err) {
    console.error('SMOKE ERROR:', err);
    failures++;
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
    app.exit(failures ? 1 : 0);
  }
});
