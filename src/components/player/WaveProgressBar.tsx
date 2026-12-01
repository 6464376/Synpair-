import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useIsPlay } from '@/store/player/hook'
import { PreassBar } from './ProgressBar'

/**
 * 波形进度条（Vynody / Apple Music 风格）
 * 一排高低起伏的柱状「波形」：已播放部分主题色、未播放灰色，支持拖动。
 * 两层同一份波形做裁切着色，柱子形状不随进度重渲染。
 * 播放时柱子随节奏上下跳动（模拟均衡器），暂停时静止。
 */

// 确定性伪随机波形：多个正弦叠加，看起来像真实波形又每次渲染一致
const genWave = (count: number): number[] => {
  return Array.from({ length: count }, (_, i) => {
    const h = 0.42
      + 0.24 * Math.sin(i * 0.71 + 1.3)
      + 0.20 * Math.sin(i * 1.93 + 0.4)
      + 0.14 * Math.sin(i * 3.71 + 2.1)
    return Math.min(1, Math.max(0.18, h))
  })
}

const BAR_COUNT = 48
const WAVE = genWave(BAR_COUNT)
const WAVE_MAX_HEIGHT = scaleSizeW(26)

// 播放时柱子跳动：tick 递增，每根柱子按相位偏移叠加一个正弦起伏，形成从左到右流动的波浪
const WaveBars = memo(({ color, barW, gap, maxHeight, tick, playing }: { color: string, barW: number, gap: number, maxHeight: number, tick: number, playing: boolean }) => {
  const bars = useMemo(() => WAVE.map((h, i) => {
    const beat = playing ? 1 + 0.34 * Math.sin(tick * 0.55 + i * 0.48) : 1
    return (
      <View
        key={i}
        style={{
          width: barW,
          height: Math.max(2, Math.round(h * maxHeight * beat)),
          borderRadius: barW / 2,
          backgroundColor: color,
        }}
      />
    )
  }), [color, barW, gap, maxHeight, tick, playing])
  return <View style={{ ...styles.waveRow, gap }}>{bars}</View>
})

const WaveProgress = ({ progress, duration, buffered }: {
  progress: number
  duration: number
  buffered: number
}) => {
  const c = useParallaxColors()
  const isPlay = useIsPlay()
  const [draging, setDraging] = useState(false)
  const [dragProgress, setDragProgress] = useState(0)
  const [containerWidth, setContainerWidth] = useState(0)
  // 节奏跳动计数：播放时周期性 +1，驱动柱子起伏
  const [tick, setTick] = useState(0)

  // 播放时启动跳动定时器，暂停/停止时清除并归位
  useEffect(() => {
    if (!isPlay) {
      setTick(0)
      return
    }
    const timer = setInterval(() => {
      setTick(t => (t + 1) % 100000)
    }, 90)
    return () => { clearInterval(timer) }
  }, [isPlay])

  const durationRef = useRef(duration)
  useEffect(() => {
    durationRef.current = duration
  }, [duration])
  const onSetProgress = useCallback((progress: number) => {
    global.app_event.setProgress(progress * durationRef.current)
  }, [])

  const handleLayout = useCallback((e: { nativeEvent: { layout: { width: number } } }) => {
    setContainerWidth(e.nativeEvent.layout.width)
  }, [])

  const shownProgress = draging ? dragProgress : progress
  const clipWidth = Math.round(containerWidth * Math.min(1, Math.max(0, shownProgress)))

  // 波形铺满容器宽度：柱宽取单位槽位的 55%
  const slot = containerWidth > 0 ? containerWidth / BAR_COUNT : 0
  const barW = slot > 0 ? Math.max(1.5, slot * 0.55) : 0
  const gap = slot > 0 ? Math.max(1, slot - barW) : 0

  return (
    <View style={styles.progress}>
      <View style={styles.waveWrap} onLayout={handleLayout}>
        {containerWidth > 0
          ? (
              <>
                <View style={{ position: 'absolute', left: gap / 2, right: gap / 2, top: 0, bottom: 0, justifyContent: 'center' }}>
                  <WaveBars color={c.glassBorderSoft} barW={barW} gap={gap} maxHeight={WAVE_MAX_HEIGHT} tick={tick} playing={isPlay} />
                </View>
                <View style={{ ...styles.clip, width: clipWidth + Math.ceil(gap / 2) }}>
                  <View style={{ position: 'absolute', left: gap / 2, top: 0, bottom: 0, justifyContent: 'center' }}>
                    <WaveBars color={c.accent} barW={barW} gap={gap} maxHeight={WAVE_MAX_HEIGHT} tick={tick} playing={isPlay} />
                  </View>
                </View>
              </>
            )
          : null}
      </View>
      <PreassBar onDragState={setDraging} setDragProgress={setDragProgress} onSetProgress={onSetProgress} />
    </View>
  )
}

const progressContentPadding = 10
const progressContentHeight = progressContentPadding * 2 + WAVE_MAX_HEIGHT

const styles = createStyle({
  progress: {
    width: '100%',
    height: progressContentHeight,
    paddingTop: progressContentPadding,
    paddingBottom: progressContentPadding,
    zIndex: 1,
  },
  waveWrap: {
    height: WAVE_MAX_HEIGHT,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
})

export default WaveProgress
