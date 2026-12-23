import { memo, useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, StyleSheet, TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'

/**
 * 迷你小唱片机（播放条收缩态）
 * - 圆形黑胶唱片：封面 + 深色胶圈 + 中心孔
 * - 播放时唱片匀速旋转，暂停时停住
 * - 点击唱片 → onPress（切换展开/收缩，不承担播放/暂停控制）
 */
const SIZE = 64
const DISC_SIZE = 54

export default memo(({ onPress }: { onPress?: () => void }) => {
  const isPlay = useIsPlay()
  const musicInfo = usePlayerMusicInfo()

  // 唱片旋转动画
  const spin = useRef(new Animated.Value(0)).current
  const spinRef = useRef<Animated.CompositeAnimation | null>(null)
  const musicId = musicInfo?.id

  useEffect(() => {
    spinRef.current?.stop()
    spinRef.current = null
    if (!isPlay) return

    // 必须先把进度归零再启动：
    // 原生驱动的动画起点取的是「原生节点当前值」，上一次停止时如果正好停在一圈的
    // 终点（1），再启动 toValue: 1 就成了 1 → 1 的空动画，唱片会彻底不动 ——
    // 表现出来就是「有些歌会转、有些歌不转」。
    spin.setValue(0)
    spinRef.current = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 4000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    )
    spinRef.current.start()
    return () => {
      spinRef.current?.stop()
    }
    // 换歌也重新起转，保证每首歌进来都一定是转的
  }, [isPlay, spin, musicId])

  // 插值只建一次：每次渲染都新建插值节点会让原生动画重新挂载，正在跑的旋转会中断
  const rotate = useMemo(() => spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  }), [spin])

  return (
    <TouchableOpacity
      style={styles.wrap}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityLabel="切换播放条"
    >
      {/* 外圈玻璃底 */}
      <View style={styles.outerRing}>
        {/* 旋转的黑胶唱片 */}
        <Animated.View style={[styles.disc, { transform: [{ rotate }] }]}>
          <Image
            url={musicInfo.pic}
            style={styles.cover}
            resizeMode="cover"
          />
          {/* 黑胶纹理环 */}
          <View style={styles.groove1} pointerEvents="none" />
          <View style={styles.groove2} pointerEvents="none" />
          {/* 中心孔 */}
          <View style={styles.centerHole} pointerEvents="none" />
        </Animated.View>

      </View>
    </TouchableOpacity>
  )
})

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRing: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(248, 250, 255, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.62)',
    shadowColor: 'rgba(40, 60, 110, 0.28)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 8,
  },
  disc: {
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: DISC_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#181820',
    overflow: 'hidden',
  },
  cover: {
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: DISC_SIZE / 2,
  },
  groove1: {
    position: 'absolute',
    width: DISC_SIZE * 0.66,
    height: DISC_SIZE * 0.66,
    borderRadius: DISC_SIZE * 0.33,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  groove2: {
    position: 'absolute',
    width: DISC_SIZE * 0.44,
    height: DISC_SIZE * 0.44,
    borderRadius: DISC_SIZE * 0.22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  centerHole: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0B0B10',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
  },
})
