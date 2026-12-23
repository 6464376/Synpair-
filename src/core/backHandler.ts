import commonState from '@/store/common/state'
import { setNavActiveId, exitApp } from '@/core/common'
import { toast } from '@/utils/tools'
import { isFullscreenLyricBlockingBack } from '@/utils/fullscreenLyricGuard'

/**
 * 全局返回键调度器
 *
 * 项目使用 react-native-navigation，原生栈只有 Home + 二级页两层，
 * 而设置子页、歌单展开页等"三级窗口"只是页面内状态，不在原生栈里，
 * 导致按返回键时直接退出到桌面。
 *
 * 这里统一收口：
 *   1) 先询问页面内拦截器（弹窗 / 下钻 / 设置子页），命中即消费；
 *   2) 还有原生二级页时返回 false，交给 RNN 逐级 pop；
 *   3) 只剩主页且不在首页标签时，先回到首页标签；
 *   4) 已在首页标签，双击才退出（带清理）。
 */

export interface BackInterceptor {
  /** 数字越大越先处理 */
  priority: number
  /** 返回 true 表示已消费本次返回 */
  handle: () => boolean
}

const interceptors = new Set<BackInterceptor>()

export const registerBackInterceptor = (interceptor: BackInterceptor): (() => void) => {
  interceptors.add(interceptor)
  return () => { interceptors.delete(interceptor) }
}

let lastExitPress = 0

export const handleHardwareBack = (): boolean => {
  // 全屏歌词打开/关闭窗口内，返回键只用于退出全屏，不能穿透让 RNN 把播放详情页 pop 掉
  if (isFullscreenLyricBlockingBack()) return true

  // 1) 页面内拦截器，按优先级从高到低
  const sorted = Array.from(interceptors).sort((a, b) => b.priority - a.priority)
  for (const interceptor of sorted) {
    try {
      if (interceptor.handle()) return true
    } catch (err) {
      console.warn('[backHandler] interceptor error', err)
    }
  }

  // 2) 还有原生二级页 -> 交给 RNN 逐级 pop（不要 popToRoot）
  const componentIds = Object.keys(commonState.componentIds)
  if (componentIds.length > 1) return false

  // 3) 只剩主页：先回到首页标签，而不是直接退出
  if (commonState.navActiveId !== 'nav_search') {
    setNavActiveId('nav_search')
    return true
  }

  // 4) 已在首页标签：2 秒内双击才退出
  const now = Date.now()
  if (now - lastExitPress < 2000) {
    exitApp('BackButton')
  } else {
    lastExitPress = now
    toast('再按一次退出', 'short')
  }
  return true
}
