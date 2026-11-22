/**
 * 全局迷你面板（小于半屏的底部动作面板）
 *
 * 之前歌曲右端的「⋮」直接弹出洛雪原生 Menu（贴着按钮的小白框），
 * 在全屏玻璃风格里非常突兀。这里统一改成一个底部圆角面板，
 * 高度永远小于半屏，动作多时内部滚动。
 */

export interface MiniSheetItem {
  key: string
  label: string
  /** 图标名（resources/fonts/selection.json 里的 name） */
  icon?: string
  /** 危险动作（删除等），用红色 */
  danger?: boolean
  /** 当前选中项，品牌色高亮 */
  active?: boolean
  disabled?: boolean
}

export interface MiniSheetOptions {
  title?: string
  subtitle?: string
  items: MiniSheetItem[]
}

interface SheetState {
  visible: boolean
  options: MiniSheetOptions
}

let state: SheetState = {
  visible: false,
  options: { items: [] },
}
let resolver: ((key: string) => void) | null = null
const listeners = new Set<() => void>()

const emit = () => {
  listeners.forEach(fn => { fn() })
}

export const subscribeMiniSheet = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const getMiniSheetState = () => state

/** 打开迷你面板，返回点击的 item key（背景关闭返回空串） */
export const showMiniSheet = (options: MiniSheetOptions): Promise<string> => {
  if (resolver) {
    resolver('')
    resolver = null
  }
  return new Promise<string>(resolve => {
    resolver = resolve
    state = { visible: true, options }
    emit()
    // 宿主还没挂载时不要让调用方一直等待
    setTimeout(() => {
      if (resolver === resolve && listeners.size === 0) {
        resolver = null
        state = { visible: false, options: state.options }
        resolve('')
      }
    }, 1500)
  })
}

export const closeMiniSheet = (key: string) => {
  const fn = resolver
  resolver = null
  state = { visible: false, options: state.options }
  emit()
  if (fn) setTimeout(() => { fn(key) }, 0)
}
