# Parallax 重建工程说明

## 本目录是什么
从官方 `lx-music-mobile-master`（RN 0.73.11）复制出的**可构建骨架**，用于重建定制版「言灵音乐 / Parallax」。
官方原版保持在 `D:/lx-glass-music/source/lx-music-mobile-master` 未改动。

## 重要：能恢复什么、不能恢复什么
- ✅ **完整可编译的官方源码**（src/ 287 个 tsx、android/、ios/ 全在）
- ✅ **崩溃修复**（已落到源码层 + patch-package 补丁，见下）
- ✅ **品牌标识**（app.json / strings.xml → "Parallax"）
- ✅ **定制功能规格清单** `CUSTOM_RECON_SPEC.md`（从 19MB `decompiled.js` 提取的组件名、函数名、中文功能说明）
- ❌ **原始定制 TSX 源码**：磁盘恢复为空壳（233 个 tsx 中 113 全零、53 smali、30 通用组件），无法还原
- ❌ 精确样式数值 / 动画参数 / 自定义主题 JSON / 图标资源

因此当前工程 = **官方原版 + 崩溃修复 + Parallax 品牌**，功能上仍是官方版；定制 UI（Island、GlassPanel、BottomDock 等）
需按 `CUSTOM_RECON_SPEC.md` 用 `decompiled.js` 作参考逐个补回。

## 崩溃修复（核心交付）
原始崩溃：`Trying to remove a view index above child count 6`，发生在 RN 的
`NativeViewHierarchyManager.manageChildren()` 遍历 `indicesToRemove` 时，JS 视图树与原生不同步导致索引越界。

- 已验证的 dex 补丁：在 `com/facebook/react/uimanager/u.1.smali` 的移除循环里，
  调用 `getChildAt` 前加 `getChildCount` 判断，`index >= count` 则跳过（`:cond_skip`）。
  交付物：桌面 `parallax-v2.0.31-修复版.apk`（新签名，需卸载原版安装）。
- 本工程的源码级等价修复：
  `patches/react-native+0.73.11.patch`，在 `NativeViewHierarchyManager.java` 的
  `manageChildren` 移除循环开头加 `if (indexToRemove >= getChildCount) continue;`。
  `package.json` 已加 `postinstall: patch-package` 与 `devDependency: patch-package`，
  每次 `npm install` 自动应用，重装依赖也不会丢。

## 构建步骤（Windows）
环境：Node 18/22、JDK 17（`D:\android-build\jdk-17.0.21+9`）、Android SDK（`D:\android-sdk`）。

```bat
set JAVA_HOME=D:\android-build\jdk-17.0.21+9
set ANDROID_HOME=D:\android-sdk
cd /d D:\lx-glass-music\source\parallax-rebuild
npm install --noproxy=* --registry=https://registry.npmjs.org
cd android
gradlew.bat assembleRelease
```

注意：
- 本环境注入了坏代理 `127.0.0.1:54618`，所有网络命令必须加 `--noproxy '*'`。
- 生成的 APK 用官方 lx-music 默认签名（或按 `android/keystore.properties` 配置），
  与已交付补丁 APK 的 `parallax-patch.jks` 不同；两者不能互相覆盖安装。

## 下一步（补回定制 UI）
1. 打开 `decompiled.js`（`D:/lx-glass-music/decompiled.js`）。
2. 搜索 `Original name: <组件名>` 定位定制逻辑（例如 `BottomDock`、`GlassPanel`、`showIsland`）。
3. 按 `CUSTOM_RECON_SPEC.md` 第 2/3 节清单，在官方源码对应位置新建/修改组件。
4. 这是人工翻译工作：伪 JS 是寄存器 + switch 状态机形式，需手工还原成可读 TSX。
