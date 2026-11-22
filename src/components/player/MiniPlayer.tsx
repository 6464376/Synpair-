import { memo, useCallback, useEffect, useRef } from 'react'
import {
  Animated,
  Easing,
  Image,
  ImageBackground,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { playNext, togglePlay } from '@/core/player/player'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import { createStyle } from '@/utils/tools'

/**
 * 迷你播放器（忠实还原自 Synpair 定制版 MiniPlayer）。
 * - 深色玻璃拟态卡片，背景专辑图模糊
 * - 旋转唱片（播放时 12s 一圈）+ 3 层环纹 + 封面 + 轴心
 * - 播放/暂停 + 下一首控制
 */
export default memo(({ onOpenPlayDetail }: { onOpenPlayDetail: () => void }) => {
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()

  const spinValue = useRef(new Animated.Value(0)).current
  const currentDegRef = useRef(0)
  const wasPlayingRef = useRef(false)

  // 播放时旋转唱片
  useEffect(() => {
    wasPlayingRef.current = isPlay
    if (!isPlay) {
      spinValue.stopAnimation()
      return
    }
    const listenerId = spinValue.addListener(({ value }) => {
      currentDegRef.current = value
    })
    const startSpin = () => {
      Animated.timing(spinValue, {
        toValue: currentDegRef.current + 360,
        duration: 12000,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && wasPlayingRef.current) startSpin()
      })
    }
    startSpin()
    return () => {
      spinValue.removeListener(listenerId)
      spinValue.stopAnimation()
    }
  }, [isPlay, spinValue])

  const rotate = spinValue.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  })

  const onOpen = useCallback(() => {
    onOpenPlayDetail()
  }, [onOpenPlayDetail])

  const pic = musicInfo?.pic
  const name = musicInfo?.name
  const singer = musicInfo?.singer

  return (
    <View style={styles.wrap}>
      {pic ? (
        <ImageBackground source={{ uri: pic }} style={styles.bg} blurRadius={14}>
          <View style={styles.bgMask} />
        </ImageBackground>
      ) : null}
      <View style={styles.content}>
        <TouchableOpacity activeOpacity={0.85} onPress={onOpen} hitSlop={{ top: 4, bottom: 4 }}>
          <View style={{ width: 132, height: 132 }}>
            <Animated.View style={[styles.disc, { width: 132, height: 132, borderRadius: 66, transform: [{ rotate }] }]}>
              <View style={styles.ring1} />
              <View style={styles.ring2} />
              <View style={styles.ring3} />
              {pic ? (
                <Image source={{ uri: pic }} style={styles.cover} />
              ) : (
                <View style={[styles.cover, styles.coverEmpty]}>
                  <Icon name="album" size={22} color="rgba(255,255,255,0.5)" />
                </View>
              )}
              <View style={styles.spindle} />
            </Animated.View>
            <View style={styles.pivot} />
          </View>
        </TouchableOpacity>
        <View style={styles.info}>
          <Text style={styles.name} size={15} color="#FFFFFF" numberOfLines={1}>
            {name ?? '还没有播放中的歌曲'}
          </Text>
          <Text style={styles.singer} size={12} color="rgba(255,255,255,0.72)" numberOfLines={1}>
            {singer ?? '去挑一首喜欢的歌吧'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity style={styles.playBtn} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => { void togglePlay() }}>
            <Icon name={isPlay ? 'pause' : 'play'} size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.ctrlBtn} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => { void playNext() }}>
            <Icon name="nextMusic" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    height: '50%',
    backgroundColor: 'rgba(18, 18, 22, 0.92)',
    overflow: 'hidden',
  },
  bg: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  bgMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: 4,
  },
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16161C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  ring1: {
    position: 'absolute',
    left: 11,
    right: 11,
    top: 11,
    bottom: 11,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  ring2: {
    position: 'absolute',
    left: 22,
    right: 22,
    top: 22,
    bottom: 22,
    borderRadius: 44,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  ring3: {
    position: 'absolute',
    left: 33,
    right: 33,
    top: 33,
    bottom: 33,
    borderRadius: 33,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cover: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  coverEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  spindle: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#16161C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  pivot: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.30)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  info: {
    alignItems: 'center',
    alignSelf: 'stretch',
    marginTop: 10,
  },
  name: {
    fontWeight: '700',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  singer: {
    textAlign: 'center',
    marginTop: 3,
  },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    marginTop: 12,
  },
  ctrlBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
})
