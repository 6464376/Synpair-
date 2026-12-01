import { memo, useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { getAudioCapabilities, onAudioDeviceChange, type DeviceAudioCapabilities } from '@/utils/nativeModules/utils'
import { pickMaxQualityByDevice } from '@/core/deviceQuality'

/**
 * 设备音质（重新排版）
 * 顶部横幅显示当前输出设备与自动适配档位，下面依次是能力指标、设备信息、音质档位兼容性。
 * 开启"自动适配"后，蓝牙/有线耳机插拔会自动重新读取能力并切到设备支持的最高档位。
 */

const OUTPUT_TYPE_LABEL: Record<number, string> = {
  0: '听筒', 1: '内置扬声器', 2: '有线耳机（带麦）', 3: '有线耳机',
  4: '模拟线路输出', 5: '数字线路输出', 6: '蓝牙 SCO', 7: '蓝牙 A2DP',
  8: 'HDMI', 9: 'USB 音频设备', 10: 'USB 配件', 11: '底座', 12: 'USB 耳机',
  13: '助听器', 14: 'HDMI ARC', 15: '蓝牙 A2DP 耳机', 16: '广播',
  17: 'Dock 数字', 18: 'BLE 耳机', 19: 'BLE 音箱', 20: 'Hearing Aid',
  21: '有线音箱', 22: '联想音频', 23: 'USB 音频', 24: '蓝牙 LE 广播',
}

const CODEC_LABEL: Record<string, string> = {
  'audio/flac': 'FLAC', 'audio/mpeg': 'MP3', 'audio/mp4a-latm': 'AAC',
  'audio/opus': 'Opus', 'audio/vorbis': 'Vorbis', 'audio/raw': 'PCM',
  'audio/ac3': 'AC-3', 'audio/eac3': 'E-AC-3', 'audio/dts': 'DTS',
  'audio/ape': 'APE', 'audio/wav': 'WAV',
}

const QUALITY_LABEL: Record<string, string> = {
  '128k': '标准 128k', '192k': '标准 192k', '320k': '高品 320k',
  flac: '无损 FLAC', flac24bit: 'Hi-Res 24bit', wav: 'WAV', ape: 'APE',
}

const formatRate = (rate: number) => rate >= 1000 ? `${(rate / 1000).toFixed(rate % 1000 ? 1 : 0)} kHz` : `${rate} Hz`

const Metric = ({ label, value }: { label: string, value: string }) => {
  const c = useParallaxColors()
  return (
    <View style={[styles.metric, { backgroundColor: c.fill }]}>
      <Text size={15} color={c.label} style={styles.metricValue} numberOfLines={1}>{value}</Text>
      <Text size={10} color={c.label3} numberOfLines={1}>{label}</Text>
    </View>
  )
}

const QualityRow = ({ name, desc, state, active }: { name: string, desc: string, state: 'ok' | 'warn' | 'no', active?: boolean }) => {
  const c = useParallaxColors()
  const color = state === 'ok' ? '#2E9E6B' : state === 'warn' ? '#D98324' : c.label3
  const icon = state === 'ok' ? 'checkbox-marked' : state === 'warn' ? 'help' : 'close'
  return (
    <View style={[styles.qualityRow, active && { backgroundColor: c.accentSoft }]}>
      <Icon name={icon} size={13} color={color} />
      <Text size={12.5} color={active ? c.accentText : c.label} style={styles.qualityName}>{name}</Text>
      {active ? <Text size={9.5} color={c.accentText} style={styles.activeTag}>当前</Text> : null}
      <Text size={10.5} color={c.label3} style={styles.qualityDesc} numberOfLines={1}>{desc}</Text>
    </View>
  )
}

export default memo(({ hideHeader = false }: { hideHeader?: boolean }) => {
  const c = useParallaxColors()
  const quality = useSettingValue('player.playQuality')
  const autoQuality = useSettingValue('player.autoQualityByDevice')
  const [info, setInfo] = useState<DeviceAudioCapabilities | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    void getAudioCapabilities().then(data => {
      setInfo(data)
      setLoading(false)
    })
  }, [])

  useEffect(() => { load() }, [load])
  // 设备插拔后自动刷新设备能力展示
  useEffect(() => onAudioDeviceChange(() => { setTimeout(load, 1200) }), [load])

  const codecs = info?.codecs ?? []
  const hasFlac = codecs.includes('audio/flac')
  const hasLossy = codecs.includes('audio/mpeg') || codecs.includes('audio/mp4a-latm')
  const hiResOutput = (info?.sampleRate ?? 0) >= 96000 && (info?.proAudio || info?.lowLatency)
  const outputs = info?.outputs ?? []
  const outputNames = outputs.length
    ? outputs.slice(0, 3).map(o => OUTPUT_TYPE_LABEL[o.type] ?? o.productName ?? `类型 ${o.type}`).join(' · ')
    : '未检测到输出设备'
  const codecNames = codecs.slice(0, 8).map(k => CODEC_LABEL[k] ?? k.replace('audio/', '').toUpperCase()).join(' · ') || '未知'
  const suggested = info ? pickMaxQualityByDevice(info) : null

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        {hideHeader
          ? <View style={styles.headText} />
          : (
              <View style={styles.headText}>
                <Text size={15} color={c.label} style={styles.headTitle}>设备音质</Text>
                <Text size={11.5} color={c.label3} style={styles.headSub}>按设备能力自动选择最高可用音质</Text>
              </View>
            )}
        <TouchableOpacity
          style={[styles.refreshBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={load}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {loading ? <ActivityIndicator size="small" color={c.label2} /> : <Icon name="available_updates" size={13} color={c.label2} />}
        </TouchableOpacity>
      </View>

      {/* 自动适配开关 */}
      <TouchableOpacity
        style={[styles.autoRow, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.7}
        onPress={() => { updateSetting({ 'player.autoQualityByDevice': !autoQuality }) }}
      >
        <View style={[styles.autoIcon, { backgroundColor: c.accentSoft }]}>
          <Icon name="leaderboard" size={15} color={c.accentText} />
        </View>
        <View style={styles.autoText}>
          <Text size={13.5} color={c.label} style={styles.autoTitle}>换设备自动切换最高音质</Text>
          <Text size={10.5} color={c.label3}>蓝牙耳机 / 有线耳机插拔后自动重新检测</Text>
        </View>
        <View style={[styles.switch, { backgroundColor: autoQuality ? c.accent : c.fill }]}>
          <View style={[styles.switchKnob, autoQuality && styles.switchKnobOn]} />
        </View>
      </TouchableOpacity>

      {/* 当前设备 + 自动适配档位横幅 */}
      {info ? (
        <View style={[styles.banner, { backgroundColor: c.accentSoft, borderColor: c.glassBorderSoft }]}>
          <Icon name="volume-higt" size={16} color={c.accentText} />
          <View style={styles.bannerText}>
            <Text size={11} color={c.label} numberOfLines={1}>{outputNames}</Text>
            <Text size={10} color={c.label3}>
              {`采样率 ${formatRate(info.sampleRate)} · 建议 ${suggested ? QUALITY_LABEL[suggested] ?? suggested : '—'} · 当前 ${QUALITY_LABEL[quality] ?? quality}`}
            </Text>
          </View>
        </View>
      ) : null}

      {loading && !info
        ? (
            <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={c.accent} />
                <Text size={12} color={c.label3}>正在读取设备音频能力…</Text>
              </View>
            </View>
          )
        : !info
          ? (
              <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                <Text size={12} color={c.label3}>这台设备暂时读不到音频能力信息</Text>
              </View>
            )
          : (
              <>
                <View style={styles.metrics}>
                  <Metric label="输出采样率" value={formatRate(info.sampleRate)} />
                  <Metric label="缓冲帧数" value={info.framesPerBuffer ? `${info.framesPerBuffer}` : '—'} />
                  <Metric label="低延迟" value={info.lowLatency ? '支持' : '不支持'} />
                  <Metric label="Pro Audio" value={info.proAudio ? '支持' : '不支持'} />
                </View>

                <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                  <View style={styles.infoRow}>
                    <Text size={11.5} color={c.label3} style={styles.infoLabel}>输出设备</Text>
                    <Text size={11.5} color={c.label} style={styles.infoValue} numberOfLines={2}>{outputNames}</Text>
                  </View>
                  <View style={[styles.divider, { backgroundColor: c.separator }]} />
                  <View style={styles.infoRow}>
                    <Text size={11.5} color={c.label3} style={styles.infoLabel}>可解码</Text>
                    <Text size={11.5} color={c.label} style={styles.infoValue} numberOfLines={2}>{codecNames}</Text>
                  </View>
                </View>

                <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                  <QualityRow name="标准 128k" desc={hasLossy ? '设备可直接解码' : '未检测到 MP3/AAC 解码器'} state={hasLossy ? 'ok' : 'warn'} active={quality === '128k'} />
                  <QualityRow name="高品 320k" desc={hasLossy ? '设备可直接解码' : '未检测到 MP3/AAC 解码器'} state={hasLossy ? 'ok' : 'warn'} active={quality === '320k'} />
                  <QualityRow name="无损 FLAC" desc={hasFlac ? `可解码；系统输出 ${formatRate(info.sampleRate)}` : '未检测到 FLAC 解码器'} state={hasFlac ? 'ok' : 'warn'} active={quality === 'flac'} />
                  <QualityRow name="Hi-Res 24bit" desc={hiResOutput ? '设备支持高采样率输出' : `输出多为 16bit / ${formatRate(info.sampleRate)}，会重采样`} state={hiResOutput ? 'ok' : 'warn'} active={quality === 'flac24bit'} />
                </View>

                <Text size={10.5} color={c.label3} style={styles.footnote}>
                  {autoQuality
                    ? '已开启自动适配：切换设备后会自动读取能力并切到设备支持的最高音质。系统统一混音，高码率文件仍可能被重采样。'
                    : '手机系统统一混音后输出，高码率文件仍可能被重采样；开启上面的开关可让设备切换时自动适配音质。'}
                </Text>
              </>
            )}
    </View>
  )
})

const styles = createStyle({
  container: { paddingTop: 4 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingBottom: 10, gap: 8 },
  headText: { flex: 1 },
  headTitle: { fontWeight: '700', letterSpacing: 0.3 },
  headSub: { marginTop: 3, lineHeight: 16 },
  refreshBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 10 },
  autoIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  autoText: { flex: 1 },
  autoTitle: { fontWeight: '600', marginBottom: 2 },
  switch: { width: 40, height: 23, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 3 },
  switchKnob: { width: 17, height: 17, borderRadius: 9, backgroundColor: '#fff' },
  switchKnobOn: { alignSelf: 'flex-end' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 10 },
  bannerText: { flex: 1, gap: 2 },
  metrics: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  metric: { flex: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  metricValue: { fontWeight: '700', marginBottom: 2 },
  card: { borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 13, paddingVertical: 6, marginBottom: 10 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16, justifyContent: 'center' },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  infoLabel: { width: 68 },
  infoValue: { flex: 1, fontWeight: '600' },
  divider: { height: StyleSheet.hairlineWidth },
  qualityRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, borderRadius: 8, paddingHorizontal: 4 },
  qualityName: { width: 92, fontWeight: '600' },
  activeTag: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, overflow: 'hidden' },
  qualityDesc: { flex: 1, textAlign: 'right' },
  footnote: { paddingHorizontal: 4, lineHeight: 15 },
})
