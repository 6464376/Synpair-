import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, View, TouchableOpacity } from 'react-native'

import Image from '@/components/common/Image'
import { createStyle } from '@/utils/tools'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useWindowSize } from '@/utils/hooks'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useNavigationComponentDidAppear } from '@/navigation'
import { useStatusbarHeight } from '@/store/common/hook'
import commonState from '@/store/common/state'
import { togglePlay } from '@/core/player/player'
import LyricPreview from './components/LyricPreview'
import Spectrum from './components/Spectrum'

/**
 * 唱片机封面（对齐参考图）
 * 黑色黑胶盘 + 细密纹路 + 中心圆形封面 + 右上唱臂，
 * 播放时匀速旋转，暂停停在当前角度，唱臂同步抬起/落下。
 */
const GROOVE_COUNT = 11
const SPIN_DURATION = 30000

export default ({ componentId, onShowLyric }: { componentId: string, onShowLyric: () => void }) => {
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()
  const { width: winWidth, height: winHeight } = useWindowSize()
  const statusBarHeight = useStatusbarHeight()
  const playStyle = useSettingValue('player.playStyle')
  const isShowSpectrum = useSettingValue('playDetail.isShowSpectrum')
  const isShowGlow = useSettingValue('playDetail.isShowAmbientGlow')
  const c = useParallaxColors()

  // 氛围光：封面背后一圈主题色柔光，播放时呼吸起伏，暂停时压暗
  const glow = useRef(new Animated.Value(isPlay ? 0.32 : 0.18)).current
  const glowAnimRef = useRef<Animated.CompositeAnimation | null>(null)
  useEffect(() => {
    glowAnimRef.current?.stop()
    if (isPlay) {
      const anim = Animated.loop(Animated.sequence([
        Animated.timing(glow, { toValue: 0.5, duration: 2400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.28, duration: 2400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]))
      anim.start()
      glowAnimRef.current = anim
    } else {
      const anim = Animated.timing(glow, { toValue: 0.16, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true })
      anim.start()
      glowAnimRef.current = anim
    }
    return () => { glowAnimRef.current?.stop() }
  }, [isPlay, glow])

  // 进入播放页后才开始转，避免列表页预加载时白转
  const [animated, setAnimated] = useState(!!commonState.componentIds.playDetail)
  useNavigationComponentDidAppear(componentId, () => { setAnimated(true) })

  // 唱片下方要让出歌词预览，下面控制区还要占约 240
  // 歌词预览的高度跟着它自己的字号走（字号在「歌词位」面板里可调），
  // 否则字号调大后会把唱片顶上去或者压到控制区
  const previewFontSize = useSettingValue('playDetail.vertical.style.lyricPreviewFontSize') ?? 14
  const previewHeight = Math.max(58, Math.round(previewFontSize * 4.4))

  const discSize = useMemo(() => {
    const byWidth = winWidth * 0.64
    const available = winHeight - statusBarHeight - 76 - 240 - previewHeight - (isShowSpectrum ? 28 : 0)
    const byHeight = Math.max(150, available)
    return Math.max(150, Math.min(byWidth, byHeight))
  }, [statusBarHeight, winHeight, winWidth, isShowSpectrum, previewHeight])

  const glowSize = discSize * 1.32

  const labelSize = discSize * 0.34

  const rotation = useRef(new Animated.Value(0)).current
  const baseRef = useRef(0)
  const animRef = useRef<Animated.CompositeAnimation | null>(null)

  const startSpin = useCallback(() => {
    const run = () => {
      const from = baseRef.current
      const to = from + 360
      animRef.current = Animated.timing(rotation, {
        toValue: to,
        duration: SPIN_DURATION,
        easing: Easing.linear,
        useNativeDriver: true,
      })
      animRef.current.start(({ finished }) => {
        if (!finished) return
        baseRef.current = to % 360
        rotation.setValue(baseRef.current)
        run()
      })
    }
    run()
  }, [rotation])

  const stopSpin = useCallback(() => {
    animRef.current?.stop()
    rotation.stopAnimation((value) => {
      baseRef.current = value % 360
      rotation.setValue(baseRef.current)
    })
  }, [rotation])

  useEffect(() => {
    if (!animated) return
    if (isPlay) startSpin()
    else stopSpin()
    return () => { animRef.current?.stop() }
  }, [animated, isPlay, startSpin, stopSpin])

  // 唱臂：暂停时靠在右侧，播放时压到盘面
  const arm = useRef(new Animated.Value(isPlay ? 1 : 0)).current
  useEffect(() => {
    Animated.timing(arm, {
      toValue: isPlay ? 1 : 0,
      duration: 420,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start()
  }, [arm, isPlay])

  const rotate = rotation.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] })
  const armRotate = arm.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '-40deg'] })
  const armLength = discSize * 0.56
  const frame = discSize * 1.16
  const pivotX = frame * 0.82
  const pivotY = frame * 0.11

  const grooves = useMemo(() => (
    Array.from({ length: GROOVE_COUNT }, (_, i) => {
      const inset = labelSize * 0.55 + ((discSize / 2 - labelSize * 0.55) / GROOVE_COUNT) * (i + 0.6)
      return (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: inset,
            top: inset,
            right: inset,
            bottom: inset,
            borderRadius: discSize,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: `rgba(255,255,255,${(0.13 - i * 0.008).toFixed(3)})`,
          }}
        />
      )
    })
  ), [discSize, labelSize])

  // 其它播放器样式：大封面 / 圆盘 / 毛玻璃，直接展示封面，不再画黑胶
  if (playStyle != 'vinyl' && playStyle != 'dual') {
    return (
      <View style={styles.container}>
        <View style={{ width: glowSize, height: discSize, alignItems: 'center', justifyContent: 'center' }}>
          {isShowGlow
            ? (
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    width: glowSize,
                    height: glowSize,
                    borderRadius: glowSize / 2,
                    backgroundColor: c.accent,
                    opacity: glow,
                  }}
                />
              )
            : null}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={isPlay ? '暂停' : '播放'}
            style={{
              borderRadius: playStyle == 'circle' ? discSize / 2 : 26,
              shadowColor: '#1B1020',
              shadowOffset: { width: 0, height: 18 },
              shadowOpacity: 0.28,
              shadowRadius: 26,
              elevation: 12,
              backgroundColor: '#2A2028',
            }}
          >
            <Image
              url={musicInfo.pic}
              nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic}
              style={{
                width: discSize,
                height: discSize,
                borderRadius: playStyle == 'circle' ? discSize / 2 : 26,
              }}
            />
          </TouchableOpacity>
        </View>
        {isShowSpectrum ? <Spectrum /> : null}
        <LyricPreview onPress={onShowLyric} />
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={togglePlay}
        accessibilityRole="button"
        accessibilityLabel={isPlay ? '暂停' : '播放'}
        style={{ width: frame, height: frame, alignItems: 'center', justifyContent: 'center' }}
      >
        {isShowGlow
          ? (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: (frame - glowSize) / 2,
                  top: (frame - glowSize) / 2,
                  width: glowSize,
                  height: glowSize,
                  borderRadius: glowSize / 2,
                  backgroundColor: c.accent,
                  opacity: glow,
                }}
              />
            )
          : null}
        <Animated.View
          style={{
            width: discSize,
            height: discSize,
            borderRadius: discSize / 2,
            backgroundColor: '#121014',
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ rotate }],
            shadowColor: '#1B1020',
            shadowOffset: { width: 0, height: 18 },
            shadowOpacity: 0.3,
            shadowRadius: 26,
            elevation: 12,
          }}
        >
          {grooves}
          <View
            style={{
              position: 'absolute',
              width: discSize * 0.7,
              height: discSize * 0.7,
              borderRadius: discSize,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: 'rgba(255,255,255,0.16)',
            }}
          />
          <Image
            url={musicInfo.pic}
            nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic}
            style={{ width: labelSize, height: labelSize, borderRadius: labelSize / 2, backgroundColor: '#2A2028' }}
          />
          <View
            style={{
              position: 'absolute',
              width: labelSize * 0.11,
              height: labelSize * 0.11,
              borderRadius: labelSize,
              backgroundColor: '#0B090C',
            }}
          />
        </Animated.View>

        {/* 唱臂：绕右上角支点旋转 */}
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: pivotX - armLength, top: pivotY - armLength, width: armLength * 2, height: armLength * 2, alignItems: 'center', justifyContent: 'center' }}
        >
          <Animated.View style={{ width: armLength * 2, height: armLength * 2, transform: [{ rotate: armRotate }] }}>
            <View
              style={{
                position: 'absolute',
                left: armLength - 2,
                top: armLength,
                width: 4,
                height: armLength * 0.98,
                borderRadius: 2,
                backgroundColor: '#F4EADA',
                shadowColor: '#4A2B3E',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.28,
                shadowRadius: 5,
                elevation: 6,
              }}
            />
            <View
              style={{
                position: 'absolute',
                left: armLength - 7,
                top: armLength * 1.9,
                width: 14,
                height: 18,
                borderRadius: 4,
                backgroundColor: '#FBF4E8',
                shadowColor: '#4A2B3E',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.3,
                shadowRadius: 5,
                elevation: 6,
              }}
            />
          </Animated.View>
        </View>
        {/* 支点 */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: pivotX - 11,
            top: pivotY - 11,
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: '#FBF4E8',
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: 'rgba(120,90,110,0.18)',
            shadowColor: '#4A2B3E',
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.24,
            shadowRadius: 6,
            elevation: 7,
          }}
        />
      </TouchableOpacity>
      {isShowSpectrum ? <Spectrum /> : null}
      <LyricPreview onPress={onShowLyric} />
    </View>
  )
}

const styles = createStyle({
  container: {
    flexGrow: 1,
    flexShrink: 1,
    // 垂直居中：让唱片机+歌词在可用空间里居中，上下均衡，不偏上也不偏下
    justifyContent: 'center',
    alignItems: 'center',
  },
})
