import { memo, useEffect, useMemo, useRef } from 'react'
import {
  Animated,
  FlatList,
  StyleSheet,
  View,
  type FlatListProps,
} from 'react-native'
import { BlurView } from '@react-native-community/blur'

import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import WordLyricText from '@/components/common/WordLyricText'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { parseLxLyric, findWordLine, type LyricWordLine } from '@/core/lyricWord'
import { setSpText } from '@/utils/pixelRatio'
import { APPLE_RED, isValidHexColor } from '@/theme/parallaxColors'

/** 苹果全屏歌词：模糊封面底 + 暗色遮罩 + 白色卡拉OK歌词（两界面共用） */
const INACTIVE = 'rgba(255, 255, 255, 0.55)'
const ACTIVE = '#FFFFFF'
const TRANSLATION = 'rgba(255, 255, 255, 0.42)'
const UNSUNG = 'rgba(255, 255, 255, 0.92)'

/** 音源 LRC 里混入的歌名/作词/作曲/编曲等元信息行，应过滤掉、只留正文歌词 */
const META_LINE_RE = /^(词|作词|曲|作曲|编曲|演唱|歌手|歌名|专辑|混音|和声|制作人|监制|企划|发行|出品)[：:·\s]/

interface DisplayLine {
  l: Line
  originalIndex: number
}

interface LineViewProps {
  item: Line
  active: boolean
  wordLine: LyricWordLine | null
  size: number
  lineHeight: number
  zoomEnabled: boolean
}

const LyricLineView = memo(({ item, active, wordLine, size, lineHeight, zoomEnabled }: LineViewProps) => {
  const customColor = useSettingValue('playDetail.lyricHighlightColor')
  const highlight = isValidHexColor(customColor) ? customColor : APPLE_RED
  const zoom = useRef(new Animated.Value(active ? 1.08 : 1)).current
  useEffect(() => {
    Animated.timing(zoom, {
      toValue: active && zoomEnabled ? 1.08 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start()
  }, [active, zoomEnabled, zoom])

  return (
    <View style={styles.line}>
      <Animated.View style={{ transform: [{ scale: zoom }] }}>
        {active && wordLine
          ? (
            <WordLyricText
              wordLine={wordLine}
              size={size}
              lineHeight={lineHeight}
              textAlign="center"
              activeColor={highlight}
              inactiveColor={UNSUNG}
            />
          )
          : (
            <Text
              size={size}
              color={active ? ACTIVE : INACTIVE}
              style={[styles.lineText, active ? styles.activeLine : null]}
              textBreakStrategy="simple"
            >
              {item.text}
            </Text>
          )}
        {item.extendedLyrics.map((lrc, index) => (
          <Text key={index} size={size * 0.8} color={TRANSLATION} style={styles.translation} textBreakStrategy="simple">
            {lrc}
          </Text>
        ))}
      </Animated.View>
    </View>
  )
})

const Spacer = () => <View style={styles.space} />

export default memo(() => {
  const musicInfo = usePlayerMusicInfo()
  const lines = useLrcSet()
  const { line } = useLrcPlay()
  const isWordByWord = useSettingValue('player.isLyricWordByWord')
  const isZoomActiveLrc = useSettingValue('player.isZoomActiveLrc')
  const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize') ?? 210

  const wordLines = useMemo(
    () => (isWordByWord && musicInfo?.lxlrc ? parseLxLyric(musicInfo.lxlrc) : []),
    [isWordByWord, musicInfo?.lxlrc],
  )

  const listRef = useRef<FlatList<DisplayLine>>(null)
  const pausedRef = useRef(false)

  const size = lrcFontSize / 10
  const lineHeight = setSpText(size) * 1.3

  // 过滤元信息行，并保留原始下标用于与当前行号对齐
  const displayLines = useMemo<DisplayLine[]>(
    () => lines
      .map((l, originalIndex) => ({ l, originalIndex }))
      .filter(({ l }) => !META_LINE_RE.test(l.text.trim())),
    [lines],
  )

  const activeIndex = useMemo(
    () => displayLines.findIndex(item => item.originalIndex === line),
    [displayLines, line],
  )

  useEffect(() => {
    if (pausedRef.current || !listRef.current || activeIndex < 0) return
    try {
      listRef.current.scrollToIndex({ index: activeIndex, animated: true, viewPosition: 0.5 })
    } catch {}
  }, [activeIndex])

  const onScrollBeginDrag = () => { pausedRef.current = true }
  const onScrollEndDrag = () => {
    setTimeout(() => { pausedRef.current = false }, 3000)
  }
  const onScrollToIndexFailed: FlatListProps<DisplayLine>['onScrollToIndexFailed'] = info => {
    setTimeout(() => {
      try {
        listRef.current?.scrollToIndex({ index: info.index, animated: false, viewPosition: 0.5 })
      } catch {}
    }, 100)
  }

  const renderItem: FlatListProps<DisplayLine>['renderItem'] = ({ item }) => {
    const isActive = item.originalIndex === line
    return (
      <LyricLineView
        item={item.l}
        active={isActive}
        wordLine={isActive ? findWordLine(wordLines, item.l.time) : null}
        size={size}
        lineHeight={lineHeight}
        zoomEnabled={isZoomActiveLrc}
      />
    )
  }

  return (
    <View style={styles.container}>
      <Image url={musicInfo.pic} style={StyleSheet.absoluteFill} />
      <BlurView style={StyleSheet.absoluteFill} blurType="light" blurRadius={25} pointerEvents="none" />
      <View style={[StyleSheet.absoluteFill, styles.dim]} pointerEvents="none" />
      {displayLines.length
        ? (
          <FlatList
            ref={listRef}
            data={displayLines}
            renderItem={renderItem}
            keyExtractor={item => `${item.originalIndex}${item.l.text}`}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={Spacer}
            ListFooterComponent={Spacer}
            initialNumToRender={Math.max(activeIndex + 10, 10)}
            onScrollBeginDrag={onScrollBeginDrag}
            onScrollEndDrag={onScrollEndDrag}
            onScrollToIndexFailed={onScrollToIndexFailed}
          />
        )
        : (
          <View style={styles.empty}>
            <Text size={14} color={INACTIVE}>暂无歌词</Text>
          </View>
        )}
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  dim: {
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  space: {
    paddingTop: '100%',
  },
  line: {
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  lineText: {
    textAlign: 'center',
  },
  activeLine: {
    fontWeight: '700',
  },
  translation: {
    textAlign: 'center',
    paddingTop: 5,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
