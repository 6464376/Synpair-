import { useMemo } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'

interface Props {
  /** 顶部渐变带高度 */
  topHeight?: number
  /** 底部渐变带高度 */
  bottomHeight?: number
  style?: StyleProp<ViewStyle>
}

/** 把 rgba(255,255,255,0.30) 这类带 alpha 的字符串解析成 [r,g,b,a] */
const parseRgba = (color: string): [number, number, number, number] => {
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])]
  // 支持 #RGB / #RRGGBB
  const h = color.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return [r, g, b, 1]
}

/**
 * 列表边缘「渐进雾化」遮罩（参考 ProNotes 的 Haze 边缘淡出观感）。
 *
 * 用纯 View + 透明度渐变（rgba 色带插值），顶部从「实底色」逐渐透明、
 * 底部从透明逐渐「实底色」，让滚动到边缘的列表项像被雾淡出一样隐去，
 * 比硬切一条线更柔和。pointerEvents 穿透，零手势拦截、零原生依赖。
 *
 * 「实底色」取 groupedBg（浅色 #F1F4FB / 深色 #000000，均为不透明色），
 * 因为页面背景本身是半透明毛玻璃，只有不透明近似色才能真的「盖住」内容。
 */
export default function ScrollEdgeFade({ topHeight = 40, bottomHeight = 48, style }: Props) {
  const c = useParallaxColors()
  const theme = useTheme()
  const solid = c.groupedBg || (theme.isDark ? '#000000' : '#F1F4FB')

  const [r, g, b] = useMemo(() => parseRgba(solid), [solid])

  const makeStrip = (top: boolean, height: number) => {
    const steps = 10
    const strips = Array.from({ length: steps }, (_, i) => {
      // 顶部：alpha 从 1 递减到 0；底部：从 0 递增到 1
      const t = i / (steps - 1)
      const alpha = top ? 1 - t : t
      return { color: `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})` }
    })
    return (
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          [top ? 'top' : 'bottom']: 0,
          height,
          overflow: 'hidden',
        }}
      >
        {strips.map((s, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              backgroundColor: s.color,
              // 相邻色带重叠 1px，避免 Android 取整后露出 1px 缝隙
              marginTop: i === 0 ? 0 : -1,
            }}
          />
        ))}
      </View>
    )
  }

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      {makeStrip(true, topHeight)}
      {makeStrip(false, bottomHeight)}
    </View>
  )
}
