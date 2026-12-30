import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, ScrollView, TouchableOpacity, View } from 'react-native'

import Dialog, { type DialogType } from '@/components/common/Dialog'
import Text from '@/components/common/Text'
import { createStyle, toast } from '@/utils/tools'
import { exportReportImage, isReportImageAvailable, isReportShareAvailable, shareReportImage } from '@/utils/nativeModules/capture'
import { getCurrentCity, subscribeCity } from '@/core/ipLocation'
import {
  getRangeSummary,
  getSongsInRange,
  getSnapshot,
} from '@/store/playStat/action'

const RANGE_DAYS: Record<LX.PlayStat.RangeKey, number> = {
  day: 1, week: 7, month: 30, year: 365, all: 36500,
}
const RANGE_LABEL: Record<LX.PlayStat.RangeKey, string> = {
  day: '今天', week: '本周', month: '本月', year: '今年', all: '全部',
}
const SOURCE_NAMES: Record<string, string> = {
  kw: '酷我', kg: '酷狗', tx: 'QQ 音乐', wy: '网易云', mg: '咪咕', qs: '汽水', bd: '百度', local: '本地',
}

export interface ReportSheetType {
  setVisible: (visible: boolean) => void
}

interface Palette {
  cardBg: string
  cardBorder: string
  text: string
  label: string
  faint: string
  accent: string
  chipOn: string
  ghostBar: string
}

const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${Math.round(seconds)} 秒`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} 小时 ${rest} 分` : `${hours} 小时`
}

const dayKey = (date: Date): string => {
  const m = date.getMonth() + 1
  const d = date.getDate()
  return `${date.getFullYear()}-${m < 10 ? '0' + m : m}-${d < 10 ? '0' + d : d}`
}

const computeStreak = (days: Record<string, { plays: number, seconds: number }>): number => {
  let streak = 0
  const date = new Date()
  for (;;) {
    const key = dayKey(date)
    if (!(days[key]?.plays)) break
    streak++
    date.setDate(date.getDate() - 1)
  }
  return streak
}

const Bar = ({ value, max, color }: { value: number, max: number, color: string }) => (
  <View style={styles.barTrack}>
    <View style={{ width: `${max > 0 ? Math.max(2, Math.round(value / max * 100)) : 0}%`, height: 5, borderRadius: 2.5, backgroundColor: color }} />
  </View>
)

/**
 * 听歌报告增强弹窗，移植自 yzdz666/lx-music-mobile-mod 的 PlayReport。
 * 在原有统计页数据上补充：连续天数、日趋势、音源分布、四项总览。
 * 所有颜色由调用方传入 Parallax 色板，保证明暗主题一致。
 */
export default forwardRef<ReportSheetType, {
  range: LX.PlayStat.RangeKey
  palette: Palette
}>(({ range, palette: p }, ref) => {
  const dialogRef = useRef<DialogType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) { dialogRef.current?.setVisible(visible) },
  }))

  const report = useMemo(() => {
    const snapshot = getSnapshot()
    const summary = getRangeSummary(range)
    const songs = getSongsInRange(range, 50)
    const artistsMap = new Map<string, number>()
    songs.forEach(song => {
      const name = (song.singer || '未知歌手').split(/[、,，/&]/)[0].trim() || '未知歌手'
      artistsMap.set(name, (artistsMap.get(name) ?? 0) + song.count)
    })
    const artists = [...artistsMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)
    const sourcesMap = new Map<string, number>()
    songs.forEach(song => {
      const source = song.source || 'unknown'
      sourcesMap.set(source, (sourcesMap.get(source) ?? 0) + song.count)
    })
    const sources = [...sourcesMap.entries()].sort((a, b) => b[1] - a[1])

    const days = RANGE_DAYS[range]
    const series: Array<{ key: string, plays: number }> = []
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const key = dayKey(date)
      series.push({ key, plays: snapshot.days[key]?.plays ?? 0 })
    }
    // 年/全部范围按周聚合，避免上百根柱子挤在一起
    const step = range == 'year' ? 7 : range == 'all' ? 30 : 1
    const grouped: Array<{ key: string, plays: number }> = []
    for (let i = 0; i < series.length; i += step) {
      const chunk = series.slice(i, i + step)
      grouped.push({ key: chunk[0].key, plays: chunk.reduce((sum, item) => sum + item.plays, 0) })
    }
    return {
      seconds: summary.seconds,
      plays: summary.plays,
      songCount: songs.length,
      artistCount: artists.length,
      streak: computeStreak(snapshot.days),
      series: grouped,
      artists,
      sources,
      hours: snapshot.hours.slice(),
      cities: [...(Object.entries(snapshot.cities ?? {}))].sort((a, b) => b[1] - a[1]),
    }
  }, [range])

  const maxDay = Math.max(1, ...report.series.map(item => item.plays))
  const songs = getSongsInRange(range, 10)
  const maxSong = Math.max(1, ...songs.map(song => song.count))
  const maxSource = Math.max(1, ...report.sources.map(item => item[1]))
  const maxHour = Math.max(1, ...report.hours)

  const [currentCity, setCurrentCity] = useState<string | null>(() => getCurrentCity())
  useEffect(() => subscribeCity(setCurrentCity), [])

  const [exporting, setExporting] = useState<'' | 'save' | 'share'>('')
  const makePayload = useCallback(() => {
    const snapshot = getSnapshot()
    return {
      title: `听歌报告 · ${RANGE_LABEL[range]}`,
      subtitle: `${report.plays} 次播放 · ${formatDuration(report.seconds)}`,
      totalPlays: report.plays,
      totalSeconds: report.seconds,
      activeDays: Object.keys(snapshot.days).length,
      topSongs: songs.map(item => ({ name: item.name, singer: item.singer, count: item.count })),
      topArtists: report.artists.slice(0, 3).map(([name, count]) => ({ name, count })),
      cities: report.cities.length
        ? report.cities.slice(0, 5).map(([name, count]) => ({ name, count }))
        : (currentCity ? [{ name: currentCity, count: 0 }] : []),
      hours: report.hours,
      accent: p.accent,
      stamp: dayKey(new Date()),
    }
  }, [range, report, songs, p.accent, currentCity])

  const handleExport = useCallback(async() => {
    if (exporting) return
    setExporting('save')
    try {
      const path = await exportReportImage(makePayload())
      toast(`已保存到\n${path}`, 'long')
    } catch (err: any) {
      toast(String(err?.message ?? '导出失败'), 'long')
    } finally {
      setExporting('')
    }
  }, [exporting, makePayload])

  const handleShare = useCallback(async() => {
    if (exporting) return
    setExporting('share')
    try {
      const payload = makePayload()
      const path = await exportReportImage(payload)
      await shareReportImage(path, payload.title)
    } catch (err: any) {
      toast(String(err?.message ?? '分享失败'), 'long')
    } finally {
      setExporting('')
    }
  }, [exporting, makePayload])

  return (
    <Dialog ref={dialogRef} title={`听歌报告 · ${RANGE_LABEL[range]}`} height="82%">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} nestedScrollEnabled showsVerticalScrollIndicator>
        {isReportImageAvailable()
          ? (
              <View style={styles.exportBar}>
                <TouchableOpacity
                  style={[styles.exportBtn, { borderColor: p.cardBorder, backgroundColor: p.cardBg }]}
                  activeOpacity={0.7}
                  onPress={() => { void handleExport() }}
                  disabled={!!exporting}
                >
                  {exporting === 'save'
                    ? <ActivityIndicator size="small" color={p.accent} />
                    : <Text size={12} color={p.accent}>保存图片</Text>}
                </TouchableOpacity>
                {isReportShareAvailable()
                  ? (
                      <TouchableOpacity
                        style={[styles.exportBtn, { borderColor: p.accent, backgroundColor: p.cardBg }]}
                        activeOpacity={0.7}
                        onPress={() => { void handleShare() }}
                        disabled={!!exporting}
                      >
                        {exporting === 'share'
                          ? <ActivityIndicator size="small" color={p.accent} />
                          : <Text size={12} color={p.accent}>分享到应用</Text>}
                      </TouchableOpacity>
                    )
                  : null}
              </View>
            )
          : null}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCell, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
            <Text size={15} color={p.text}>{formatDuration(report.seconds)}</Text>
            <Text size={11} color={p.label}>总时长</Text>
          </View>
          <View style={[styles.summaryCell, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
            <Text size={15} color={p.text}>{report.plays}</Text>
            <Text size={11} color={p.label}>播放次数</Text>
          </View>
          <View style={[styles.summaryCell, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
            <Text size={15} color={p.text}>{report.songCount}</Text>
            <Text size={11} color={p.label}>不同歌曲</Text>
          </View>
          <View style={[styles.summaryCell, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
            <Text size={15} color={p.text}>{report.artistCount}</Text>
            <Text size={11} color={p.label}>歌手数</Text>
          </View>
        </View>

        {report.streak > 1
          ? <Text size={12} color={p.accent} style={styles.streak}>已连续听歌 {report.streak} 天</Text>
          : null}

        {report.series.length > 1
          ? (
              <View style={[styles.block, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                <Text size={13} color={p.text} style={styles.blockTitle}>每日播放</Text>
                <View style={styles.dailyChart}>
                  {report.series.map((item, index) => (
                    <View key={`${item.key}_${index}`} style={styles.dailyCol}>
                      <View style={{
                        width: '62%',
                        borderRadius: 2,
                        height: Math.max(2, Math.round(item.plays / maxDay * 46)),
                        backgroundColor: item.plays > 0 ? p.accent : p.ghostBar,
                      }} />
                    </View>
                  ))}
                </View>
                <View style={styles.axisRow}>
                  <Text size={9} color={p.faint}>{report.series[0]?.key}</Text>
                  <Text size={9} color={p.faint}>{report.series[report.series.length - 1]?.key}</Text>
                </View>
              </View>
            )
          : null}

        <View style={[styles.block, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
          <Text size={13} color={p.text} style={styles.blockTitle}>最常播放</Text>
          {songs.map((song, index) => (
            <View key={song.id} style={styles.row}>
              <Text size={11} color={p.faint} style={styles.rank}>{index + 1}</Text>
              <View style={styles.rowMain}>
                <Text size={12.5} color={p.text} numberOfLines={1}>{song.name || '未知歌曲'}</Text>
                <Text size={10.5} color={p.faint} numberOfLines={1}>{song.singer || '未知歌手'}</Text>
                <Bar value={song.count} max={maxSong} color={p.accent} />
              </View>
              <Text size={11} color={p.label} style={styles.count}>{song.count}</Text>
            </View>
          ))}
        </View>

        {report.sources.length
          ? (
              <View style={[styles.block, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                <Text size={13} color={p.text} style={styles.blockTitle}>音源分布</Text>
                {report.sources.map(([source, count]) => (
                  <View key={source} style={styles.row}>
                    <Text size={11} color={p.label} style={styles.rank}>{SOURCE_NAMES[source] ?? source}</Text>
                    <View style={styles.rowMain}><Bar value={count} max={maxSource} color={p.accent} /></View>
                    <Text size={11} color={p.label} style={styles.count}>{count}</Text>
                  </View>
                ))}
              </View>
            )
          : null}

        <View style={[styles.block, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
          <Text size={13} color={p.text} style={styles.blockTitle}>听歌城市</Text>
          {report.cities.length
            ? (
                <View style={styles.cityWrap}>
                  {report.cities.slice(0, 8).map(([city, count]) => (
                    <View key={city} style={[styles.cityChip, { backgroundColor: p.ghostBar }]}>
                      <Text size={11} color={p.text} numberOfLines={1}>{city}</Text>
                      <Text size={10} color={p.accent}>{count}</Text>
                    </View>
                  ))}
                </View>
              )
            : currentCity
              ? (
                  <>
                    <View style={styles.cityWrap}>
                      <View style={[styles.cityChip, { backgroundColor: p.ghostBar }]}>
                        <Text size={11} color={p.text} numberOfLines={1}>{currentCity}</Text>
                        <Text size={10} color={p.accent}>当前</Text>
                      </View>
                    </View>
                    <Text size={10.5} color={p.faint} style={styles.cityHint}>播放歌曲后开始按城市统计次数</Text>
                  </>
                )
              : <Text size={11} color={p.faint}>暂无听歌地点记录，播放歌曲后会自动统计所在城市</Text>}
        </View>

        <View style={[styles.block, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
          <Text size={13} color={p.text} style={styles.blockTitle}>24 小时分布</Text>
          <View style={styles.hourChart}>
            {report.hours.map((count, hour) => (
              <View key={hour} style={styles.hourCol}>
                <View style={{
                  width: '70%',
                  borderRadius: 1,
                  height: Math.max(1, Math.round(count / maxHour * 40)),
                  backgroundColor: count > 0 ? p.chipOn : p.ghostBar,
                }} />
                {hour % 6 == 0 ? <Text size={8} color={p.faint}>{hour}</Text> : null}
              </View>
            ))}
          </View>
        </View>

        <TouchableOpacity style={styles.closeRow} activeOpacity={0.6} onPress={() => { dialogRef.current?.setVisible(false) }}>
          <Text size={12} color={p.faint}>关闭报告</Text>
        </TouchableOpacity>
      </ScrollView>
    </Dialog>
  )
})

const styles = createStyle({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 14, paddingBottom: 24 },
  exportBar: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 2, gap: 8 },
  exportBtn: {
    minWidth: 92,
    minHeight: 30,
    paddingHorizontal: 14,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  summaryCell: { width: '47%', borderRadius: 14, borderWidth: 1, paddingVertical: 12, alignItems: 'center' },
  streak: { textAlign: 'center', marginVertical: 10 },
  block: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 12, marginTop: 12 },
  blockTitle: { fontWeight: '700', marginBottom: 8 },
  barTrack: { marginTop: 4, borderRadius: 2.5, overflow: 'hidden', backgroundColor: 'rgba(128,128,128,0.18)' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  rank: { width: 22 },
  rowMain: { flex: 1, paddingRight: 8 },
  count: { width: 30, textAlign: 'right' },
  dailyChart: { flexDirection: 'row', alignItems: 'flex-end', height: 52 },
  dailyCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  hourChart: { flexDirection: 'row', alignItems: 'flex-end', height: 54 },
  hourCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  cityWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cityHint: { marginTop: 8 },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    maxWidth: '100%',
  },
  closeRow: { alignItems: 'center', paddingVertical: 18 },
})
