# 定制版（言灵音乐 / Parallax）源码重建规格

> 本文件由 `decompiled.js`（Hermes 反编译伪 JS，19MB）自动提取生成，
> 用于指导在官方 lx-music-mobile 源码骨架上重建定制版。
> 原始 TSX 已无法恢复（磁盘恢复为空壳），以下是从 bundle 保留的信息。

## 1. 版本基线
- 官方源码：`lx-music-mobile-master`（React Native 0.73.11 / React 18.2.0）
- 包名（applicationId）：`cn.toside.music.mobile`（已与官方源码一致）
- 品牌显示名：言灵音乐 / Parallax（见 bundle 字符串 `/言灵音乐`）

## 2. 从 bundle 保留的定制组件 / 函数（Original name 注释）

### Island（灵动岛 / 悬浮胶囊）
- `collapseIsland`
- `getIslandGlyph`
- `hideIsland`
- `initIslandAction`
- `isIslandOn`
- `isIslandShowing`
- `onIslandAction`
- `restoreIsland`
- `setIslandActions`
- `setIslandContent`
- `setIslandDesktopLyricEnabled`
- `setIslandLyric`
- `setIslandLyricEnabled`
- `setIslandPlaying`
- `showIsland`
- `startIsland`
- `stopIsland`
- `syncIslandActions`
- `syncIslandDesktopLyric`
- `syncIslandLyric`
- `syncIslandLyricVisible`
- `syncIslandMusic`
- `syncIslandPlaying`
- `toggleDesktopLyricFromIsland`
- `toggleIsland`

### GlassPanel（毛玻璃卡片）
- `GlassPanel`

### 播放样式
- `PlayStyleRow`

### 主题
- `themeUpdated`

### 其它非官方的顶层组件（从 recovered tsx + bundle 交叉确认）
- `BottomDock` ✓bundle
- `MiniPlayer` ✓bundle
- `AppCard` ✓bundle
- `ArtCard` ✓bundle
- `BoardCard` ✓bundle
- `StatCard` ✓bundle
- `PlayStyleRow` ✓bundle
- `NativeCommandsSender` ✓bundle
- `PagerView` ✓bundle
- `ComponentWrapper` ✓bundle
- `ListRow` ✓bundle
- `SectionHeader` ✓bundle
- `Segmented` ✓bundle
- `Stack` ✓bundle
- `StepNumber` ✓bundle
- `StepsIndicator` ✓bundle
- `TouchablePreview` ✓bundle

## 3. 定制功能清单（bundle 中文字符串还原）
| 功能 | 说明（bundle 原文） |
| --- | --- |
| 关闭胶囊 | 收起并关闭悬浮胶囊，等于关掉开关 |
| 进度拖动 | 通知栏显示可拖动进度条 |
| 快退 / 快进 | 每次后退 / 前进 15 秒 |
| 下一首播放 | QQ 音乐同款，插到待播队列最前 |
| 播放顺序 | 列表循环 / 随机 / 单曲循环 |
| 播放器样式 | 唱片 / 大封面 / 沉浸渐变 |
| 桌面歌词 | 开 / 关悬浮歌词 |
| 播放页手势 | 封面左右滑切歌、双击收藏、上滑展开歌词 |
| 动态封面 | 播放页封面呼吸 / 模糊动效 |
| 音效与均衡器 | 预设音效 + 自定义曲线 |
| 桌面小组件 | 桌面常驻歌曲与控制 |
| 歌词海报分享 | 长按歌词生成带封面的分享卡片 |
| 播放队列拖动排序 | 长按拖动调整待播顺序 |
| 每日推荐 / 私人漫游 | 按本地听歌历史生成每日 20~30 首 |
| 听歌识曲 / 一起听 | 实验功能，需第三方服务 / 服务端房间 |

## 4. 重建策略
1. 以本目录（官方源码）为骨架，保持 `src/` 原样，可正常 Metro/Gradle 构建。
2. 品牌层：修改 `app.json` 的 name/displayName 为 言灵音乐 / Parallax；
   Android  strings app_name 同步（见 CUSTOMIZATION_PATCH.md）。
3. 定制功能：按第 2、3 节清单逐项在新文件中实现；bundle 伪 JS 可作逻辑参考
   （`D:/lx-glass-music/decompiled.js`，搜索 `Original name: XXX` 定位）。
4. 崩溃修复：见 `patches/` 下的 patch-package 补丁（manageChildren 越界跳过）。

## 5. 无法恢复的部分（务必知悉）
- 233 个原始 TSX 的内容（磁盘恢复为空壳 / smali / 乱码）。
- 精确的样式数值、动画参数、组件间距 —— 只能按 bundle 逻辑近似重建。
- 自定义主题的导出 JSON、图标资源 —— 需从 APK 资源或 decompiled.js 字符串反推。