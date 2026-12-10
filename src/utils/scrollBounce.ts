import { useRef } from 'react'
import { Animated, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'

/**
 * 「划到顶 / 到底轻轻弹一下」的边界回弹（Android 没有 iOS 那种橡皮筋，
 * 这里在松手 / 惯性结束时检测是否停在边界，触发一次容器 translateY 位移回弹）。
 *
 * 全部走原生驱动（transform translateY），不阻塞 JS 线程。
 *
 * 用法：
 *   const { bounceY, onScrollEndDrag, onMomentumScrollEnd } = useScrollBoundaryBounce()
 *   <Animated.View style={{ transform: [{ translateY: bounceY }] }}>
 *     <AnimatedFlatList ... onScrollEndDrag={onScrollEndDrag} onMomentumScrollEnd={onMomentumScrollEnd} />
 *   </Animated.View>
 *
 * 说明：只在「滚动结束且正好停在顶部/底部」时才弹，滚动过程中不弹；
 * 内容不满一屏时不弹底部（maxY<=0），避免进入页面就莫名弹一下。
 */
export const useScrollBoundaryBounce = () => {
  const bounceY = useRef(new Animated.Value(0)).current
  const lastBounceAtRef = useRef(0)

  const fire = (direction: 'top' | 'bottom') => {
    const now = Date.now()
    // 松手和惯性结束可能接连触发，做时间消抖，避免连弹两下
    if (now - lastBounceAtRef.current < 260) return
    lastBounceAtRef.current = now
    const to = direction === 'top' ? 10 : -10
    Animated.sequence([
      Animated.timing(bounceY, { toValue: to, duration: 90, useNativeDriver: true }),
      Animated.spring(bounceY, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
    ]).start()
  }

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const maxY = contentSize.height - layoutMeasurement.height
    if (contentOffset.y <= 1) {
      fire('top')
    } else if (maxY > 0 && contentOffset.y >= maxY - 1) {
      fire('bottom')
    }
  }

  return { bounceY, onScrollEndDrag: handleScrollEnd, onMomentumScrollEnd: handleScrollEnd }
}
