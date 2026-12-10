import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Animated,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'

import { useTheme } from '@/store/theme/hook'

/**
 * Synpair 自定义滚动条（玻璃小胶囊）
 *
 * 原生 Android 滚动条是一条又粗又实心的灰条，和玻璃拟态完全不搭。
 * 这里把原生条关掉（showsVerticalScrollIndicator={false}），自己画一条：
 *  - 4.5px 细胶囊，圆角全包，靛蓝半透明（深色模式转为浅蓝）；
 *  - 只在滚动时淡入，停手 0.9s 后淡出，不长期占用视线；
 *  - 位置用 Animated.Value 直接 setValue，跟随手指无延迟，且不触发 JS 重渲染；
 *  - 长度按「可视高度 / 内容高度」等比换算，最短 36px，长列表也不会细成一根线。
 *
 * 用法（外层必须是一个 flex:1 的 View，滚动条绝对定位在它里面）：
 *   const bar = useGlassScrollBar()
 *   <View style={{ flex: 1 }}>
 *     <FlatList {...bar.handlers} showsVerticalScrollIndicator={false} ... />
 *     {bar.scrollBar}
 *   </View>
 */
export interface GlassScrollBarOptions {
  /** 滑块宽度 */
  width?: number
  /** 滑块最短长度 */
  minLength?: number
  /** 停手后多久淡出（ms） */
  fadeDelay?: number
  /** 距容器右边的距离 */
  right?: number
}

interface ScrollMetrics {
  viewport: number
  content: number
}

export const useGlassScrollBar = ({
  width = 4.5,
  minLength = 36,
  fadeDelay = 900,
  right = 2,
}: GlassScrollBarOptions = {}) => {
  const theme = useTheme()
  const [metrics, setMetrics] = useState<ScrollMetrics>({ viewport: 0, content: 0 })
  const offset = useRef(new Animated.Value(0)).current
  const opacity = useRef(new Animated.Value(0)).current
  const metricsRef = useRef(metrics)
  metricsRef.current = metrics
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 滚动条当前是否可见：避免每帧滚动都 stopAnimation + 新建 timing（明显的每帧浪费） */
  const shownRef = useRef(false)

  useEffect(() => {
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [])

  const reveal = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    // 只有「隐藏 → 显示」这一次才启动淡入动画；滚动过程中仅重置淡出计时器
    if (!shownRef.current) {
      shownRef.current = true
      opacity.stopAnimation()
      Animated.timing(opacity, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }).start()
    }
    hideTimer.current = setTimeout(() => {
      shownRef.current = false
      Animated.timing(opacity, {
        toValue: 0,
        duration: 380,
        useNativeDriver: true,
      }).start()
    }, fadeDelay)
  }, [fadeDelay, opacity])

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { viewport, content } = metricsRef.current
    const maxScroll = content - viewport
    if (maxScroll <= 1 || viewport <= 0) return
    const thumbLength = Math.min(viewport, Math.max(minLength, viewport * (viewport / content)))
    const travel = Math.max(0, viewport - thumbLength)
    const ratio = Math.min(1, Math.max(0, e.nativeEvent.contentOffset.y / maxScroll))
    offset.setValue(ratio * travel)
    reveal()
  }, [minLength, offset, reveal])

  const onContentSizeChange = useCallback((_w: number, h: number) => {
    setMetrics(prev => Math.abs(prev.content - h) < 1 ? prev : { ...prev, content: h })
  }, [])

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height
    setMetrics(prev => Math.abs(prev.viewport - h) < 1 ? prev : { ...prev, viewport: h })
  }, [])

  const scrollable = metrics.content - metrics.viewport > 1 && metrics.viewport > 0
  const thumbLength = scrollable
    ? Math.min(metrics.viewport, Math.max(minLength, metrics.viewport * (metrics.viewport / metrics.content)))
    : 0

  const scrollBar = scrollable
    ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right,
            top: 0,
            width,
            height: thumbLength,
            borderRadius: width,
            backgroundColor: theme.isDark ? 'rgba(170, 196, 255, 0.55)' : 'rgba(90, 132, 231, 0.42)',
            opacity,
            transform: [{ translateY: offset }],
          }}
        />
      )
    : null

  return {
    handlers: { onScroll, onContentSizeChange, onLayout },
    scrollBar,
  }
}

export default useGlassScrollBar
