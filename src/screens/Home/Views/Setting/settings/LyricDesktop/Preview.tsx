import { memo } from 'react'
import { StyleSheet, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { GlassFrost } from '@/components/common/GlassBlur'

/** 预览用歌词（第一行是「正在唱」的那句） */
const PREVIEW_LYRICS = [
  '晚风吹过旧街角',
  '把心事轻轻放好',
  '耳机里是你的名字',
  '夜色温柔得像你',
  '再陪我听一遍',
  '路灯把影子拉长',
  '这一句唱给你听',
  '就这样慢慢走',
]

/**
 * 桌面歌词实时预览
 * 直接读取桌面歌词的设置，字号 / 行数 / 透明度 / 颜色 / 单行都会即时反映在这里
 */
export default memo(() => {
  const enable = useSettingValue('desktopLyric.enable')
  const fontSize = useSettingValue('desktopLyric.style.fontSize')
  const opacity = useSettingValue('desktopLyric.style.opacity')
  const playedColor = useSettingValue('desktopLyric.style.lyricPlayedColor')
  const unplayColor = useSettingValue('desktopLyric.style.lyricUnplayColor')
  const shadowColor = useSettingValue('desktopLyric.style.lyricShadowColor')
  const singleLine = useSettingValue('desktopLyric.isSingleLine')
  const maxLineNum = useSettingValue('desktopLyric.maxLineNum')
  const c = useParallaxColors()
  const theme = useTheme()

  const base = Math.round(Math.min(20, Math.max(9, 13 * (Number(fontSize) || 180) / 180)))
  const alpha = Math.min(1, Math.max(0.25, (Number(opacity) || 100) / 100))

  // 单行时只显示一句，否则按「最多显示行数」渲染（预览最多 5 行，避免撑爆卡片）
  const count = singleLine ? 1 : Math.max(1, Math.min(Number(maxLineNum) || 5, 5))
  const lineHeight = Math.round(base * 1.62)
  const stageHeight = Math.max(76, count * lineHeight + 26)

  const shadow = {
    textShadowColor: String(shadowColor),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  } as const

  return (
    <View style={styles.wrap}>
      <View style={[styles.stage, { height: stageHeight }, {
        // 预览背景改成和迷你控制栏 / Dock 同一套毛玻璃：底色 + 雾层 + 内描边
        backgroundColor: theme.isDark ? 'rgba(26, 30, 44, 0.72)' : 'rgba(245, 248, 255, 0.70)',
        borderColor: c.glassBorderSoft,
      }]}>
        {/* 壁纸光晕：压在玻璃下面，营造「透过磨砂看见背景」的感觉 */}
        <View style={styles.glow} pointerEvents="none" />
        <GlassFrost />

        <View style={{ opacity: alpha }}>
          {PREVIEW_LYRICS.slice(0, count).map((line, index) => (
            <Text
              key={line}
              size={base}
              style={{
                ...styles.line,
                height: lineHeight,
                color: index === 0 ? String(playedColor) : String(unplayColor),
                opacity: index === 0 ? 1 : Math.max(0.28, 0.72 - (index - 1) * 0.16),
                ...shadow,
              }}
              numberOfLines={1}
            >
              {line}
            </Text>
          ))}
        </View>

        {enable
          ? null
          : (
              <View style={styles.offMask}>
                <Icon name="lyric-off" size={15} color="rgba(255,255,255,0.9)" />
                <Text size={11.5} color="rgba(255,255,255,0.9)">桌面歌词已关闭</Text>
              </View>
            )}
      </View>

      <View style={styles.captionLine}>
        <Text size={10.5} color={c.label2}>实时预览 · 实际窗口全透明</Text>
        <Text size={10.5} color={c.label2}>
          {`字号 ${fontSize ?? 180}% · 不透明度 ${opacity ?? 100}% · ${singleLine ? '单行' : `${count} 行`}`}
        </Text>
      </View>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    marginTop: 10,
    marginBottom: 6,
  },
  stage: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 13,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    right: -40,
    top: -50,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(90, 132, 231, 0.30)',
  },
  line: {
    fontWeight: '600',
    letterSpacing: 0.3,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  offMask: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'rgba(20, 14, 22, 0.55)',
  },
  captionLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
    paddingHorizontal: 2,
  },
})
