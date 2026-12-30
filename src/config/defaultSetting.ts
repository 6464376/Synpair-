const defaultSetting: LX.AppSetting = {
  version: '2.8',
  'common.isAutoTheme': false,
  'common.langId': null,
  'common.apiSource': '',
  'common.apiSourceList': [],
  'common.sourceNameType': 'real',
  'common.qsCookie': '',
  'common.shareType': 'system',
  'common.isAgreePact': false,
  'common.autoHidePlayBar': true,
  'common.playBarStyle': 'card',
  'common.playBarBottomGap': 0,
  'common.glassBlur': 'blur',
  'common.glassBlurStrength': 65,
  'common.drawerLayoutPosition': 'left',
  'common.homePageScroll': true,
  'common.allowProgressBarSeek': true,
  'common.showBackBtn': false,
  'common.showExitBtn': true,
  'common.useSystemFileSelector': true,
  'common.alwaysKeepStatusbarHeight': false,
  'common.splashSlogans': [],
  'common.showSplashSlogan': true,
  'common.splashSloganBottom': 25,
  'common.splashSloganSpeed': 100,
  'common.splashSloganBgImage': '',
  // 通知栏媒体卡的按钮（顺序即显示顺序）
  'common.notificationButtons': ['prev', 'play', 'love', 'next'],
  // 桌面小组件左 / 右按钮功能
  'common.widgetLeftAction': 'prev',
  'common.widgetRightAction': 'next',
  // 桌面小组件是否显示专辑封面
  'common.widgetShowCover': true,
  // 桌面小组件背景样式
  'common.widgetTheme': 'auto',
  // 软件图标（桌面图标配色）：default / red / blue / pink / purple / gold / graywhite
  'common.appIcon': 'default',

  'player.startupAutoPlay': false,
  'player.startupPushPlayDetailScreen': false,
  'player.togglePlayMethod': 'listLoop',
  'player.playQuality': '128k',
  'player.autoQualityByDevice': true,
  // 播放失败时自动切换音源脚本
  'player.enableAutoToggleSource': false,
  'player.toggleSourceMaxRetry': 3,
  // 播放失败处理策略队列（按顺序执行）
  'player.failureStrategy': ['lowerQuality', 'togglePlatform', 'playNext', 'toggleSource'],
  'player.playStyle': 'vinyl',
  'player.isSavePlayTime': false,
  'player.volume': 1,
  'player.playbackRate': 1,
  'player.cacheSize': '1024',
  'player.timeoutExit': '',
  'player.timeoutExitPlayed': true,
  'player.isAutoCleanPlayedList': false,
  'player.isHandleAudioFocus': true,
  'player.isEnableAudioOffload': false,
  'player.isShowLyricTranslation': false,
  'player.isShowLyricRoma': false,
  'player.isShowNotificationImage': true,
  'player.isS2t': false,
  'player.isShowBluetoothLyric': true,
  'player.isShowBluetoothFullLyric': false,
  // 歌词预加载：切歌前先把后面几首的歌词拉下来存好
  'player.lyricPreloadEnable': true,
  'player.lyricPreloadCount': 5,
  // 歌曲预加载：把后续几首的播放地址提前解析好写进缓存，切歌几乎秒开
  'player.musicPreloadEnable': true,
  'player.musicPreloadCount': 5,
  // 歌词兜底源与逐字染色
  'player.lrclibEnable': true,
  'player.isLyricWordByWord': true,
  // GitHub 移植：平滑逐字歌词（连续颜色插值 + 缓冲纠偏 + 60fps 限帧）
  'player.isSmoothWordLyric': false,

  // 'playDetail.isZoomActiveLrc': false,
  // 'playDetail.isShowLyricProgressSetting': false,
  'player.isZoomActiveLrc': true,
  'playDetail.style.align': 'center',
  'playDetail.vertical.style.lrcFontSize': 210,
  'playDetail.horizontal.style.lrcFontSize': 220,
  'playDetail.isShowLyricProgressSetting': false,
  // 播放页频谱动画
  'playDetail.isShowSpectrum': true,
  // 播放页封面氛围光
  'playDetail.isShowAmbientGlow': true,
  // 播放页波形进度条
  'playDetail.isWaveProgressBar': true,
  // 封面下方三行歌词预览的字号与位置
  'playDetail.vertical.style.lyricPreviewFontSize': 14,
  'playDetail.vertical.style.lyricPreviewAlign': 'center',
  'playDetail.vertical.style.lyricPreviewPosition': 'center',
  'playDetail.vertical.style.lyricPreviewOffset': 0,
  // 播放页歌词高亮颜色（空 = 跟随主题强调色）
  'playDetail.lyricHighlightColor': '',
  // 播放器页背景模式：none(无) | blur(封面模糊) | original(封面原画)
  'playDetail.playerBackgroundMode': 'none',
  // 歌词页背景模式：none(无) | blur(封面模糊) | original(封面原画)
  'playDetail.lyricBackgroundMode': 'none',
  // 全屏歌词「无背景」时的底色：theme(主题色) | white(白色)
  'playDetail.lyricBackgroundColor': 'theme',
  // 全屏歌词自定义背景图（空串 = 未设置，仅全屏歌词页生效）
  'playDetail.lyricBackgroundImage': '',
  // 全屏歌词横屏专用背景图（空串 = 未设置时回退到竖屏背景图）
  'playDetail.lyricBackgroundImageLandscape': '',
  // 全屏歌词自定义背景视频（空串 = 未设置，静音循环，仅全屏歌词页生效）
  'playDetail.lyricBackgroundVideo': '',
  // 全屏歌词横屏专用背景视频（空串 = 未设置时回退到竖屏视频）
  'playDetail.lyricBackgroundVideoLandscape': '',
  // 全屏歌词横屏显示开关（默认关闭）
  'playDetail.lyricLandscape': false,
  // 全屏歌词展示区域：full 全屏 / top 上半屏 / center 中间半屏 / bottom 下半屏
  'playDetail.lyricDisplayArea': 'full',
  // 全屏歌词当前行锚定位置（0~1，当前行固定在屏幕高度的百分比位置，默认 0.42 居中偏上）
  'playDetail.lyricAnchorPosition': 0.42,

  'desktopLyric.enable': false,
  'desktopLyric.isLock': false,
  'desktopLyric.width': 100,
  'desktopLyric.maxLineNum': 5,
  'desktopLyric.isSingleLine': false,
  'desktopLyric.showToggleAnima': true,
  'desktopLyric.position.x': 0,
  'desktopLyric.position.y': 0,
  'desktopLyric.textPosition.x': 'left',
  'desktopLyric.textPosition.y': 'top',
  'desktopLyric.style.fontSize': 180,
  'desktopLyric.style.opacity': 100,
  'desktopLyric.style.lyricUnplayColor': 'rgba(255, 255, 255, 1)',
  'desktopLyric.style.lyricPlayedColor': 'rgba(7, 197, 86, 1)',
  'desktopLyric.style.lyricShadowColor': 'rgba(0, 0, 0, 0.35)',

  'search.isShowHotSearch': false,
  'search.isShowHistorySearch': false,

  'list.isClickPlayList': false,
  'list.isShowSource': true,
  'list.isShowAlbumName': false,
  'list.isShowInterval': true,
  'list.isSaveScrollLocation': true,
  'list.addMusicLocationType': 'top',

  'download.fileName': '歌名 - 歌手',
  'download.path': '',
  // 同时下载的歌曲数（1 ~ 5）
  'download.concurrentCount': 3,

  'sync.enable': false,
  // GitHub 歌单同步：绑定仓库后每天自动检查一次；空数组表示同步全部用户歌单
  'sync.githubAutoCheck': true,
  'sync.githubPlaylistIds': [],
  'sync.githubIncludeData': true,

  // GitHub 移植：听歌统计页的增强报告（连续天数 / 日趋势 / 音源分布）
  'playStat.enhancedReport': false,
  // GitHub 移植功能开关（全部默认关闭，按需开启）
  'ui.metroTilePress': false, // Metro 磁贴按压反馈（替代 activeOpacity 的缩放动画）
  // 界面风格：synpair(界面一·现有玻璃 Dock) | apple(界面二·高仿 Apple Music)
  'ui.style': 'synpair',

  // 'theme.id': 'blue_plus',
  'theme.id': 'red',
  'theme.lightId': 'red',
  'theme.darkId': 'black',
  'theme.hideBgDark': false,
  'theme.dynamicBg': false,
  /** 动态背景效果明显程度 0~100，越大封面越清晰、遮罩越淡 */
  'theme.dynamicBgIntensity': 50,
  /** 自定义主题：主色 / 主色透明度 / 玻璃质感强度 / 背景图与图片透明度 */
  'theme.customAccent': '#5A84E7',
  'theme.customAccentAlpha': 100,
  'theme.glassIntensity': 60,
  /** 玻璃外观：不透明度 / 边框亮度（50 为默认）/ 底色（空 = 跟随明暗） */
  'theme.glassOpacity': 50,
  'theme.glassBorder': 50,
  'theme.glassTint': '',
  'theme.customBgImage': 'builtin:pure-white',
  'theme.customBgOpacity': 30,
  // 全局背景视频（空串 = 未设置，静音循环，与背景图互斥）
  'theme.customBgVideo': '',
  'theme.bgMode': 'default',
  'theme.bgColor': '',
  'theme.fontShadow': false,
  // 软件图标：default | sy | waveform | note | heart | infinity
  'theme.appIcon': 'heart',
  // 背景历史记录：图片/视频背景用过就记一条（可重命名、一键切换）
  'theme.bgHistory': [],
}

// Synpair 品牌皮肤统一，不再根据节日自动切换为新年红皮
export default defaultSetting
