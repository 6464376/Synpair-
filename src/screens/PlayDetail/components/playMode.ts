import { MUSIC_TOGGLE_MODE, MUSIC_TOGGLE_MODE_LIST } from '@/config/constant'
import { updateSetting } from '@/core/common'
import { showMiniSheet } from '@/core/miniSheet'
import { toast } from '@/utils/tools'
import type { Message } from '@/lang'

/**
 * 播放模式统一入口。
 *
 * 之前竖屏播放页根本没有渲染 PlayModeBtn（MoreBtn 那一行很早就被 ActionRow
 * 取代了），只剩「播放设置」里一行点击循环切换，用户找不到随机/循环在哪选。
 * 现在把「点一下就能从列表里直接选」做成公共能力，控制栏按钮、横/竖屏
 * MoreBtn、播放设置面板共用同一套选项与写库逻辑。
 */
export type PlayMode = typeof MUSIC_TOGGLE_MODE_LIST[number]
type Translate = (key: keyof Message, val?: Record<string, string | number | boolean>) => string

export const PLAY_MODE_OPTIONS = [
  { key: MUSIC_TOGGLE_MODE.listLoop, i18n: 'play_list_loop', label: '列表循环', icon: 'list-loop' },
  { key: MUSIC_TOGGLE_MODE.random, i18n: 'play_list_random', label: '随机播放', icon: 'list-random' },
  { key: MUSIC_TOGGLE_MODE.list, i18n: 'play_list_order', label: '顺序播放', icon: 'list-order' },
  { key: MUSIC_TOGGLE_MODE.singleLoop, i18n: 'play_single_loop', label: '单曲循环', icon: 'single-loop' },
  { key: MUSIC_TOGGLE_MODE.none, i18n: 'play_single', label: '单曲播放', icon: 'single' },
] as const

type ModeOption = typeof PLAY_MODE_OPTIONS[number]

const findOption = (mode: string): ModeOption | undefined =>
  PLAY_MODE_OPTIONS.find(o => o.key === mode)

export const playModeIcon = (mode: string): string => findOption(mode)?.icon ?? 'list-order'
export const playModeLabel = (mode: string): string => findOption(mode)?.label ?? '列表循环'

const applyMode = (option: ModeOption, t?: Translate) => {
  updateSetting({ 'player.togglePlayMethod': option.key })
  toast(t ? t(option.i18n) : option.label)
}

/** 弹出选择面板，直接选「列表循环 / 随机 / 顺序 / 单曲循环 / 单曲播放」 */
export const showPlayModePicker = async(current: string, t?: Translate): Promise<void> => {
  const key = await showMiniSheet({
    title: '播放模式',
    subtitle: '循环 / 随机 / 顺序 / 单曲循环 / 单曲播放',
    items: PLAY_MODE_OPTIONS.map(o => ({
      key: o.key,
      label: o.label,
      icon: o.icon,
      active: o.key === current,
    })),
  })
  if (!key || key === current) return
  const option = findOption(key)
  if (option) applyMode(option, t)
}

/** 长按快捷切换到下一个模式（保留老习惯） */
export const cyclePlayMode = (current: string, t?: Translate): void => {
  const index = MUSIC_TOGGLE_MODE_LIST.findIndex(m => m === current)
  const next = MUSIC_TOGGLE_MODE_LIST[(index + 1) % MUSIC_TOGGLE_MODE_LIST.length]
  const option = findOption(next)
  if (option) applyMode(option, t)
}
