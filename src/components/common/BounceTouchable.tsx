import { memo, useRef } from 'react'
import { Animated, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native'

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity)

/**
 * 带「按下回弹」动画的触摸卡：按下时轻微缩小，松手后弹簧回弹（带一点过冲）。
 * 是对 TouchableOpacity 的 1:1 增强——props 完全兼容，仅把 activeOpacity 换成
 * 缩放回弹，点击卡片（歌单 / 设置等）时有明显的「跳动」手感。
 *
 * 全部走原生驱动（transform scale），不会阻塞 JS 线程。
 */
export default memo(({ style, onPress, onLongPress, onPressIn, onPressOut, children, disabled, hitSlop, scaleTo = 0.95, activeOpacity = 1 }: {
  style?: StyleProp<ViewStyle>
  onPress?: () => void
  onLongPress?: () => void
  onPressIn?: () => void
  onPressOut?: () => void
  children?: React.ReactNode
  disabled?: boolean
  hitSlop?: { top?: number, bottom?: number, left?: number, right?: number }
  scaleTo?: number
  activeOpacity?: number
}) => {
  const scale = useRef(new Animated.Value(1)).current

  const handlePressIn = () => {
    Animated.timing(scale, {
      toValue: scaleTo,
      duration: 90,
      useNativeDriver: true,
    }).start()
    onPressIn?.()
  }

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 180,
      useNativeDriver: true,
    }).start()
    onPressOut?.()
  }

  return (
    <AnimatedTouchable
      style={[style, { transform: [{ scale }] }]}
      activeOpacity={activeOpacity}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
    >
      {children}
    </AnimatedTouchable>
  )
})
