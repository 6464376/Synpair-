import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Slider from '@/components/common/Slider'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSheetSurface } from '@/components/common/MiniSheet'
import { GlassFrost } from '@/components/common/GlassBlur'
import { useWindowSize } from '@/utils/hooks'
import { createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { setPlaybackRate, setVolume, updateMetaData } from '@/plugins/player'
import { setPlaybackRate as setLyricPlaybackRate } from '@/core/lyric'
import { PLAY_STYLES } from '@/components/common/PlayStyleRow'
import { showMiniSheet } from '@/core/miniSheet'
import playerState from '@/store/player/state'
import { MUSIC_TOGGLE_MODE, MUSIC_TOGGLE_MODE_LIST } from '@/config/constant'
import { useI18n } from '@/lang'
import TimeoutExitEditModal, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'
import MusicToggleModal, { type MusicToggleModalType } from '@/screens/Home/Views/Mylist/MusicList/MusicToggleModal'

export interface PlaySettingsSheetType {
  show: () => void
  hide: () => void
}

const StepBtn = ({ text, onPress }: { text: string, onPress: () => void }) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={[styles.stepBtn, { backgroundColor: c.fill }]}
      activeOpacity={0.6}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
    >
      <Text size={14} color={c.label2} style={styles.stepText}>{text}</Text>
    </TouchableOpacity>
  )
}

/** 一行参数：标题 + 数值 + [- 滑杆 +]（紧凑版） */
const ParamRow = ({ label, value, min, max, step, onChange, onCommit, format }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  onCommit?: (value: number) => void
  format: (value: number) => string
}) => {
  const c = useParallaxColors()
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))
  return (
    <View style={styles.paramRow}>
      <View style={styles.paramHead}>
        <Text size={12.5} color={c.label} style={styles.paramLabel}>{label}</Text>
        <Text size={12} color={c.label2} style={styles.paramValue}>{format(value)}</Text>
      </View>
      <View style={styles.sliderRow}>
        <StepBtn text="−" onPress={() => { const v = clamp(value - step); onChange(v); onCommit?.(v) }} />
        <View style={styles.sliderWrap}>
          <Slider
            value={value}
            minimumValue={min}
            maximumValue={max}
            step={step}
            onValueChange={onChange}
            onSlidingComplete={onCommit ?? onChange}
          />
        </View>
        <StepBtn text="+" onPress={() => { const v = clamp(value + step); onChange(v); onCommit?.(v) }} />
      </View>
    </View>
  )
}

const LinkRow = ({ label, value, onPress }: { label: string, value: string, onPress: () => void }) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity style={styles.linkRow} activeOpacity={0.6} onPress={onPress}>
      <Text size={12.5} color={c.label} style={styles.paramLabel}>{label}</Text>
      <View style={styles.linkRight}>
        <Text size={11.5} color={c.label2}>{value}</Text>
        <Icon name="chevron-right" size={12} color={c.chevron} />
      </View>
    </TouchableOpacity>
  )
}

/** 一行小胶囊选项 */
const ChipRow = ({ label, options, value, onChange }: {
  label: string
  options: ReadonlyArray<{ key: string, label: string }>
  value: string
  onChange: (key: string) => void
}) => {
  const c = useParallaxColors()
  return (
    <View style={styles.chipRow}>
      <Text size={11.5} color={c.label3} style={styles.chipLabel}>{label}</Text>
      <View style={styles.chipWrap}>
        {options.map(item => {
          const active = item.key === value
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.chip, {
                backgroundColor: active ? c.accentSoft : 'transparent',
                borderColor: active ? c.accent : c.glassBorderSoft,
              }]}
              activeOpacity={0.7}
              onPress={() => { if (!active) onChange(item.key) }}
            >
              <Text size={11} color={active ? c.accentText : c.label2} style={active ? styles.chipActive : undefined}>{item.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

const ALIGNS = [
  { key: 'left', label: '居左' },
  { key: 'center', label: '居中' },
  { key: 'right', label: '居右' },
] as const

const POSITIONS = [
  { key: 'top', label: '靠上' },
  { key: 'center', label: '居中' },
  { key: 'bottom', label: '靠下' },
] as const

const MODE_NAME: Record<string, 'play_list_loop' | 'play_list_random' | 'play_list_order' | 'play_single_loop' | 'play_single'> = {
  [MUSIC_TOGGLE_MODE.listLoop]: 'play_list_loop',
  [MUSIC_TOGGLE_MODE.random]: 'play_list_random',
  [MUSIC_TOGGLE_MODE.list]: 'play_list_order',
  [MUSIC_TOGGLE_MODE.singleLoop]: 'play_single_loop',
  [MUSIC_TOGGLE_MODE.none]: 'play_single',
}

/**
 * 播放设置（迷你版）
 * 桌面歌词不再塞在这里（开关在播放页功能行 / 设置里的桌面歌词面板），
 * 只保留播放模式、定时、音量、速度、歌词大小与位置、样式、换源。
 */
export default forwardRef<PlaySettingsSheetType, {}>((props, ref) => {
  const c = useParallaxColors()
  const t = useI18n()
  const surface = useSheetSurface()
  const windowSize = useWindowSize()
  const modalRef = useRef<ModalType>(null)
  const toggleSourceRef = useRef<MusicToggleModalType>(null)
  const timeoutRef = useRef<TimeoutExitEditModalType>(null)
  const [visible, setVisible] = useState(false)

  const volume = Math.trunc(useSettingValue('player.volume') * 100)
  const playbackRate = Math.trunc(useSettingValue('player.playbackRate') * 100)
  const playStyle = useSettingValue('player.playStyle')
  const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize')
  const lrcAlign = useSettingValue('playDetail.style.align')
  const previewFontSize = useSettingValue('playDetail.vertical.style.lyricPreviewFontSize') ?? 14
  const previewAlign = useSettingValue('playDetail.vertical.style.lyricPreviewAlign') ?? 'center'
  const previewPosition = useSettingValue('playDetail.vertical.style.lyricPreviewPosition') ?? 'center'
  const previewOffset = useSettingValue('playDetail.vertical.style.lyricPreviewOffset') ?? 0
  const togglePlayMethod = useSettingValue('player.togglePlayMethod')
  const timeInfo = useTimeInfo()

  const [sliderVolume, setSliderVolume] = useState(volume)
  const [sliderRate, setSliderRate] = useState(playbackRate)

  useEffect(() => { setSliderVolume(volume) }, [volume])
  useEffect(() => { setSliderRate(playbackRate) }, [playbackRate])

  useImperativeHandle(ref, () => ({
    show() { setVisible(true) },
    hide() { setVisible(false) },
  }))

  useEffect(() => {
    modalRef.current?.setVisible(visible)
  }, [visible])

  const handleVolume = useCallback((value: number) => {
    setSliderVolume(value)
    void setVolume(value / 100)
  }, [])

  const commitVolume = useCallback((value: number) => {
    setSliderVolume(value)
    void setVolume(value / 100)
    updateSetting({ 'player.volume': value / 100 })
  }, [])

  const handleRate = useCallback((value: number) => {
    setSliderRate(value)
    void setPlaybackRate(value / 100)
  }, [])

  const commitRate = useCallback((value: number) => {
    setSliderRate(value)
    const rate = value / 100
    void setPlaybackRate(rate)
    void setLyricPlaybackRate(rate)
    void updateMetaData(playerState.musicInfo, playerState.isPlay, true)
    updateSetting({ 'player.playbackRate': rate })
  }, [])

  const handleStyle = useCallback(() => {
    void showMiniSheet({
      title: '播放器样式',
      items: PLAY_STYLES.map(s => ({
        key: s.action,
        label: s.label,
        active: s.action == playStyle,
      })),
    }).then(key => {
      if (!key || key == playStyle) return
      updateSetting({ 'player.playStyle': key as typeof PLAY_STYLES[number]['action'] })
    })
  }, [playStyle])

  const cyclePlayMode = useCallback(() => {
    let index = MUSIC_TOGGLE_MODE_LIST.indexOf(togglePlayMethod)
    if (++index >= MUSIC_TOGGLE_MODE_LIST.length) index = 0
    const mode = MUSIC_TOGGLE_MODE_LIST[index]
    updateSetting({ 'player.togglePlayMethod': mode })
    toast(t(MODE_NAME[mode] ?? 'play_list_loop'))
  }, [t, togglePlayMethod])

  const getSource = () => {
    const info = playerState.playMusicInfo.musicInfo
    if (!info) return ''
    return 'progress' in info ? info.metadata.musicInfo.source : (info).source
  }

  const styleLabel = useMemo(() => PLAY_STYLES.find(s => s.action == playStyle)?.label ?? '唱片机', [playStyle])
  const modeLabel = useMemo(() => t(MODE_NAME[togglePlayMethod] ?? 'play_list_loop'), [t, togglePlayMethod])
  // 更迷你：默认只占半屏多一点，内容超了再滚
  const maxHeight = Math.round((windowSize.height || 780) * 0.56)

  return (
    <>
    <Modal ref={modalRef} blur={false} bgColor="rgba(20, 30, 55, 0.36)" onHide={() => { setVisible(false) }}>
      <View style={styles.host} pointerEvents="box-none">
        <View
          style={[styles.sheet, { backgroundColor: surface, borderColor: c.glassBorderSoft, maxHeight }]}
        >
          <GlassFrost />
          <View style={styles.grabberWrap} pointerEvents="none">
            <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
          </View>
          <View style={styles.head}>
            <View style={styles.headSide} />
            <Text size={14} color={c.label} style={styles.title}>播放设置</Text>
            <View style={styles.headSide}>
              <TouchableOpacity
                style={[styles.closeBtn, { backgroundColor: c.fill }]}
                activeOpacity={0.7}
                onPress={() => { setVisible(false) }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="close" size={11} color={c.label2} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
            bounces={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            <Text size={11} color={c.label3} style={styles.groupTitle}>播放</Text>
            <LinkRow label="播放模式" value={modeLabel} onPress={cyclePlayMode} />
            <LinkRow
              label="定时退出"
              value={timeInfo.active ? '已开启' : '未开启'}
              onPress={() => { setVisible(false); requestAnimationFrame(() => { timeoutRef.current?.show() }) }}
            />
            <ParamRow
              label="音量"
              value={sliderVolume}
              min={0}
              max={100}
              step={1}
              onChange={handleVolume}
              onCommit={commitVolume}
              format={v => `${Math.round(v)}%`}
            />
            <ParamRow
              label="播放速度"
              value={sliderRate}
              min={60}
              max={200}
              step={5}
              onChange={handleRate}
              onCommit={commitRate}
              format={v => `${(v / 100).toFixed(2)}x`}
            />

            <View style={[styles.divider, { backgroundColor: c.separator }]} />

            <Text size={11} color={c.label3} style={styles.groupTitle}>歌词页</Text>
            <ParamRow
              label="歌词页字号"
              value={lrcFontSize}
              min={100}
              max={300}
              step={2}
              onChange={v => { updateSetting({ 'playDetail.vertical.style.lrcFontSize': v }) }}
              onCommit={v => { updateSetting({ 'playDetail.vertical.style.lrcFontSize': v }) }}
              format={v => `${Math.round(v)}`}
            />
            <ChipRow
              label="歌词页对齐"
              options={ALIGNS}
              value={lrcAlign}
              onChange={key => { updateSetting({ 'playDetail.style.align': key as 'left' | 'center' | 'right' }) }}
            />

            <Text size={11} color={c.label3} style={styles.groupTitle}>封面歌词</Text>
            <ParamRow
              label="字号"
              value={previewFontSize}
              min={10}
              max={24}
              step={1}
              onChange={v => { updateSetting({ 'playDetail.vertical.style.lyricPreviewFontSize': v }) }}
              onCommit={v => { updateSetting({ 'playDetail.vertical.style.lyricPreviewFontSize': v }) }}
              format={v => `${Math.round(v)}`}
            />
            <ChipRow
              label="对齐"
              options={ALIGNS}
              value={previewAlign}
              onChange={key => { updateSetting({ 'playDetail.vertical.style.lyricPreviewAlign': key as 'left' | 'center' | 'right' }) }}
            />
            <ChipRow
              label="位置"
              options={POSITIONS}
              value={previewPosition}
              onChange={key => { updateSetting({ 'playDetail.vertical.style.lyricPreviewPosition': key as 'top' | 'center' | 'bottom' }) }}
            />
            <ParamRow
              label="上下偏移"
              value={previewOffset}
              min={-60}
              max={60}
              step={1}
              onChange={v => { updateSetting({ 'playDetail.vertical.style.lyricPreviewOffset': v }) }}
              onCommit={v => { updateSetting({ 'playDetail.vertical.style.lyricPreviewOffset': v }) }}
              format={v => `${Math.round(v)}`}
            />

            <View style={[styles.divider, { backgroundColor: c.separator }]} />

            <Text size={11} color={c.label3} style={styles.groupTitle}>其他</Text>
            <LinkRow label="播放器样式" value={styleLabel} onPress={handleStyle} />
            <LinkRow
              label="歌曲换源"
              value={getSource() == 'local' ? '本地歌曲不支持' : '换一首同名的'}
              onPress={() => {
                const info = playerState.playMusicInfo.musicInfo
                if (!info) return
                toggleSourceRef.current?.show({
                  musicInfo: 'progress' in info ? info.metadata.musicInfo : info,
                  listId: playerState.playMusicInfo.listId ?? '',
                })
              }}
            />
            <View style={{ height: 6 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
    <MusicToggleModal ref={toggleSourceRef} />
    <TimeoutExitEditModal ref={timeoutRef} timeInfo={timeInfo} />
    </>
  )
})

const styles = createStyle({
  host: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  sheet: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#1A2540',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 26,
    elevation: 18,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 7,
    paddingBottom: 1,
  },
  grabber: {
    width: 32,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 4,
  },
  headSide: {
    width: 36,
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  groupTitle: {
    paddingTop: 6,
    paddingBottom: 2,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  paramRow: {
    paddingVertical: 5,
  },
  paramHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paramLabel: {
    fontWeight: '700',
  },
  paramValue: {
    fontWeight: '600',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sliderWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  stepText: {
    fontWeight: '700',
    lineHeight: 17,
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    paddingVertical: 4,
  },
  chipLabel: {
    marginBottom: 4,
  },
  chipWrap: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    flex: 1,
    height: 27,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 5,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
  },
  linkRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
})
