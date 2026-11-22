import { memo, useMemo } from 'react'
import { TouchableOpacity, View, type TextStyle } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'

type Align = 'left' | 'center' | 'right'
type Position = 'top' | 'center' | 'bottom'

const alignOf = (value: string | undefined): TextStyle['textAlign'] => {
  if (value === 'left' || value === 'right') return value
  return 'center'
}

const justifyOf = (value: string | undefined) => {
  if (value === 'top') return 'flex-start' as const
  if (value === 'bottom') return 'flex-end' as const
  return 'center' as const
}

/**
 * 播放页歌词预览
 * 唱片下方固定三行：上一句（淡）/ 当前句（品牌色加粗）/ 下一句（淡），
 * 点一下进入整页歌词。字号、水平对齐、垂直位置都能在「播放设置」里自由调。
 */
export default memo(({ onPress }: { onPress: () => void }) => {
  const c = useParallaxColors()
  const lines = useLrcSet()
  const { line } = useLrcPlay()
  const fontSize = useSettingValue('playDetail.vertical.style.lyricPreviewFontSize') ?? 14
  const align = alignOf(useSettingValue('playDetail.vertical.style.lyricPreviewAlign') as Align)
  const position = justifyOf(useSettingValue('playDetail.vertical.style.lyricPreviewPosition') as Position)

  const texts = useMemo(() => {
    if (!lines.length) return null
    const safeIndex = Math.min(Math.max(line, 0), lines.length - 1)
    const current = lines[safeIndex]
    return {
      prev: lines[safeIndex - 1]?.text?.trim() ?? '',
      current: current?.text?.trim() ?? '',
      next: lines[safeIndex + 1]?.text?.trim() ?? '',
      translation: current?.extendedLyrics?.[0]?.trim() ?? '',
    }
  }, [line, lines])

  const sideSize = Math.max(9, Math.round(fontSize * 0.79))
  const transSize = Math.max(8, Math.round(fontSize * 0.72))
  const textAlignStyle: TextStyle = { textAlign: align }

  if (!texts) {
    return (
      <TouchableOpacity style={[styles.wrap, { justifyContent: position }]} activeOpacity={0.7} onPress={onPress}>
        <Text size={11.5} color={c.label3} style={textAlignStyle}>暂无歌词</Text>
        <View style={styles.hintRow}>
          <Icon name="lyric-on" size={11} color={c.label3} />
          <Text size={10.5} color={c.label3}>点击查看歌词页</Text>
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <TouchableOpacity style={[styles.wrap, { justifyContent: position }]} activeOpacity={0.75} onPress={onPress}>
      <Text size={sideSize} color={c.label3} numberOfLines={1} style={[styles.side, textAlignStyle]}>
        {texts.prev || ' '}
      </Text>
      <Text size={fontSize} color={c.accentText} numberOfLines={1} style={[styles.current, textAlignStyle]}>
        {texts.current || '♪'}
      </Text>
      {texts.translation
        ? <Text size={transSize} color={c.label3} numberOfLines={1} style={[styles.translation, textAlignStyle]}>{texts.translation}</Text>
        : null}
      <Text size={sideSize} color={c.label3} numberOfLines={1} style={[styles.side, textAlignStyle]}>
        {texts.next || ' '}
      </Text>
    </TouchableOpacity>
  )
})

const styles = createStyle({
  wrap: {
    height: 88,
    alignItems: 'stretch',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  side: {
    opacity: 0.72,
  },
  current: {
    fontWeight: '700',
    letterSpacing: 0.3,
    marginVertical: 3,
  },
  translation: {
    marginTop: -1,
    marginBottom: 2,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 2,
  },
})
