import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View, type GestureResponderEvent } from 'react-native'

import { createStyle } from '@/utils/tools'

/**
 * 可拖拽 HSV 调色盘
 *
 * 之前只有「色相 / 明度」两条滑杆 + 预设色块，既不能直接点选颜色，
 * 也没法直观看到饱和度和亮度的组合效果。这里做一个标准 HSV 面板：
 *  - 二维区域：横轴饱和度、纵轴明度（底色是当前色相）
 *  - 下方一条彩虹色相条：点哪取哪
 *  - 圆点指示当前选中的位置
 * 拖动过程中实时回调 onChange，松手回调 onChangeComplete。
 */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const hexToRgb = (hex: string): [number, number, number] => {
  let h = String(hex || '').trim().replace('#', '')
  if (h.length === 3) h = h.split('').map(ch => ch + ch).join('')
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [90, 132, 231]
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

const rgbToHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`

const hsvToRgb = (h: number, s: number, v: number): [number, number, number] => {
  const hh = ((h % 360) + 360) % 360 / 60
  const c = v * s
  const x = c * (1 - Math.abs(hh % 2 - 1))
  const m = v - c
  let r = 0
  let g = 0
  let b = 0
  if (hh < 1) { r = c; g = x } else if (hh < 2) { r = x; g = c } else if (hh < 3) { g = c; b = x } else if (hh < 4) { g = x; b = c } else if (hh < 5) { r = x; b = c } else { r = c; b = x }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255]
}

const hsvToHex = (h: number, s: number, v: number) => {
  const [r, g, b] = hsvToRgb(h, s, v)
  return rgbToHex(r, g, b)
}

const hexToHsv = (hex: string): [number, number, number] => {
  const [r0, g0, b0] = hexToRgb(hex)
  const r = r0 / 255
  const g = g0 / 255
  const b = b0 / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return [h, max === 0 ? 0 : d / max, max]
}

/** 解析 rgba()/rgb()/hex，供渐变条插值 */
const parseColor = (input: string): [number, number, number, number] => {
  const str = String(input).trim()
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(str)
  if (rgba) {
    const parts = rgba[1].split(',').map(v => Number(v.trim()))
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0, parts.length > 3 ? parts[3] : 1]
  }
  const [r, g, b] = hexToRgb(str)
  return [r, g, b, 1]
}

/** 纯 View 色带模拟线性渐变，支持 alpha 变化（RN 没有内置渐变） */
const Fade = memo(({ from, to, horizontal, steps = 22 }: {
  from: string
  to: string
  horizontal?: boolean
  steps?: number
}) => {
  const strips = useMemo(() => {
    const a = parseColor(from)
    const b = parseColor(to)
    return Array.from({ length: steps }, (_, i) => {
      const t = steps === 1 ? 0 : i / (steps - 1)
      const r = Math.round(a[0] + (b[0] - a[0]) * t)
      const g = Math.round(a[1] + (b[1] - a[1]) * t)
      const bl = Math.round(a[2] + (b[2] - a[2]) * t)
      const al = (a[3] + (b[3] - a[3]) * t).toFixed(3)
      return `rgba(${r}, ${g}, ${bl}, ${al})`
    })
  }, [from, to, steps])

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, horizontal ? styles.fadeRow : styles.fadeCol]}
    >
      {strips.map((color, index) => (
        <View
          key={index}
          style={{
            flex: 1,
            backgroundColor: color,
            // 相邻色带叠 1px，避免 Android 取整后露出缝隙
            [horizontal ? 'marginLeft' : 'marginTop']: index === 0 ? 0 : -1,
          }}
        />
      ))}
    </View>
  )
})

const HUE_STEPS = 24

export interface ColorPickerProps {
  /** 当前颜色 #RRGGBB */
  color: string
  /** 拖动过程中实时回调 */
  onChange: (hex: string) => void
  /** 松手后回调（用于落地到设置，避免高频写） */
  onChangeComplete?: (hex: string) => void
  height?: number
  /**
   * 是否响应手势。默认 false：
   * 设置页是上下滚动的列表，调色盘如果一直吃手指，用户想往下滑时会被它拦下来
   * 顺手改了颜色（这就是「拖动取色太容易误触」）。默认锁住，点一下面板显式开启。
   */
  enabled?: boolean
}

export default memo(({ color, onChange, onChangeComplete, height = 168, enabled = false }: ColorPickerProps) => {
  const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(color))
  const [panelW, setPanelW] = useState(0)
  const [hueW, setHueW] = useState(0)
  const lastHex = useRef(color)

  // 外部（预设色块 / HEX 输入）改了颜色时同步回来。
  // 自己拖动产生的新颜色也会走到这里，但 lastHex 已等于 color，直接跳过，避免和拖动打架。
  useEffect(() => {
    if (color === lastHex.current) return
    lastHex.current = color
    setHsv(hexToHsv(color))
  }, [color])

  const emit = useCallback((h: number, s: number, v: number, complete: boolean) => {
    const hex = hsvToHex(h, s, v)
    if (hex === lastHex.current) return
    lastHex.current = hex
    onChange(hex)
    if (complete) onChangeComplete?.(hex)
  }, [onChange, onChangeComplete])

  const handlePanel = useCallback((evt: GestureResponderEvent, complete: boolean) => {
    if (!panelW) return
    const { locationX, locationY } = evt.nativeEvent
    const s = clamp(locationX / panelW, 0, 1)
    const v = clamp(1 - locationY / height, 0, 1)
    setHsv([hsv[0], s, v])
    emit(hsv[0], s, v, complete)
  }, [panelW, height, hsv, emit])

  const handleHue = useCallback((evt: GestureResponderEvent, complete: boolean) => {
    if (!hueW) return
    const h = clamp(evt.nativeEvent.locationX / hueW, 0, 1) * 359
    setHsv([h, hsv[1], hsv[2]])
    emit(h, hsv[1], hsv[2], complete)
  }, [hueW, hsv, emit])

  const pure = hsvToHex(hsv[0], 1, 1)
  const thumbX = hsv[1] * panelW
  const thumbY = (1 - hsv[2]) * height
  const hueX = hsv[0] / 359 * hueW

  return (
    <View>
      <View
        style={[styles.panel, { height, backgroundColor: pure }]}
        onLayout={e => { setPanelW(e.nativeEvent.layout.width) }}
        onStartShouldSetResponder={() => enabled}
        onMoveShouldSetResponder={() => enabled}
        onStartShouldSetResponderCapture={() => enabled}
        onMoveShouldSetResponderCapture={() => enabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={e => { if (enabled) handlePanel(e, true) }}
        onResponderMove={e => { handlePanel(e, false) }}
        onResponderRelease={e => { handlePanel(e, true) }}
      >
        <Fade from="rgba(255,255,255,1)" to="rgba(255,255,255,0)" horizontal />
        <Fade from="rgba(0,0,0,0)" to="rgba(0,0,0,1)" />
        {panelW > 0
          ? (
              <View
                pointerEvents="none"
                style={[styles.thumb, {
                  left: clamp(thumbX - 10, -1, panelW - 19),
                  top: clamp(thumbY - 10, -1, height - 19),
                  backgroundColor: hsvToHex(hsv[0], hsv[1], hsv[2]),
                }]}
              />
            )
          : null}
      </View>

      <View
        style={styles.hueBar}
        onLayout={e => { setHueW(e.nativeEvent.layout.width) }}
        onStartShouldSetResponder={() => enabled}
        onMoveShouldSetResponder={() => enabled}
        onStartShouldSetResponderCapture={() => enabled}
        onMoveShouldSetResponderCapture={() => enabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={e => { if (enabled) handleHue(e, true) }}
        onResponderMove={e => { handleHue(e, false) }}
        onResponderRelease={e => { handleHue(e, true) }}
      >
        {Array.from({ length: HUE_STEPS }, (_, i) => (
          <View
            key={i}
            style={{ flex: 1, backgroundColor: hsvToHex(i * (360 / HUE_STEPS), 1, 1) }}
          />
        ))}
        {hueW > 0
          ? <View pointerEvents="none" style={[styles.hueThumb, { left: clamp(hueX - 6, 0, hueW - 12) }]} />
          : null}
      </View>
    </View>
  )
})

const styles = createStyle({
  panel: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  fadeRow: {
    flexDirection: 'row',
  },
  fadeCol: {
    flexDirection: 'column',
  },
  thumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.28,
    shadowRadius: 3,
    elevation: 4,
  },
  hueBar: {
    height: 22,
    marginTop: 10,
    borderRadius: 11,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  hueThumb: {
    position: 'absolute',
    top: -2,
    bottom: -2,
    width: 12,
    borderRadius: 6,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
})
