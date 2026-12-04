/* electron-builder afterPack 钩子：把应用图标写入 exe 资源。
   signAndEditExecutable 关闭时 electron-builder 不会执行 rcedit，
   因此这里在打包完成后、生成 NSIS 安装包之前直接调用 rcedit 写入图标，
   保证安装后的应用 exe / 桌面与开始菜单快捷方式 / 任务栏都显示新图标。 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const exe = path.join(context.appOutDir, 'TodoList.exe');
  const ico = path.join(__dirname, 'icon.ico');
  const rcedit = path.join(__dirname, 'rcedit.exe');

  if (!fs.existsSync(exe) || !fs.existsSync(ico) || !fs.existsSync(rcedit)) {
    throw new Error('afterPack: 缺少 exe / icon.ico / rcedit.exe，无法写入图标');
  }

  execFileSync(rcedit, [exe, '--set-icon', ico], { stdio: 'inherit' });
  console.log('afterPack: 已写入应用图标 -> ' + exe);
};
