import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  ImageBackground,
  StyleSheet,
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
const SPLASH_VEIL = 'rgba(238, 243, 252, 0.42)'

/**
 * 开屏页（Synpair）
 * - 淡靛蓝柔光背景（与应用主背景同一套色系，过渡无缝）
 * - 不透明底色先盖住主界面，背景图片解码完成后再叠上来
 * - 品牌图标 + 品牌名 + 副标题
 * - 底部 slogan 打字机效果（逐字 + 光标）
 * - 文案来源：设置 `common.splashSlogans`，为空则用内置默认
 * - 停留 1.5s 后整屏淡出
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
  const { width, height } = useRef(Dimensions.get('screen')).current
  const rawSlogans = useSettingValue('common.splashSlogans')
  const showSplash = useSettingValue('common.showSplashSlogan')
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
    if (showSplash === false) {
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

  if (!visible || showSplash === false) return null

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
        <View style={styles.veil} />
        <Animated.View
          style={[
            styles.center,
            { opacity: contentOpacity, transform: [{ translateY: contentShift }] },
          ]}
          pointerEvents="none"
        >
          <Image
            source={require('@/resources/images/app_icon.png')}
            style={styles.icon}
            resizeMode="contain"
          />
          <Text style={styles.brand}>{BRAND}</Text>
          <View style={styles.brandRule} />
          <Text style={styles.brandSub}>与 你 一 起 听</Text>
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
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH_BG,
  },
  // 极淡的品牌色蒙层，压一下背景彩度，让文字更稳
  veil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: SPLASH_VEIL,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  icon: {
    width: 84,
    height: 84,
    marginBottom: 22,
    shadowColor: 'rgba(90, 132, 231, 0.32)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  brand: {
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: 3.4,
    fontWeight: '300',
    color: '#243254',
    textAlign: 'center',
    includeFontPadding: false,
  },
  brandRule: {
    width: 42,
    height: 1.5,
    borderRadius: 1,
    marginTop: 16,
    marginBottom: 14,
    backgroundColor: 'rgba(90, 132, 231, 0.5)',
  },
  brandSub: {
    fontSize: 11,
    letterSpacing: 6,
    color: 'rgba(70, 92, 140, 0.62)',
    textAlign: 'center',
    includeFontPadding: false,
  },
  sloganWrap: {
    marginTop: 40,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    minHeight: 42,
  },
  slogan: {
    fontSize: 13,
    lineHeight: 22,
    letterSpacing: 1.1,
    color: 'rgba(45, 62, 100, 0.86)',
    textAlign: 'center',
  },
  caret: {
    fontSize: 13,
    lineHeight: 22,
    color: '#5A84E7',
  },
})
