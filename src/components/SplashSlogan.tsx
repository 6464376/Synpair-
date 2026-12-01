import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  ImageBackground,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { DEFAULT_SLOGANS } from '@/config/splashSlogans'

const BRAND = 'Synpair'
const DURATION = 1900
const FADE = 520

/**
 * 冷启动窗口到 JS 首帧之间、以及背景图解码完成之前，都必须有一层不透明的品牌底色。
 * 之前整层只有一张异步加载的 ImageBackground 加半透明白蒙层，
 * 图片还没贴上来时遮罩是透明的，主界面就会先「闪一下」再被开屏盖住。
 */
const SPLASH_BG = '#EEF3FC'

/**
 * 开屏页（Synpair）
 * - 品牌图标 + 品牌名 + 副标题（画面上部，避开中央人物）
 * - 底部 slogan 打字机效果（逐字 + 光标），位于画面底部留白区
 * - 文案来源：设置 `common.splashSlogans`，为空则用内置默认
 * - 停留 1.9s 后整屏淡出
 */
const Slogan = memo(({ lines }: { lines: string[] }) => {
  const slogan = useMemo(() => {
    const picked = lines[Math.floor(Math.random() * lines.length)]
    return picked != null ? picked : ''
  }, [lines])
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    if (!slogan) return
    const timer = setInterval(() => {
      setIdx((prev) => (prev >= slogan.length ? prev : prev + 1))
    }, 40)
    return () => clearInterval(timer)
  }, [slogan])

  return (
    <View style={styles.sloganWrap} pointerEvents="none">
      <Text style={styles.slogan}>{slogan.slice(0, idx)}</Text>
      {idx < slogan.length ? <Text style={styles.caret}>|</Text> : null}
    </View>
  )
})

export default memo(({ componentId }: { componentId?: string }) => {
  // 用实时窗口尺寸：冷启动早期 Dimensions.get 可能还没算准，横屏/分屏时
  // 会导致开屏遮罩覆盖不全或错位（这就是「开屏有时失灵」的来源之一）。
  const { width, height } = useWindowDimensions()
  const rawSlogans = useSettingValue('common.splashSlogans')
  // 设置项还没加载出来时是 undefined，按「显示」处理，避免开屏一闪就没
  const showSplash = useSettingValue('common.showSplashSlogan') !== false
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
        duration: 620,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(contentShift, {
        toValue: 0,
        duration: 620,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()

    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setVisible(false)
      })
    }, DURATION)
    // 兜底：万一动画回调没触发，也强制隐藏，避免挡住界面
    const fallback = setTimeout(() => setVisible(false), DURATION + FADE + 400)

    return () => {
      clearTimeout(timer)
      clearTimeout(fallback)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 设置项加载前 showSplash 按 true 处理；一旦确认为 false（用户在设置里关了）立即隐藏
  useEffect(() => {
    if (!showSplash) setVisible(false)
  }, [showSplash])

  if (!visible || !showSplash) return null

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.wrap, { width, height, opacity }]}
    >
      <ImageBackground
        source={require('@/resources/images/tunewithu_bg.png')}
        style={styles.bg}
        resizeMode="cover"
      >
        {/* 品牌区：品牌名 + 副标题，位于画面上部（已去掉图标，避开中央人物） */}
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

        {/* slogan：位于画面底部留白区，避免遮挡中央人物 */}
        <Animated.View
          style={[
            styles.sloganArea,
            { opacity: contentOpacity },
          ]}
          pointerEvents="none"
        >
          <Slogan lines={lines} />
        </Animated.View>
      </ImageBackground>
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 999,
    // 首帧不透明底色：背景图异步解码期间也不会透出下面的主界面
    backgroundColor: SPLASH_BG,
  },
  bg: {
    flex: 1,
    backgroundColor: SPLASH_BG,
  },
  // 品牌区：画面上部偏下一点（往下移动，靠近中央），品牌名 + 副标题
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
  // slogan 区：画面下方约 3/5 处（继续上移，避开中央人物和底部弹窗）
  sloganArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '28%',
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  icon: {
    width: 72,
    height: 72,
    marginBottom: 20,
    shadowColor: 'rgba(90, 132, 231, 0.32)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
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
    marginTop: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    minHeight: 42,
  },
  slogan: {
    fontSize: 13,
    lineHeight: 22,
    letterSpacing: 1.1,
    color: 'rgba(90, 70, 110, 0.88)',
    textAlign: 'center',
    textShadowColor: 'rgba(255, 255, 255, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  caret: {
    fontSize: 13,
    lineHeight: 22,
    color: '#C97B9A',
  },
})
