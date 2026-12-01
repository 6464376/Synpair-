import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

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
 * 音源分段控件：一整段圆角底槽 + 选中段滑动高亮，点一下直接切平台。
 *
 * 自适应两种形态：
 * 1. 均分分段：音源少、每段能完整放下文字时，均分铺满整行，滑块平滑滑动。
 * 2. 横向滚动胶囊：音源多、均分后文字会被截断（如 4 字中文名）时，
 *    自动降级为「每段按文字自适应宽度 + 可横向滚动」，保证平台名永远完整显示。
 *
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
  const [measuredWidth, setMeasuredWidth] = useState(0)

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width)
    if (w > 0 && w !== measuredWidth) setMeasuredWidth(w)
  }

  const effectiveWidth = measuredWidth || containerWidth

  // 单段最小宽度：4 字中文名 + 左右内边距，保证文字不被截断。
  // 粗略估算：中文约 1 字 = fontSize px，4 字 = 4*fontSize，再加 24px 内边距。
  const minSegmentWidth = fontSize * 4 + 24

  // 均分宽度（正确扣除 track 自身 padding GAP*2 和 rail 的 horizontalPadding）
  const dividedWidth = useMemo(() => {
    if (items.length < 2) return 0
    const width = effectiveWidth || 375
    const inner = width - horizontalPadding * 2 - GAP * 2
    return Math.floor((inner - GAP * (items.length - 1)) / items.length)
  }, [items.length, effectiveWidth, horizontalPadding])

  // 是否够均分：均分后每段 >= 最小宽度，就均分；否则横向滚动
  const scrollable = items.length >= 2 && dividedWidth < minSegmentWidth

  // 每段实际宽度：均分用 dividedWidth；横向滚动按文字自适应（4字 + 内边距）
  const segmentWidth = scrollable ? minSegmentWidth : dividedWidth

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

  const renderItem = (item: SourceSegmentItem) => {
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
  }

  const track = (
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
      {items.map(renderItem)}
    </View>
  )

  return (
    <View style={[styles.rail, { paddingHorizontal: horizontalPadding }, style]} onLayout={onLayout}>
      {scrollable
        ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.scrollContent}
            >
              {track}
            </ScrollView>
          )
        : track}
    </View>
  )
}

const styles = createStyle({
  rail: {
    paddingTop: 2,
    paddingBottom: 10,
  },
  scrollContent: {
    flexGrow: 0,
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
