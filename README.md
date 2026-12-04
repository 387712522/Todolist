# Todo 清单

本地极简待办清单桌面应用（Electron + SQLite）。开发态数据存储于 `%APPDATA%/todo-list-app/todo.db`；**打包安装版数据存储跟随安装位置**（`<安装目录>\data\todo.db`）。

## 启动

```bash
npm start
```

## 打包安装包

```bash
npm run dist
```

- 产物：`dist/TodoList-Setup-{version}.exe`（NSIS 安装程序，含桌面/开始菜单快捷方式，可选安装目录）；应用图标源文件 `icon/Todo清单软件启动图标设计.jpeg`，打包用 `build/icon.ico`
- 数据位置：安装后在**安装目录下的 `data` 文件夹**（如 `D:\TodoList\data\todo.db`），拷贝/迁移整个目录即可带走全部数据
- 注意：若安装到系统只读目录（如 `C:\Program Files`），应用会自动回退到 `%APPDATA%\todo-list-app` 存数据；建议安装到用户自选的普通目录以实现"数据跟随安装位置"
- 依赖其他电脑已预编译的 better-sqlite3 二进制，安装包开箱即用，无需额外环境

## 功能

- **列表视图**：左侧竖列菜单（任务状态 / 标签 / 分类 / 回收站，标签分类可折叠、支持按项筛选）、快速创建栏、排序（创建时间/截止日期/重要程度 × 升降序）、重要程度单选筛选、关键字搜索、任务详情抽屉（剩余时间精确到分钟，内联编辑/保存合一按钮）、行内勾选完成、图标按钮编辑/删除
- **四象限视图**：急/高/中/低 2×2 宫格，拖拽任务改重要程度
- **日历视图**：月历落格（按截止日期），今天淡黄 / 周末淡蓝，点空白格快速新增
- **统计视图**：6 张统计卡片 + 每日新增/完成 SVG 柱状图（7/14/30 天）
- **数据管理**：Excel 导出/导入（追加/覆盖模式，事务回滚）、JSON 备份/恢复
- **回收站**：删除任务可恢复、彻底删除、一键清空

## 开发

```bash
# 数据层冒烟测试（34 项）
npx electron test/smoke.js
```

## 注意事项

- 本机 npm 缓存目录若不可写，安装依赖时指定临时缓存：
  ```powershell
  $env:npm_config_cache='.\.npm-cache'; npm install
  ```
- better-sqlite3 使用官方 Electron 预编译二进制（postinstall 自动下载），无需 ClangCL/本地编译。如下载失败，安装 "C++ Clang Compiler for Windows" 组件后可用 electron-rebuild。
