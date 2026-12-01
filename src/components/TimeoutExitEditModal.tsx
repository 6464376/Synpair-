import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import CheckBox from '@/components/common/CheckBox'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSheetSurface } from '@/components/common/MiniSheet'
import { GlassFrost } from '@/components/common/GlassBlur'
import { useWindowSize } from '@/utils/hooks'
import { createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import {
  cancelTimeoutExit,
  startTimeoutExit,
  stopTimeoutExit,
  useTimeoutExitTimeInfo,
  onTimeUpdate,
} from '@/core/player/timeoutExit'

const MAX_MIN = 1440

/** 固定预设：不用再手输分钟，点一下就生效 */
const PRESETS = [
  { min: 15, label: '15 分钟', desc: '小憩一会儿' },
  { min: 30, label: '30 分钟', desc: '通勤 / 午休' },
  { min: 45, label: '45 分钟', desc: '一集剧的时间' },
  { min: 60, label: '1 小时', desc: '最常用' },
  { min: 90, label: '1.5 小时', desc: '长一点' },
  { min: 120, label: '2 小时', desc: '睡前长听' },
] as const

const formatTime = (time: number) => {
  const h = Math.trunc(time / 3600)
  const hStr = h ? `${h}:` : ''
  time = time % 3600
  const m = Math.trunc(time / 60).toString().padStart(2, '0')
  const s = Math.trunc(time % 60).toString().padStart(2, '0')
  return `${hStr}${m}:${s}`
}

/** 供播放页功能行 / 播放设置判断「定时是否已开启」 */
export const useTimeInfo = () => {
  const [exitTimeInfo, setExitTimeInfo] = useState({
    cancelText: '',
    confirmText: '',
    isPlayedStop: false,
    active: false,
  })

  useEffect(() => {
    let active: boolean | null = null
    return onTimeUpdate((time, isPlayedStop) => {
      if (time < 0) {
        if (active) {
          setExitTimeInfo({ cancelText: isPlayedStop ? '取消等待' : '', confirmText: '', isPlayedStop, active: false })
          active = false
        }
      } else if (active !== true) {
        setExitTimeInfo({ cancelText: '取消定时', confirmText: '重新设置', isPlayedStop, active: true })
        active = true
      }
    })
  }, [])

  return exitTimeInfo
}

export interface TimeoutExitEditModalType {
  show: () => void
}
interface TimeoutExitEditModalProps {
  timeInfo: ReturnType<typeof useTimeInfo>
}

/**
 * 定时关闭（重排版）
 * 以前是一个输入框 + 两行说明，既不好看也要手输分钟。
 * 现在改成：状态条 → 六个固定时长卡片 → 自定义输入 → 播完当前开关 → 取消入口。
 */
export default forwardRef<TimeoutExitEditModalType, TimeoutExitEditModalProps>(({ timeInfo }, ref) => {
  const c = useParallaxColors()
  const surface = useSheetSurface()
  const windowSize = useWindowSize()
  const modalRef = useRef<ModalType>(null)
  const [custom, setCustom] = useState('')
  const [remaining, setRemaining] = useState(-1)
  const timeDetail = useTimeoutExitTimeInfo()
  const timeoutExitPlayed = useSettingValue('player.timeoutExitPlayed')

  useImperativeHandle(ref, () => ({
    show() { modalRef.current?.setVisible(true) },
  }))

  // 每秒刷新剩余时间，弹窗打开时也能看到倒计时
  useEffect(() => onTimeUpdate(time => { setRemaining(time) }), [])
  const shownTime = remaining >= 0 ? remaining : timeDetail.time

  const maxHeight = Math.round((windowSize.height || 780) * 0.62)

  const start = useCallback((min: number) => {
    if (!Number.isFinite(min) || min <= 0) {
      toast('请输入有效的分钟数')
      return
    }
    if (min > MAX_MIN) {
      toast(`最多支持 ${MAX_MIN} 分钟`)
      return
    }
    cancelTimeoutExit()
    startTimeoutExit(min * 60)
    updateSetting({ 'player.timeoutExit': String(min) })
    setCustom('')
    toast(`已设置 ${min} 分钟后关闭`)
    modalRef.current?.setVisible(false)
  }, [])

  const handleCancel = useCallback(() => {
    stopTimeoutExit()
    cancelTimeoutExit()
    toast('已取消定时关闭')
    modalRef.current?.setVisible(false)
  }, [])

  const active = timeInfo.active || shownTime > 0
  const statusText = useMemo(() => {
    if (timeDetail.isPlayedStop) return '正在等待当前歌曲播放完毕…'
    if (active && shownTime > 0) return `将在 ${formatTime(shownTime)} 后自动关闭`
    return '当前未开启定时关闭'
  }, [active, shownTime, timeDetail.isPlayedStop])

  return (
    <Modal ref={modalRef} blur={false} bgColor="rgba(20, 30, 55, 0.36)">
      <View style={styles.host} pointerEvents="box-none">
        <View
          style={[styles.sheet, { backgroundColor: surface, borderColor: c.glassBorderSoft, maxHeight }]}
          onStartShouldSetResponder={() => true}
        >
          <GlassFrost />
          <View style={styles.grabberWrap} pointerEvents="none">
            <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
          </View>

          <View style={styles.head}>
            <View style={[styles.headIcon, { backgroundColor: c.accentSoft }]}>
              <Icon name="music_time" size={16} color={c.accentText} />
            </View>
            <View style={styles.headText}>
              <Text size={15} color={c.label} style={styles.title}>定时关闭</Text>
              <Text size={11} color={c.label3} numberOfLines={1}>到点后自动停止播放并退出</Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: c.fill }]}
              activeOpacity={0.7}
              onPress={() => { modalRef.current?.setVisible(false) }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="close" size={11} color={c.label2} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
            <View style={[styles.statusBar, { backgroundColor: active ? c.accentSoft : c.fill }]}>
              <Icon name={active ? 'play-outline' : 'music_time'} size={14} color={active ? c.accentText : c.label2} />
              <Text size={12.5} color={active ? c.accentText : c.label2} style={styles.statusText} numberOfLines={1}>
                {statusText}
              </Text>
            </View>

            <Text size={11} color={c.label3} style={styles.groupTitle}>快捷时长</Text>
            <View style={styles.presetGrid}>
              {PRESETS.map(item => (
                <TouchableOpacity
                  key={item.min}
                  style={[styles.preset, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
                  activeOpacity={0.7}
                  onPress={() => { start(item.min) }}
                >
                  <Text size={14} color={c.label} style={styles.presetLabel}>{item.label}</Text>
                  <Text size={10} color={c.label3} numberOfLines={1}>{item.desc}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text size={11} color={c.label3} style={styles.groupTitle}>自定义分钟数</Text>
            <View style={[styles.customRow, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
              <TextInput
                style={[styles.customInput, { color: c.label }]}
                value={custom}
                onChangeText={setCustom}
                keyboardType="number-pad"
                placeholder="例如 25"
                placeholderTextColor={c.label3}
                maxLength={4}
              />
              <TouchableOpacity
                style={[styles.customBtn, { backgroundColor: c.accent }]}
                activeOpacity={0.8}
                onPress={() => { start(parseInt(custom, 10)) }}
              >
                <Text size={12.5} color="#fff" style={styles.customBtnText}>启动</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.optionRow, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
              <View style={styles.optionText}>
                <Text size={13} color={c.label} style={styles.optionTitle}>播完当前歌曲再退出</Text>
                <Text size={10.5} color={c.label3}>到点时不打断正在播放的这一首</Text>
              </View>
              <CheckBox
                check={timeoutExitPlayed}
                onChange={next => { updateSetting({ 'player.timeoutExitPlayed': next }) }}
                need
              />
            </View>

            {active
              ? (
                  <TouchableOpacity
                    style={[styles.cancelBtn, { borderColor: c.glassBorderSoft }]}
                    activeOpacity={0.7}
                    onPress={handleCancel}
                  >
                    <Icon name="close" size={12} color={c.label2} />
                    <Text size={12.5} color={c.label2} style={styles.cancelText}>取消当前定时</Text>
                  </TouchableOpacity>
                )
              : null}
            <View style={{ height: 6 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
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
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  headIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    flex: 1,
  },
  title: {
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
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  statusText: {
    flex: 1,
    fontWeight: '600',
  },
  groupTitle: {
    paddingTop: 6,
    paddingBottom: 6,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  preset: {
    width: '31.5%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 3,
  },
  presetLabel: {
    fontWeight: '700',
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  customInput: {
    flex: 1,
    height: 34,
    fontSize: 14,
  },
  customBtn: {
    height: 30,
    paddingHorizontal: 14,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBtnText: {
    fontWeight: '700',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    fontWeight: '600',
    marginBottom: 2,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cancelText: {
    fontWeight: '600',
  },
})
