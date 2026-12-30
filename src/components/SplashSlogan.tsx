import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  ImageBackground,
  StyleSheet,
  View,
} from 'react-native'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { DEFAULT_SLOGANS } from '@/config/splashSlogans'
import { toImageUri } from '@/utils/fs'

const BRAND = 'Synpair'
// 基础停留时长（文案读完后的最小整屏停留），作为「最低时长」
const DURATION_MIN = 1900
// 每个字打出来的间隔（与「设置 → 开屏文案」预览完全一致，节奏均匀）
const TYPE_INTERVAL = 55
// 文案全部浮现后的收尾缓冲
const TAIL_HOLD = 700
// 品牌区整体淡入时长
const CONTENT_FADE = 500
// 品牌区淡入完成后，延迟多久开始逐字浮现
const REVEAL_DELAY = 150
// 整屏淡出时长
const FADE = 520

// slogan 垂直位置：距底部百分比（由设置项精确控制，默认 25）
const BOTTOM_MIN = 0
const BOTTOM_MAX = 60
// slogan 速度：设置项存百分比（100 = 1.0×），换算成 0.5×~2× 的倍率
const SPEED_MIN = 0.5
const SPEED_MAX = 2
const speedFromSetting = (raw: unknown) => {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return 1
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, n / 100))
}

/**
 * 冷启动窗口到 JS 首帧之间、以及背景图解码完成之前，都必须有一层不透明的品牌底色。
 */
const SPLASH_BG = '#EEF3FC'

/**
 * slogan 打字机效果：
 * 一个原生驱动的总进度（master 0→1）按固定节奏匀速推进，每个字符/光标的位置
 * 通过 master.interpolate 做「阶梯式」切换——字符到点瞬间出现（不是淡入），
 * 光标紧跟在最后一个已打出的字后面闪烁。整段动画跑在原生线程，JS 只在启动时
 * 编排一次，冷启动 JS 忙也不会卡顿或「一块一块」蹦字。
 */
const Slogan = memo(({ slogan, startDelay, interval }: {
  slogan: string
  startDelay: number
  interval: number
}) => {
  const chars = useMemo(() => Array.from(slogan), [slogan])
  const master = useRef(new Animated.Value(0)).current
  const blink = useRef(new Animated.Value(1)).current

  const { charOpacities, caretOpacities } = useMemo(() => {
    const n = chars.length
    if (!n) return { charOpacities: [], caretOpacities: [] }
    const eps = 0.0001
    // 第 i 个字在 master = i / n 处出现
    const charOpacities = chars.map((_, i) => {
      const r = i / n
      return master.interpolate({
        inputRange: [r, r + eps],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      })
    })
    // 光标 i 位于第 i 个字后面：从第 i 个字出现时显示，到第 i+1 个字出现时切走
    const caretOpacities = chars.map((_, i) => {
      const r = i / n
      if (i === n - 1) {
        return master.interpolate({
          inputRange: [r, r + eps],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        })
      }
      const next = (i + 1) / n
      return master.interpolate({
        inputRange: [r, r + eps, next, next + eps],
        outputRange: [0, 1, 1, 0],
        extrapolate: 'clamp',
      })
    })
    return { charOpacities, caretOpacities }
  }, [chars, master])

  useEffect(() => {
    if (!chars.length) return
    master.setValue(0)
    blink.setValue(1)

    const typing = Animated.timing(master, {
      toValue: 1,
      duration: Math.max(1, chars.length * interval),
      easing: Easing.linear,
      delay: startDelay,
      useNativeDriver: true,
    })
    typing.start()

    const blinkLoop = Animated.loop(Animated.sequence([
      Animated.timing(blink, { toValue: 0.15, duration: 430, useNativeDriver: true }),
      Animated.timing(blink, { toValue: 1, duration: 430, useNativeDriver: true }),
    ]))
    blinkLoop.start()

    return () => {
      typing.stop()
      blinkLoop.stop()
    }
  }, [chars, master, blink, startDelay, interval])

  return (
    <View style={styles.sloganWrap} pointerEvents="none">
      {chars.map((ch, i) => (
        <Fragment key={i}>
          <Animated.Text style={[styles.sloganText, { opacity: charOpacities[i] }]}>
            {ch}
          </Animated.Text>
          <Animated.View style={[styles.caretSlot, { opacity: caretOpacities[i] }]}>
            <Animated.View style={[styles.caretBar, { opacity: blink }]} />
          </Animated.View>
        </Fragment>
      ))}
    </View>
  )
})

export default memo(({ componentId }: { componentId?: string }) => {
  const rawSlogans = useSettingValue('common.splashSlogans')
  // 设置项还没加载出来时是 undefined，按「显示」处理，避免开屏一闪就没
  const showSplash = useSettingValue('common.showSplashSlogan')
  // 垂直位置（距底部百分比），持久化在设置里
  const savedBottom = useSettingValue('common.splashSloganBottom')
  // 逐字浮现速度倍率：同时缩放错峰、单字淡入、最低停留与收尾缓冲
  const speed = speedFromSetting(useSettingValue('common.splashSloganSpeed'))
  const typeInterval = TYPE_INTERVAL / speed
  // 自定义开屏背景图（相册/文件路径），空串用默认品牌背景
  const customBg = (useSettingValue('common.splashSloganBgImage') as string) || ''
  const [visible, setVisible] = useState(true)

  const lines = useMemo(() => {
    if (Array.isArray(rawSlogans)) {
      const cleaned = rawSlogans
        .map((s: unknown) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
      if (cleaned.length) return cleaned
    }
    return DEFAULT_SLOGANS
  }, [rawSlogans])

  // 随机选一条文案（开屏时固定）。用 ref 锁定，避免设置加载导致的 lines 引用变化
  // 引发 slogan 重新随机、动画重跑。
  const sloganRef = useRef<string | null>(null)
  const slogan = useMemo(() => {
    if (sloganRef.current == null) {
      sloganRef.current = lines[Math.floor(Math.random() * lines.length)] ?? ''
    }
    return sloganRef.current
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 底部位置：优先取持久化值，异常值回退默认 25
  const bottom = useMemo(() => {
    const n = Number(savedBottom)
    if (Number.isFinite(n)) return Math.min(BOTTOM_MAX, Math.max(BOTTOM_MIN, n))
    return 25
  }, [savedBottom])

  const opacity = useRef(new Animated.Value(1)).current
  const contentOpacity = useRef(new Animated.Value(0)).current
  const contentShift = useRef(new Animated.Value(10)).current

  useEffect(() => {
    if (!showSplash) {
      setVisible(false)
      return
    }
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: CONTENT_FADE,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(contentShift, {
        toValue: 0,
        duration: CONTENT_FADE,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()

    // 整屏停留时长：以基础时长 DURATION_MIN 为下限；
    // 逐字浮现总时长 = 品牌淡入 + 逐字启动延迟 + 逐字错峰时长 + 单字淡入。
    const charCount = Array.from(slogan).length
    const revealDuration = CONTENT_FADE + REVEAL_DELAY + charCount * typeInterval
    const duration = Math.max(DURATION_MIN / speed, revealDuration + TAIL_HOLD / speed)

    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setVisible(false)
      })
    }, duration)
    const fallback = setTimeout(() => { setVisible(false) }, duration + FADE + 400)

    return () => {
      clearTimeout(timer)
      clearTimeout(fallback)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slogan, speed])

  // 设置项加载前 showSplash 按 true 处理；一旦确认为 false 立即隐藏
  useEffect(() => {
    if (!showSplash) setVisible(false)
  }, [showSplash])

  if (!visible || !showSplash) return null

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.wrap, { opacity }]}
    >
      <ImageBackground
        source={customBg ? { uri: toImageUri(customBg) } : require('@/resources/images/synpair_bg.png')}
        style={styles.bg}
        resizeMode="cover"
      >
        {/* 品牌区：品牌名 + 副标题，位于画面上部。
            默认背景图本身就是字标，再叠一层品牌文字会重复，所以只在自定义背景时才显示 */}
        {customBg ? (
          <Animated.View
            style={[
              styles.brandArea,
              { opacity: contentOpacity, transform: [{ translateY: contentShift }] },
            ]}
            pointerEvents="none"
          >
            <Text style={styles.brand}>{BRAND}</Text>
            <View style={styles.brandRule} />
            <Text style={styles.brandSub}>与 你 一 起 听</Text>
          </Animated.View>
        ) : null}

        {/* slogan：位于画面底部留白区，逐字浮现（不再被父层整体 opacity 干扰） */}
        <View
          style={[styles.sloganArea, { bottom: `${bottom}%` }]}
          pointerEvents="none"
        >
          <Slogan slogan={slogan} startDelay={CONTENT_FADE + REVEAL_DELAY} interval={typeInterval} />
        </View>
      </ImageBackground>
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    backgroundColor: SPLASH_BG,
  },
  bg: {
    flex: 1,
    backgroundColor: SPLASH_BG,
  },
  brandArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 84,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 40,
  },
  sloganArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  brand: {
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: 3.4,
    fontWeight: '300',
    color: '#243254',
    textAlign: 'center',
    includeFontPadding: false,
  },
  brandRule: {
    width: 48,
    height: 2,
    borderRadius: 1,
    marginTop: 16,
    marginBottom: 14,
    backgroundColor: 'rgba(90, 132, 231, 0.5)',
  },
  brandSub: {
    fontSize: 14,
    letterSpacing: 6,
    color: 'rgba(70, 92, 140, 0.72)',
    textAlign: 'center',
    includeFontPadding: false,
  },
  sloganWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 42,
  },
  sloganText: {
    fontSize: 13,
    lineHeight: 22,
    color: 'rgba(90, 70, 110, 0.88)',
    textShadowColor: 'rgba(255, 255, 255, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
    includeFontPadding: false,
    textAlign: 'center',
  },
  caretSlot: {
    width: 0,
    height: 22,
    justifyContent: 'center',
  },
  caretBar: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: 1.5,
    height: 14,
    borderRadius: 1,
    backgroundColor: 'rgba(90, 70, 110, 0.55)',
  },
})
