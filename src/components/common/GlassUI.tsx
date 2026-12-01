import { memo, useMemo } from 'react'
import { StyleSheet, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native'

import Text from './Text'
import { Icon } from './Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { GlassFrost } from '@/components/common/GlassBlur'
import { createStyle } from '@/utils/tools'

/**
 * Synpair 内容页通用玻璃组件
 * 统一大标题、圆角卡片、胶囊 chip、分组标题、图标方块，
 * 让「排行榜 / 资料库 / 现在就听 / 搜索」不再出现洛雪原生直角布局。
 */

export const GlassCard = memo(({ children, style, padded }: {
  children?: React.ReactNode
  style?: StyleProp<ViewStyle>
  padded?: boolean
}) => {
  const c = useParallaxColors()
  return (
    <View style={[
      styles.card,
      padded ? styles.cardPadded : null,
      {
        backgroundColor: c.glassCard,
        borderColor: c.glassBorder,
        shadowColor: c.glassShadow,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.20,
        shadowRadius: 22,
      },
      style,
    ]}>
      {/* 顶部高光 + 顶部泛光：磨砂玻璃的两层反光 */}
      <View style={[styles.cardSheen, { backgroundColor: c.glassHighlight }]} pointerEvents="none" />
      <View style={[styles.cardGlow, { backgroundColor: c.glassStrong }]} pointerEvents="none" />
      <GlassFrost />
      {children}
    </View>
  )
})

export const PageHeader = memo(({ title, subtitle, icon, color, right, style }: {
  title: string
  subtitle?: string
  icon?: string
  color?: string
  right?: React.ReactNode
  style?: StyleProp<ViewStyle>
}) => {
  const c = useParallaxColors()
  return (
    <View style={[styles.header, style]}>
      <View style={styles.headerText}>
        <Text size={29} color={c.label} style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text size={12.5} color={c.label2} style={styles.headerSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {
        right ?? (icon
          ? (
            <View style={[styles.headerTile, { backgroundColor: color ?? c.accent }]}>
              <Icon name={icon} size={19} color="#fff" />
            </View>
            )
          : null)
      }
    </View>
  )
})

export const SectionTitle = memo(({ title, action, onAction }: {
  title: string
  action?: string
  onAction?: () => void
}) => {
  const c = useParallaxColors()
  return (
    <View style={styles.sectionRow}>
      <Text size={18} color={c.label} style={styles.sectionTitle} numberOfLines={1}>{title}</Text>
      {action
        ? (
          <TouchableOpacity onPress={onAction} activeOpacity={0.6} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={styles.sectionAction}>
            <Text size={12.5} color={c.accentText} style={styles.sectionActionText}>{action}</Text>
            <Icon name="chevron-right" size={11} color={c.accentText} />
          </TouchableOpacity>
          )
        : null}
    </View>
  )
})

export const Chip = memo(({ label, active, dotColor, onPress, onLongPress, style }: {
  label: string
  active?: boolean
  dotColor?: string
  onPress?: () => void
  onLongPress?: () => void
  style?: StyleProp<ViewStyle>
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? c.accentSoft : c.glassCard,
          borderColor: active ? c.accent : c.glassBorderSoft,
        },
        style,
      ]}
    >
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text size={13} color={active ? c.accentText : c.label2} style={active ? styles.chipTextActive : undefined} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
})

/** 圆形毛玻璃图标按钮 */
export const RoundButton = memo(({ icon, onPress, size = 36, color, style, label }: {
  icon: string
  onPress?: () => void
  size?: number
  color?: string
  style?: StyleProp<ViewStyle>
  label?: string
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.glassCard,
        borderColor: c.glassBorderSoft,
      }, styles.roundBtn, style]}
    >
      <Icon name={icon} size={size * 0.44} color={color ?? c.label2} />
    </TouchableOpacity>
  )
})

/** 图标方块（列表 / 卡片左侧） */
export const IconTile = memo(({ icon, color, size = 34, badge, iconColor = '#fff' }: {
  icon?: string
  color: string
  size?: number
  badge?: string
  /** 图标/字母颜色：淡色底上要用同色系深色，不能一律白字 */
  iconColor?: string
}) => {
  return (
    <View style={[styles.iconTile, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: color }]}>
      {badge
        ? <Text size={size * 0.32} color={iconColor} style={styles.iconBadge}>{badge}</Text>
        : icon ? <Icon name={icon} size={size * 0.52} color={iconColor} /> : null}
    </View>
  )
})

/** 通用页面行：图标方块 + 标题/副标题 + 右侧箭头 */
export const GlassRow = memo(({ icon, badge, color, title, subtitle, onPress, right, last }: {
  icon?: string
  badge?: string
  color: string
  title: string
  subtitle?: string
  onPress?: () => void
  right?: React.ReactNode
  last?: boolean
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity activeOpacity={0.6} onPress={onPress} style={[styles.row, last ? null : { borderBottomColor: c.separator }]}>
      <IconTile icon={icon} badge={badge} color={color} />
      <View style={styles.rowText}>
        <Text size={15} color={c.label} style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text size={11.5} color={c.label3} style={styles.rowSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right ?? <Icon name="chevron-right" size={13} color={c.chevron} />}
    </TouchableOpacity>
  )
})

const hexToRgb = (hex: string): [number, number, number] => {
  const value = hex.replace('#', '')
  const full = value.length === 3
    ? value.split('').map(c => c + c).join('')
    : value
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ]
}

/**
 * 纯 View 实现的竖向渐变（项目没有引入原生渐变库）
 * 用 16 条等高色带插值，视觉上等价于线性渐变，且不会增加原生依赖。
 */
export const GradientFill = memo(({ from, to, steps = 12, style }: {
  from: string
  to: string
  steps?: number
  style?: StyleProp<ViewStyle>
}) => {
  const strips = useMemo(() => {
    const a = hexToRgb(from)
    const b = hexToRgb(to)
    return Array.from({ length: steps }, (_, i) => {
      const t = steps === 1 ? 0 : i / (steps - 1)
      const r = Math.round(a[0] + (b[0] - a[0]) * t)
      const g = Math.round(a[1] + (b[1] - a[1]) * t)
      const bl = Math.round(a[2] + (b[2] - a[2]) * t)
      return `rgb(${r}, ${g}, ${bl})`
    })
  }, [from, to, steps])

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.gradient, style]}>
      {strips.map((color, index) => (
        // 每条都向上重叠 1px：相邻色带在 Android 上取整后会留下 1px 缝隙，
        // 露出下面的白底，卡片上就会出现几道莫名其妙的横线。
        <View
          key={index}
          style={{ flex: 1, backgroundColor: color, marginTop: index === 0 ? 0 : -1 }}
        />
      ))}
    </View>
  )
})

const styles = createStyle({
  gradient: {
    overflow: 'hidden',
  },
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    // 关键：磨砂雾层（GlassFrost）和高光层都是绝对定位铺满整卡，
    // 没有 overflow:hidden 时它们会画出直角、盖在圆角卡片四角上，导致「四角不圆润有角」。
    overflow: 'hidden',
  },
  cardSheen: {
    position: 'absolute',
    left: 14,
    right: 14,
    top: 0,
    height: 1.6,
    opacity: 1,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  cardGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 34,
    // 这层是纯白泛光，太厚会把卡片染回白板，压到很淡只留反光
    opacity: 0.10,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  cardPadded: {
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
    paddingBottom: 14,
    paddingTop: 2,
  },
  headerText: {
    flex: 1,
    paddingRight: 10,
  },
  headerTitle: {
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  headerSub: {
    marginTop: 3,
    letterSpacing: 0.2,
  },
  headerTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 10,
  },
  sectionTitle: {
    flex: 1,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  sectionActionText: {
    fontWeight: '600',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipTextActive: {
    fontWeight: '700',
  },
  dot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
  },
  roundBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconTile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
  },
  rowSub: {
    marginTop: 2,
  },
})
