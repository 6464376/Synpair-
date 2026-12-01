/**
 * 跨页面打开设置二级页
 *
 * 资料库里的「歌单同步」和设置里的「立即同步」本来是两个不同的功能
 * （一个走自建服务器，一个走 GitHub），用户很容易以为是同一个。
 * 现在资料库那颗按钮直接跳到设置 → 歌单同步，用同一个流程，
 * 避免两边各有一套状态。
 */
import type { PanelId } from '@/screens/Home/Views/Setting/Vertical/panels'

type Listener = (id: PanelId) => void

const listeners = new Set<Listener>()
let pending: PanelId | null = null

/** 请求打开某个设置二级页（设置页还没挂载时会排队，挂载后立刻消费） */
export const requestOpenSettingPanel = (id: PanelId) => {
  if (!listeners.size) {
    pending = id
    return
  }
  listeners.forEach(fn => { fn(id) })
}

/** 设置页订阅；返回取消订阅函数。挂载时会立刻补发排队中的请求 */
export const subscribeSettingPanel = (fn: Listener) => {
  listeners.add(fn)
  if (pending) {
    const id = pending
    pending = null
    fn(id)
  }
  return () => { listeners.delete(fn) }
}

/**
 * 「立即同步」跨页触发：
 * 资料库里的「歌单同步」希望直接打开「设置 → 歌单同步 → 立即同步」那个内容选择弹窗，
 * 而不是先停在设置页再让用户手动点「立即同步」。
 * 和 requestOpenSettingPanel 一样，同步面板还没挂载时先排队，挂载后立刻消费。
 */
const syncListeners = new Set<() => void>()
let syncPending = false

/** 请求立即打开「立即同步」的内容选择弹窗 */
export const requestSyncNow = () => {
  if (!syncListeners.size) {
    syncPending = true
    return
  }
  syncListeners.forEach(fn => { fn() })
}

/** 歌单同步面板订阅「立即同步」触发；挂载时会补发排队中的请求 */
export const subscribeSyncNow = (fn: () => void) => {
  syncListeners.add(fn)
  if (syncPending) {
    syncPending = false
    fn()
  }
  return () => { syncListeners.delete(fn) }
}
