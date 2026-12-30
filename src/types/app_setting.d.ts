import type { I18n } from '@/lang/i18n'

declare global {
  namespace LX {
    type AddMusicLocationType = 'top' | 'bottom'

    interface BgHistoryItem {
      name: string
      path: string
      kind: 'image' | 'video'
    }

    interface AppSetting {
      version: string
      /**
       * 是否跟随系统切换亮暗主题
       */
      'common.isAutoTheme': boolean

      /**
       * 语言id
       */
      'common.langId': I18n['locale'] | null

      /**
       * api id
       */
      'common.apiSource': string

      /**
       * 已启用的音源 id 列表（按优先级排序，首项为主音源）
       * 主音源取播放地址失败时会自动尝试后面的音源
       */
      'common.apiSourceList': string[]

      /**
       * 音源名称类型，原名、别名
       */
      'common.sourceNameType': 'alias' | 'real'

      /**
       * 汽水音乐登录 Cookie（搜索必需，未填写时只能按已有 ID 取流）
       */
      'common.qsCookie': string

      /**
       * 歌曲分享方式
       */
      'common.shareType': 'system' | 'clipboard'

      /**
       * 是否同意软件协议
       */
      'common.isAgreePact': boolean

      /**
       * 是否在键盘弹出时隐藏播放栏
       */
      'common.autoHidePlayBar': boolean

      /**
       * 迷你播放器样式：capsule(悬浮胶囊) | progress(进度条内嵌) | card(大卡片) | minimal(极简) | wave(波形) | lyric(歌词) | compact(紧凑歌词) | pill(居中长条歌词)
       */
      'common.playBarStyle': 'capsule' | 'progress' | 'card' | 'minimal' | 'wave' | 'lyric' | 'compact' | 'pill'

      /**
       * 播放条与底部 Dock 之间的间距（px），0~60
       */
      'common.playBarBottomGap': number

      /**
       * 播放条与 Dock 玻璃模糊效果：none(纯透明) | blur(真毛玻璃) | frosted(模拟磨砂)
       */
      'common.glassBlur': 'none' | 'blur' | 'frosted'

      /**
       * 玻璃模糊强度，0~100
       *
       * 真毛玻璃（blur）：换算成原生模糊半径（0~25，库上限）；
       * 模拟磨砂（frosted）：换算成雾层浓度。
       * 两种模式都受它控制，不再出现「拖了没反应」。
       */
      'common.glassBlurStrength': number

      /**
       * 抽屉组件弹出方向
       */
      'common.drawerLayoutPosition': 'left' | 'right'

      /**
       * 启用首页滑动
       */
      'common.homePageScroll': boolean

      /**
       * 允许通过底栏进度条调整进度
       */
      'common.allowProgressBarSeek': boolean

      /**
       * 是否显示返回按钮
       */
      'common.showBackBtn': boolean

      /**
       * 是否显示退出按钮
       */
      'common.showExitBtn': boolean

      /**
       * 使用系统文件选择器
       */
      'common.useSystemFileSelector': boolean

      /**
       * 总是保留状态栏高度
       */
      'common.alwaysKeepStatusbarHeight': boolean

      /**
       * 开屏 Slogan 列表（每次启动随机显示一句，为空则不显示）
       */
      'common.splashSlogans': string[]

      /**
       * 是否显示开屏 Slogan
       */
      'common.showSplashSlogan': boolean

      /**
       * 开屏 Slogan 垂直位置（距屏幕底部距离，单位 %，默认 8，范围 0~60）
       */
      'common.splashSloganBottom': number

      /**
       * 开屏 Slogan 逐字浮现速度（百分比，100 = 1.0× 默认，范围 50~200）
       */
      'common.splashSloganSpeed': number

      /**
       * 开屏 Slogan 自定义背景图（相册/文件路径，空串用默认品牌背景）
       */
      'common.splashSloganBgImage': string

      /**
       * 通知栏 / 锁屏媒体卡的按钮，数组顺序即显示顺序
       * prev 上一首 · play 播放暂停 · next 下一首 · rewind 快退 · forward 快进
       * stop 停止 · love 收藏 · desktopLyric 桌面歌词开关 · lockLyric 歌词锁定
       */
      'common.notificationButtons': string[]

      /**
       * 桌面小组件左按钮功能
       * prev 上一首 · next 下一首 · rewind 快退 · forward 快进 · stop 停止 · love 收藏
       */
      'common.widgetLeftAction': string

      /**
       * 桌面小组件右按钮功能（同 widgetLeftAction）
       */
      'common.widgetRightAction': string

      /**
       * 桌面小组件是否显示专辑封面
       */
      'common.widgetShowCover': boolean

      /**
       * 桌面小组件背景样式：auto(跟随封面取色) | dark(深色) | light(浅色)
       */
      'common.widgetTheme': 'auto' | 'dark' | 'light'

      /**
       * 软件图标：default | red | blue | pink | purple | gold | graywhite
       */
      'common.appIcon': string

      /**
       * 主题id
       */
      'theme.id': string

      /**
       * 亮色主题id
       */
      'theme.lightId': string

      /**
       * 暗色主题id
       */
      'theme.darkId': string

      /**
       * 隐藏黑色主题背景
       */
      'theme.hideBgDark': boolean

      /**
       * 动态背景
       */
      'theme.dynamicBg': boolean
      'theme.dynamicBgIntensity': number
      'theme.customAccent': string
      'theme.customAccentAlpha': number
      'theme.glassIntensity': number
      /**
       * 玻璃不透明度 0~100（50 = 默认，越大越不透）
       */
      'theme.glassOpacity': number
      /**
       * 玻璃边框亮度 0~100（50 = 默认）
       */
      'theme.glassBorder': number
      /**
       * 玻璃底色，空字符串表示跟随明暗主题
       */
      'theme.glassTint': string
      'theme.customBgImage': string
      'theme.customBgOpacity': number
      /**
       * 全局背景视频（本地路径或网络链接，空串表示未设置）。
       * 静音循环播放，与背景图互斥，设置视频时优先使用视频。
       */
      'theme.customBgVideo': string

      /**
       * 背景模式：default=默认壁纸 / transparent=透明纯色 / custom=自定义颜色
       */
      'theme.bgMode': 'default' | 'transparent' | 'custom'
      /**
       * 自定义背景颜色（bgMode=custom 时生效，十六进制色值）
       */
      'theme.bgColor': string

      /**
       * 字体阴影
       */
      'theme.fontShadow': boolean

      /**
       * 软件图标（运行时切换桌面图标用）
       */
      'theme.appIcon': 'default' | 'sy' | 'waveform' | 'note' | 'heart' | 'infinity'

      /**
       * 背景历史记录：图片/视频背景用过就记一条，可重命名、一键切换
       */
      'theme.bgHistory': BgHistoryItem[]

      /**
       * 启动时自动播放歌曲
       */
      'player.startupAutoPlay': boolean

      /**
       * 启动后打开歌曲详细界面
       */
      'player.startupPushPlayDetailScreen': boolean

      /**
       * 切歌模式
       */
      'player.togglePlayMethod': 'listLoop' | 'random' | 'list' | 'singleLoop' | 'none'

      /**
       * 优先播放的音质
       */
      'player.playQuality': LX.Quality
      'player.autoQualityByDevice': boolean

      /**
       * 播放失败时是否自动切换音源脚本
       */
      'player.enableAutoToggleSource': boolean

      /**
       * 自动切换音源脚本的最大重试次数
       */
      'player.toggleSourceMaxRetry': number

      /**
       * 播放失败时的处理策略队列（按顺序执行）
       */
      'player.failureStrategy': string[]

      /**
       * 播放器封面展示样式：vinyl(唱片机) | cover(大封面) | dual(沉浸) | circle(圆盘头像) | glass(毛玻璃卡片)
       */
      'player.playStyle': 'vinyl' | 'cover' | 'dual' | 'circle' | 'glass'

      /**
       * 是否提前预加载后续歌曲的歌词
       */
      'player.lyricPreloadEnable': boolean

      /**
       * 歌词预加载的歌曲数量（1 ~ 10）
       */
      'player.lyricPreloadCount': number

      /**
       * 是否提前解析后续歌曲的播放地址（音频预加载，不只是歌词）
       */
      'player.musicPreloadEnable': boolean

      /**
       * 音频预加载的歌曲数量（1 ~ 6）
       */
      'player.musicPreloadCount': number

      /**
       * 各音源歌词获取失败时是否从 LRCLIB 免费歌词库兜底
       */
      'player.lrclibEnable': boolean

      /**
       * 是否启用卡拉OK逐字歌词染色（有逐字数据时生效）
       */
      'player.isLyricWordByWord': boolean

      /**
       * GitHub 移植：使用平滑逐字歌词渲染（可关闭回退到旧的 100ms 轮询）
       */
      'player.isSmoothWordLyric': boolean

      /**
       * 启动软件时是否恢复上次播放进度
       */
      'player.isSavePlayTime': boolean

      /**
       * 音量大小
       */
      'player.volume': number

      /**
       * 播放速率
       */
      'player.playbackRate': number

      /**
       * 缓存大小设置 unit MiB
       */
      'player.cacheSize': string

      /**
       * 定时暂停播放-倒计时时间
       */
      'player.timeoutExit': string

      /**
       * 定时暂停播放-是否等待歌曲播放完毕再暂停
       */
      'player.timeoutExitPlayed': boolean

      /**
       * 点击相同列表内的歌曲切歌时是否清空已播放列表（随机模式下列表内所有歌曲会重新参与随机）
       */
      'player.isAutoCleanPlayedList': boolean

      /**
       * 其他应用播放声音时是否自动暂停
       */
      'player.isHandleAudioFocus': boolean

      /**
       * 是否启用音频卸载功能（这可以节省耗电量，没有播放异常问题不建议关闭）
       */
      'player.isEnableAudioOffload': boolean

      /**
       * 是否显示歌词翻译
       */
      'player.isShowLyricTranslation': boolean

      /**
       * 是否显示歌词罗马音
       */
      'player.isShowLyricRoma': boolean

      /**
       * 是否在通知栏显示歌曲图片
       */
      'player.isShowNotificationImage': boolean

      /**
       * 是否将歌词从简体转换为繁体
       */
      'player.isS2t': boolean

      /**
       * 是否启用蓝牙歌词
       */
      'player.isShowBluetoothLyric': boolean

      /**
       * 是否启用蓝牙完整歌词
       */
      'player.isShowBluetoothFullLyric': boolean

      /**
       * 播放详情页-是否缩放当前播放的歌词行
       */
      'player.isZoomActiveLrc': boolean

      /**
       * 播放详情页-是否允许通过歌词调整播放进度
       */
      // 'playDetail.isShowLyricProgressSetting': boolean

      /**
       * 播放详情页-歌词对齐方式
       */
      'playDetail.style.align': 'center' | 'left' | 'right'

      /**
       * 竖屏歌词字体大小
       */
      'playDetail.vertical.style.lrcFontSize': number

      /**
       * 播放页封面下方的歌词预览：字号（10 ~ 24）
       */
      'playDetail.vertical.style.lyricPreviewFontSize': number

      /**
       * 播放页封面下方的歌词预览：水平对齐
       */
      'playDetail.vertical.style.lyricPreviewAlign': 'center' | 'left' | 'right'

      /**
       * 播放页封面下方的歌词预览：垂直位置（在预览区内靠上 / 居中 / 靠下）
       */
      'playDetail.vertical.style.lyricPreviewPosition': 'top' | 'center' | 'bottom'

      /**
       * 播放页封面下方的歌词预览：垂直偏移量（-60 ~ 60，正数下移、负数上移）
       */
      'playDetail.vertical.style.lyricPreviewOffset': number

      /**
       * 播放页歌词高亮颜色（空 = 跟随主题强调色；#RRGGBB = 自定义）
       */
      'playDetail.lyricHighlightColor': string

      /**
       * 播放详情页背景模式：none(无背景) | blur(封面模糊铺满) | original(封面原画铺满) | theme(主题背景图)
       * 播放器页与歌词页各自独立控制。
       */
      'playDetail.playerBackgroundMode': 'none' | 'blur' | 'original' | 'theme'

      /**
       * 歌词页背景模式（独立于播放器页）
       */
      'playDetail.lyricBackgroundMode': 'none' | 'blur' | 'original' | 'theme'

      /**
       * 全屏歌词「无背景」时的底色：theme(主题色) | white(白色)
       */
      'playDetail.lyricBackgroundColor': 'theme' | 'white'

      /**
       * 全屏歌词自定义背景图（相册/文件路径，空串表示未设置）。
       * 仅对全屏歌词页生效，优先级高于背景模式与底色。
       */
      'playDetail.lyricBackgroundImage': string

      /**
       * 全屏歌词横屏专用背景图；空串时回退到竖屏背景图
       */
      'playDetail.lyricBackgroundImageLandscape': string

      /**
       * 全屏歌词自定义背景视频（本地路径或网络链接，空串表示未设置）。
       * 静音循环播放，仅对全屏歌词页生效；与背景图互斥，设置视频时优先使用视频。
       */
      'playDetail.lyricBackgroundVideo': string

      /**
       * 全屏歌词横屏专用背景视频；空串时回退到竖屏视频
       */
      'playDetail.lyricBackgroundVideoLandscape': string

      /**
       * 全屏歌词横屏显示开关：把竖屏内容旋转 90° 以横屏方式铺满，不增删内容
       */
      'playDetail.lyricLandscape': boolean

      /**
       * 全屏歌词展示区域：full 全屏 / top 上半屏 / center 中间半屏 / bottom 下半屏
       */
      'playDetail.lyricDisplayArea': 'full' | 'top' | 'center' | 'bottom'

      /**
       * 全屏歌词当前行锚定位置（0~1，当前行固定在屏幕高度的百分比位置）
       */
      'playDetail.lyricAnchorPosition': number

      /**
       * 横屏歌词字体大小
       */
      'playDetail.horizontal.style.lrcFontSize': number

      /**
       * 播放详情页-是否允许通过歌词调整播放进度
       */
      'playDetail.isShowLyricProgressSetting': boolean

      /**
       * 播放详情页-是否显示频谱动画
       */
      'playDetail.isShowSpectrum': boolean

      /**
       * GitHub 移植：听歌统计页显示增强报告入口
       */
      'playStat.enhancedReport': boolean

      /** GitHub 移植功能开关（默认关闭） */
      'ui.metroTilePress': boolean

      /**
       * 界面风格：synpair = 界面一（现有悬浮玻璃 Dock）；apple = 界面二（高仿 Apple Music）
       */
      'ui.style': 'synpair' | 'apple'

      /**
       * 播放详情页-是否显示封面氛围光
       */
      'playDetail.isShowAmbientGlow': boolean

      /**
       * 播放详情页-是否使用波形进度条
       */
      'playDetail.isWaveProgressBar': boolean

      /**
       * 是否启用桌面歌词
       */
      'desktopLyric.enable': boolean

      /**
       * 是否锁定桌面歌词
       */
      'desktopLyric.isLock': boolean

      /**
       * 桌面歌词窗口宽度
       */
      'desktopLyric.width': number

      /**
       * 桌面歌词最大行数
       */
      'desktopLyric.maxLineNum': number

      /**
       * 桌面歌词是否使用单行显示
       */
      'desktopLyric.isSingleLine': boolean

      /**
       * 桌面歌词是否启用歌词切换动画
       */
      'desktopLyric.showToggleAnima': boolean

      /**
       * 桌面歌词窗口x坐标
       */
      'desktopLyric.position.x': number

      /**
       * 桌面歌词窗口y坐标
       */
      'desktopLyric.position.y': number

      /**
       * 歌词水平对齐方式
       */
      'desktopLyric.textPosition.x': 'left' | 'center' | 'right'

      /**
       * 歌词垂直对齐方式
       */
      'desktopLyric.textPosition.y': 'top' | 'center' | 'bottom'

      /**
       * 桌面歌词字体大小
       */
      'desktopLyric.style.fontSize': number

      /**
       * 桌面歌词字体透明度
       */
      'desktopLyric.style.opacity': number

      /**
       * 桌面歌词未播放字体颜色
       */
      'desktopLyric.style.lyricUnplayColor': string

      /**
        * 桌面歌词已播放字体颜色
        */
      'desktopLyric.style.lyricPlayedColor': string

      /**
        * 桌面歌词字体阴影颜色
        */
      'desktopLyric.style.lyricShadowColor': string

      /**
       * 是否显示热门搜索
       */
      'search.isShowHotSearch': boolean

      /**
       * 是否显示搜索历史
       */
      'search.isShowHistorySearch': boolean

      /**
       * 是否启用双击列表里的歌曲时自动切换到当前列表播放（仅对歌单、排行榜有效）
       */
      'list.isClickPlayList': boolean

      /**
       * 是否显示歌曲来源（仅对我的列表有效）
       */
      'list.isShowSource': boolean

      /**
       * 是否显示歌曲专辑名
       */
      'list.isShowAlbumName': boolean

      /**
       * 是否显示歌曲时长
       */
      'list.isShowInterval': boolean

      /**
       * 是否自动恢复列表滚动位置（仅对我的列表有效）
       */
      'list.isSaveScrollLocation': boolean

      /**
       * 添加歌曲到我的列表时的方式
       */
      'list.addMusicLocationType': AddMusicLocationType

      /**
       * 文件命名方式
       */
      'download.fileName': '歌名 - 歌手' | '歌手 - 歌名' | '歌名'

      /**
       * 下载保存目录（空 = 默认音乐目录）
       */
      'download.path': string

      /**
       * 同时下载的歌曲数（1 ~ 5），批量下载时生效
       */
      'download.concurrentCount': number

      /**
       * 是否启用同步
       */
      'sync.enable': boolean

      /**
       * GitHub 歌单同步：每天自动检查一次
       */
      'sync.githubAutoCheck': boolean

      /**
       * GitHub 歌单同步范围（用户歌单 ID；空数组 = 全部用户歌单）
       */
      'sync.githubPlaylistIds': string[]
      /**
       * 除歌单外，同时同步收藏 / 不喜欢 / 播放历史 / 听歌统计 / 设置
       */
      'sync.githubIncludeData': boolean
    }
  }
}

