import { NativeModules } from 'react-native'

import { temporaryDirectoryPath, downloadFile, existsFile, mkdir } from '@/utils/fs'
import settingState from '@/store/setting/state'

/**
 * 桌面小组件桥接
 *
 * 原生侧只做两件事：写 SharedPreferences（小组件刷新时能读到）+ 触发刷新。
 * 封面图是网络 URL，小组件进程无法直接下载，所以 RN 侧先把封面下载到
 * 本地缓存文件（Dirs.CacheDir/widget_cover_<id>.jpg），再把本地路径传给原生。
 * 这里缓存最后一次的歌名/歌手/封面路径，播放状态变化时不需要再传一遍歌曲信息。
 *
 * 按钮 / 封面 / 背景样式等配置通过 saveConfig 同步给原生，widget 进程读取。
 */
interface WidgetBridge {
  save: (title: string, artist: string, playing: boolean, cover: string) => void
  saveConfig: (leftAction: string, rightAction: string, showCover: boolean, theme: string) => void
  clear: () => void
}

const bridge = (NativeModules as Record<string, WidgetBridge | undefined>).NowPlayingWidget

let title = ''
let artist = ''
let playing = false
let cover = ''

const COVER_DIR = `${temporaryDirectoryPath}/widget-cover`

const push = () => {
  try {
    bridge?.save(title, artist, playing, cover)
  } catch {
    // 原生模块不可用（例如非 Android 环境）时静默跳过
  }
}

const unwrap = (music: LX.Music.MusicInfo | LX.Download.ListItem | null): LX.Music.MusicInfo | null => {
  if (music == null) return null
  return 'progress' in music ? (music.metadata?.musicInfo ?? null) : music
}

/** 把网络封面下载到本地缓存，返回本地文件路径；失败返回空字符串 */
const cacheCover = async(picUrl: string | null | undefined, id: string | null | undefined): Promise<string> => {
  const url = String(picUrl ?? '').trim()
  if (!url || !/^https?:/i.test(url)) return ''
  const key = id ?? encodeURIComponent(url)
  const target = `${COVER_DIR}/${key}.jpg`
  try {
    if (await existsFile(target)) return target
    try {
      await mkdir(COVER_DIR)
    } catch {
      // 目录已存在时 mkdir 会抛错，忽略
    }
    await downloadFile(url, target, { connectionTimeout: 15000 }).promise
    return (await existsFile(target)) ? target : ''
  } catch {
    return ''
  }
}

/** 切歌时调用 */
export const pushNowPlayingMusic = (music: LX.Music.MusicInfo | LX.Download.ListItem | null) => {
  // 桌面小组件已移除，原生模块不再注册，这里直接跳过（也不再下载封面）。
  if (!bridge) return
  const info = unwrap(music)
  title = info?.name ?? ''
  artist = info?.singer ?? ''
  // 先推送文字，封面异步下载完成后再刷新一次
  push()
  if (info) {
    void cacheCover(info.meta?.picUrl, info.id).then(path => {
      cover = path
      push()
    })
  } else {
    cover = ''
  }
}

/** 播放/暂停时调用 */
export const pushNowPlayingStatus = (value: boolean) => {
  if (!bridge) return
  if (playing === value) return
  playing = value
  push()
}

export const clearNowPlaying = () => {
  title = ''
  artist = ''
  playing = false
  cover = ''
  try {
    bridge?.clear()
  } catch {
    // 忽略
  }
}

const VALID_ACTIONS = ['prev', 'next', 'rewind', 'forward', 'stop', 'love']

/** 读取并规范化左右按钮动作 */
const getAction = (key: 'common.widgetLeftAction' | 'common.widgetRightAction', fallback: string): string => {
  const saved = settingState.setting[key]
  return typeof saved == 'string' && VALID_ACTIONS.includes(saved) ? saved : fallback
}

/**
 * 把左/右按钮功能、封面开关、背景样式配置同步到原生 widget（设置页修改后调用）。
 */
export const refreshWidgetButtons = () => {
  try {
    const left = getAction('common.widgetLeftAction', 'prev')
    const right = getAction('common.widgetRightAction', 'next')
    const showCover = settingState.setting['common.widgetShowCover']
    const theme = settingState.setting['common.widgetTheme'] ?? 'auto'
    bridge?.saveConfig(left, right, showCover, theme)
  } catch {
    // 原生模块不可用时静默跳过
  }
}
