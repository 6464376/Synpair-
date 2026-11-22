import Section from '../components/Section'
import { Block, Note } from '../components/Controls'

// 播放
import IsStartupAutoPlay from '../settings/Basic/IsStartupAutoPlay'
import IsStartupPushPlayDetailScreen from '../settings/Basic/IsStartupPushPlayDetailScreen'
import IsSavePlayTime from '../settings/Player/IsSavePlayTime'
import IsHandleAudioFocus from '../settings/Player/IsHandleAudioFocus'
import IsEnableAudioOffload from '../settings/Player/IsEnableAudioOffload'
import IsAutoCleanPlayedList from '../settings/Player/IsAutoCleanPlayedList'
import SourceManagePanel from '../settings/Basic/SourceManagePanel'
import NotificationButtons from '../settings/Player/NotificationButtons'
import LyricPreload from '../settings/Player/LyricPreload'
// 播放界面与歌词
import IsAutoHidePlayBar from '../settings/Basic/IsAutoHidePlayBar'
import IsAllowProgressBarSeek from '../settings/Basic/IsAllowProgressBarSeek'
import IsShowBluetoothLyric from '../settings/Player/IsShowBluetoothLyric'
import IsShowBluetoothFullLyric from '../settings/Player/IsShowBluetoothFullLyric'
import IsShowNotificationImage from '../settings/Player/IsShowNotificationImage'
import IsShowLyricTranslation from '../settings/Player/IsShowLyricTranslation'
import IsShowLyricRoma from '../settings/Player/IsShowLyricRoma'
import IsS2T from '../settings/Player/IsS2T'
// 外观
import AppearancePanel from '../settings/Theme/AppearancePanel'
import IsHomePageScroll from '../settings/Basic/IsHomePageScroll'
import IsUseSystemFileSelector from '../settings/Basic/IsUseSystemFileSelector'
import IsAlwaysKeepStatusbarHeight from '../settings/Basic/IsAlwaysKeepStatusbarHeight'
import SplashSlogan from '../settings/Basic/SplashSlogan'
import SloganEditorPage from '../settings/Basic/SloganEditorPage'
// 桌面歌词
import DesktopLyricPanel from '../settings/LyricDesktop/Panel'
// 内容
import ListPanel from '../settings/List/Panel'
import IsShowHotSearch from '../settings/Search/IsShowHotSearch'
import IsShowHistorySearch from '../settings/Search/IsShowHistorySearch'
// 数据
import SyncPanel from '../settings/Sync/Panel'
import StoragePanel from '../settings/Storage/Panel'
// 其他
import OtherPanel from '../settings/Other/Panel'
import About from '../settings/About'

export type PanelId =
  | 'player_behavior'
  | 'ui_lyric'
  | 'source_manage'
  | 'appearance'
  | 'layout'
  | 'desktop_lyric'
  | 'splash'
  | 'list'
  | 'search'
  | 'sync'
  | 'storage'
  | 'other'
  | 'about'

export interface PanelMeta {
  id: PanelId
  title: string
  desc: string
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

export const PANEL_GROUPS: PanelGroup[] = [
  {
    title: '播放',
    items: [
      {
        id: 'player_behavior',
        title: '播放行为',
        desc: '启动播放 · 音频焦点 · 自动清理',
        icon: 'play',
        color: '#6E9BE0',
      },
      {
        id: 'ui_lyric',
        title: '播放界面与歌词',
        desc: '播放条 · 通知栏 · 预加载 · 歌词显示',
        badge: 'LRC',
        color: '#9181DB',
      },
      {
        id: 'source_manage',
        title: '音源与音质',
        desc: '音源脚本 · 音质档位 · 设备与平台',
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
        desc: '配色 · 字号 · 语言',
        badge: 'Aa',
        color: '#E0904F',
      },
      {
        id: 'layout',
        title: '界面布局',
        desc: '首页滑动 · 状态栏 · 文件选择器',
        icon: 'menu',
        color: '#6DBE8C',
      },
      {
        id: 'desktop_lyric',
        title: '桌面歌词',
        desc: '悬浮歌词 · 字体 · 位置',
        icon: 'lyric-on',
        color: '#DE7FA5',
      },
      {
        id: 'splash',
        title: '开屏 Slogan',
        desc: '开屏那句 · 自定义 · 显示开关',
        badge: 'T',
        color: '#D4AF4A',
      },
    ],
  },
  {
    title: '内容',
    items: [
      {
        id: 'list',
        title: '列表显示',
        desc: '专辑名 · 间隔 · 添加位置',
        icon: 'list-order',
        color: '#5E9CD4',
      },
      {
        id: 'search',
        title: '搜索',
        desc: '热门搜索 · 搜索历史',
        icon: 'search-2',
        color: '#4CB2BC',
      },
    ],
  },
  {
    title: '数据',
    items: [
      {
        id: 'sync',
        title: '数据同步',
        desc: '多设备同步 · 服务地址',
        icon: 'available_updates',
        color: '#9878D6',
      },
      {
        id: 'storage',
        title: '存储与清理',
        desc: '缓存占用 · 资源缓存',
        icon: 'eraser',
        color: '#63B886',
      },
    ],
  },
  {
    title: '其他',
    items: [
      {
        id: 'other',
        title: '其他',
        desc: '不喜欢列表 · 运行日志',
        icon: 'dots-vertical',
        color: '#98A2B4',
      },
      {
        id: 'about',
        title: '关于 Synpair',
        desc: '版本 · 开源声明 · 用户协议',
        badge: 'S',
        color: '#6E9BE0',
      },
    ],
  },
]

export const PANEL_MAP: Record<PanelId, PanelMeta> = (() => {
  const map = {} as Record<PanelId, PanelMeta>
  PANEL_GROUPS.forEach(group => group.items.forEach(item => { map[item.id] = item }))
  return map
})()

/** 分类对应的详情内容 */
export const PanelBody = ({ id, onOpenLog }: { id: PanelId, onOpenLog: () => void }) => {
  switch (id) {
    case 'player_behavior':
      return (
        <>
          <Section title="启动与恢复">
            <IsStartupAutoPlay />
            <IsStartupPushPlayDetailScreen />
            <IsSavePlayTime />
          </Section>
          <Section title="播放与后台">
            <IsHandleAudioFocus />
            <IsEnableAudioOffload />
            <IsAutoCleanPlayedList />
          </Section>
        </>
      )
    case 'ui_lyric':
      return (
        <>
          <Section title="播放条">
            <IsAutoHidePlayBar />
            <IsAllowProgressBarSeek />
          </Section>
          <Section title="通知与媒体卡">
            <IsShowNotificationImage />
          </Section>
          <NotificationButtons />
          <Section title="歌词预加载">
            <LyricPreload />
          </Section>
          <Section title="蓝牙歌词">
            <IsShowBluetoothLyric />
            <IsShowBluetoothFullLyric />
          </Section>
          <Section title="歌词显示">
            <IsShowLyricTranslation />
            <IsShowLyricRoma />
            <IsS2T />
          </Section>
        </>
      )
    case 'source_manage':
      return <SourceManagePanel />
    case 'appearance':
      return <AppearancePanel />
    case 'layout':
      return (
        <Section title="界面">
          <IsHomePageScroll />
          <IsAlwaysKeepStatusbarHeight />
          <IsUseSystemFileSelector />
          <Block>
            <Note>
              左右滑动只在「现在就听 / 排行榜 / 资料库 / 搜索」之间生效；设置页（含二级页、日志页）始终不会因为滑动被切走。
            </Note>
          </Block>
        </Section>
      )
    case 'desktop_lyric':
      return <DesktopLyricPanel />
    case 'splash':
      return (
        <>
          <Section title="开屏页">
            <SplashSlogan />
          </Section>
          <SloganEditorPage />
        </>
      )
    case 'list':
      return <ListPanel />
    case 'search':
      return (
        <Section title="搜索">
          <IsShowHotSearch />
          <IsShowHistorySearch />
        </Section>
      )
    case 'sync':
      return <SyncPanel />
    case 'storage':
      return <StoragePanel />
    case 'other':
      return <OtherPanel onOpenLog={onOpenLog} />
    case 'about':
      return <About />
  }
}
