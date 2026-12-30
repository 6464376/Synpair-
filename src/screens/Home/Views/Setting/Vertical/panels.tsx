import Section from '../components/Section'
import { Block, Note } from '../components/Controls'

// 播放
import IsStartupAutoPlay from '../settings/Basic/IsStartupAutoPlay'
import IsStartupPushPlayDetailScreen from '../settings/Basic/IsStartupPushPlayDetailScreen'
import IsSavePlayTime from '../settings/Player/IsSavePlayTime'
import IsHandleAudioFocus from '../settings/Player/IsHandleAudioFocus'
import IsEnableAudioOffload from '../settings/Player/IsEnableAudioOffload'
import IsAutoCleanPlayedList from '../settings/Player/IsAutoCleanPlayedList'
import BackgroundPermission from '../settings/Player/BackgroundPermission'
import SourceManagePanel from '../settings/Basic/SourceManagePanel'
import NotificationButtons from '../settings/Player/NotificationButtons'
import IsLyricWordByWord from '../settings/Player/IsLyricWordByWord'
import IsSmoothWordLyric from '../settings/Player/IsSmoothWordLyric'
import LrclibEnable from '../settings/Player/LrclibEnable'
import LyricHighlightColor from '../settings/Player/LyricHighlightColor'
import LyricBackgroundColor from '../settings/Player/LyricBackgroundColor'
import LyricBackgroundImage from '../settings/Player/LyricBackgroundImage'
import IsShowSpectrum, { IsShowAmbientGlow, IsWaveProgressBar, IsZoomActiveLrc } from '../settings/Player/IsShowSpectrum'
// 播放界面与歌词
import PlayBarStyle from '../settings/Basic/PlayBarStyle'
import IsShowBluetoothLyric from '../settings/Player/IsShowBluetoothLyric'
import IsShowBluetoothFullLyric from '../settings/Player/IsShowBluetoothFullLyric'
import IsShowNotificationImage from '../settings/Player/IsShowNotificationImage'
import IsShowLyricTranslation from '../settings/Player/IsShowLyricTranslation'
import IsShowLyricRoma from '../settings/Player/IsShowLyricRoma'
// 外观
import AppearancePanel from '../settings/Theme/AppearancePanel'
import GlassAppearancePanel from '../settings/Theme/GlassAppearancePanel'
import AppIconPanel from '../settings/Theme/AppIconPanel'
import IsHomePageScroll from '../settings/Basic/IsHomePageScroll'
import IsUseSystemFileSelector from '../settings/Basic/IsUseSystemFileSelector'
import IsAlwaysKeepStatusbarHeight from '../settings/Basic/IsAlwaysKeepStatusbarHeight'
import SplashSlogan from '../settings/Basic/SplashSlogan'
import SplashSloganBottom from '../settings/Basic/SplashSloganBottom'
import SplashSloganSpeed from '../settings/Basic/SplashSloganSpeed'
import SplashSloganBg from '../settings/Basic/SplashSloganBg'
import SloganEditorPage from '../settings/Basic/SloganEditorPage'
// 散项（抽屉方向 / 分享方式 / 返回·退出按钮 / 玻璃模糊模式）
import {
  DrawerLayoutPosition,
  ShareType,
  NavButtons,
  GlassBlurMode,
} from '../settings/Basic/MiscOptions'
// 桌面歌词
import DesktopLyricPanel from '../settings/LyricDesktop/Panel'
// 内容
import ListPanel from '../settings/List/Panel'
import IsShowHotSearch from '../settings/Search/IsShowHotSearch'
import IsShowHistorySearch from '../settings/Search/IsShowHistorySearch'
// 数据
import DataSyncPanel from '../settings/Sync/DataSyncPanel'
import GitHubPanel from '../settings/Sync/GitHubPanel'
import StoragePanel from '../settings/Storage/Panel'
import DownloadPanel from '../settings/Download/Panel'
import VersionPanel from '../settings/Version'
// 其他
import OtherPanel from '../settings/Other/Panel'
import About from '../settings/About'

export type PanelId =
  | 'player_behavior'
  | 'ui_lyric'
  | 'source_manage'
  | 'appearance'
  | 'glass'
  | 'app_icon'
  | 'layout'
  | 'desktop_lyric'
  | 'splash'
  | 'list_search'
  | 'download'
  | 'sync'
  | 'sync_github'
  | 'storage'
  | 'other'
  | 'about'

export interface PanelMeta {
  id: PanelId
  title: string
  desc: string
  /** 标题右侧「介绍」按钮里的说明文字 */
  intro: string
  /** 图标名（与 badge 二选一） */
  icon?: string
  /** 图标位上显示的字母（如 LRC / Aa），优先于 icon */
  badge?: string
  /** 图标底色 */
  color: string
}

export interface PanelGroup {
  title: string
  items: PanelMeta[]
}

/**
 * 设置目录
 *
 * 相比旧版做了明显收敛：
 *  - 「列表显示」与「搜索」合成一张卡；
 *  - 「音源与音质」合成一张卡，来源名称显示不再单列（固定用原名）；
 *  - 「备份与恢复」整块去掉（资料库已有）；
 *  - 「软件更新」并入「关于与更新」；
 *  - 「内容偏好」「GitHub 移植」不再单独列。
 */
export const PANEL_GROUPS: PanelGroup[] = [
  {
    title: '播放',
    items: [
      {
        id: 'player_behavior',
        title: '播放行为',
        desc: '启动 · 音频焦点 · 后台',
        intro: '控制「点开之后怎么放」：是否自动开始、启动时是否直接进播放页、是否记住上次进度，以及和别的应用抢不抢声音。',
        icon: 'play',
        color: '#6E9BE0',
      },
      {
        id: 'ui_lyric',
        title: '播放界面与歌词',
        desc: '播放条 · 通知栏 · 歌词',
        intro: '播放页、迷你播放条、通知栏媒体卡和歌词显示的统一样式入口。',
        badge: 'LRC',
        color: '#9181DB',
      },
      {
        id: 'source_manage',
        title: '音源与音质',
        desc: '音源脚本 · 音质档位',
        intro: '管理内置与自定义音源脚本，并选择在线播放的音质。设备支持的最高音质会自动顶上，不需要手动切换。',
        icon: 'add-music',
        color: '#45B8A6',
      },
    ],
  },
  {
    title: '外观',
    items: [
      {
        id: 'appearance',
        title: '主题与字体',
        desc: '配色 · 字号',
        intro: '换主题、调字号。主题点一下色卡就生效，想微调颜色再展开自定义。',
        badge: 'Aa',
        color: '#E0904F',
      },
      {
        id: 'glass',
        title: '玻璃外观',
        desc: '模糊强度 · 不透明度',
        intro: '全应用玻璃材质的统一参数：模糊强度、透明度和玻璃颜色，改一次所有卡片、播放条、Dock 一起变。',
        icon: 'eraser',
        color: '#6F87D9',
      },
      {
        id: 'app_icon',
        title: '软件图标',
        desc: '内置图标 · 从相册选图',
        intro: '内置图标点选即换、无需重新打包；自定义图片仅作预览，需重新打包后生效。',
        icon: 'add_folder',
        color: '#E0904F',
      },
      {
        id: 'layout',
        title: '界面布局',
        desc: '首页滑动 · 状态栏 · 按钮',
        intro: '横向布局、状态栏留白、返回与退出按钮这些「外壳」层面的开关。',
        icon: 'menu',
        color: '#6DBE8C',
      },
      {
        id: 'desktop_lyric',
        title: '桌面歌词',
        desc: '悬浮歌词 · 字体 · 位置',
        intro: '悬浮在其他应用上面的歌词条。这里的模糊与透明度跟迷你控制栏、Dock 共用同一套玻璃参数。',
        icon: 'lyric-on',
        color: '#DE7FA5',
      },
      {
        id: 'splash',
        title: '开屏 Slogan',
        desc: '开屏那句 · 自定义',
        intro: '启动时那一行字。可以关掉，也可以自己写几句，每次随机挑一句。',
        badge: 'T',
        color: '#D4AF4A',
      },
    ],
  },
  {
    title: '内容',
    items: [
      {
        id: 'list_search',
        title: '列表显示与搜索',
        desc: '专辑名 · 分隔 · 热门与历史',
        intro: '列表里显示哪些信息、点击行为，以及搜索页是否显示热门搜索和搜索历史。',
        icon: 'list-order',
        color: '#5E9CD4',
      },
      {
        id: 'download',
        title: '下载设置',
        desc: '并发数 · 文件命名',
        intro: '批量下载时同时下载几首，以及下载到手机里的音频文件怎么命名。',
        icon: 'download-2',
        color: '#5E9CD4',
      },
      {
        id: 'sync',
        title: '数据同步',
        desc: '局域网服务端 · 连接码 · 历史地址',
        intro: 'LX Music 原版的设备间同步。填写服务端地址后启用，可在同一局域网下同步歌单、不喜欢的歌曲与设置，首次连接需输入连接码。',
        icon: 'available_updates',
        color: '#9878D6',
      },
      {
        id: 'sync_github',
        title: 'GitHub 同步',
        desc: 'GitHub 仓库 · 选择同步内容',
        intro: '把歌单同步到自己的 GitHub 仓库。点「立即同步」会先让你勾选要同步的内容，确认后才开始；点「检查云端」看仓库有没有新改动；「每天自动检查」会定时对比，有差异再提示，不会自动覆盖本机。',
        icon: 'download-2',
        color: '#5E9CD4',
      },
    ],
  },
  {
    title: '数据',
    items: [
      {
        id: 'storage',
        title: '存储与清理',
        desc: '缓存占用 · 上限 · 清理',
        intro: '查看歌曲缓存、封面和元数据占用的空间，按需清理或调整上限。',
        icon: 'eraser',
        color: '#63B886',
      },
      {
        id: 'other',
        title: '日志与自检',
        desc: '整体自检 · 运行日志',
        intro: '遇到「点了没反应」时先来这里：跑一次整体自检，结论会直接写进运行日志，可以一键复制或导出。',
        icon: 'dots-vertical',
        color: '#98A2B4',
      },
    ],
  },
  {
    title: '关于',
    items: [
      {
        id: 'about',
        title: '关于与更新',
        desc: '版本 · 检查更新 · 开源声明',
        intro: '当前版本、检查更新、用户协议与联系方式都在这里。',
        badge: 'S',
        color: '#E07A5A',
      },
    ],
  },
]

export const PANEL_MAP = Object.fromEntries(
  PANEL_GROUPS.flatMap(group => group.items.map(item => [item.id, item])),
) as Record<PanelId, PanelMeta>

/** 分类对应的详情内容 */
export const PanelBody = ({ id, onOpenLog, onOpenSourceCheck }: {
  id: PanelId
  onOpenLog: () => void
  onOpenSourceCheck: () => void
}) => {
  switch (id) {
    case 'player_behavior':
      return (
        <>
          <Section title="启动">
            <IsStartupAutoPlay />
            <IsStartupPushPlayDetailScreen />
            <IsSavePlayTime />
          </Section>
          <Section title="播放与后台">
            <IsHandleAudioFocus />
            <IsEnableAudioOffload />
            <IsAutoCleanPlayedList />
            <BackgroundPermission />
          </Section>
        </>
      )
    case 'ui_lyric':
      return (
        <>
          <Section title="播放条">
            <PlayBarStyle />
          </Section>
          <Section title="歌词显示">
            <IsShowLyricTranslation />
            <IsShowLyricRoma />
            <LrclibEnable />
            <IsLyricWordByWord />
            <IsSmoothWordLyric />
            <LyricHighlightColor />
            <LyricBackgroundColor />
            <LyricBackgroundImage />
          </Section>
          <Section title="播放页动效">
            <IsShowSpectrum />
            <IsShowAmbientGlow />
            <IsWaveProgressBar />
            <IsZoomActiveLrc />
          </Section>
          <Section title="通知与媒体卡">
            <IsShowNotificationImage />
            <NotificationButtons />
          </Section>
          <Section title="蓝牙歌词">
            <IsShowBluetoothLyric />
            <IsShowBluetoothFullLyric />
          </Section>
        </>
      )
    case 'source_manage':
      return (
        <>
          <SourceManagePanel onOpenSourceCheck={onOpenSourceCheck} />
          <Block>
            <Note>音源名称固定显示脚本自带的名字，不再做「别名 / 原名」切换，避免两个音源看起来像同一个。</Note>
          </Block>
        </>
      )
    case 'appearance':
      return <AppearancePanel />
    case 'glass':
      return (
        <>
          <GlassAppearancePanel />
          <Section title="模糊模式">
            <Block>
              <GlassBlurMode />
              <Note>选择卡片背景的模糊实现：纯透明无效果，真毛玻璃为系统级背景虚化，模拟磨砂为轻量雾层（省电）。</Note>
            </Block>
          </Section>
        </>
      )
    case 'app_icon':
      return (
        <Section title="软件图标">
          <AppIconPanel />
        </Section>
      )
    case 'layout':
      return (
        <>
          <Section title="界面">
            <IsHomePageScroll />
            <IsAlwaysKeepStatusbarHeight />
            <IsUseSystemFileSelector />
            <Block>
              <Note>
                左右滑动在「现在就听 / 排行榜 / 资料库 / 搜索」之间生效；设置页（含二级页、日志页）始终不会因为滑动被切走。
              </Note>
            </Block>
            <NavButtons />
          </Section>
          <Section title="抽屉弹出方向">
            <DrawerLayoutPosition />
          </Section>
          <Section title="分享方式">
            <ShareType />
          </Section>
        </>
      )
    case 'desktop_lyric':
      return <DesktopLyricPanel />
    case 'splash':
      return (
        <>
          <Section title="开屏页">
            <SplashSlogan />
            <SplashSloganBottom />
            <SplashSloganSpeed />
            <SplashSloganBg />
          </Section>
          <Section title="文案编辑">
            <SloganEditorPage />
          </Section>
        </>
      )
    case 'list_search':
      return (
        <>
          <ListPanel />
          <Section title="搜索">
            <IsShowHotSearch />
            <IsShowHistorySearch />
          </Section>
        </>
      )
    case 'sync':
      return <DataSyncPanel />
    case 'sync_github':
      return <GitHubPanel />
    case 'download':
      return (
        <Section title="下载">
          <DownloadPanel />
        </Section>
      )
    case 'storage':
      return <StoragePanel />
    case 'other':
      return <OtherPanel onOpenLog={onOpenLog} />
    case 'about':
      return (
        <>
          <About />
          <VersionPanel />
        </>
      )
  }
}
