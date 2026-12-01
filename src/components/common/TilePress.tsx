/**
 * 磁贴按压反馈外壳（移植自 Daycans/lx-music-mobile-metro，Apache-2.0）
 *
 * 替代 TouchableOpacity 的透明度变化：按下时内容层略微缩小再回弹，
 * 符合 Metro / Windows Phone 的 Tilt 反馈规范。Pressable 在外、Animated.View 在内，
 * 触摸区域固定不随缩放变化；只动 transform: scale，走原生驱动。
 */
import { memo, useRef } from 'react'
import { Animated, Easing, Pressable } from 'react-native'
import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'

const DOWN_SCALE = 0.96
const DOWN_DURATION = 83
const UP_DURATION = 167
const easeOut = Easing.bezier(0, 0, 0, 1)

export default memo(({ onPress, onLongPress, style, children, disabled, hitSlop, activeOpacity }: {
  onPress?: () => void
  onLongPress?: () => void
  style?: StyleProp<ViewStyle>
  children: ReactNode
  disabled?: boolean
  hitSlop?: number
  /** 保留字段以兼容 TouchableOpacity 的调用点，此处忽略 */
  activeOpacity?: number
}) => {
  const scale = useRef(new Animated.Value(1)).current
  const press = (toValue: number, duration: number) => {
    Animated.timing(scale, {
      toValue,
      duration,
      easing: easeOut,
      useNativeDriver: true,
    }).start()
  }
  return (
    <Pressable
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => { press(DOWN_SCALE, DOWN_DURATION) }}
      onPressOut={() => { press(1, UP_DURATION) }}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  )
})
