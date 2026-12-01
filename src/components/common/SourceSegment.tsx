import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, StyleSheet, TouchableOpacity, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'

import Text from './Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

const GAP = 4

export interface SourceSegmentItem {
  label: string
  action: string
}

interface Props {
  /** 音源列表（已 i18n 化后的 { label, action }） */
  items: Readonly<Array<SourceSegmentItem>>
  /** 当前选中音源 */
  active: string
  /** 点某段时回调（传入 action） */
  onChange: (action: string) => void
  /** 可用宽度（不传则用 onLayout 实测，自适应父容器） */
  containerWidth?: number
  /** 外层左右 padding（默认 15） */
  horizontalPadding?: number
  /** 音源文案字号 */
  fontSize?: number
  /** 整段底槽高度 */
  height?: number
  /** 额外样式 */
  style?: StyleProp<ViewStyle>
}

/**
 * 音源分段控件：一整段圆角底槽，音源均分宽度，选中的那一段有一块高亮滑块，
 * 用 Animated.spring 平滑滑动到位。点任一段直接切换平台（不弹窗）。
 * 「现在就听」和「搜索」共用，保证风格统一。
 */
export default function SourceSegment({
  items,
  active,
  onChange,
  containerWidth = 375,
  horizontalPadding = 15,
  fontSize = 13,
  height = 30,
  style,
}: Props) {
  const c = useParallaxColors()
  const slide = useRef(new Animated.Value(0)).current
  // 实测宽度：优先用 onLayout 拿到容器真实宽度，再均分；没拿到时退回 containerWidth
  const [measuredWidth, setMeasuredWidth] = useState(0)

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width)
    if (w > 0 && w !== measuredWidth) setMeasuredWidth(w)
  }

  const effectiveWidth = measuredWidth || containerWidth

  const segmentWidth = useMemo(() => {
    if (items.length < 2) return 0
    const width = effectiveWidth || 375
    return Math.round((width - horizontalPadding * 2 - GAP * (items.length - 1)) / items.length)
  }, [items.length, effectiveWidth, horizontalPadding])

  const activeIndex = items.findIndex(s => s.action === active)

  useEffect(() => {
    if (segmentWidth <= 0) return
    Animated.spring(slide, {
      toValue: Math.max(0, activeIndex) * (segmentWidth + GAP),
      useNativeDriver: true,
      friction: 8,
      tension: 90,
    }).start()
  }, [activeIndex, segmentWidth, slide])

  if (items.length < 2 || segmentWidth <= 0) return null

  return (
    <View style={[styles.rail, { paddingHorizontal: horizontalPadding }, style]} onLayout={onLayout}>
      <View style={[styles.track, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: segmentWidth,
              backgroundColor: c.accentSoft,
              borderColor: c.accent,
              transform: [{ translateX: slide }],
            },
          ]}
        />
        {items.map(item => {
          const isActive = item.action === active
          return (
            <TouchableOpacity
              key={String(item.action)}
              style={[styles.item, { width: segmentWidth, height }]}
              activeOpacity={0.7}
              onPress={() => { if (item.action !== active) onChange(item.action) }}
              accessibilityRole="button"
              accessibilityLabel={`切换到 ${item.label}`}
              accessibilityState={{ selected: isActive }}
            >
              <Text
                size={fontSize}
                color={isActive ? c.accentText : c.label2}
                style={isActive ? styles.textActive : styles.text}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

const styles = createStyle({
  rail: {
    paddingTop: 2,
    paddingBottom: 10,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: GAP,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    top: GAP,
    bottom: GAP,
    left: GAP,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontWeight: '600',
  },
  textActive: {
    fontWeight: '700',
  },
})
