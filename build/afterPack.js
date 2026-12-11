/* electron-builder afterPack 钩子：把应用图标与版本号写入 exe 资源。
   signAndEditExecutable 关闭时 electron-builder 不会执行 rcedit，
   因此这里在打包完成后、生成 NSIS 安装包之前直接调用 rcedit，
   保证安装后的应用 exe 显示正确图标，Windows 文件属性中的版本也与 package.json 一致。 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const exe = path.join(context.appOutDir, 'TodoList.exe');
  const ico = path.join(__dirname, 'icon.ico');
  const rcedit = path.join(__dirname, 'rcedit.exe');

  if (!fs.existsSync(exe) || !fs.existsSync(ico) || !fs.existsSync(rcedit)) {
    throw new Error('afterPack: 缺少 exe / icon.ico / rcedit.exe，无法写入图标与版本');
  }

  const version = context.packager.appInfo.version;
  execFileSync(rcedit, [
    exe,
    '--set-icon', ico,
    '--set-file-version', version,
    '--set-product-version', version,
    '--set-version-string', 'FileVersion', version,
    '--set-version-string', 'ProductVersion', version,
  ], { stdio: 'inherit' });
  console.log('afterPack: 已写入应用图标与版本 ' + version + ' -> ' + exe);
};
