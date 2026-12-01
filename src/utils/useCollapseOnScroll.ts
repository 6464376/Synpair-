import { useCallback, useEffect, useRef } from 'react'
import { Animated } from 'react-native'

/**
 * 悬浮条（播放条 / Dock）随滚动方向收缩/展开的共享 hook。
 *
 * 返回：
 *  - collapse: Animated.Value（0 = 展开，1 = 收缩），配合 interpolate 做动画
 *  - expandNow: 手动展开
 *  - collapseNow: 手动收缩
 *  - toggle: 点一下切换展开/收缩（根据当前值判断）
 *
 * 方向约定：scrollDirection('up') 表示往下滚 → 收缩；('down') 表示往上滑 → 展开。
 *
 * 每个调用点（唱片机 / Dock 按键）各创建一个独立的 collapse 值，
 * 实现「各自点击展开」，互不影响。
 */
export const useCollapseOnScroll = () => {
  const collapse = useRef(new Animated.Value(0)).current
  // 当前状态（0 展开 / 1 收缩），用于 toggle 判断
  const stateRef = useRef(0)
  // 手动展开后，抑制 scroll 的收缩指令，直到用户再次明确滚动（回顶）才重新跟随
  const manuallyExpanded = useRef(false)

  const expand = useCallback(() => {
    stateRef.current = 0
    Animated.spring(collapse, { toValue: 0, useNativeDriver: true, friction: 9, tension: 70 }).start()
  }, [collapse])

  const shrink = useCallback(() => {
    stateRef.current = 1
    Animated.spring(collapse, { toValue: 1, useNativeDriver: true, friction: 9, tension: 70 }).start()
  }, [collapse])

  const expandNow = useCallback(() => {
    manuallyExpanded.current = true
    expand()
  }, [expand])

  const collapseNow = useCallback(() => {
    manuallyExpanded.current = false
    shrink()
  }, [shrink])

  /** 点一下切换：收缩 → 展开，展开 → 收缩 */
  const toggle = useCallback(() => {
    if (stateRef.current >= 0.5) {
      expandNow()
    } else {
      collapseNow()
    }
  }, [expandNow, collapseNow])

  useEffect(() => {
    const handle = (direction: 'up' | 'down') => {
      if (direction === 'down') {
        // 回顶 / 向上滑：清除手动展开标记，恢复跟随
        manuallyExpanded.current = false
        expand()
      } else if (!manuallyExpanded.current) {
        // 向下滚：仅在未手动展开时收缩
        shrink()
      }
    }
    global.app_event.on('scrollDirection', handle)
    return () => {
      global.app_event.off('scrollDirection', handle)
    }
  }, [collapse, expand, shrink])

  return { collapse, expandNow, collapseNow, toggle }
}
