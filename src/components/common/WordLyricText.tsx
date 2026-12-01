import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Text, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { setSpText } from '@/utils/pixelRatio'
import { useTextShadow, useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { buildWordUnits, type LyricWordLine } from '@/core/lyricWord'
import { useProgress, useIsPlay } from '@/store/player/hook'

interface Props {
  wordLine: LyricWordLine
  size: number
  lineHeight: number
  textAlign: 'auto' | 'left' | 'right' | 'center' | 'justify'
  activeColor: string
  inactiveColor: string
}

/**
 * 平滑逐字歌词（移植自 yzdz666/lx-music-mobile-mod 的 WordLyricText）
 *
 * 相比每 100ms 轮询当前字：当前字颜色在「未唱色 → 已唱色」间连续插值，
 * 播放时钟本地按倍速插值、只对大偏差纠偏，并做了缓冲检测与 60fps 限帧，
 * 避免缓冲后整句唱快、高刷屏回调过多导致歌词越唱越慢。
 */
export default memo(({ wordLine, size, lineHeight, textAlign, activeColor, inactiveColor }: Props) => {
  const { nowPlayTime } = useProgress()
  const isPlay = useIsPlay()
  const theme = useTheme()
  const textShadow = useTextShadow()
  const playbackRate = useSettingValue('player.playbackRate')

  const units = useMemo(() => buildWordUnits(wordLine), [wordLine])
  const [activeIndex, setActiveIndex] = useState(-1)

  const charProgress = useRef(new Animated.Value(0)).current
  const baseRef = useRef({ time: 0, at: 0, playing: false, rate: 1 })
  const rateRef = useRef(playbackRate)
  const rafRef = useRef<number | null>(null)
  const indexRef = useRef(-1)
  const progressRef = useRef(-1)
  const sampleRef = useRef({ pos: 0, at: 0 })
  const unitsRef = useRef(units)
  unitsRef.current = units

  const charColor = useMemo(() => charProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [inactiveColor, activeColor],
    extrapolate: 'clamp',
  }), [charProgress, inactiveColor, activeColor])

  const readClock = () => {
    const base = baseRef.current
    return base.playing ? base.time + (Date.now() - base.at) * base.rate : base.time
  }

  const frameRef = useRef<(now: number) => void>(() => {})
  frameRef.current = (now: number) => {
    const list = unitsRef.current
    if (!list.length) return

    let last = list[list.length - 1]
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].duration > 0) {
        last = list[i]
        break
      }
    }
    const lineEnd = last.time + Math.max(1, last.duration)
    // 切歌瞬间进度还停在上一首，别把新歌第一行误判成已唱完
    if (now > lineEnd + 3000 && indexRef.current < 0) return
    if (now >= lineEnd) {
      if (indexRef.current != list.length) {
        indexRef.current = list.length
        progressRef.current = -1
        setActiveIndex(list.length)
      }
      return
    }

    let index = -1
    for (let i = 0; i < list.length; i++) {
      if (list[i].time <= now) index = i
      else break
    }
    if (index > indexRef.current) {
      indexRef.current = index
      progressRef.current = -1
      setActiveIndex(index)
    }

    const cur = indexRef.current
    if (cur < 0 || cur >= list.length) return
    const unit = list[cur]
    let p = (now - unit.time) / Math.max(1, unit.duration)
    p = p < 0 ? 0 : p > 1 ? 1 : p
    if (Math.abs(p - progressRef.current) > 0.004) {
      progressRef.current = p
      charProgress.setValue(p)
    }
  }

  useEffect(() => {
    const ts = Date.now()
    const now = nowPlayTime * 1000
    const base = baseRef.current
    const rateChanged = rateRef.current != playbackRate
    rateRef.current = playbackRate

    if (rateChanged) {
      baseRef.current = { time: now, at: ts, playing: isPlay, rate: playbackRate }
    } else if (!isPlay) {
      const cur = base.playing ? base.time + (ts - base.at) * base.rate : now
      baseRef.current = { time: cur, at: ts, playing: false, rate: playbackRate }
    } else if (!base.playing) {
      baseRef.current = { time: now, at: ts, playing: true, rate: playbackRate }
    } else {
      const predicted = base.time + (ts - base.at) * base.rate
      const diff = now - predicted
      const prev = sampleRef.current
      const dPos = now - prev.pos
      const dTs = ts - prev.at
      const stalled = prev.at > 0 && dTs > 400 && dPos < dTs * 0.7

      if (stalled || diff > 400 || diff < -1500) {
        baseRef.current = { time: now, at: ts, playing: true, rate: playbackRate }
      } else if (diff > 30) {
        baseRef.current = { time: predicted + diff * 0.5, at: ts, playing: true, rate: playbackRate }
      }
      if (dTs > 0) sampleRef.current = { pos: now, at: ts }
    }

    frameRef.current(readClock())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlayTime, isPlay, playbackRate, units])

  useEffect(() => {
    indexRef.current = -1
    progressRef.current = -1
    setActiveIndex(-1)
    const t = nowPlayTime * 1000
    const lineStart = units.length ? units[0].time : 0
    if (Math.abs(t - lineStart) > 5000) return
    frameRef.current(readClock())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units])

  useEffect(() => {
    if (!isPlay) return
    let lastAt = 0
    const loop = () => {
      const now = Date.now()
      if (now - lastAt >= 16) {
        lastAt = now
        frameRef.current(readClock())
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlay, units])

  const fontSize = setSpText(size)
  const justify = textAlign == 'center' ? 'center' : textAlign == 'right' || textAlign == 'justify' ? 'flex-end' : 'flex-start'
  const shadowStyle = textShadow
    ? {
        textShadowColor: theme['c-primary-dark-300-alpha-800'],
        textShadowOffset: { width: 0.2, height: 0.2 },
        textShadowRadius: 2,
      }
    : null

  if (!units.length) return null

  return (
    <View style={{ ...styles.line, justifyContent: justify }}>
      {units.map((unit, i) => {
        const active = i == activeIndex
        return (
          <Text
            key={i}
            style={{
              ...styleBase,
              ...shadowStyle,
              fontSize,
              lineHeight,
              color: i < activeIndex ? activeColor : inactiveColor,
            }}
          >
            {active
              ? (
                  <Animated.Text style={{ fontSize, lineHeight, color: charColor }}>
                    {unit.text}
                  </Animated.Text>
                )
              : unit.text}
          </Text>
        )
      })}
    </View>
  )
}, (prev, next) => {
  return prev.wordLine === next.wordLine &&
    prev.size == next.size &&
    prev.lineHeight == next.lineHeight &&
    prev.textAlign == next.textAlign &&
    prev.activeColor == next.activeColor &&
    prev.inactiveColor == next.inactiveColor
})

const styleBase = {
  flexGrow: 0,
  flexShrink: 0,
} as const

const styles = createStyle({
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
  },
})
