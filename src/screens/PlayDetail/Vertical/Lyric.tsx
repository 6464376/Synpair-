import { memo, useMemo, useEffect, useRef, useCallback, useState } from 'react'
import { View, FlatList, Text, Animated, type FlatListProps, type LayoutChangeEvent, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native'
// import { useLayout } from '@/utils/hooks'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { createStyle } from '@/utils/tools'
// import { useComponentIds } from '@/store/common/hook'
import { useTheme, useTextShadow } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useParallaxColors, isValidHexColor } from '@/theme/parallaxColors'
import { AnimatedColorText } from '@/components/common/Text'
import WordLyricText from '@/components/common/WordLyricText'
import { getPosition } from '@/plugins/player'
import { parseLxLyric, findWordLine, getSungCount, type LyricWordLine } from '@/core/lyricWord'
import { setSpText } from '@/utils/pixelRatio'
import playerState from '@/store/player/state'
import { scrollTo } from '@/utils/scroll'
import PlayLine, { type PlayLineType } from '../components/PlayLine'
// import { screenkeepAwake } from '@/utils/nativeModules/utils'
// import { log } from '@/utils/log'
// import { toast } from '@/utils/tools'

type FlatListType = FlatListProps<Line>

// const useLock = () => {
//   const showCommentRef = useRef(false)


//   useEffect(() => {
//     let appstateListener = AppState.addEventListener('change', (state) => {
//       switch (state) {
//         case 'active':
//           if (showLyricRef.current && !showCommentRef.current) screenkeepAwake()
//           break
//         case 'background':
//           screenUnkeepAwake()
//           break
//       }
//     })
//     return () => {
//       appstateListener.remove()
//     }
//   }, [])
//   useEffect(() => {
//     let listener: ReturnType<typeof onNavigationComponentDidDisappearEvent>
//     showCommentRef.current = !!componentIds.comment
//     if (showCommentRef.current) {
//       if (showLyricRef.current) screenUnkeepAwake()
//       listener = onNavigationComponentDidDisappearEvent(componentIds.comment as string, () => {
//         if (showLyricRef.current && AppState.currentState == 'active') screenkeepAwake()
//       })
//     }

//     const rm = global.state_event.on('componentIdsUpdated', (ids) => {

//     })

//     return () => {
//       if (listener) listener.remove()
//     }
//   }, [])
// }

interface LineProps {
  line: Line
  lineNum: number
  activeLine: number
  wordLine: LyricWordLine | null
  onLayout: (lineNum: number, height: number, width: number) => void
}

/** 卡拉OK逐字染色：按播放进度把当前行已唱部分染成主色 */
const WordLine = ({ words, lineTime, text, size, lineHeight, textAlign }: {
  words: LyricWordLine['words']
  lineTime: number
  text: string
  size: number
  lineHeight: number
  textAlign: 'auto' | 'left' | 'right' | 'center' | 'justify'
}) => {
  const c = useParallaxColors()
  const theme = useTheme()
  const textShadow = useTextShadow()
  const customColor = useSettingValue('playDetail.lyricHighlightColor')
  const highlight = isValidHexColor(customColor) ? customColor : c.accent
  const [sungCount, setSungCount] = useState(0)

  useEffect(() => {
    let disposed = false
    const update = () => {
      void getPosition().then(pos => {
        if (disposed) return
        setSungCount(getSungCount(words, pos * 1000 - lineTime))
      }).catch(() => {})
    }
    update()
    const timer = setInterval(update, 100)
    return () => {
      disposed = true
      clearInterval(timer)
    }
  }, [words, lineTime])

  const sung = useMemo(() => {
    let count = sungCount
    let out = ''
    for (const w of words) {
      if (count <= 0) break
      out += w.text.slice(0, count)
      count -= w.text.length
    }
    return out
  }, [words, sungCount])

  const rest = sung ? text.slice(sung.length) : text

  return (
    <Text
      textBreakStrategy="simple"
      style={[{
        ...styles.lineText,
        textAlign,
        lineHeight,
        fontSize: setSpText(size),
        color: theme['c-350'],
      }, textShadow ? {
        textShadowColor: theme['c-primary-dark-300-alpha-800'],
        textShadowOffset: { width: 0.2, height: 0.2 },
        textShadowRadius: 2,
      } : null]}
    >
      {sung ? <Text style={{ color: highlight }}>{sung}</Text> : null}
      {rest}
    </Text>
  )
}

const SmoothWordLine = ({ wordLine, size, lineHeight, textAlign }: {
  wordLine: LyricWordLine
  size: number
  lineHeight: number
  textAlign: 'auto' | 'left' | 'right' | 'center' | 'justify'
}) => {
  const c = useParallaxColors()
  const theme = useTheme()
  const customColor = useSettingValue('playDetail.lyricHighlightColor')
  const highlight = isValidHexColor(customColor) ? customColor : c.accent
  return (
    <WordLyricText
      wordLine={wordLine}
      size={size}
      lineHeight={lineHeight}
      textAlign={textAlign}
      activeColor={highlight}
      inactiveColor={theme['c-350']}
    />
  )
}

const LrcLine = memo(({ line, lineNum, activeLine, wordLine, onLayout }: LineProps) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const isSmoothWordLyric = useSettingValue('player.isSmoothWordLyric')
  const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize')
  const textAlign = useSettingValue('playDetail.style.align')
  const isZoomActiveLrc = useSettingValue('player.isZoomActiveLrc')
  const customColor = useSettingValue('playDetail.lyricHighlightColor')
  const highlight = isValidHexColor(customColor) ? customColor : c.accent
  const size = lrcFontSize / 10
  const lineHeight = setSpText(size) * 1.3

  const active = activeLine == lineNum

  // 当前行放大 1.08 倍，切换行时平滑过渡（transform 不影响 onLayout 测量）
  const zoom = useRef(new Animated.Value(active ? 1.08 : 1)).current
  useEffect(() => {
    Animated.timing(zoom, {
      toValue: active && isZoomActiveLrc ? 1.08 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start()
  }, [active, isZoomActiveLrc, zoom])

  const colors = useMemo(() => {
    return active ? [
      highlight,
      c.accentSoft,
      1,
    ] as const : [
      theme['c-350'],
      theme['c-300'],
      0.6,
    ] as const
  }, [active, theme, c.accentSoft, highlight])

  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    onLayout(lineNum, nativeEvent.layout.height, nativeEvent.layout.width)
  }


  // textBreakStrategy="simple" 用于解决某些设备上字体被截断的问题
  // https://stackoverflow.com/a/72822360
  return (
    <View style={styles.line} onLayout={handleLayout}>
      <Animated.View style={{ transform: [{ scale: zoom }] }}>
        {
          active && wordLine
            ? isSmoothWordLyric
              ? (
                  <SmoothWordLine
                    wordLine={wordLine}
                    size={size}
                    lineHeight={lineHeight}
                    textAlign={textAlign}
                  />
                )
              : (
                  <WordLine
                    words={wordLine.words}
                    lineTime={wordLine.time}
                    text={line.text}
                    size={size}
                    lineHeight={lineHeight}
                    textAlign={textAlign}
                  />
                )
            : (
                <AnimatedColorText style={{
                  ...styles.lineText,
                  textAlign,
                  lineHeight,
                }} textBreakStrategy="simple" color={colors[0]} opacity={colors[2]} size={size}>{line.text}</AnimatedColorText>
              )
        }
        {
          line.extendedLyrics.map((lrc, index) => {
            return (<AnimatedColorText style={{
              ...styles.lineTranslationText,
              textAlign,
              lineHeight: lineHeight * 0.8,
            }} textBreakStrategy="simple" key={index} color={colors[1]} opacity={colors[2]} size={size * 0.8}>{lrc}</AnimatedColorText>)
          })
        }
      </Animated.View>
    </View>
  )
}, (prevProps, nextProps) => {
  return prevProps.line === nextProps.line &&
    prevProps.wordLine === nextProps.wordLine &&
    prevProps.activeLine != nextProps.lineNum &&
    nextProps.activeLine != nextProps.lineNum
})
const wait = async() => new Promise(resolve => setTimeout(resolve, 100))

export default () => {
  const lyricLines = useLrcSet()
  const { line } = useLrcPlay()
  // 逐字歌词数据（卡拉OK染色），随歌单歌曲切换重新解析
  const musicInfo = usePlayerMusicInfo()
  const isWordByWord = useSettingValue('player.isLyricWordByWord')
  const wordLines = useMemo(
    () => (isWordByWord && musicInfo?.lxlrc ? parseLxLyric(musicInfo.lxlrc) : []),
    [isWordByWord, musicInfo?.lxlrc],
  )
  const flatListRef = useRef<FlatList>(null)
  const playLineRef = useRef<PlayLineType>(null)
  const isPauseScrollRef = useRef(true)
  const scrollTimoutRef = useRef<NodeJS.Timeout | null>(null)
  const delayScrollTimeout = useRef<NodeJS.Timeout | null>(null)
  const lineRef = useRef({ line: 0, prevLine: 0 })
  const isFirstSetLrc = useRef(true)
  const scrollInfoRef = useRef<NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null>(null)
  const listLayoutInfoRef = useRef<{ spaceHeight: number, lineHeights: number[] }>({ spaceHeight: 0, lineHeights: [] })
  const scrollCancelRef = useRef<(() => void) | null>(null)
  const isShowLyricProgressSetting = useSettingValue('playDetail.isShowLyricProgressSetting')
  // 当前行固定在歌词区域 42% 位置；全屏歌词通过外部容器控制「展示区域」
  const anchorPosition = 0.42
  // useLock()
  // const [imgUrl, setImgUrl] = useState(null)
  // const theme = useGetter('common', 'theme')
  // const { onLayout, ...layout } = useLayout()

  // useEffect(() => {
  //   const url = playMusicInfo ? playMusicInfo.musicInfo.img : null
  //   if (imgUrl == url) return
  //   setImgUrl(url)
  // // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [playMusicInfo])

  // const imgWidth = useMemo(() => layout.width * 0.75, [layout.width])
  const handleScrollToActive = (index = lineRef.current.line) => {
    if (index < 0) return
    if (flatListRef.current) {
      // console.log('handleScrollToActive', index)
      if (scrollInfoRef.current && lineRef.current.line - lineRef.current.prevLine == 1) {
        let offset = listLayoutInfoRef.current.spaceHeight
        for (let line = 0; line < index; line++) {
          offset += listLayoutInfoRef.current.lineHeights[line]
        }
        offset += (listLayoutInfoRef.current.lineHeights[line] ?? 0) / 2
        try {
          scrollCancelRef.current = scrollTo(flatListRef.current, scrollInfoRef.current, offset - scrollInfoRef.current.layoutMeasurement.height * anchorPosition, 600, () => {
            scrollCancelRef.current = null
          })
        } catch {}
      } else {
        if (scrollCancelRef.current) {
          scrollCancelRef.current()
          scrollCancelRef.current = null
        }
        try {
          flatListRef.current.scrollToIndex({
            index,
            animated: true,
            viewPosition: anchorPosition,
          })
        } catch {}
      }
    }
  }

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollInfoRef.current = nativeEvent
    if (isPauseScrollRef.current) {
      playLineRef.current?.updateScrollInfo(nativeEvent)
    }
  }
  const handleScrollBeginDrag = () => {
    isPauseScrollRef.current = true
    playLineRef.current?.setVisible(true)
    if (delayScrollTimeout.current) {
      clearTimeout(delayScrollTimeout.current)
      delayScrollTimeout.current = null
    }
    if (scrollTimoutRef.current) {
      clearTimeout(scrollTimoutRef.current)
      scrollTimoutRef.current = null
    }
    if (scrollCancelRef.current) {
      scrollCancelRef.current()
      scrollCancelRef.current = null
    }
  }

  const onScrollEndDrag = () => {
    if (!isPauseScrollRef.current) return
    if (scrollTimoutRef.current) clearTimeout(scrollTimoutRef.current)
    scrollTimoutRef.current = setTimeout(() => {
      playLineRef.current?.setVisible(false)
      scrollTimoutRef.current = null
      isPauseScrollRef.current = false
      if (!playerState.isPlay) return
      handleScrollToActive()
    }, 3000)
  }


  useEffect(() => {
    return () => {
      if (delayScrollTimeout.current) {
        clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = null
      }
      if (scrollTimoutRef.current) {
        clearTimeout(scrollTimoutRef.current)
        scrollTimoutRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    // linesRef.current = lyricLines
    listLayoutInfoRef.current.lineHeights = []
    lineRef.current.prevLine = 0
    lineRef.current.line = 0
    if (!flatListRef.current) return
    flatListRef.current.scrollToOffset({
      offset: 0,
      animated: false,
    })
    if (!lyricLines.length) return
    playLineRef.current?.updateLyricLines(lyricLines)
    requestAnimationFrame(() => {
      if (isFirstSetLrc.current) {
        isFirstSetLrc.current = false
        setTimeout(() => {
          isPauseScrollRef.current = false
          handleScrollToActive()
        }, 100)
      } else {
        if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = setTimeout(() => {
          handleScrollToActive(0)
        }, 100)
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lyricLines])

  useEffect(() => {
    if (line < 0) return
    lineRef.current.prevLine = lineRef.current.line
    lineRef.current.line = line
    if (!flatListRef.current || isPauseScrollRef.current) return

    if (line - lineRef.current.prevLine != 1) {
      handleScrollToActive()
      return
    }

    delayScrollTimeout.current = setTimeout(() => {
      delayScrollTimeout.current = null
      handleScrollToActive()
    }, 600)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line])

  useEffect(() => {
    requestAnimationFrame(() => {
      playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
      playLineRef.current?.updateLyricLines(lyricLines)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShowLyricProgressSetting])

  const handleScrollToIndexFailed: FlatListType['onScrollToIndexFailed'] = (info) => {
    void wait().then(() => {
      handleScrollToActive(info.index)
    })
  }

  const handleLineLayout = useCallback<LineProps['onLayout']>((lineNum, height) => {
    listLayoutInfoRef.current.lineHeights[lineNum] = height
    playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
  }, [])

  const handleSpaceLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    listLayoutInfoRef.current.spaceHeight = nativeEvent.layout.height
    playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
  }, [])

  const handlePlayLine = useCallback((time: number) => {
    playLineRef.current?.setVisible(false)
    global.app_event.setProgress(time)
  }, [])

  const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
    return (
      <LrcLine
        line={item}
        lineNum={index}
        activeLine={line}
        wordLine={findWordLine(wordLines, item.time)}
        onLayout={handleLineLayout}
      />
    )
  }
  const getkey: FlatListType['keyExtractor'] = (item, index) => `${index}${item.text}`

  const spaceComponent = useMemo(() => (
    <View style={styles.space} onLayout={handleSpaceLayout}></View>
  ), [handleSpaceLayout])

  return (
    <>
      <FlatList
        data={lyricLines}
        renderItem={renderItem}
        keyExtractor={getkey}
        style={styles.container}
        ref={flatListRef}
        showsVerticalScrollIndicator={false}
        // 关闭原生裁剪：歌词行在 Modal/切歌时数据会清空，removeClippedSubviews 会在
        // Android 上触发「remove view index above child count」的 native 崩溃
        removeClippedSubviews={false}
        ListHeaderComponent={spaceComponent}
        ListFooterComponent={spaceComponent}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        fadingEdgeLength={100}
        initialNumToRender={Math.max(line + 10, 10)}
        onScrollToIndexFailed={handleScrollToIndexFailed}
        onScroll={handleScroll}
      />
      { isShowLyricProgressSetting ? <PlayLine ref={playLineRef} onPlayLine={handlePlayLine} /> : null }
    </>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
    paddingLeft: 20,
    paddingRight: 20,
    // backgroundColor: 'rgba(0,0,0,0.1)',
  },
  space: {
    paddingTop: '100%',
  },
  line: {
    paddingTop: 10,
    paddingBottom: 10,
    // opacity: 0,
  },
  lineText: {
    textAlign: 'center',
    // fontSize: 16,
    // lineHeight: 20,
    // paddingTop: 5,
    // paddingBottom: 5,
    // opacity: 0,
  },
  lineTranslationText: {
    textAlign: 'center',
    // fontSize: 13,
    // lineHeight: 17,
    paddingTop: 5,
    // paddingBottom: 5,
  },
})
