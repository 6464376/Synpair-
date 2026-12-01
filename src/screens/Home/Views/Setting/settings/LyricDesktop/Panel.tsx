import { memo, useCallback, useRef } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import { Block, Chips, ColorDots, Note, SliderRow } from '../../components/Controls'
import Text from '@/components/common/Text'
import CheckBox from '@/components/common/CheckBox'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import Preview from './Preview'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import {
  setDesktopLyricAlpha,
  setDesktopLyricColor,
  setDesktopLyricMaxLineNum,
  setDesktopLyricSingleLine,
  setDesktopLyricTextPosition,
  setDesktopLyricTextSize,
  setDesktopLyricWidth,
  setDesktopLyricPosition,
  setShowDesktopLyricToggleAnima,
  toggleDesktopLyricLock,
} from '@/core/desktopLyric'
import { createStyle } from '@/utils/tools'

/** 预设歌词色（配黑色描边，保证深色壁纸下也能看清） */
const LYRIC_COLORS = [
  '#08E664',
  '#FFFA12',
  '#019CE4',
  '#FF1222',
  '#EF6976',
  '#C851D4',
  '#FFA600',
  '#FFFFFF',
] as const

const X_OPTIONS = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右对齐' },
]

const Y_OPTIONS = [
  { value: 'top', label: '顶部' },
  { value: 'center', label: '垂直居中' },
  { value: 'bottom', label: '底部' },
]

export default memo(() => {
  const c = useParallaxColors()
  const enable = useSettingValue('desktopLyric.enable')
  const isLock = useSettingValue('desktopLyric.isLock')
  const toggleAnima = useSettingValue('desktopLyric.showToggleAnima')
  const singleLine = useSettingValue('desktopLyric.isSingleLine')
  const playedColor = useSettingValue('desktopLyric.style.lyricPlayedColor')
  const textSize = useSettingValue('desktopLyric.style.fontSize')
  const opacity = useSettingValue('desktopLyric.style.opacity')
  const width = useSettingValue('desktopLyric.width')
  const maxLineNum = useSettingValue('desktopLyric.maxLineNum')
  const posX = useSettingValue('desktopLyric.textPosition.x')
  const posY = useSettingValue('desktopLyric.textPosition.y')
  // 悬浮窗在屏幕上的位置（百分比），拖动歌词窗口也会回写到这两个值
  const winX = useSettingValue('desktopLyric.position.x')
  const winY = useSettingValue('desktopLyric.position.y')
  const desktopLyricEnableRef = useRef<DesktopLyricEnableType>(null)

  const handleEnable = useCallback((next: boolean) => {
    desktopLyricEnableRef.current?.setEnabled(next)
  }, [])

  const handleLock = useCallback((next: boolean) => {
    void toggleDesktopLyricLock(next).then(() => {
      updateSetting({ 'desktopLyric.isLock': next })
    })
  }, [])

  const handleAnima = useCallback((next: boolean) => {
    void setShowDesktopLyricToggleAnima(next).then(() => {
      updateSetting({ 'desktopLyric.showToggleAnima': next })
    })
  }, [])

  const handleSingleLine = useCallback((next: boolean) => {
    void setDesktopLyricSingleLine(next).then(() => {
      updateSetting({ 'desktopLyric.isSingleLine': next })
    })
  }, [])

  const handleColor = useCallback((color: string) => {
    const shadow = 'rgba(0,0,0,0.6)'
    void setDesktopLyricColor(null, color, shadow).then(() => {
      updateSetting({
        'desktopLyric.style.lyricPlayedColor': color,
        'desktopLyric.style.lyricShadowColor': shadow,
      })
    })
  }, [])

  const handleTextSize = useCallback((value: number) => {
    void setDesktopLyricTextSize(value).then(() => {
      updateSetting({ 'desktopLyric.style.fontSize': value })
    })
  }, [])

  const handleOpacity = useCallback((value: number) => {
    void setDesktopLyricAlpha(value).then(() => {
      updateSetting({ 'desktopLyric.style.opacity': value })
    })
  }, [])

  const handleWidth = useCallback((value: number) => {
    void setDesktopLyricWidth(value).then(() => {
      updateSetting({ 'desktopLyric.width': value })
    })
  }, [])

  const handleMaxLine = useCallback((value: number) => {
    void setDesktopLyricMaxLineNum(value).then(() => {
      updateSetting({ 'desktopLyric.maxLineNum': value })
    })
  }, [])

  const handlePosX = useCallback((value: string) => {
    void setDesktopLyricTextPosition(value as typeof posX, null).then(() => {
      updateSetting({ 'desktopLyric.textPosition.x': value as typeof posX })
    })
  }, [])

  const handlePosY = useCallback((value: string) => {
    void setDesktopLyricTextPosition(null, value as typeof posY).then(() => {
      updateSetting({ 'desktopLyric.textPosition.y': value as typeof posY })
    })
  }, [])

  const handleWinX = useCallback((value: number) => {
    void setDesktopLyricPosition(value, Number(winY) || 0).catch(() => {})
    updateSetting({ 'desktopLyric.position.x': value })
  }, [winY])

  const handleWinY = useCallback((value: number) => {
    void setDesktopLyricPosition(Number(winX) || 0, value).catch(() => {})
    updateSetting({ 'desktopLyric.position.y': value })
  }, [winX])

  return (
    <>
      {/* 预览不放在卡片里，避免「卡片套卡片」的厚重感 */}
      <View style={styles.previewWrap}>
        <Preview />
      </View>
      <Block>
        <Note>预览背景的毛玻璃与迷你控制栏、底部 Dock 共用一套参数：模糊强度 / 玻璃颜色在「外观 → 玻璃外观」里调，改一次三处同时生效。</Note>
      </Block>

      <Section title="开关">
        <CheckBox check={enable} label="显示桌面歌词" onChange={handleEnable} />
        <CheckBox check={isLock} label="锁定位置（防误触拖动）" onChange={handleLock} />
        <CheckBox check={toggleAnima} label="显示 / 隐藏时的过渡动画" onChange={handleAnima} />
        <CheckBox check={singleLine} label="只显示一行歌词" onChange={handleSingleLine} />
      </Section>
      <DesktopLyricEnable ref={desktopLyricEnableRef} />

      <Section title="歌词颜色">
        <Block style={styles.colorBlock}>
          <ColorDots colors={LYRIC_COLORS} value={String(playedColor ?? '')} onChange={handleColor} />
          <Text size={11} color={c.label2} style={styles.colorValue}>
            {`当前颜色 ${String(playedColor ?? '默认')}`}
          </Text>
        </Block>
      </Section>

      <Section title="字体">
        <Block style={styles.sliderBlock}>
          <SliderRow
            label="字号"
            value={Number(textSize) || 180}
            min={100}
            max={500}
            step={2}
            suffix="%"
            onComplete={handleTextSize}
          />
          <View style={[styles.innerDivider, { backgroundColor: c.separator }]} />
          <SliderRow
            label="不透明度"
            value={Number(opacity) || 100}
            min={10}
            max={100}
            step={2}
            suffix="%"
            onComplete={handleOpacity}
          />
        </Block>
      </Section>

      <Section title="布局">
        <Block style={styles.sliderBlock}>
          <SliderRow
            label="歌词条宽度"
            value={Number(width) || 100}
            min={10}
            max={100}
            suffix="%"
            onComplete={handleWidth}
          />
          <View style={[styles.innerDivider, { backgroundColor: c.separator }]} />
          <SliderRow
            label="最多显示行数"
            value={Number(maxLineNum) || 5}
            min={1}
            max={8}
            onComplete={handleMaxLine}
          />
        </Block>

        <Block style={styles.axisBlock}>
          <Text size={11.5} color={c.label2} style={styles.axisLabel}>窗口水平位置</Text>
          <SliderRow
            label="左右"
            value={Number(winX) || 0}
            min={0}
            max={100}
            step={1}
            suffix="%"
            onComplete={handleWinX}
          />
          <Text size={11.5} color={c.label2} style={styles.axisLabel}>窗口垂直位置</Text>
          <SliderRow
            label="上下"
            value={Number(winY) || 0}
            min={0}
            max={100}
            step={1}
            suffix="%"
            onComplete={handleWinY}
          />
          <Note>关闭「锁定位置」后，也可以直接在屏幕上拖动歌词窗口；拖动结果会自动保存到这里。加减号可一次移动 1%。</Note>
        </Block>

        <Block style={styles.axisBlock}>
          <Text size={11.5} color={c.label2} style={styles.axisLabel}>文字水平对齐</Text>
          <Chips options={X_OPTIONS} value={String(posX ?? 'left')} onChange={handlePosX} style={styles.axisChips} />
          <Text size={11.5} color={c.label2} style={styles.axisLabel}>文字垂直对齐</Text>
          <Chips options={Y_OPTIONS} value={String(posY ?? 'top')} onChange={handlePosY} style={styles.axisChips} />
        </Block>

        {singleLine
          ? <Note>已开启单行显示，「最多显示行数」不生效。</Note>
          : null}
      </Section>
    </>
  )
})

const styles = createStyle({
  previewWrap: {
    marginBottom: 14,
  },
  colorBlock: {
    paddingTop: 4,
  },
  colorValue: {
    marginTop: 2,
    marginBottom: 4,
  },
  sliderBlock: {
    paddingVertical: 4,
  },
  innerDivider: {
    height: 1,
    opacity: 0.5,
  },
  axisBlock: {
    paddingTop: 6,
    paddingBottom: 10,
  },
  axisLabel: {
    marginTop: 8,
    marginBottom: 0,
  },
  axisChips: {
    paddingTop: 8,
    paddingBottom: 4,
  },
})
