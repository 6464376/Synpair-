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
  items: readonly SourceSegmentItem[]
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
 * 各平台品牌色：选中与未选中都带品牌色，一眼能认。
 * action -> 品牌主色
 */
const BRAND_COLOR: Record<string, string> = {
  kw: '#FF7A1A', // 酷我：橙
  wy: '#E53935', // 网易：红
  kg: '#3D8BFF', // 酷狗：蓝
  tx: '#2ECC71', // 企鹅：绿
  mg: '#FF5A8C', // 咪咕：粉
  qs: '#00C2A8', // 汽水：青绿
  bd: '#7C5CFF', // 百度：蓝紫
}

/** 给 hex 颜色加 alpha（转成 rgba） */
const withAlpha = (hex: string, alpha: number): string => {
  const h = hex.replace('#', '')
  const r = parseInt(h.substring(0, 2), 16)
  const g = parseInt(h.substring(2, 4), 16)
  const b = parseInt(h.substring(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/**
 * 音源分段控件：一整段圆角底槽 + 选中段滑动高亮，点一下直接切平台。
 *
 * 每个平台用各自的品牌色区分；选中的平台品牌色滑块 + 高饱和文字，
 * 未选中的平台用淡化的品牌色文字。
 *
 * 自适应两种形态：
 * 1. 均分分段：音源少时均分铺满整行，滑块平滑滑动、精确对齐。
 * 2. 横向滚动胶囊：音源多放不下时降级为可横向滚动，平台名永远完整。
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

  // 单段「可容纳的最小字号」对应的宽度：宁可缩字号也不截断。
  const minFontSize = 9

  // 均分宽度（正确扣除 track 自身 padding GAP*2）
  const dividedWidth = useMemo(() => {
    if (items.length < 2) return 0
    const width = effectiveWidth || 375
    const inner = width - horizontalPadding * 2 - GAP * 2
    return Math.floor((inner - GAP * (items.length - 1)) / items.length)
  }, [items.length, effectiveWidth, horizontalPadding])

  // 最长的音源名（按字符数），决定均分后每段文字是否需要缩字号
  const maxChars = useMemo(
    () => items.reduce((m, s) => Math.max(m, s.label.length), 0),
    [items],
  )

  // 均分后每段可用文字宽度（扣除左右 8px 内边距）
  const textWidth = Math.max(0, dividedWidth - 16)

  // 均分时该用什么字号：默认 fontSize；放不下最长名就按比例缩小（但不低于 minFontSize）
  const renderFontSize = useMemo(() => {
    if (textWidth <= 0) return fontSize
    const need = maxChars * fontSize
    if (need <= textWidth) return fontSize
    const scaled = Math.floor(textWidth / maxChars)
    return Math.max(minFontSize, Math.min(fontSize, scaled))
  }, [textWidth, maxChars, fontSize, minFontSize])

  // 是否降级为横向滚动：只有均分后连「最小字号 + 1 字也放不下」时才滚动
  const scrollable = items.length >= 2 && dividedWidth < (minFontSize + 16)

  // 每段实际宽度：均分用 dividedWidth；横向滚动按最长文字自适应
  const segmentWidth = scrollable
    ? Math.max(minFontSize * maxChars + 16, 56)
    : dividedWidth

  const activeIndex = items.findIndex(s => s.action === active)

  // 滑块位移：均分模式下 item 依次相邻，第 n 个 item 左边距 = GAP + n*(segmentWidth + GAP)
  // thumb 自身 left=GAP 已对齐第一个 item，故 translateX = n*(segmentWidth + GAP)。
  // 用 spring 平滑滑动，视觉上滑块精确跟随。
  useEffect(() => {
    if (segmentWidth <= 0) return
    const to = Math.max(0, activeIndex) * (segmentWidth + GAP)
    Animated.spring(slide, {
      toValue: to,
      useNativeDriver: true,
      friction: 8,
      tension: 90,
    }).start()
  }, [activeIndex, segmentWidth, slide])

  if (items.length < 2 || segmentWidth <= 0) return null

  const renderItem = (item: SourceSegmentItem) => {
    const isActive = item.action === active
    const brand = BRAND_COLOR[item.action] || c.accent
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
          size={scrollable ? fontSize : renderFontSize}
          color={isActive ? brand : withAlpha(brand, 0.55)}
          style={isActive ? styles.textActive : styles.text}
          numberOfLines={1}
          adjustsFontSizeToFit={!scrollable}
          minimumFontScale={scrollable ? 1 : minFontSize / fontSize}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    )
  }

  const activeBrand = BRAND_COLOR[items[activeIndex]?.action] || c.accent

  const track = (
    <View style={[styles.track, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }, !scrollable ? styles.trackFill : null]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            width: segmentWidth,
            backgroundColor: withAlpha(activeBrand, 0.18),
            borderColor: activeBrand,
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
    gap: GAP,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // 均分模式下撑满整行，让每段按 dividedWidth 均分铺满；
  // 横向滚动模式不加此样式，保持内容自适应宽度。
  trackFill: {
    alignSelf: 'stretch',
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
    fontWeight: '800',
  },
})
