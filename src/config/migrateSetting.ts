import { compareVer } from '@/utils'

/**
 * 迁移 v1 之前的旧版配置（只会在从「旧存储结构」升级上来时跑一次）
 *
 * 对应官方 1.9.3 的拆分：这一步只做字段改名 / 结构搬家，不碰版本号。
 */
export const migrateOldSetting = (setting: any): Partial<LX.AppSetting> => {
  setting = { ...setting }

  if (compareVer(setting.version as string, '2.0') < 0) {
    setting['player.startupAutoPlay'] = setting.startupAutoPlay
    setting['player.togglePlayMethod'] = setting.player?.togglePlayMethod
    setting['player.isSavePlayTime'] = setting.player?.isSavePlayTime
    setting['player.cacheSize'] = setting.player?.cacheSize
    setting['player.timeoutExit'] = setting.player?.timeoutExit
    setting['player.timeoutExitPlayed'] = setting.player?.timeoutExitPlayed
    setting['player.isHandleAudioFocus'] = setting.player?.isHandleAudioFocus
    setting['player.isShowLyricTranslation'] = setting.player?.isShowLyricTranslation
    setting['player.isShowLyricRoma'] = setting.player?.isShowLyricRoma
    setting['player.isShowNotificationImage'] = setting.player?.isShowNotificationImage
    setting['player.isS2t'] = setting.player?.isS2t
    setting['playDetail.portrait.style.lrcFontSize'] = setting.player?.portrait?.style?.lrcFontSize
    setting['playDetail.landscape.style.lrcFontSize'] = setting.player?.landscape?.style?.lrcFontSize
    setting['desktopLyric.enable'] = setting.desktopLyric?.enable
    setting['desktopLyric.isLock'] = setting.desktopLyric?.isLock
    setting['desktopLyric.width'] = setting.desktopLyric?.width
    setting['desktopLyric.maxLineNum'] = setting.desktopLyric?.maxLineNum
    setting['desktopLyric.isSingleLine'] = setting.desktopLyric?.isSingleLine
    setting['desktopLyric.showToggleAnima'] = setting.desktopLyric?.showToggleAnima
    setting['desktopLyric.position.x'] = setting.desktopLyric?.position?.x
    setting['desktopLyric.position.y'] = setting.desktopLyric?.position?.y
    setting['desktopLyric.textPosition.x'] = setting.desktopLyric?.textPosition?.x
    setting['desktopLyric.textPosition.y'] = setting.desktopLyric?.textPosition?.y
    setting['desktopLyric.style.fontSize'] = setting.desktopLyric?.style?.fontSize
    setting['desktopLyric.style.opacity'] = setting.desktopLyric?.style?.opacity
    setting['list.isClickPlayList'] = setting.list?.isClickPlayList
    setting['list.isShowSource'] = setting.list?.isShowSource
    setting['list.isSaveScrollLocation'] = setting.list?.isSaveScrollLocation
    setting['list.addMusicLocationType'] = setting.list?.addMusicLocationType
    setting['common.themeId'] = setting.themeId
    setting['common.isAutoTheme'] = setting.isAutoTheme
    setting['common.langId'] = setting.langId
    setting['common.apiSource'] = setting.apiSource
    setting['common.sourceNameType'] = setting.sourceNameType
    setting['common.shareType'] = setting.shareType
    setting['common.isAgreePact'] = setting.isAgreePact
    setting['sync.enable'] = setting.sync?.enable
    setting['theme.id'] = setting.themeId
  }

  return setting
}

/**
 * 按版本号逐级迁移已存储的配置（每次启动都会跑，靠「精确版本号」闸门保证每级只跑一次）
 *
 * 与官方 1.9.4 的做法对齐：用 `setting.version == 'x.y'` 精确判断，而不是 compareVer 阈值。
 * updateSetting 每次都会把版本号写回 defaultSetting.version（本项目为 2.4），
 * 所以每一级闸门只会命中一次，之后用户手动改开关不会再被重置。
 *
 * 本项目版本链：
 *   2.3 → 2.4：音频卸载在部分设备上有问题（无声 / 卡住 / 切歌异常），
 *              官方从 1.9.3 起默认禁用。升级时对「2.3 老配置」关一次，之后尊重用户自己打开。
 *   2.4 → 2.5：播放条与歌词相关设置统一「内置默认、不再暴露开关」，对老配置强制归位一次：
 *              播放条底部间距固定 0、键盘弹出隐藏播放栏、歌词转繁体、预加载统一 5 首；
 *              迷你播放条只剩大卡片/波形，旧的 capsule 等样式统一回「大卡片」（保留用户已选的 card/wave）。
 *   2.5 → 2.6：歌词转繁体反悔——全局语言默认简体，歌词也不应被转成繁体，把 isS2t 强制归回 false。
 *
 * 注：多音源 apiSourceList 的迁移是「幂等」的（isArray 检查），不受版本闸门影响，每次跑最安全。
 */
export const migrateSetting = (setting: any): Partial<LX.AppSetting> => {
  setting = { ...setting }

  if (setting.version == '2.3') {
    if (setting['player.isEnableAudioOffload']) setting['player.isEnableAudioOffload'] = false
  }

  if (setting.version == '2.4') {
    // 播放条与底部间距：固定 0px（不再提供滑杆）
    setting['common.playBarBottomGap'] = 0
    // 弹出键盘默认隐藏播放栏
    setting['common.autoHidePlayBar'] = true
    // 允许通过底栏进度条调整进度（内置默认开启）
    setting['common.allowProgressBarSeek'] = true
    // 迷你播放条：只保留大卡片(card)与波形(wave)，旧的样式统一回大卡片
    const validPlayBarStyles = ['card', 'wave']
    if (!validPlayBarStyles.includes(setting['common.playBarStyle'])) {
      setting['common.playBarStyle'] = 'card'
    }
    // 歌词预加载 / 歌曲地址解析预加载：统一固定 5 首
    setting['player.lyricPreloadCount'] = 5
    setting['player.musicPreloadCount'] = 5
  }

  if (setting.version == '2.5') {
    // 歌词转繁体反悔：全局语言默认简体，歌词也不再转繁体
    setting['player.isS2t'] = false
  }

  if (setting.version == '2.6') {
    // 双界面：默认保持界面一（Synpair 玻璃 Dock），老用户不自动切到 Apple Music
    setting['ui.style'] = 'synpair'
  }

  if (setting.version == '2.7') {
    // 新默认外观：红主题 / 真毛玻璃 / 歌词居中 / 开屏 slogan 距底 25%
    // 只替换仍是旧默认值的项，避免覆盖用户自己调过的设置
    if (setting['common.splashSloganBottom'] === 8) setting['common.splashSloganBottom'] = 25
    if (setting['playDetail.style.align'] === 'left') setting['playDetail.style.align'] = 'center'
    if (setting['common.glassBlur'] === 'frosted') setting['common.glassBlur'] = 'blur'
    if (setting['theme.id'] === 'green') setting['theme.id'] = 'red'
    if (setting['theme.lightId'] === 'green') setting['theme.lightId'] = 'red'
  }

  // 多音源：老版本只有单音源，迁移为「启用列表 = [当前音源]」
  if (!isArray(setting['common.apiSourceList'])) {
    const current = setting['common.apiSource']
    setting['common.apiSourceList'] = typeof current === 'string' && current ? [current] : []
  }

  return setting
}

const isArray = (value: any): value is string[] => Array.isArray(value)
