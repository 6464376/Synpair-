import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Image, ScrollView, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import PageContent from '@/components/PageContent'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import ReportSheet, { type ReportSheetType } from './ReportSheet'
import { createStyle, confirmDialog, clipboardWriteText, toast } from '@/utils/tools'
import { pop } from '@/navigation'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { usePlayStatVersion } from '@/store/playStat/hook'
import {
  RANGES,
  getRangeSummary,
  getRangeBars,
  getSongsInRange,
  getSnapshot,
  reset,
} from '@/store/playStat/action'
import { useStatusbarHeight } from '@/store/common/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { useParallaxColors } from '@/theme/parallaxColors'

const RANGE_LABEL: Record<LX.PlayStat.RangeKey, string> = {
  day: '今天',
  week: '本周',
  month: '本月',
  year: '今年',
  all: '全部',
}

const TABS = [
  { key: 'overview', label: '概览' },
  { key: 'artist', label: '歌手' },
  { key: 'song', label: '歌曲' },
  { key: 'hour', label: '时段' },
] as const

type TabKey = typeof TABS[number]['key']

const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${seconds} 秒`
  if (seconds < 3600) return `${Math.round(seconds / 60)} 分钟`
  return `${(seconds / 3600).toFixed(1)} 小时`
}

const pad = (n: number) => n < 10 ? `0${n}` : String(n)

interface Palette {
  pageBg: string
  cardBg: string
  cardBorder: string
  chipBg: string
  chipOn: string
  accent: string
  accentText: string
  text: string
  label: string
  faint: string
  ghostBar: string
  tabTrack: string
  tabOn: string
}

/** 颜色统一取自主界面的 useParallaxColors，保证听歌统计和主界面风格一致 */
const makePalette = (c: ReturnType<typeof useParallaxColors>, isDark: boolean): Palette => ({
  pageBg: 'transparent',
  cardBg: c.glassCard,
  cardBorder: c.glassBorderSoft,
  chipBg: c.fill,
  chipOn: c.accentSoft,
  accent: c.accent,
  accentText: c.accentText,
  text: c.label,
  label: c.label2,
  faint: c.label3,
  ghostBar: isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(90, 110, 160, 0.17)',
  tabTrack: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(120, 140, 190, 0.18)',
  tabOn: isDark ? 'rgba(143, 175, 255, 0.34)' : '#FFFFFF',
})

/** 顶部三张数字卡 */
const StatCard = memo(({ value, unit, label, p }: {
  value: string | number
  unit?: string
  label: string
  p: Palette
}) => (
  <View style={[styles.statCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
    <View style={styles.statValueRow}>
      <Text style={[styles.statValue, { color: p.text }]} numberOfLines={1}>{String(value)}</Text>
      {unit ? <Text style={[styles.statUnit, { color: p.label }]}>{unit}</Text> : null}
    </View>
    <Text style={[styles.statLabel, { color: p.label }]} numberOfLines={1}>{label}</Text>
  </View>
))

const SectionTitle = memo(({ text, p }: { text: string, p: Palette }) => (
  <Text style={[styles.sectionTitle, { color: p.text }]} numberOfLines={1}>{text}</Text>
))

/**
 * 播放趋势：有数据的列显示青色柱 + 顶部数值，没数据的列只留一条浅灰短横条。
 */
const TrendChart = memo(({ data, p }: { data: { label: string, plays: number }[], p: Palette }) => {
  const max = Math.max(1, ...data.map(d => d.plays))
  return (
    <View style={[styles.chartCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
      <View style={styles.chartArea}>
        {data.map((item, index) => {
          const active = item.plays > 0
          const height = active ? Math.max(26, Math.round((item.plays / max) * 118)) : 0
          return (
            <View key={`${item.label}_${index}`} style={styles.chartCol}>
              <View style={styles.chartBarZone}>
                {active
                  ? (
                      <View style={styles.activeBarWrap}>
                        <Text style={[styles.barValue, { color: p.label }]}>{item.plays}</Text>
                        <View style={[styles.bar, { height, backgroundColor: '#4FC3D9' }]} />
                      </View>
                    )
                  : <View style={[styles.ghostBar, { backgroundColor: p.ghostBar }]} />}
              </View>
              <Text style={[styles.chartLabel, { color: p.faint }]} numberOfLines={1}>{item.label}</Text>
            </View>
          )
        })}
      </View>
    </View>
  )
})

/**
 * 24 小时分布：只有有播放的小时是蓝柱，其余为浅灰短横条，底部只标 0/6/12/18/23。
 */
const HourChart = memo(({ hours, p }: { hours: number[], p: Palette }) => {
  const list = hours.length === 24 ? hours : new Array(24).fill(0)
  const max = Math.max(1, ...list)
  return (
    <View style={[styles.chartCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
      <View style={styles.chartArea}>
        {list.map((value, index) => {
          const active = value > 0
          const height = active ? Math.max(26, Math.round((value / max) * 100)) : 0
          const showLabel = index === 0 || index === 6 || index === 12 || index === 18 || index === 23
          return (
            <View key={index} style={styles.hourCol}>
              <View style={styles.chartBarZone}>
                {active
                  ? <View style={[styles.barSmall, { height, backgroundColor: '#5A84E7' }]} />
                  : <View style={[styles.ghostBarSmall, { backgroundColor: p.ghostBar }]} />}
              </View>
              {showLabel ? <Text style={[styles.chartLabel, { color: p.faint }]}>{index}</Text> : null}
            </View>
          )
        })}
      </View>
    </View>
  )
})

/** 排行行：序号 + 圆形首字 + 名称 + 副标题 + 进度条 + 次数 */
const RankRow = memo(({ rank, title, subtitle, count, max, p, rankColor, pic }: {
  rank: number | string
  title: string
  subtitle?: string
  count: number
  max: number
  p: Palette
  rankColor?: string
  /** 封面地址：有图就显示封面，没有才退回首字 */
  pic?: string | null
}) => {
  const pct = Math.max(5, Math.round((count / Math.max(1, max)) * 100))
  return (
    <View style={styles.rankRow}>
      <Text style={[styles.rankNo, { color: rankColor ?? p.faint }]} numberOfLines={1}>{rank}</Text>
      {pic
        ? <Image source={{ uri: pic }} style={[styles.rankArt, { backgroundColor: p.chipOn }]} />
        : (
            <View style={[styles.rankArt, { backgroundColor: p.chipOn }]}>
              <Text style={[styles.rankArtText, { color: p.accentText }]} numberOfLines={1}>{title.slice(0, 1)}</Text>
            </View>
          )}
      <View style={styles.rankInfo}>
        <Text style={[styles.rankTitle, { color: p.text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={[styles.rankSubtitle, { color: p.faint }]} numberOfLines={1}>{subtitle}</Text> : null}
        <View style={[styles.rankTrack, { backgroundColor: p.ghostBar }]}>
          <View style={[styles.rankBar, { width: `${pct}%` as `${number}%`, backgroundColor: p.accent }]} />
        </View>
      </View>
      <Text style={[styles.rankCount, { color: p.label }]} numberOfLines={1}>{count}</Text>
    </View>
  )
})

const EmptyHint = memo(({ text, p }: { text: string, p: Palette }) => (
  <View style={styles.empty}>
    <Text style={[styles.emptyText, { color: p.faint }]}>{text}</Text>
  </View>
))

export default memo(({ componentId }: { componentId: string }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const p = useMemo(() => makePalette(c, theme.isDark), [c, theme.isDark])
  const enhancedReport = useSettingValue('playStat.enhancedReport')
  const reportRef = useRef<ReportSheetType>(null)
  const statusBarHeight = useStatusbarHeight()
  const version = usePlayStatVersion()
  const [range, setRange] = useState<LX.PlayStat.RangeKey>('week')
  const [tab, setTab] = useState<TabKey>('overview')

  useEffect(() => {
    setComponentId(COMPONENT_IDS.playStat, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const summary = useMemo(() => getRangeSummary(range), [range, version])
  const bars = useMemo(() => getRangeBars(range), [range, version])
  const songs = useMemo(() => getSongsInRange(range, 50), [range, version])
  const hours = useMemo(() => getSnapshot().hours.slice(), [version])

  // 歌手维度直接从这段时间听过的歌里聚合，避免历史数据没写 artists 时永远空白
  const artists = useMemo(() => {
    const map = new Map<string, { name: string, count: number, pic: string | null }>()
    songs.forEach(song => {
      const name = (song.singer || '未知歌手').split(/[、,，/&]/)[0].trim() || '未知歌手'
      const item = map.get(name)
      if (item) {
        item.count += song.count
        if (!item.pic && song.pic) item.pic = song.pic
      } else map.set(name, { name, count: song.count, pic: song.pic })
    })
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 30)
  }, [songs])

  const maxSongCount = Math.max(1, ...songs.map(s => s.count))
  const maxArtistCount = Math.max(1, ...artists.map(a => a.count))
  const peakHour = hours.indexOf(Math.max(...hours))
  const hasHourData = hours.some(h => h > 0)
  const rangeName = RANGE_LABEL[range]
  const periodMax = Math.max(1, ...[0, 1, 2, 3].map(i => hours.slice(i * 6, i * 6 + 6).reduce((s, n) => s + n, 0)))

  const handleBack = () => { void pop(componentId) }

  const handleClear = () => {
    void confirmDialog({
      message: '清空所有听歌统计数据？此操作不可恢复。',
      confirmButtonText: '清空',
      cancelButtonText: '取消',
    }).then(ok => { if (ok) reset() })
  }

  const handleShare = () => {
    const text = [
      `Synpair 听歌统计 · ${rangeName}`,
      `播放 ${summary.plays} 次 · 时长 ${formatDuration(summary.seconds)} · 歌手 ${artists.length} 位`,
      `最常听：${songs.slice(0, 3).map(s => `${s.name} - ${s.singer}`).join('；') || '暂无'}`,
    ].join('\n')
    clipboardWriteText(text)
    toast('统计摘要已复制')
  }

  return (
    <PageContent componentId={componentId}>
      <View style={[styles.container, { paddingTop: statusBarHeight }]}>

      {/* 导航栏 */}
      <View style={styles.navBar}>
        <TouchableOpacity style={[styles.navBtn, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]} onPress={handleBack} activeOpacity={0.6}>
          <Icon name="chevron-left-2" size={18} color={p.text} />
        </TouchableOpacity>
        <Text style={[styles.navTitle, { color: p.text }]} numberOfLines={1}>听歌统计</Text>
        {enhancedReport
          ? (
              <TouchableOpacity style={[styles.navBtn, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]} onPress={() => { reportRef.current?.setVisible(true) }} activeOpacity={0.6}>
                <Icon name="leaderboard" size={16} color={p.text} />
              </TouchableOpacity>
            )
          : null}
        <TouchableOpacity style={[styles.navBtn, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]} onPress={handleShare} activeOpacity={0.6}>
          <Icon name="share" size={16} color={p.label} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 时间范围 */}
        <View style={styles.rangeRow}>
          {RANGES.map(r => {
            const active = r === range
            return (
              <TouchableOpacity
                key={r}
                style={[styles.rangeChip, { backgroundColor: active ? p.chipOn : p.chipBg }]}
                activeOpacity={0.65}
                onPress={() => { setRange(r) }}
              >
                <Text style={[styles.rangeText, { color: active ? p.accentText : p.label }]}>{RANGE_LABEL[r]}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* 三张数字卡 */}
        <View style={styles.summaryRow}>
          <StatCard value={summary.plays} unit="次" label={`播放 · ${rangeName}`} p={p} />
          <View style={styles.gap} />
          <StatCard value={(summary.seconds / 3600).toFixed(1)} unit="h" label={`时长 · ${rangeName}`} p={p} />
          <View style={styles.gap} />
          <StatCard value={artists.length} unit="位" label={`歌手 · ${rangeName}`} p={p} />
        </View>

        {/* 分段 tab */}
        <View style={[styles.tabTrack, { backgroundColor: p.tabTrack }]}>
          {TABS.map(item => {
            const active = item.key === tab
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.tabItem, active ? { backgroundColor: p.tabOn } : null]}
                activeOpacity={0.65}
                onPress={() => { setTab(item.key) }}
              >
                <Text style={[styles.tabText, { color: active ? p.accentText : p.label }]}>{item.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {tab === 'overview'
          ? (
              <>
                <SectionTitle text={`播放趋势 · ${rangeName}`} p={p} />
                <TrendChart data={bars.map(b => ({ label: b.label, plays: b.plays }))} p={p} />

                <SectionTitle text="一天里" p={p} />
                <HourChart hours={hours} p={p} />
                <Text style={[styles.insight, { color: p.label }]}>
                  {hasHourData ? `最常在 ${pad(peakHour)}:00 前后听歌` : '还没有足够的时段数据'}
                </Text>

                <SectionTitle text="最常播放" p={p} />
                <View style={[styles.listCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                  {songs.length
                    ? songs.slice(0, 3).map((s, i) => (
                        <RankRow
                          key={s.id}
                          rank={i + 1}
                          title={s.name}
                          subtitle={s.singer}
                          count={s.count}
                          max={maxSongCount}
                          p={p}
                          pic={s.pic}
                          rankColor={i === 0 ? '#E9A23B' : undefined}
                        />
                      ))
                    : <EmptyHint text="暂无播放记录，去听一首歌吧" p={p} />}
                </View>

                <Text style={[styles.footerNote, { color: p.faint }]}>
                  {`累计 ${formatDuration(summary.seconds)} · 共 ${songs.length} 首不同的歌`}
                </Text>
              </>
            )
          : null}

        {tab === 'artist'
          ? (
              <View style={[styles.listCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                {artists.length
                  ? artists.map((a, i) => (
                      <RankRow
                        key={a.name}
                        rank={i + 1}
                        title={a.name}
                        subtitle={`${a.count} 次播放`}
                        count={a.count}
                        max={maxArtistCount}
                        p={p}
                        pic={a.pic}
                        rankColor={i === 0 ? '#E9A23B' : undefined}
                      />
                    ))
                  : <EmptyHint text="这段时间还没有听歌记录" p={p} />}
              </View>
            )
          : null}

        {tab === 'song'
          ? (
              <View style={[styles.listCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                {songs.length
                  ? songs.map((s, i) => (
                      <RankRow
                        key={s.id}
                        rank={i + 1}
                        title={s.name}
                        subtitle={s.singer}
                        count={s.count}
                        max={maxSongCount}
                        p={p}
                        pic={s.pic}
                        rankColor={i === 0 ? '#E9A23B' : undefined}
                      />
                    ))
                  : <EmptyHint text="这段时间还没有听歌记录" p={p} />}
              </View>
            )
          : null}

        {tab === 'hour'
          ? (
              <>
                <SectionTitle text="24 小时分布" p={p} />
                <HourChart hours={hours} p={p} />
                <Text style={[styles.insight, { color: p.label }]}>
                  {hasHourData ? `最常在 ${pad(peakHour)}:00 前后听歌` : '还没有足够的时段数据'}
                </Text>
                <View style={[styles.listCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                  {[
                    { label: '凌晨 00–06', from: 0 },
                    { label: '上午 06–12', from: 6 },
                    { label: '下午 12–18', from: 12 },
                    { label: '晚上 18–24', from: 18 },
                  ].map(item => {
                    const count = hours.slice(item.from, item.from + 6).reduce((sum, n) => sum + n, 0)
                    return (
                      <RankRow
                        key={item.label}
                        rank=""
                        title={item.label}
                        subtitle="该时段播放次数"
                        count={count}
                        max={periodMax}
                        p={p}
                      />
                    )
                  })}
                </View>
              </>
            )
          : null}

        <TouchableOpacity style={styles.clearBtn} onPress={handleClear} activeOpacity={0.6}>
          <Text style={[styles.clearText, { color: p.faint }]}>清空统计数据</Text>
        </TouchableOpacity>
      </ScrollView>

      <ReportSheet ref={reportRef} range={range} palette={p} />
      </View>
    </PageContent>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: scaleSizeH(48),
    gap: 10,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6,
    paddingBottom: 16,
  },
  rangeChip: {
    flex: 1,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
  },
  gap: {
    width: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 84,
    shadowColor: '#2C4470',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    // Android 上 elevation + 半透明 backgroundColor 会把内容区渲染成不透明白矩形，
    // 这里只用 border/阴影色板，不用 elevation。
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  statUnit: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 3,
  },
  statLabel: {
    fontSize: 11,
    marginTop: 6,
  },
  tabTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    marginTop: 16,
    marginBottom: 18,
  },
  tabItem: {
    flex: 1,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 10,
    marginTop: 2,
  },
  chartCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 14,
    marginBottom: 20,
    shadowColor: '#2C4470',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 150,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
  },
  hourCol: {
    flex: 1,
    alignItems: 'center',
  },
  chartBarZone: {
    height: 126,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  activeBarWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barValue: {
    fontSize: 10,
    marginBottom: 4,
  },
  bar: {
    width: 14,
    borderRadius: 7,
  },
  ghostBar: {
    width: 18,
    height: 4,
    borderRadius: 2,
    marginBottom: 2,
  },
  barSmall: {
    width: 8,
    borderRadius: 4,
  },
  ghostBarSmall: {
    width: 7,
    height: 4,
    borderRadius: 2,
    marginBottom: 2,
  },
  chartLabel: {
    fontSize: 9.5,
    marginTop: 8,
    height: 14,
    lineHeight: 14,
    includeFontPadding: false,
  },
  insight: {
    fontSize: 12,
    marginTop: -8,
    marginBottom: 20,
  },
  footerNote: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 4,
    opacity: 0.8,
  },
  listCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 8,
    shadowColor: '#2C4470',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  rankNo: {
    width: 22,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  rankArt: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  rankArtText: {
    fontSize: 14,
    fontWeight: '700',
  },
  rankInfo: {
    flex: 1,
  },
  rankTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  rankSubtitle: {
    fontSize: 10.5,
    marginTop: 2,
  },
  rankTrack: {
    height: 3,
    borderRadius: 1.5,
    marginTop: 7,
    overflow: 'hidden',
  },
  rankBar: {
    height: '100%',
    borderRadius: 1.5,
  },
  rankCount: {
    fontSize: 12,
    marginLeft: 10,
  },
  empty: {
    paddingVertical: 34,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
  },
  clearBtn: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  clearText: {
    fontSize: 11,
  },
})
